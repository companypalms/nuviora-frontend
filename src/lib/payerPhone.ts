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
