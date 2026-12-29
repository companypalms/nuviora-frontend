// src/components/orders/payment_method/prepaidToCash.ts
const CASH = ["DOLARES_EFECTIVO", "BOLIVARES_EFECTIVO", "EUROS_EFECTIVO"];

interface PrepaidOrder {
    courier_shipment?: boolean | number | null;
    is_return?: boolean | number | null;
    is_exchange?: boolean | number | null;
    prepaid?: { source?: string } | null;
}

/**
 * Dueño, 23/12/2026 («Sí, quítala»): el pedido del formulario, a domicilio y pagado por adelantado, que se pasa a efectivo pierde
 * «Ya pagó» y la agencia le cobra. Lo decide el servidor (DeliveryCase::syncFormPrepaid); aquí solo se sabe cuándo avisar antes.
 */
export const losesPrepaid = (order: PrepaidOrder | null | undefined, payments: { method: string }[]): boolean =>
    order?.prepaid?.source === "form" && !order.courier_shipment && !order.is_return && !order.is_exchange
    && payments.length > 0 && payments.every((p) => CASH.includes(p.method));

type LiveOrder = { prepaid_at?: string | null; payment_receipt_missing?: boolean; prepaid?: unknown; courier_shipment?: unknown } & Record<string, unknown>;

/**
 * El aviso en vivo trae `prepaid_at` pero no el recuadro (`prepaid`): la ventana abierta seguía diciendo «NO COBRAR» en un pedido
 * que ya se cobra. Aquí el recuadro sigue a la marca; al reabrir el pedido llega el recuadro completo.
 */
export function withPrepaidBox<T extends LiveOrder>(previous: LiveOrder | null | undefined, incoming: T): T {
    if (incoming.prepaid_at === undefined || incoming.prepaid !== undefined) return incoming;
    const missing = !!incoming.payment_receipt_missing; // 28/12/2026: «Falta el comprobante» también va en el recuadro
    if (!incoming.prepaid_at && !missing) return previous?.prepaid ? { ...incoming, prepaid: null } : incoming;
    const box = previous?.prepaid as { receipt_missing?: boolean } | null | undefined;
    if (box) return !!box.receipt_missing === missing ? incoming : { ...incoming, prepaid: { ...box, at: incoming.prepaid_at, receipt_missing: missing } };
    // En una encomienda la marca también la pone el cobro de la vendedora: no se dice «pago móvil»
    const seller = Number(incoming.courier_shipment ?? previous?.courier_shipment ?? 0) === 1;
    return { ...incoming, prepaid: { at: incoming.prepaid_at, state: seller ? "registered" : "validating", source: seller ? "seller" : "form", receipt_missing: missing } };
}

export const LOSES_PREPAID_ASK = "Este cliente ya pagó por adelantado. Si pasas el pedido a efectivo, se quita «Ya pagó» y la agencia le va a cobrar al entregar.\n\n"
    + "Hazlo solo si ese pago no llegó o ya se le devolvió. ¿Pasarlo a efectivo?";

export const LOSES_PREPAID_ASK_COURIER = "Los pagos de este pedido están en efectivo. Si ya no va por encomienda, se quita «Ya pagó» y la agencia le va a cobrar al cliente al entregar.\n\n¿Quitar la encomienda?";
