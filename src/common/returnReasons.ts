// src/common/returnReasons.ts
// .249 (dueño, 14/12/2026): por qué cambia o devuelve el cliente. La misma lista que App\Constants\ReturnReasons en el
// servidor: se elige al «Generar Cambio» (ExchangeDialog) y al «Registrar devolución» (RefundDialog), y «Pérdidas» la cuenta
// en «¿Por qué cambian o devuelven?». El servidor tiene además «sin_entregar» (pagó y no se entregó, 23/12/2026): no se elige aquí.
// Lo de antes no tiene motivo: «Sin motivo (de antes)».

export type ReturnReason = "talla" | "defecto" | "no_esperado" | "otro";

export const RETURN_REASONS: { value: ReturnReason; label: string }[] = [
    { value: "talla", label: "Talla" },
    { value: "defecto", label: "Defecto" },
    { value: "no_esperado", label: "No era lo que esperaba" },
    { value: "otro", label: "Otro" },
];

export const NO_REASON_LABEL = "Sin motivo (de antes)";

export const returnReasonLabel = (reason?: string | null): string | null =>
    RETURN_REASONS.find((r) => r.value === reason)?.label ?? null;

type ExchangeLine = { returned_size?: string | null; variant_title?: string | null; showable_name?: string | null; title?: string | null };

/**
 * En la orden de cambio: «Motivo: Talla · devuelve 2XL, se lleva L» (con varios productos, cada uno con su nombre). null en los
 * cambios de antes (sin motivo).
 */
export const exchangeSummary = (order: { exchange_reason?: string | null; exchange_reason_note?: string | null; products?: ExchangeLine[] }): string | null => {
    const label = returnReasonLabel(order.exchange_reason);
    if (!label) return null;
    const lines = (order.products ?? []).filter((p) => p.returned_size || p.variant_title);
    const sizes = lines
        .map((p) => `${lines.length > 1 ? `${p.showable_name || p.title || "Producto"}: ` : ""}devuelve ${p.returned_size ?? p.variant_title ?? "sin talla"}, se lleva ${p.variant_title ?? "sin talla"}`)
        .join("; ");
    const note = order.exchange_reason === "otro" && order.exchange_reason_note ? ` («${order.exchange_reason_note}»)` : "";

    return `Motivo: ${label}${note}${sizes ? ` · ${sizes}` : ""}`;
};
