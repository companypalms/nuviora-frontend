// src/components/orders/receipt-checks/receiptChecks.ts
// Revisión de comprobantes con IA (Fran, 2026-10-03): tipos, textos de cada estado y la consulta al servidor.
// .234 (dueño, 14/12/2026): el «Revisando» atascado (stuck), quién borra (admin_only_delete) y quién aprueba
// (admin_only_approve: el pago con la tasa rara y el que fue a otra cuenta, solo el Admin, 15/12/2026); y la pantalla sigue
// preguntando hasta 10 minutos más, así «Aprobar» y «Revisar otra vez» aparecen solos a los 5 minutos.
// Efectivo sin validar, paso 1 (dueño, 17/12/2026): si el servidor dice que el pedido es solo en efectivo (cash_only), la
// revisión se ve en gris y sin «Aprobar»; y la revisión se vuelve a pedir también cuando cambian los pagos.
import { useCallback, useEffect, useRef, useState } from "react";
import { request } from "../../../common/request";
import { useUserStore } from "../../../store/user/UserStore";

export type ReceiptCheckStatus = "pending" | "ok" | "warning" | "fail" | "unreadable" | "error";

export interface ReceiptCheckView {
    id: number;
    payment_receipt_id: number;
    status: ReceiptCheckStatus;
    kind: string | null;
    kind_label: string | null;
    issues: { level: "fail" | "warning" | "info"; text: string; code?: string }[];
    error: string | null;
    summary: Record<string, string | number>;
    approved: boolean;
    approved_by: string | null;
    approved_at: string | null;
    review_note: string | null;
    /** .234: lleva más de 5 minutos «Revisando» (30 si ya está en la fila de «Revisar otra vez») */
    stuck?: boolean;
    /** .234: un «No cuadra» o una copia de otro pago: solo el Admin lo borra */
    admin_only_delete?: boolean;
    /** .234: por qué solo el Admin lo aprueba (la tasa rara del formulario o un pago a otra cuenta); null: también el Gerente y el Master */
    admin_only_approve?: string | null;
    /** 28/12/2026: en un pedido solo en efectivo, la foto es claramente de otra moneda: en rojo y se puede aprobar */
    wrong_currency?: boolean;
}

export const STATUS_META: Record<ReceiptCheckStatus, { label: string; short: string; color: "success" | "warning" | "error" | "info" | "default" }> = {
    pending: { label: "Revisando el comprobante…", short: "Revisando", color: "info" },
    ok: { label: "Verificado", short: "Verificado", color: "success" },
    warning: { label: "Verificado con dudas", short: "Revisar", color: "warning" },
    fail: { label: "No cuadra con el pago", short: "No cuadra", color: "error" },
    unreadable: { label: "No se lee bien", short: "No se lee", color: "warning" },
    error: { label: "No se pudo revisar", short: "Sin revisar", color: "default" },
};

/**
 * Una foto de billetes que está bien no dice "Verificado": la IA no cuenta los billetes, solo ve que son efectivo.
 * Si la única advertencia es que el cliente pagó más del 5 %, se llama como en el documento de Fran (§8).
 */
export const statusMeta = (check: ReceiptCheckView) => {
    if (check.wrong_currency) {
        return { ...STATUS_META.fail, label: "La foto es de otra moneda", short: "Otra moneda" };
    }
    if (check.kind === "efectivo" && check.status === "ok") {
        return { ...STATUS_META.ok, label: "Foto de billetes", short: "Billetes" };
    }
    if (check.status === "warning" && check.issues.length > 0 && check.issues.every((i) => i.code === "overpaid")) {
        return { ...STATUS_META.warning, label: "Validado con advertencia", short: "Con advertencia" };
    }
    return STATUS_META[check.status];
};

/** Quién aprueba: el Admin, el Gerente y el Master; .234: el pago con la tasa rara o a otra cuenta, solo el Admin. */
export const useCanApprove = () => {
    const role = useUserStore((s) => s.user.role?.description ?? "");
    return (check: Pick<ReceiptCheckView, "admin_only_approve">) =>
        check.admin_only_approve ? role === "Admin" : ["Admin", "Gerente", "Master"].includes(role);
};

/** .234: se puede aprobar un «No cuadra», «No se lee», «Revisar», «Sin revisar» o un «Revisando» atascado. */
export const approvable = (check: ReceiptCheckView) =>
    !check.approved && (!!check.wrong_currency || ["fail", "unreadable", "warning", "error"].includes(check.status) || (check.status === "pending" && !!check.stuck));

/**
 * .234: el texto del candado en lugar de la papelera (un «No cuadra» o una copia de otro pago, para quien no es Admin).
 * Revisión de la .234 (15/12/2026): al Gerente y al Master, que sí pueden aprobarlo ahí mismo, no se les dice «pide que lo
 * aprueben»; si ya está aprobado, nada que pedir.
 */
export const adminOnlyDeleteText = (check: ReceiptCheckView | undefined, canApproveHere: boolean, cashOnly = false) =>
    "Solo el Admin puede borrar este comprobante (no cuadra o es copia de otro pago)."
    // Efectivo sin validar (paso 1): en un pedido solo en efectivo no hay nada que aprobar ni que pedir
    + (check?.approved || cashOnly ? "" : canApproveHere ? " Si el pago está bien, apruébalo aquí («Aprobar», en su revisión)." : " Si el pago está bien, pide que lo aprueben.");

/**
 * .234: «Aprobar el pago» u otra aprobación cambió los comprobantes: los paneles abiertos se vuelven a pedir. Efectivo sin
 * validar (paso 1): también al guardar pagos, que pueden quitar aprobaciones y cambiar qué frena.
 */
const CHANGED = "receipt-checks:changed";
export const notifyReceiptChecksChanged = () => window.dispatchEvent(new Event(CHANGED));

/**
 * Efectivo sin validar (paso 1): la llave con la que el panel vuelve a pedir la revisión. Cambia con los comprobantes y,
 * desde ahora, también con los pagos (método y monto): qué frena y si el pedido es solo en efectivo salen de los pagos de
 * ahora, así que un cambio de pagos hecho por otra persona (al recargar el pedido) también pone al día la revisión. Y con la
 * agencia: los euros en efectivo solo quedan sin validar si el pedido lleva una (23/12/2026).
 */
export const receiptChecksKey = (receiptIds: (number | undefined)[], payments: { method?: string; amount?: number | string }[] | null | undefined, agencyId?: number | null) =>
    `${agencyId ?? ""}|${receiptIds.join(",")}|${(payments ?? []).map((p) => `${p.method}:${Number(p.amount)}`).join(",")}`;

const POLL_MS = 4000;
const MAX_POLLS = 30;
/** .234: después de los 2 minutos, si sigue «Revisando», cada 30 segundos hasta 10 minutos más (20 veces). */
const SLOW_POLL_MS = 30000;
const MAX_SLOW_POLLS = 20;

/**
 * Las revisiones de los comprobantes de la orden. Mientras alguna está "revisando", vuelve a preguntar cada
 * 4 segundos (hasta 2 minutos) y después cada 30 segundos (hasta 10 minutos más). Se vuelve a pedir cuando cambia la llave
 * (los comprobantes o los pagos: receiptChecksKey), cuando se aprueba algo en otra parte del pedido o cuando se guardan pagos.
 */
export const useReceiptChecks = (orderId: number | undefined, receiptKey: string, enabled: boolean) => {
    const [checks, setChecks] = useState<ReceiptCheckView[]>([]);
    const [block, setBlock] = useState<string | null>(null);
    const [mode, setMode] = useState<string>("off");
    // Efectivo sin validar (paso 1, regla 106 de secciones/dinero): el pedido es solo en dólares y/o bolívares en efectivo.
    // Lo dice el servidor (cash_only) con los pagos de ahora, cada vez que se pide; la pantalla nunca lo calcula ni lo
    // guarda: solo decide cómo se ve (la revisión en gris, sin «Aprobar»). Un servidor sin el campo deja todo como antes.
    const [cashOnly, setCashOnly] = useState(false);
    const polls = useRef(0);

    const load = useCallback(async () => {
        if (!orderId || !enabled) return;
        try {
            const { status, response } = await request(`/orders/${orderId}/receipt-checks`, "GET");
            if (status !== 200) return;
            const data = await response.json();
            setChecks(data.checks ?? []);
            setBlock(data.delivery_block ?? null);
            setMode(data.mode ?? "off");
            setCashOnly(data.cash_only === true);
        } catch {
            /* sin conexión: se mantiene lo último */
        }
    }, [orderId, enabled]);

    useEffect(() => {
        polls.current = 0;
        load();
    }, [load, receiptKey]);

    useEffect(() => {
        const again = () => { polls.current = 0; load(); };
        window.addEventListener(CHANGED, again);
        return () => window.removeEventListener(CHANGED, again);
    }, [load]);

    const pending = checks.some((c) => c.status === "pending");
    useEffect(() => {
        if (!pending || polls.current >= MAX_POLLS + MAX_SLOW_POLLS) return;
        const id = setTimeout(() => {
            polls.current += 1;
            load();
        }, polls.current < MAX_POLLS ? POLL_MS : SLOW_POLL_MS);
        return () => clearTimeout(id);
    }, [pending, checks, load]);

    const byReceipt = (receiptId?: number) => checks.find((c) => c.payment_receipt_id === receiptId);

    return { checks, block, mode, cashOnly, byReceipt, reload: load };
};
