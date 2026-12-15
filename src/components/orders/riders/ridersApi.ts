// src/components/orders/riders/ridersApi.ts
// S6 «Mis motorizados» y S7 «Sin devolver, no sale» (dueño, 15/12/2026, con las recomendadas de las preguntas 13 y 14), y el
// acuerdo de la S3 visto por el dueño. Las reglas viven en el servidor (app/Services/Agencies/AgencyRiderList.php,
// RiderBrakes.php y AgencyAgreements.php). Los teléfonos solo los ven la agencia (los suyos) y el dueño.
import { request } from "../../../common/request";

/** S7: lo que frena (o frenará) a un motorizado, en palabras de la agencia. null: nada. */
export type RiderBrake = {
    blocked: boolean;
    /** «1 pieza sin devolver» */
    short: string | null;
    /** Lo que dice cuando frena: «Pedro tiene 1 pieza sin devolver desde el 12/12 (#55529). Hasta que vuelva, no puede llevar pedidos nuevos.» */
    message: string | null;
    /** Cómo se destraba */
    how: string | null;
    /** Con el freno todavía en su fecha: lo que pasará desde ese día */
    warning: string | null;
    /** El dueño lo dejó salir hoy (revisión de la S7: a la agencia le llega solo cuándo; el motivo es del dueño) */
    pass: { reason?: string; at: string | null } | null;
    /** Lo que pidió la agencia hoy */
    asked: { reason: string; at: string | null; answered: boolean } | null;
    can_ask: boolean;
};

/** Un motorizado del cuadro: de «Mis motorizados» (id) o un nombre de antes, sin teléfono (needs_phone). */
export type ListedRider = { id: number | null; name: string; phone: string | null; needs_phone: boolean; brake: RiderBrake | null };

export type BrakeState = { on: boolean; scheduled: boolean; from: string | null; from_text: string | null; date_text: string | null };

export type RidersData = {
    agency_id: number | null;
    names: string[];
    current: string | null;
    current_id: number | null;
    riders: ListedRider[];
    /** S6: la agencia no saca un pedido con un motorizado sin teléfono */
    phone_required: boolean;
    brake: BrakeState;
};

/** S7 para el dueño: un motorizado frenado (o que pide permiso). */
export type OwnerRider = {
    id: number; name: string; phone: string; agency_id: number; agency: string; blocked: boolean;
    reasons: { kind: "late" | "sale" | "lost"; text: string; short: string }[];
    short: string | null; pass: { reason: string; at: string | null } | null; asked: RiderBrake["asked"];
};

/** Revisión de la S7: el interruptor «Pedir el motorizado» (la lista con teléfono). */
export type ListState = { on: boolean; since: string | null; quiet_until: string | null };

/** S3: la constancia del acuerdo de una agencia. */
export type AgreementState = {
    answer: "accept" | "talk" | "phone" | null; label: string; name: string | null; note: string | null; at: string | null; at_text: string | null; talk_until: string | null;
};

export type RidersOverview = {
    ready: boolean;
    list: ListState;
    brake: BrakeState;
    riders: OwnerRider[];
    dubious: { id: number; name: string; phone: string; agency_id: number; agency: string; flag: string; at: string | null }[];
    agreements: ({ agency_id: number; agency: string } & AgreementState)[];
};

/** S3: el texto del acuerdo, como lo manda el servidor (el mismo que queda guardado al aceptarlo). */
export type AgreementText = {
    version: string; eyebrow: string; title: string; intro: string; rules: { title: string; text: string }[]; footnote: string;
    state: AgreementState; pending: boolean;
};

type Result<T> = { ok: boolean; status: number; data?: T; message?: string };

const call = async <T,>(url: string, method: "GET" | "POST" | "PUT" | "DELETE", body?: unknown): Promise<Result<T>> => {
    const { status, response } = await request(url, method, body);
    const json = await response.json?.().catch(() => ({})) ?? {};
    const ok = status >= 200 && status < 300;

    return { ok, status, data: json.data, message: json.message ?? (ok ? undefined : "No se pudo guardar. Revisa tu conexión e inténtalo otra vez.") };
};

export const ridersApi = {
    /** El cuadro «¿Qué motorizado lo lleva?» (con ?order_id=, el que ya tiene si está en «Asignado a repartidor»). */
    list: (orderId?: number | string) => call<RidersData>(`/custody/riders${orderId ? `?order_id=${orderId}` : ""}`, "GET"),
    add: (name: string, phone: string) => call<{ rider: ListedRider }>("/custody/riders", "POST", { name, phone }),
    edit: (id: number, name: string, phone: string) => call<{ rider: ListedRider }>(`/custody/riders/${id}`, "PUT", { name, phone }),
    remove: (id: number) => call<null>(`/custody/riders/${id}`, "DELETE"),
    /** S7: «Pedir permiso» para que el motorizado frenado salga hoy (le llega al dueño). */
    ask: (id: number, reason: string) => call<null>(`/custody/riders/${id}/ask`, "POST", { reason }),

    // El dueño
    overview: () => call<RidersOverview>("/custody/riders/overview", "GET"),
    brake: (on: boolean) => call<BrakeState>("/custody/riders/brake", "POST", { on }),
    /** Revisión de la S7: enciende o apaga la lista con teléfono (apagada, la agencia saca el pedido solo con el nombre). */
    listSwitch: (on: boolean) => call<ListState>("/custody/riders/list", "POST", { on }),
    pass: (id: number, reason: string) => call<null>(`/custody/riders/${id}/pass`, "POST", { reason }),
    reviewed: (id: number) => call<null>(`/custody/riders/${id}/reviewed`, "POST"),
    agreementByPhone: (agencyId: number, note: string) => call<AgreementState>(`/custody/agreements/${agencyId}/phone`, "POST", { note }),

    // S3, la agencia
    agreement: () => call<AgreementText>("/announcements/agreement", "GET"),
    answerAgreement: (answer: "accept" | "talk", name?: string) => call<AgreementState>("/announcements/agreement", "POST", { answer, name }),
};

/**
 * El teléfono: de 10 a 15 dígitos (el servidor lo escribe siempre igual: «0414-1234567»). Revisión de la S7: el servidor revisa
 * además que sea de una operadora de Venezuela (o de otro país con su + y su código) y lo dice con su mensaje.
 */
export const phoneProblem = (raw: string): string | null => {
    const digits = raw.replace(/\D+/g, "");
    return digits.length < 10 || digits.length > 15 ? "Escribe el teléfono del motorizado con su código, por ejemplo 0414-1234567 (si es de otro país, con su + y su código)." : null;
};
