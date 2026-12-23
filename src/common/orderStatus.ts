import { request } from "./request";
import { askCancelReason } from "../components/orders/cancelReason";
import { askRejectReason } from "../components/orders/rejectReason";
import { isDoorReason, loadDoorInfo } from "./doorReasons";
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
 * .224: el servidor pidió el motorizado (422 con rider_name_required): su mensaje, o null si fue otro error. S7: si el elegido no
 * puede llevar pedidos nuevos (rider_blocked), el cuadro lo dice.
 */
const riderRefused = async (res: Awaited<ReturnType<typeof request>>) => {
    if (res.status !== 422) return null;
    const data = await res.response.clone().json().catch(() => null);
    return data?.rider_name_required
        ? { message: String(data.rider_blocked?.message ?? data.message ?? "Elige el motorizado que lleva el pedido.") }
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

/**
 * panel-y-reportes-12: el servidor no aceptó el motivo (422 con cancel_reason_required o reject_reason_required): qué volver a
 * pedir, con su mensaje y, al cancelar, con qué lista (door_reasons). null si fue otro error.
 */
const reasonRefused = async (res: Awaited<ReturnType<typeof request>>) => {
    if (res.status !== 422) return null;
    const data = await res.response.clone().json().catch(() => null);
    if (data?.reject_reason_required) {
        return { kind: "reject" as const, message: String(data.message ?? ""), suggested: isDoorReason(data.suggested) ? data.suggested : null };
    }
    return data?.cancel_reason_required ? { kind: "cancel" as const, message: String(data.message ?? ""), door: !!data.door_reasons } : null;
};

export const sendOrderStatus = async (orderId: number | string, body: URLSearchParams) => {
    const key = String(orderId);
    if (inFlight.has(key)) return null;

    // Dueño (2026-10-29): para cancelar, desde cualquier pantalla, hay que escribir el motivo. Si se cierra sin
    // escribirlo, no cambia nada (null, como el doble toque). panel-y-reportes-12 (dueño, 14/12/2026): «Rechazado» también
    // pide por qué no lo recibió; y si el pedido ya salió con el motorizado, al cancelarlo la lista es la de la puerta (la
    // misma). Primero se pregunta al servidor si salió y si el Master ya eligió un motivo (GET /orders/{id}/door-reasons).
    const cancelling = body.get("status") === "Cancelado" && (!body.get("cancel_reason") || !body.get("cancel_category"));
    const rejecting = body.get("status") === "Rechazado" && !body.get("reject_reason");
    let paid: Awaited<ReturnType<typeof loadDoorInfo>>["paid"] = null; // 23/12/2026: el aviso «ya pagó, queda por devolver»
    if (cancelling || rejecting) {
        const info = await loadDoorInfo(orderId);
        paid = info.paid;
        if (cancelling) {
            const answer = await askCancelReason({ door: info.wentOut, paid });
            if (!answer) return null;
            body.set("cancel_reason", answer.reason);
            body.set("cancel_category", answer.category);
        } else {
            const answer = await askRejectReason({ suggested: info.suggested, suggestedNote: info.suggestedNote, paid });
            if (!answer) return null;
            body.set("reject_reason", answer.reason);
            body.set("reject_note", answer.note);
        }
        if (inFlight.has(key)) return null;
    }

    // .224 (dueño, 14/12/2026, el motorizado obligatorio para la agencia): desde cualquier pantalla, la agencia elige qué
    // motorizado lo lleva. Si vuelve sin elegir, no cambia nada (null, como el doble toque).
    if (needsRider(body)) {
        const choice = await askRiderName({ orderId, status: body.get("status") ?? "" });
        if (!choice) return null;
        putRiderChoice(body, choice); // S6: uno de «Mis motorizados», o uno nuevo con su nombre
        if (inFlight.has(key)) return null;
    }

    inFlight.add(key);
    try {
        let res = await request(`/orders/${orderId}/status`, "PUT", body);
        // .224: si el servidor igual lo pide (o el nombre es muy largo), se pregunta otra vez con su mensaje
        // S1: y si el pedido volvió de la calle sin que nadie confirmara su pieza, antes de salir otra vez se pregunta si está
        for (let tries = 0; tries < 4; tries++) {
            const refused = await riderRefused(res);
            const reason = refused ? null : await reasonRefused(res);
            if (refused) {
                const choice = await askRiderName({ orderId, status: body.get("status") ?? "", current: body.get("rider_name"),
                    currentId: Number(body.get("rider_id")) || null, error: refused.message });
                if (!choice) return null;
                putRiderChoice(body, choice);
            } else if (reason?.kind === "cancel") {
                // panel-y-reportes-12: el servidor pidió la otra lista (el pedido salió o no) o el motivo no le sirvió
                const answer = await askCancelReason({ door: reason.door, error: reason.message, paid });
                if (!answer) return null;
                body.set("cancel_reason", answer.reason);
                body.set("cancel_category", answer.category);
            } else if (reason?.kind === "reject") {
                const answer = await askRejectReason({ suggested: reason.suggested, error: reason.message, paid });
                if (!answer) return null;
                body.set("reject_reason", answer.reason);
                body.set("reject_note", answer.note);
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
