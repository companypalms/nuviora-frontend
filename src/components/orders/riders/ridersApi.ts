// src/components/orders/riders/ridersApi.ts
// S6 «Mis motorizados» y S7 «Sin devolver, no sale» (dueño, 15/12/2026, con las recomendadas de las preguntas 13 y 14). Las
// reglas viven en el servidor (app/Services/Agencies/AgencyRiderList.php y RiderBrakes.php).
// Motorizado sin teléfono (dueño, 15/12/2026: «la agencia nada más debería colocar el nombre del motorizado… no es necesario el
// número de teléfono… No mandes nada de ningún acuerdo»): cada motorizado es solo su nombre, y el acuerdo de la S3 ya no sale.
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

/** Un motorizado del cuadro: de «Mis motorizados» (id), o un nombre que la agencia usó antes y todavía no está en su lista (id null). */
export type ListedRider = { id: number | null; name: string; brake: RiderBrake | null };

export type BrakeState = { on: boolean; scheduled: boolean; from: string | null; from_text: string | null; date_text: string | null };

export type RidersData = {
    agency_id: number | null;
    names: string[];
    current: string | null;
    current_id: number | null;
    riders: ListedRider[];
    /**
     * Revisión del cambio sin teléfono: el interruptor del dueño «Anotar los motorizados en «Mis motorizados»». true: el nombre
     * nuevo que escribe la agencia queda en su lista. Si no llega (servidor de antes), no se promete nada.
     */
    list_on?: boolean;
    brake: BrakeState;
};

/** Lo que contesta «Agregar»: already = ese nombre ya estaba en la lista y no se agregó a nadie. */
export type AddedRider = { rider: { id: number; name: string }; already?: boolean };

/** S7 para el dueño: un motorizado frenado (o que pide permiso). */
export type OwnerRider = {
    id: number; name: string; agency_id: number; agency: string; blocked: boolean;
    reasons: { kind: "late" | "sale" | "lost"; text: string; short: string }[];
    short: string | null; pass: { reason: string; at: string | null } | null; asked: RiderBrake["asked"];
};

/** Revisión de la S7: el interruptor de la lista (encendido, el motorizado nuevo que escribe la agencia queda en «Mis motorizados»). */
export type ListState = { on: boolean; since: string | null; quiet_until: string | null };

export type RidersOverview = {
    ready: boolean;
    list: ListState;
    brake: BrakeState;
    riders: OwnerRider[];
    dubious: { id: number; name: string; agency_id: number; agency: string; flag: string; at: string | null }[];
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
    add: (name: string) => call<AddedRider>("/custody/riders", "POST", { name }),
    edit: (id: number, name: string) => call<{ rider: { id: number; name: string } }>(`/custody/riders/${id}`, "PUT", { name }),
    remove: (id: number) => call<null>(`/custody/riders/${id}`, "DELETE"),
    /** S7: «Pedir permiso» para que el motorizado frenado salga hoy (le llega al dueño). */
    ask: (id: number, reason: string) => call<null>(`/custody/riders/${id}/ask`, "POST", { reason }),

    // El dueño
    overview: () => call<RidersOverview>("/custody/riders/overview", "GET"),
    brake: (on: boolean) => call<BrakeState>("/custody/riders/brake", "POST", { on }),
    /** Revisión de la S7: enciende o apaga la lista (apagada, la agencia saca el pedido solo con el nombre, sin guardarlo en su lista). */
    listSwitch: (on: boolean) => call<ListState>("/custody/riders/list", "POST", { on }),
    pass: (id: number, reason: string) => call<null>(`/custody/riders/${id}/pass`, "POST", { reason }),
    reviewed: (id: number) => call<null>(`/custody/riders/${id}/reviewed`, "POST"),
};
