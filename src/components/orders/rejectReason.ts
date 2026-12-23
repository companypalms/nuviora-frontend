// src/components/orders/rejectReason.ts
// panel-y-reportes-12 = negocio-5 (dueño, 14/12/2026): al pasar un pedido a «Rechazado», desde cualquier pantalla, se elige por
// qué no lo recibió (la lista de la puerta, common/doorReasons.ts; con «Otro», la nota). sendOrderStatus (common/orderStatus.ts)
// llama a askRejectReason antes de mandar el cambio; la ventana es RejectReasonPrompt, montada una vez en App. Si el Master ya
// eligió uno en su solicitud, sale marcado.
import { create } from "zustand";
import type { DoorReason } from "../../common/doorReasons";
import type { RefundDebt } from "./undeliveredRefund";

export type RejectAnswer = { reason: DoorReason; note: string };

type PromptState = {
    open: boolean;
    suggested: DoorReason | null;
    suggestedNote: string | null;
    /** lo que dijo el servidor si no aceptó el anterior (por ejemplo, «Otro» sin nota) */
    error: string | null;
    /** 23/12/2026: el cliente ya pagó: queda por devolver */
    paid: RefundDebt | null;
    resolve: ((answer: RejectAnswer | null) => void) | null;
};

export const useRejectReasonPrompt = create<PromptState>(() => ({ open: false, suggested: null, suggestedNote: null, error: null, paid: null, resolve: null }));

/** Abre la ventana y espera: el motivo y la nota, o null si la persona vuelve sin marcarlo (no cambia nada). */
export const askRejectReason = (opts: { suggested?: DoorReason | null; suggestedNote?: string | null; error?: string | null; paid?: RefundDebt | null } = {}): Promise<RejectAnswer | null> => {
    if (useRejectReasonPrompt.getState().open) return Promise.resolve(null);
    return new Promise((resolve) => useRejectReasonPrompt.setState({
        open: true, suggested: opts.suggested ?? null, suggestedNote: opts.suggestedNote ?? null, error: opts.error ?? null, paid: opts.paid ?? null, resolve,
    }));
};
