// src/components/orders/payment_method/paymentRules.ts
// Efectivo sin validar, paso 1 (dueño, 17/12/2026): quién guarda los pagos de un pedido y qué se le dice a quien toca
// «Guardar Pagos» si el servidor no los guarda (el candado del pedido, un rol que no puede o un pago que no pasa la
// validación). La regla vive en secciones/dinero › regla 3; aquí solo se copia la lista del servidor para no mostrar un
// botón que siempre terminaría en «no».
import { ownMessage } from "../../../common/loadError";

/**
 * Pregunta 2 del dueño (17/12/2026, «Estoy de acuerdo con tu recomendación de la 2»): los únicos roles que guardan pagos,
 * los mismos que deja el servidor. Es una lista de los que sí pueden: un rol fuera de ella (la Agencia, el Repartidor o uno
 * raro) recibe 403. La cuenta «Atención automática» es del rol Vendedor.
 */
export const PAYMENT_EDITORS = ["Admin", "Gerente", "Master", "Vendedor"];

export const canSavePayments = (role: string | null | undefined) => PAYMENT_EDITORS.includes(role ?? "");

/** El motivo de un «Guardar Pagos» que no se guardó: el del servidor si lo escribió en español; si no, uno claro según el código. */
export const savePaymentsError = (status: number, data: unknown): string =>
    ownMessage(data) ?? (
        status === 409 ? "La orden se está actualizando. Intenta de nuevo en unos segundos."
            : status === 403 ? "No tienes permiso para cambiar los pagos de este pedido."
                : status === 422 ? "Revisa los pagos: cada uno necesita un método de la lista y un monto entre 0,01 y 99.999."
                    : status === 401 ? "Tu sesión venció. Vuelve a entrar al sistema."
                        : `No se guardaron los pagos (error ${status}). Vuelve a intentar en un momento.`
    );
