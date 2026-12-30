// src/components/orders/courier-trips/courierTrips.ts
// Los viajes de encomiendas (dueño, 30/12/2026: «necesito que todas las encomiendas se hagan en un único viaje… serían dos
// motorizados: uno que va a MRW y uno que va a Zoom»; FICHA-ENCOMIENDAS-DOS-VIAJES). Qué sale, cuándo y qué falta lo decide el
// servidor (Agencies\CourierTrips); aquí, cómo se pide y cómo se lee.
import { request } from "../../../common/request";
import { loadErrorMessage, readJson, UNREADABLE } from "../../../common/loadError";
import { askRiderName, type RiderChoice } from "../riderName";
import { askStreetHold, type StreetHoldAnswer, type StreetHoldPiece } from "../streetHold";
import { ORDER_STATUS } from "../../../constants/OrderStatus";
import { plural } from "../../ui/design";

export type TripPackage = { id: number; name: string };

export type CourierTripCard = {
    company: string;
    /** 0 = el viaje del día; 1, 2… = un viaje extra que permitió el Admin */
    extra: number;
    /** left: ya salió · open: puede salir · building: la lista se cierra a su hora · next: sale otro día */
    state: "left" | "open" | "building" | "next";
    packages: TripPackage[];
    /** Las que salen otro día, con cuál («mañana», «el lunes 04/01») */
    later: (TripPackage & { day: string })[];
    /** joins: lo que se quedó por un freno todavía puede sumarse, con el mismo motorizado */
    left: { at: string; rider: string | null; joins: boolean; orders: (TripPackage & { guide: boolean; status: string | null })[] } | null;
    can_allow: boolean;
    /** El link de la oficina a donde va el motorizado */
    dropoff: string | null;
};

export type AgencyTripsBoard = {
    agency_id: number;
    agency: string;
    time: string;
    cutoff: string;
    trips: CourierTripCard[];
    /** Las que no pueden salir todavía, y por qué */
    held: (TripPackage & { why: string })[];
};

/** Cuándo salen los viajes: «de lunes a viernes», 11:00 AM; la lista se cierra a las 10:00 AM. */
export type TripSchedule = { time: string; cutoff: string; days: string };

type StayedPackage = TripPackage & { why: string; hold?: { message: string; pieces?: StreetHoldPiece[]; not_back?: boolean } };

const list = async (res: Awaited<ReturnType<typeof request>>) => {
    if (!res.ok) return { error: await loadErrorMessage(res), status: res.status };
    const data = await readJson<{ agencies?: AgencyTripsBoard[] }>(res);
    return Array.isArray(data?.agencies) ? { agencies: data.agencies } : { error: UNREADABLE, status: res.status };
};

/** Los viajes de hoy. Un servidor sin actualizar (404) o con los viajes apagados: ninguno. */
export const loadTrips = async (signal?: AbortSignal): Promise<{ agencies: AgencyTripsBoard[] } | { error: string }> => {
    const res = await list(await request("/courier-trips", "GET", undefined, signal));
    return "error" in res && res.status === 404 ? { agencies: [] } : res;
};

/** Las horas que puso el dueño, para el aviso. null = no se supo (el aviso trae las de entrada). */
export const loadSchedule = async (): Promise<TripSchedule | null> => {
    const res = await request("/courier-trips", "GET").catch(() => null);
    const s = res?.ok ? (await readJson<{ schedule?: Partial<TripSchedule> }>(res))?.schedule : undefined;
    return s?.time && s.cutoff && s.days ? { time: s.time, cutoff: s.cutoff, days: s.days } : null;
};

export type Departure = { left: number; stayed: (TripPackage & { why: string })[]; message: string; agencies?: AgencyTripsBoard[] };

/**
 * «Sale el viaje»: elige el motorizado, manda todas las que tocan y, si alguna pieza salió antes y nadie la confirmó, pregunta por ella y
 * la suma. null = volvió sin elegir (no cambia nada).
 */
export const leaveTrip = async (trip: CourierTripCard): Promise<Departure | { error: string; agencies?: AgencyTripsBoard[] } | null> => {
    const first = trip.packages[0];
    const joining = !!trip.left; // van con el motorizado que ya salió: no se vuelve a preguntar
    const about = { company: trip.company, count: trip.packages.length };
    let rider: RiderChoice | null = null;
    if (!joining) {
        rider = await askRiderName({ orderId: first.id, status: ORDER_STATUS.EN_RUTA, trip: about });
        if (!rider) return null;
    }
    const answers: Record<number, StreetHoldAnswer> = {};
    const asked = new Set<number>();
    let done = 0;
    let last: { stayed: StayedPackage[]; message: string; agencies?: AgencyTripsBoard[] } | null = null;
    for (let tries = 0; tries < 5; tries++) {
        const res = await request("/courier-trips/leave", "POST", { company: trip.company, extra: trip.extra > 0, rider_name: rider?.name ?? null, rider_id: rider?.id ?? null, answers });
        if (!res.ok) {
            const data = res.status === 422 ? await res.response.clone().json().catch(() => null) : null;
            if (data?.rider_name_required) {
                rider = await askRiderName({ orderId: first.id, status: ORDER_STATUS.EN_RUTA, trip: about, current: rider?.name, currentId: rider?.id,
                    error: String(data.rider_blocked?.message ?? data.message ?? "Elige el motorizado que lleva el viaje.") });
                if (!rider) return last ? { left: done, ...last } : null;
                continue;
            }
            // Ya salieron las demás y lo que falló fue sumar la que faltaba: se dice lo que sí salió
            return last && done > 0 ? { left: done, ...last } : { error: data?.message ?? await loadErrorMessage(res) };
        }
        const data = await readJson<{ left?: string[]; stayed?: StayedPackage[]; message?: string; agencies?: AgencyTripsBoard[] }>(res);
        if (!data) return { error: UNREADABLE };
        done += data.left?.length ?? 0;
        last = { stayed: data.stayed ?? [], message: data.message ?? "Listo.", agencies: data.agencies };
        const holds = last.stayed.filter((s) => s.hold && !asked.has(s.id));
        let answered = false;
        for (const s of holds) {
            asked.add(s.id);
            const answer = await askStreetHold({ orderId: s.id, status: ORDER_STATUS.EN_RUTA, message: s.hold?.message ?? s.why, pieces: s.hold?.pieces ?? [], notBack: s.hold?.not_back !== false });
            if (answer) {
                answers[s.id] = answer;
                answered = true;
            }
        }
        if (!answered) break;
    }
    if (!last) return { error: UNREADABLE };
    return { left: done, stayed: last.stayed, agencies: last.agencies,
        message: done > 0 ? `Salió el viaje a ${trip.company} con ${plural(done, "encomienda", "encomiendas")}.` : last.message };
};

/** El Admin permite un viaje extra hoy (otra carrera). */
export const allowExtraTrip = async (agencyId: number, company: string): Promise<{ message: string; agencies?: AgencyTripsBoard[] } | { error: string }> => {
    const res = await request("/courier-trips/extra", "POST", { agency_id: agencyId, company });
    if (!res.ok) return { error: await loadErrorMessage(res) };
    const data = await readJson<{ message?: string; agencies?: AgencyTripsBoard[] }>(res);
    return { message: data?.message ?? "Listo.", agencies: data?.agencies };
};

const orders = (n: number) => plural(n, "encomienda", "encomiendas");

/** Las que ya salieron y siguen sin la foto de su guía (la que volvió como novedad no la tendrá). */
export const missingGuides = (trip: CourierTripCard) => (trip.left?.orders ?? []).filter((o) => !o.guide && o.status === ORDER_STATUS.EN_RUTA);

/** Lo que dice la tarjeta, en una o dos frases. */
export const tripText = (trip: CourierTripCard, cutoff: string): string => {
    const n = trip.packages.length;
    // con días distintos, no se nombra uno solo
    const days = new Set(trip.later.map((p) => p.day));
    const later = trip.later.length === 0 ? "" : `${orders(trip.later.length)} ${trip.later.length === 1 ? "sale" : "salen"} ${days.size === 1 ? [...days][0] : "en los próximos viajes"}.`;
    if (trip.state === "left" && trip.left) {
        return [`Salió a las ${trip.left.at}${trip.left.rider ? ` con ${trip.left.rider}` : ""}: ${orders(trip.left.orders.length)}.`,
            n > 0 && trip.left.joins ? `${n === 1 ? "Falta 1" : `Faltan ${n}`} por sumar.` : later].filter(Boolean).join(" ");
    }
    if (trip.state === "next") return later || "No hay encomiendas esperando.";
    const now = trip.state === "building" ? `${orders(n)} hasta ahora. La lista se cierra a las ${cutoff}.` : `${orders(n)} ${n === 1 ? "lista" : "listas"} para salir.`;
    return [now, later].filter(Boolean).join(" ");
};
