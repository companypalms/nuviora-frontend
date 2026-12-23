// src/components/orders/undeliveredRefund.ts
// Devolver el dinero de un pedido pagado que no se entregó (dueño, 23/12/2026: «Sí, apruebo la ficha»; secciones/dinero). Cuánto pagó,
// si llegó, cuánto queda y quién la anota lo manda el servidor (App\Services\Payments\UndeliveredRefunds): aquí solo se dice.

const number = (value: number) => new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" as unknown as boolean }).format(value);
/** «$20,00» y «Bs 9.000,00». */
export const dollars = (value: number): string => `$${number(value)}`;
export const bolivares = (value: number): string => `Bs ${number(value)}`;

export type PaidState = "bank" | "validated" | "no_cash" | "no_receipt" | "unchecked" | "not_found" | "not_received";

export interface PaidLine {
    kind: string;
    label: string;
    usd: number;
    bs: number | null;
    state: PaidState;
    later?: boolean;
    check_id?: number | null;
    approve_problem?: string | null;
}

/** Lo que falta: owed, ese dinero llegó y hay que devolverlo; check, no se sabe si llegó (not_found: ya se buscó y no apareció). doubt_usd: además, lo que falta comprobar. */
export interface RefundDebt { kind: "owed" | "check"; usd: number; doubt_usd: number; not_found?: boolean }

export interface UndeliveredInfo {
    paid: boolean;
    state: PaidState | null;
    lines: PaidLine[];
    paid_usd: number;
    remaining_usd: number;
    refunded_usd: number;
    bs_per_usd: number | null;
    /** lo que pagó en bolívares, cuántos dólares fueron y cuántos de esos faltan por devolver */
    paid_bs: number;
    paid_bs_usd: number;
    bs_left_usd: number;
    later: boolean;
    blocked: string | null;
    admin_only: boolean;
    has_live: boolean;
    can_register: boolean;
    can_open: boolean;
    can_void: boolean;
    payer_phone: string | null;
    /** versión 2: lo que falta, la fecha de la última devolución y «No hay más que devolver» */
    debt?: RefundDebt | null;
    /** la venta se le cobró a la agencia, o el cliente dice que sí lo recibió y falta decidirlo */
    sale?: "charged" | "undecided" | null;
    last_refund_on?: string | null;
    closed?: { at: string; by: string | null; reason: string } | null;
    can_close?: boolean;
    can_undo_close?: boolean;
}

/** Cancelado o Rechazado: el pedido no se entregó. */
export const isUndelivered = (status?: string | null): boolean => status === "Cancelado" || status === "Rechazado";

/** El estado de cada pago, en palabras. tone: el color del punto (nunca va solo). */
export const PAID_STATE: Record<PaidState, { text: string; tone: "green" | "amber" | "red" }> = {
    bank: { text: "Encontrado en el banco", tone: "green" },
    validated: { text: "Comprobante aceptado", tone: "green" },
    no_cash: { text: "Comprobante aceptado, pero este pago no está en la caja", tone: "amber" },
    no_receipt: { text: "Anotado sin comprobante: no está en la caja", tone: "amber" },
    unchecked: { text: "Nadie ha comprobado que el dinero llegó", tone: "amber" },
    not_found: { text: "No apareció en el banco", tone: "red" },
    not_received: { text: "No se recibió", tone: "red" },
};

/** «$20,00 (Bs 800,00) por Pago móvil». */
export const paidLineText = (line: Pick<PaidLine, "usd" | "bs" | "label">): string =>
    `${dollars(line.usd)}${line.bs ? ` (${bolivares(line.bs)})` : ""} por ${line.label}`;

/** «26/12», o «26/12/2025» si no es de este año. */
export const shortDay = (ymd: string, year = new Date().getFullYear()): string => {
    const [y, m, d] = ymd.split("-");
    return `${Number(d)}/${Number(m)}${Number(y) === year ? "" : `/${y}`}`;
};

/** El recuadro de arriba del pedido. El color va siempre con su palabra. */
export const moneyBox = (info: UndeliveredInfo, year?: number): { title: string; lines: string[]; tone: "green" | "amber" | "gray" } | null => {
    if (!info.paid) return null;
    const back = info.refunded_usd > 0 ? `${dollars(info.refunded_usd)}${info.last_refund_on ? ` el ${shortDay(info.last_refund_on, year)}` : ""}` : null;
    if (info.closed) {
        return { title: "No hay más que devolver", tone: "gray", lines: [
            ...(back ? [`Dinero devuelto: ${back}.`] : []),
            `Lo cerró ${info.closed.by ?? "alguien"} el ${shortDay(info.closed.at, year)}: ${info.closed.reason}`] };
    }
    if (info.sale) {
        const given = back ? [`Ya se le devolvieron ${back}.`] : [];
        return info.sale === "charged"
            ? { title: "El cliente sí lo recibió", tone: "gray", lines: ["La venta se le cobró a la agencia: no queda dinero por devolver.", ...given] }
            : { title: "El cliente dice que sí lo recibió", tone: "amber", lines: ["Decide primero la posible venta no reportada. Después se ve si hay que devolverle.", ...given] };
    }
    if (info.debt?.kind === "owed") {
        return { title: `POR DEVOLVER: ${dollars(info.debt.usd)}`, tone: "amber", lines: [
            "El cliente pagó y el pedido no se entregó.",
            ...(back ? [`Ya se le devolvieron ${back}.`] : []),
            ...(info.debt.doubt_usd > 0 ? [`Además dice que pagó ${dollars(info.debt.doubt_usd)}: falta saber si llegó.`] : [])] };
    }
    if (info.debt?.kind === "check") {
        return { title: `REVISA SI PAGÓ: ${dollars(info.debt.usd)}`, tone: "amber", lines: [
            info.debt.not_found ? "No apareció en el banco. El Admin lo resuelve primero en «Conciliación»."
                : "El pedido no se entregó y nadie ha comprobado que ese dinero llegó. Si llegó, queda por devolver.",
            ...(back ? [`Ya se le devolvieron ${back}.`] : [])] };
    }
    if (back) return { title: `DINERO DEVUELTO: ${back}`, tone: "green", lines: ["El pedido no se entregó."] };
    return { title: "El pedido no se entregó", tone: "gray", lines: [info.blocked ?? "No queda dinero por devolver."] };
};

/** El aviso de las ventanas de cancelar y rechazar. */
export const clientPaidText = (debt?: RefundDebt | null): { title: string; detail: string } | null => {
    if (!debt) return null;
    if (debt.kind === "check" && debt.not_found) {
        return { title: `Este cliente dice que pagó ${dollars(debt.usd)}, y no apareció en el banco.`, detail: "El Admin lo resuelve en «Conciliación». Si llegó, queda por devolver." };
    }
    return debt.kind === "owed"
        ? { title: `Este cliente ya pagó ${dollars(debt.usd)}. Queda por devolver.`, detail: "Si lo confirmas, el Admin o el Gerente le devuelven su dinero desde la ventana del pedido." }
        : { title: `Este cliente dice que pagó ${dollars(debt.usd)}, y nadie lo ha comprobado.`, detail: "Si ese dinero llegó, queda por devolver: el Admin o el Gerente lo revisan en el banco." };
};

/** Los motivos de siempre para «No hay más que devolver»; el resto se escribe. */
export const CLOSE_REASONS = ["El comprobante era falso", "Ya se le había devuelto", "El pago se usó en otro pedido", "Ya corregí la caja a mano"];

/** Lo que escribe la persona: «1.234,50», «1234,50» o «1234.50». null si no es un número. */
export const parseAmount = (value: string): number | null => {
    const v = value.trim();
    if (!/^\d[\d.,]*$/.test(v)) return null;
    // con coma, los puntos son de miles; sin coma, «800.000» son miles y «20.50», decimales
    const n = Number(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(v) ? v.replace(/\./g, "") : v);
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

/** Para el campo: «800» o «20,50». */
export const amountInput = (value: number): string => String(Math.round(value * 100) / 100).replace(".", ",");

type BsInfo = Pick<UndeliveredInfo, "bs_per_usd" | "paid_bs" | "paid_bs_usd" | "bs_left_usd">;

/**
 * Los mismos bolívares que pagó por esos dólares (decisión 2 de la ficha). "" si no pagó en bolívares o si el monto pasa de lo que
 * pagó en bolívares (el resto fue en dólares): esos los escribe la persona.
 */
export const sameBolivares = (usd: number | null, info: BsInfo): string =>
    usd && info.bs_per_usd && usd <= info.bs_left_usd + 0.001 ? amountInput(usd * info.bs_per_usd) : "";

/** La ayuda del campo de los bolívares. */
export const bolivaresHelp = (usd: number | null, info: BsInfo): string | undefined => {
    if (!info.bs_per_usd) return undefined;
    return sameBolivares(usd, info) || !usd ? "Son los mismos bolívares que pagó. Cámbialos si le mandaste otro monto."
        : `Pagó ${bolivares(info.paid_bs)} por ${dollars(info.paid_bs_usd)}. Escribe cuántos le mandaste.`;
};

/** Lo primero que falta, o null si ya se puede anotar. */
export const missingRefund = (f: { usd: number | null; remaining: number; method: string; needsBs: boolean; bs: number | null; date: string; today: string; hasPhoto: boolean; mustAccept: boolean; accepted: boolean }): string | null => {
    if (!f.usd) return "Escribe cuánto se le devolvió.";
    if (f.usd > f.remaining + 0.001) return `No puede pasar de lo que queda por devolver (${dollars(f.remaining)}).`;
    if (!f.method) return "Elige por dónde se le devolvió.";
    if (f.needsBs && !f.bs) return "Escribe cuántos bolívares se le mandaron.";
    if (!f.date) return "Elige la fecha de la devolución.";
    if (f.date > f.today) return "La fecha de la devolución no puede ser futura.";
    if (f.method !== "Efectivo" && !f.hasPhoto) return "Sube la foto de la transferencia.";
    if (f.mustAccept && !f.accepted) return "Confirma que sabes que este pago no está en la caja.";
    return null;
};
