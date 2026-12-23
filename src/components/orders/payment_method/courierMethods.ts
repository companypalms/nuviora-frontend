// src/components/orders/payment_method/courierMethods.ts
/**
 * Dueño, 23/12/2026: «Una encomienda no debería poder ser pagada en efectivo. Solamente se puede pagar con dinero digital».
 * La misma lista del servidor (DeliveryCase::COURIER_METHODS), que es el que manda. Zelle no está porque hoy no está activo.
 */
export const COURIER_METHODS = ["PAGOMOVIL", "TRANSFERENCIA_BANCARIA_BOLIVARES", "BINANCE", "ZINLI", "PAYPAL"];

export const COURIER_PAY_NOTE = "Una encomienda se paga antes de salir y solo con pago móvil, transferencia, Binance, Zinli o PayPal. No acepta efectivo ni Zelle.";

/** Las opciones de una fila: en una encomienda, solo las digitales; un método viejo que ya no vale se ve, apagado, para cambiarlo. */
export function methodOptions<T extends { value: string }>(options: T[], courier: boolean, current: string): (T & { disabled: boolean })[] {
    return options.map((o) => ({ ...o, disabled: courier && !COURIER_METHODS.includes(o.value) })).filter((o) => !o.disabled || o.value === current);
}

/** Si alguno de estos pagos no vale para una encomienda. */
export const badForCourier = (payments: { method: string }[] | null | undefined): boolean =>
    (payments ?? []).some((p) => p.method !== "" && !COURIER_METHODS.includes(p.method));
