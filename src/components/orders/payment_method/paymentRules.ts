// src/components/orders/payment_method/paymentRules.ts
// Efectivo sin validar, paso 1 (dueño, 17/12/2026): qué se le dice a quien toca «Guardar Pagos» si el servidor no los
// guarda (el candado del pedido, un rol que no puede o un pago que no pasa la validación).
import { ownMessage } from "../../../common/loadError";

/** El motivo de un «Guardar Pagos» que no se guardó: el del servidor si lo escribió en español; si no, uno claro según el código. */
export const savePaymentsError = (status: number, data: unknown): string =>
    ownMessage(data) ?? (
        status === 409 ? "La orden se está actualizando. Intenta de nuevo en unos segundos."
            : status === 403 ? "No tienes permiso para cambiar los pagos de este pedido."
                : status === 422 ? "Revisa los pagos: cada uno necesita un método de la lista y un monto entre 0,01 y 99.999."
                    : status === 401 ? "Tu sesión venció. Vuelve a entrar al sistema."
                        : `No se guardaron los pagos (error ${status}). Vuelve a intentar en un momento.`
    );
