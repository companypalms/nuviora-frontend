// src/components/orders/undeliveredRefund.ts
// Devolver el dinero de un pedido pagado que no se entregó (dueño, 23/12/2026: «Sí, apruebo la ficha»; secciones/dinero). Cuánto pagó,
// si llegó, cuánto queda y quién la anota lo manda el servidor (App\Services\Payments\UndeliveredRefunds): aquí solo se dice.
import { fmtMoney } from "../../lib/money.ts";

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

export interface UndeliveredInfo {
    paid: boolean;
    state: PaidState | null;
    lines: PaidLine[];
    paid_usd: number;
    remaining_usd: number;
    refunded_usd: number;
    bs_per_usd: number | null;
    later: boolean;
    blocked: string | null;
    admin_only: boolean;
    has_live: boolean;
    can_register: boolean;
    can_open: boolean;
    can_void: boolean;
    payer_phone: string | null;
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
    `${fmtMoney(line.usd, "USD")}${line.bs ? ` (${fmtMoney(line.bs, "VES")})` : ""} por ${line.label}`;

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

/** Los mismos bolívares que pagó por esos dólares (decisión 2 de la ficha), o "" si no pagó en bolívares. */
export const sameBolivares = (usd: number | null, bsPerUsd: number | null): string =>
    usd && bsPerUsd ? amountInput(usd * bsPerUsd) : "";

/** Lo primero que falta, o null si ya se puede anotar. */
export const missingRefund = (f: { usd: number | null; remaining: number; method: string; needsBs: boolean; bs: number | null; date: string; today: string; hasPhoto: boolean; mustAccept: boolean; accepted: boolean }): string | null => {
    if (!f.usd) return "Escribe cuánto se le devolvió.";
    if (f.usd > f.remaining + 0.001) return `No puede pasar de lo que queda por devolver (${fmtMoney(f.remaining, "USD")}).`;
    if (!f.method) return "Elige por dónde se le devolvió.";
    if (f.needsBs && !f.bs) return "Escribe cuántos bolívares se le mandaron.";
    if (!f.date) return "Elige la fecha de la devolución.";
    if (f.date > f.today) return "La fecha de la devolución no puede ser futura.";
    if (f.method !== "Efectivo" && !f.hasPhoto) return "Sube la foto de la transferencia.";
    if (f.mustAccept && !f.accepted) return "Confirma que sabes que este pago no está en la caja.";
    return null;
};
