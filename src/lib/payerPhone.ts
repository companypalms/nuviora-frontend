/** El formulario en 2 pasos (2A): el teléfono desde donde el cliente hizo el pago móvil (order_payments.payer_phone). */

/** «+584247654321» → «0424-765-4321» (como se escribe en Venezuela). */
export function payerPhoneText(phone: string): string {
    const d = phone.replace(/\D+/g, "").slice(-10);
    return d.length === 10 ? `0${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : phone;
}

/** El primer teléfono de pago que traigan los pagos del pedido, o null. */
export function payerPhoneOf(payments: Array<{ payer_phone?: string | null }> | undefined | null): string | null {
    return payments?.find((p) => typeof p?.payer_phone === "string" && p.payer_phone !== "")?.payer_phone ?? null;
}

type WithPayments = { payments?: unknown } & Record<string, unknown>;

/**
 * El aviso en vivo (OrderUpdated) no trae el teléfono del pago (el canal lo escucha más de un rol): al mezclarlo con el pedido que
 * ya estaba en pantalla, cada pago conserva el teléfono que tenía (mismo id). Si no hay nada que conservar, devuelve `incoming` tal cual.
 */
export function keepPayerPhones<T extends WithPayments>(previous: WithPayments | null | undefined, incoming: T): T {
    const before = Array.isArray(previous?.payments) ? (previous.payments as Array<{ id?: unknown; payer_phone?: unknown }>) : [];
    if (!Array.isArray(incoming.payments) || before.length === 0) return incoming;
    const phones = new Map(before.filter((p) => typeof p?.payer_phone === "string" && p.payer_phone !== "").map((p) => [p.id, p.payer_phone]));
    if (phones.size === 0) return incoming;
    const payments = (incoming.payments as Array<Record<string, unknown>>).map((p) =>
        p && p.payer_phone === undefined && phones.has(p.id) ? { ...p, payer_phone: phones.get(p.id) } : p
    );
    return { ...incoming, payments };
}
