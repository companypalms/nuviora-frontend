import { request } from "./request";
import { askCancelReason } from "../components/orders/cancelReason";
import { RIDER_STATUSES, askRiderName, putRiderChoice } from "../components/orders/riderName";
import { askStreetHold, type StreetHoldPiece } from "../components/orders/streetHold";
import { useUserStore } from "../store/user/UserStore";

/**
 * Un doble toque en "Confirmar entrega" o "En ruta" mandaba dos cambios de estado iguales en el mismo segundo, y cada
 * uno abría su carrera de agencia (14/10/2026). Mientras el cambio de una orden va en camino, otro de esa misma orden
 * no sale: devuelve null y quien llamó no hace nada. El servidor también lo frena (OrderController::updateStatus).
 */
const inFlight = new Set<string>();

/** .224: la agencia dice qué motorizado lleva el pedido al pasarlo a «Asignado a repartidor» o «En ruta». */
const needsRider = (body: URLSearchParams) =>
    useUserStore.getState().user?.role?.description === "Agencia"
    && RIDER_STATUSES.includes(body.get("status") ?? "")
    && !(body.get("rider_name") ?? "").trim();

/**
 * .224: el servidor pidió el motorizado (422 con rider_name_required): su mensaje, o null si fue otro error. S6: también si pide
 * su teléfono (rider_phone_required); S7: si el elegido no puede llevar pedidos nuevos (rider_blocked), el cuadro lo dice.
 */
const riderRefused = async (res: Awaited<ReturnType<typeof request>>) => {
    if (res.status !== 422) return null;
    const data = await res.response.clone().json().catch(() => null);
    return data?.rider_name_required
        ? { message: String(data.rider_blocked?.message ?? data.message ?? "Elige el motorizado que lleva el pedido."), phone: !!data.rider_phone_required }
        : null;
};

/**
 * S1: el servidor pide confirmar las piezas antes de volver a salir (422 con street_hold_required): su pregunta y las piezas,
 * o null si fue otro error.
 */
const holdAsked = async (res: Awaited<ReturnType<typeof request>>): Promise<{ message: string; pieces: StreetHoldPiece[]; delivering: boolean; notBack: boolean } | null> => {
    if (res.status !== 422) return null;
    const data = await res.response.clone().json().catch(() => null);
    // Revisión de la S1: también antes de «Entregado» (delivering) y sin otra pieza en el estante (not_back: false)
    return data?.street_hold_required
        ? { message: String(data.message ?? "Antes de salir: ¿está aquí la pieza?"), pieces: Array.isArray(data.pieces) ? data.pieces : [],
            delivering: !!data.delivering, notBack: data.not_back !== false }
        : null;
};

export const sendOrderStatus = async (orderId: number | string, body: URLSearchParams) => {
    const key = String(orderId);
    if (inFlight.has(key)) return null;

    // Dueño (2026-10-29): para cancelar, desde cualquier pantalla, hay que escribir el motivo. Si se cierra sin
    // escribirlo, no cambia nada (null, como el doble toque).
    if (body.get("status") === "Cancelado" && (!body.get("cancel_reason") || !body.get("cancel_category"))) {
        const answer = await askCancelReason();
        if (!answer) return null;
        body.set("cancel_reason", answer.reason);
        body.set("cancel_category", answer.category);
        if (inFlight.has(key)) return null;
    }

    // .224 (dueño, 14/12/2026, el motorizado obligatorio para la agencia): desde cualquier pantalla, la agencia elige qué
    // motorizado lo lleva. Si vuelve sin elegir, no cambia nada (null, como el doble toque).
    if (needsRider(body)) {
        const choice = await askRiderName({ orderId, status: body.get("status") ?? "" });
        if (!choice) return null;
        putRiderChoice(body, choice); // S6: uno de «Mis motorizados», o uno nuevo con su teléfono
        if (inFlight.has(key)) return null;
    }

    inFlight.add(key);
    try {
        let res = await request(`/orders/${orderId}/status`, "PUT", body);
        // .224: si el servidor igual lo pide (o el nombre es muy largo), se pregunta otra vez con su mensaje
        // S1: y si el pedido volvió de la calle sin que nadie confirmara su pieza, antes de salir otra vez se pregunta si está
        for (let tries = 0; tries < 4; tries++) {
            const refused = await riderRefused(res);
            if (refused) {
                const choice = await askRiderName({ orderId, status: body.get("status") ?? "", current: body.get("rider_name"),
                    currentId: Number(body.get("rider_id")) || null, error: refused.message, phoneRequired: refused.phone });
                if (!choice) return null;
                putRiderChoice(body, choice);
            } else {
                const hold = await holdAsked(res);
                if (!hold || body.get("street_hold_answer")) break;
                const answer = await askStreetHold({ orderId, status: body.get("status") ?? "", ...hold });
                if (!answer) return null;
                body.set("street_hold_answer", answer);
            }
            res = await request(`/orders/${orderId}/status`, "PUT", body);
        }
        return res;
    } finally {
        inFlight.delete(key);
    }
};
