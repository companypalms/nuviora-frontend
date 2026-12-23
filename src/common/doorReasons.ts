// src/common/doorReasons.ts
// panel-y-reportes-12 = negocio-5 (dueño, 14/12/2026; y la pregunta 59 de trabajo/PENDIENTES.md: «UNA lista que junte las
// dos»): por qué el cliente no recibió el pedido. La misma lista al marcar «Rechazado» y al cancelar un pedido que ya salió
// con el motorizado. Es la de App\Services\Orders\Rejections en el servidor: si se cambia aquí, se cambia allá. «Otro» pide
// escribir por qué (su clave no es «otro», que ya es de la lista de siempre al cancelar).
import { request } from "./request";
import type { RefundDebt } from "../components/orders/undeliveredRefund";

export type DoorReason = "sin_dinero" | "no_esperaba" | "no_estaba" | "otro_dia" | "no_pidio" | "dice_entregado" | "motorizado_no_llego" | "otro_puerta";

export const DOOR_OTHER: DoorReason = "otro_puerta";

export const DOOR_REASONS: { value: DoorReason; label: string }[] = [
    { value: "sin_dinero", label: "No tenía el dinero" },
    { value: "no_esperaba", label: "No era lo que esperaba" },
    { value: "no_estaba", label: "No contesta o no estaba" },
    { value: "otro_dia", label: "Lo quiere otro día" },
    { value: "no_pidio", label: "Dice que no pidió" },
    { value: "dice_entregado", label: "Dice que sí se lo entregaron" },
    { value: "motorizado_no_llego", label: "Dice que el motorizado no llegó" },
    { value: "otro_puerta", label: "Otro" },
];

export const isDoorReason = (value?: string | null): value is DoorReason => DOOR_REASONS.some((r) => r.value === value);

export const doorReasonLabel = (value?: string | null): string | null => DOOR_REASONS.find((r) => r.value === value)?.label ?? null;

/** Lo que dice el servidor antes de pedir el motivo: si ya salió (al cancelarlo, esta lista) y el motivo que eligió el Master. */
export type DoorInfo = { wentOut: boolean; suggested: DoorReason | null; suggestedNote: string | null;
    /** 23/12/2026: lo que ya pagó el cliente, para avisar que queda por devolver (null si no pagó o si no le toca verlo) */
    paid: RefundDebt | null };

/** GET /orders/{id}/door-reasons. Si falla, como si no hubiera salido (el servidor igual pide la lista correcta: 422 con door_reasons). */
export const loadDoorInfo = async (orderId: number | string): Promise<DoorInfo> => {
    try {
        const { status, response } = await request(`/orders/${orderId}/door-reasons`, "GET");
        if (status !== 200) throw new Error();
        const data = await response.json();
        return { wentOut: !!data.went_out, suggested: isDoorReason(data.suggested) ? data.suggested : null, suggestedNote: data.suggested_note ?? null,
            paid: data.client_paid ?? null };
    } catch {
        return { wentOut: false, suggested: null, suggestedNote: null, paid: null };
    }
};
