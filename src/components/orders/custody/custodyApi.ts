// src/components/orders/custody/custodyApi.ts
// .202 Por devolver (dueño, 05/12/2026: "todo motorizado que salga con una orden tiene que regresar a la agencia con los
// productos que están en esa orden si no entregó"): lo que la agencia tiene que recibir de vuelta (la columna del Kanban y
// la ventana del día siguiente) y la pantalla «Piezas en la calle» del dueño. Las reglas, en el servidor
// (app/Services/Inventory/CustodyCases.php).
import { request } from "../../../common/request";
import type { AlarmsState } from "../../inventory/counts/countsApi";

export type CustodyPiece = {
    id: number;
    /** S1: street_hold = «Por confirmar» (volvió de la calle como novedad o reprogramado; la pieza sigue apartada para su pedido) */
    kind: "return" | "exchange" | "street_hold" | "transfer_short" | "transfer_over" | "purchase_short" | "purchase_diff" | "count_short" | "pickup_short" | "bad_piece";
    /** .298: el chofer que la llevaba (null: no iba con chofer) */
    driver?: string | null;
    /** Revisión en pantalla (16/12/2026): la pieza de un cambio por talla está buena y vuelve a la venta (un servidor de antes no la manda) */
    restocks?: boolean;
    order_id: number;
    order: string;
    client: string;
    agency_id: number;
    agency: string;
    /** .224: el motorizado que tenía la pieza cuando se abrió el caso (null: «Sin motorizado anotado») */
    rider?: string | null;
    product: string;
    size: string | null;
    remaining: number;
    quantity: number;
    status: string;
    why: string;
    left: string | null;
    deadline: string | null;
    deadline_at: string | null;
    overdue: boolean;
    no_reason: string | null;
    no_reason_label: string | null;
    no_note: string | null;
    reminders: number;
    decision: string | null;
    value: number;
    confirmed: string | null;
    can_undo: boolean;
    // .204: lo que el dueño puede decidir de esta pieza, y la talla cambiada con la que se corrige
    decisions: { key: string; label: string }[];
    transfer_id: number | null;
    purchase_id: number | null;
    swap_with: { id: number; size: string; quantity: number } | null;
    sale_value: number; // .206: lo que se le descuenta a la agencia, al precio de venta
    /**
     * Revisión de la .224: lo que el motorizado todavía debe de un pedido que volvió a salir con esta pieza sin que la agencia
     * la confirmara (null: nada). En «Piezas en la calle» esas piezas llegan con status «owed» (la agencia no la ha
     * confirmado) u «owed_missing» (además falta una pieza) y una sola decisión, «Ya la trajo».
     */
    owed?: OwedInfo | null;
    /** 26/12/2026: se contesta en «¿Se lo entregaron al cliente?» (ReadyGate), no con «Llegó» */
    ask_delivered?: boolean;
    /** S1: la novedad se marcó sin salir a la calle: se puede cerrar con «Nunca salió: está en el estante» (revisión: solo en plazo) */
    never_left?: boolean;
    /** Revisión de la S1: quién la confirmó y a cuánto de abrirse la tarjeta («3 min», «2 h 10 min») */
    confirmed_by?: string | null;
    confirmed_after?: string | null;
    /** Revisión de la S1: cuándo volvió (se abrió la tarjeta) y si la novedad se marcó sin la salida */
    opened?: string | null;
    skipped?: boolean;
    /**
     * P1S2 (S2): lo decide el dueño (la agencia dijo que se perdió en la calle, o llegó dañada): en «Por recibir» va en gris,
     * sin botones. damaged: llegó dañada; photo: tiene foto (la ve solo el dueño); photo_fresh: la agencia la acaba de subir
     * (sirve para confirmar).
     */
    owner_decides?: boolean;
    damaged?: boolean;
    photo?: boolean;
    photo_fresh?: boolean;
    /** Revisión de la P1S2 (trampa 5, solo el dueño): la misma foto ya se usó en una pieza de otro pedido */
    photo_repeated?: boolean;
    /** La mercancía mala (24/12/2026): las malas las revisa y se las lleva el chofer (el dueño ya dijo a dónde); y si esta espera por él */
    for_driver?: boolean;
    waiting_driver?: boolean;
    /** Lo que dijo el chofer de esta pieza (solo el dueño): está buena, o la agencia no se la dio */
    driver_check?: { said: "bad" | "good" | "missing" | null; photo: boolean; piece: number; why?: string | null; answer?: "yes" | "no" | null; agency_why?: string | null } | null;
    /** P1S2 (P1): la «Falta» que el dueño dejó en «Esperar»: hasta cuándo («mañana 4:10 p. m.») */
    wait_until?: string | null;
};

/** S1: la pieza «Por confirmar» (sigue apartada para su pedido: «Llegó» no la mueve). */
export const HOLD = "street_hold";

/** Revisión de la .224: la marca de lo que el motorizado todavía debe, en palabras (CustodyCases::owedInfo). */
export type OwedInfo = {
    state: "open" | "missing" | "closed";
    qty: number;
    since: string | null;
    note: string | null;
    other_rider: string | null;
    closed_how: "brought" | "same_rider" | "owner" | "merged" | "found" | "lost" | "charged" | null;
    text: string | null;
    /** P1S2 (P1, solo el dueño): cuántas se apartaron del estante por la «Falta» (en revisión, no se venden) */
    held?: number;
};

/** .206: el justificante de un faltante. */
export type Statement = {
    case_id: number; agency: string; piece: string; why: string; missing: number; price: number; value: number; status: string; decision: string | null;
    rider?: string | null; // .224: lo tenía el motorizado
} & (
    | { kind: "count"; balance: { qty: number; text: string }; lines: { at: string; qty: number; text: string }[]; expected: number; counted: number; counted_text: string; explanation?: string }
    | { kind: "history"; history: { when: string; text: string }[] }
);

/** .206: un descuento a la agencia por un faltante. */
export type AgencyChargeRow = { id: number; case_id: number | null; description: string; quantity: number; amount: number; status: string; status_label: string; closure_id: number | null; created: string;
    /** CLIENTE (S5): un faltante o una venta no reportada (charge), lo retenido (hold) o lo devuelto de lo retenido (release, monto negativo) */
    kind?: "charge" | "hold" | "release"; sale?: boolean; releasable?: boolean };

/** .298: lo que el chofer dice que se llevó de la bodega de la agencia */
export type PickupQuestion = { id: number; when: string; items: { item: string; product: string; size: string | null; image: string | null; quantity: number }[] };

/** Una pieza mala que el chofer dice que está buena, o que no se la dieron: contesta la agencia (24/12/2026). */
export type BadQuestion = {
    id: number; product: string; size: string | null; image: string | null; said: "good" | "missing"; why: string | null;
    agency_photo: boolean; driver_photo: boolean; when: string;
};

/** .204: lo que viene hacia la agencia y espera que lo cuente (sin cantidades: los campos van vacíos). */
export type Receipt = {
    type: "transfer" | "purchase";
    id: number;
    label: string;
    /** .266: para la agencia llega siempre «Nuviora» (nunca otra agencia ni el proveedor); el panel ya no lo pinta. */
    from: string;
    since: string;
    since_at: string | null;
    products: { product_id: number; product: string; sizes: { variant_id: number | null; size: string | null }[] }[];
    /** S10: el compromiso que la agencia lee y acepta al firmar (Receipts::PLEDGE) */
    pledge?: string;
};

/** S10: lo que espera el conteo de la agencia, como lo lee la barra («Mercancía por contar», sin cantidades). */
export type RiderBarReceipt = { type: Receipt["type"]; id: number; label: string; from: string; since: string; since_at: string | null };

/**
 * S10, la pregunta de un número: «¿Cuántas Wake Easy tienes ahora en el estante?», sin el número del sistema
 * (Inventory\ShelfChecks::present).
 */
export type ShelfCheck = { id: number; product: string; size: string | null; question: string; help: string };

/**
 * S10: el interruptor de la recepción a ciegas de una agencia (since: desde cuándo, «Y-m-d H:i:s»). Revisión de la S10: changed
 * (si de verdad cambió) y notified (si el aviso le llegó a la agencia).
 */
export type ReceiptsSwitch = { agency_id: number; on: boolean; switch: boolean; since: string | null; by_punto_cero: boolean; changed?: boolean; notified?: boolean };

export type CustodyCard = {
    /**
     * S1: «street_hold» si es una tarjeta «Por confirmar»; «return» si es lo de siempre. P1S2 (S2): «owner» si lo decide el
     * dueño (se perdió en la calle o llegó dañada): gris, sin plazo ni botones.
     */
    kind?: "street_hold" | "return" | "owner";
    order_id: number;
    order: string;
    client: string;
    why: string;
    left: string | null;
    deadline: string | null;
    deadline_at: string | null;
    overdue: boolean;
    status: string;
    pieces: CustodyPiece[];
};

export type StreetOrder = {
    order_id: number;
    order: string;
    agency: string;
    rider?: string | null; // .224
    status: string;
    pieces: number;
    products: string;
    since: string;
    since_at: string;
    after_close: boolean;
};

export type MorningStreet = { id: number; name: string; status: string; agency: string; since: string; product: string; rider?: string | null };

/** .224: lo que dice la barra cuando no hay nombre (el mismo texto del servidor, AgencyRiders::NONE). */
export type Condition = "good" | "bad";
/** La foto la pide la mala y también la pieza que se retiró en un cambio, aunque llegue buena. */
export const needsPhoto = (p: Pick<CustodyPiece, "kind">, condition: Condition | undefined) => condition === "bad" || (!!condition && p.kind === "exchange");
export const NO_RIDER = "Sin motorizado anotado";

/** .224: una pieza que el motorizado no ha devuelto, como la lee la barra de la agencia (sin montos). */
export type RiderBarItem = {
    case_id: number;
    kind: string;
    order_id: number;
    order: string;
    product: string;
    size: string | null;
    quantity: number;
    why: string;
    status: string;
    overdue: boolean;
    signal: "red" | "amber";
    signal_label: string;
    deadline: string | null;
    deadline_at: string | null;
    /** cuando se abrió el caso: desde ahí cuenta «hace 3 h 20 min» */
    since_at: string;
    elapsed: string;
    left_at: string | null;
    /** false: no tiene tarjeta en «Por recibir» (la agencia dijo que se perdió en la calle: lo decide el dueño) */
    in_column: boolean;
    note: string | null;
    /**
     * Revisión de la .224: true si el pedido volvió a salir con esta pieza sin que la agencia la confirmara (status «owed», o
     * «owed_missing» si además falta). No está en «Por recibir»: se confirma en la barra («Sí, ya la trajo»).
     */
    owed?: boolean;
    /** «La pieza de #1240 la tiene Pedro: ¿ya te la trajo?» (solo con owed) */
    question?: string | null;
    /** S1: «Por confirmar»: el pedido volvió de la calle y la sigue apartando (se confirma en «Por recibir») */
    to_confirm?: boolean;
};

/**
 * to_confirm (S1): de sus piezas, cuántas están «Por confirmar». Arreglo de la .232 (.237): rider es el nombre de HOY de su fila de
 * «Mis motorizados» («Pedro G.» aunque salió como «Pedro») y rider_id, esa fila (null: un nombre suelto o sin motorizado; el
 * servidor de antes no lo manda).
 */
export type RiderBarGroup = { rider: string | null; rider_id?: number | null; label: string; pieces: number; to_confirm?: number; overdue_pieces: number; overdue: boolean; items: RiderBarItem[] };

/** .224: un pedido que sigue con el motorizado después del cierre de la agencia (la regla 60, también con Novedades). */
export type RiderBarStreet = {
    order_id: number;
    order: string;
    rider: string | null;
    rider_label: string;
    status: string;
    since_at: string;
    since: string;
    label: string;
    left_at: string | null;
    products: string;
};

/** .224: GET /custody/rider-bar, la barra fija de la agencia. */
export type RiderBar = {
    agency_id: number | null;
    switch_on: boolean;
    owed: { pieces: number; to_confirm?: number; overdue_pieces: number; summary: string; riders: RiderBarGroup[] };
    street: { count: number; orders: RiderBarStreet[] };
    /** S10: lo que le llegó y espera que lo cuente (opcional: un servidor de antes no lo manda) */
    receipts?: { count: number; items: RiderBarReceipt[] };
    /** S10: la pregunta de un número que todavía no respondió */
    shelf_check?: ShelfCheck | null;
    checked_at: string;
};

/**
 * .224: «hace menos de 1 min», «hace 25 min», «hace 3 h 20 min», «hace 2 días 3 h» (lo mismo que el servidor,
 * RiderDebts::elapsed), contado en vivo desde «since» (ISO con su zona).
 */
export const elapsedSince = (since: string | null | undefined, now = Date.now()): string | null => {
    if (!since) return null;
    const at = new Date(since).getTime();
    if (Number.isNaN(at)) return null;
    const min = Math.max(0, Math.floor((now - at) / 60_000));
    if (min < 1) return "hace menos de 1 min";
    if (min < 60) return `hace ${min} min`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (h < 24) return `hace ${h} h${m ? ` ${m} min` : ""}`;
    const d = Math.floor(h / 24);
    const rest = h % 24;
    return `hace ${d} ${d === 1 ? "día" : "días"}${rest ? ` ${rest} h` : ""}`;
};

export type Overview = {
    scoreboard: { street: number; to_return: number; overdue: number; to_decide_value: number; to_decide: number };
    street: StreetOrder[];
    open: CustodyPiece[];
    to_decide: CustodyPiece[];
    history: CustodyPiece[];
    agencies: { id: number; name: string }[];
    switch?: ReturnsSwitch;
    alarms?: AlarmsState | null; // S8: las alarmas de robo (null si no se pudieron leer)
};

/** .218: el interruptor de «Por devolver» sin el punto cero (since: cuándo lo encendió el dueño) */
export type ReturnsSwitch = { on: boolean; switch: boolean; since: string | null; by_punto_cero: boolean };

/** Lo que dispara el Kanban para que la columna se ponga al día (un pedido de la agencia cambió). */
export const CUSTODY_EVENT = "nuviora:custody";

/** Por qué no ha llegado (los mismos del servidor, CustodyCases::REASONS). */
export const REASONS: { key: string; label: string }[] = [
    { key: "rider_has", label: "El motorizado todavía la tiene" },
    { key: "client_has", label: "La tiene el cliente" },
    { key: "lost_street", label: "Se perdió o se dañó en la calle" },
    { key: "other", label: "Otro" },
];

export const pieceLabel = (p: Pick<CustodyPiece, "product" | "size" | "remaining">) =>
    `${p.product}${p.size ? ` · talla ${p.size}` : ""}${p.remaining > 1 ? ` · ${p.remaining} piezas` : ""}`;

type Result<T> = { ok: boolean; data?: T; message?: string; errors?: Record<string, string> };

const call = async <T,>(url: string, method: "GET" | "POST", body?: unknown): Promise<Result<T>> => {
    const { status, response } = await request(url, method, body);
    const json = await response.json?.().catch(() => ({})) ?? {};
    const ok = status >= 200 && status < 300;

    return { ok, data: json.data, message: json.message ?? (ok ? undefined : "No se pudo guardar. Revisa tu conexión e inténtalo otra vez."), errors: json.errors };
};

export const custodyApi = {
    agency: (agencyId?: number) => call<CustodyCard[]>(`/custody/agency${agencyId ? `?agency_id=${agencyId}` : ""}`, "GET"),
    morning: () => call<{ pieces: CustodyPiece[]; street: MorningStreet[] }>("/custody/morning", "GET"),
    arrive: (lines: { case_id: number; qty: number; condition: Condition }[], note?: string) =>
        call<{ shelf_check: ShelfCheck | null }>("/custody/arrive", "POST", { lines, note }),
    undo: (caseIds: number[]) => call<null>("/custody/undo", "POST", { case_ids: caseIds }),
    answer: (answers: { case_id: number; arrived: boolean; condition?: Condition; reason?: string; note?: string }[]) => call<null>("/custody/answer", "POST", { answers }),
    overview: (agencyId?: number, q?: string) => {
        const params = new URLSearchParams();
        if (agencyId) params.set("agency_id", String(agencyId));
        if (q) params.set("q", q);
        const qs = params.toString();

        return call<Overview>(`/custody/overview${qs ? `?${qs}` : ""}`, "GET");
    },
    toggle: (on: boolean) => call<ReturnsSwitch>("/custody/switch", "POST", { on }), // .218
    show: (id: number) => call<CustodyPiece & { history: { when: string; text: string }[] }>(`/custody/cases/${id}`, "GET"),
    // P1S2 (P1): owed = la decisión es sobre la pieza en «Falta» (lo que el motorizado todavía debe), no sobre el caso
    decide: (id: number, decision: string, note?: string, amount?: number, owed?: boolean) =>
        call<null>(`/custody/cases/${id}/decide`, "POST", { decision, note, amount, ...(owed ? { owed: true } : {}) }),
    // P1S2 (S2): la agencia sube la foto de la pieza dañada (o de la pieza de un cambio) antes de confirmarla
    photo: async (id: number, file: File): Promise<Result<null>> => {
        const body = new FormData();
        body.append("photo", file);
        const { status, response } = await request(`/custody/cases/${id}/photo`, "POST", body, true);
        const json = await response.json?.().catch(() => ({})) ?? {};
        const ok = status >= 200 && status < 300;
        const firstError = json.errors ? Object.values(json.errors as Record<string, string[]>)[0]?.[0] : undefined;

        return { ok, message: json.message ?? firstError ?? (ok ? undefined : "No se pudo subir la foto. Revisa tu conexión e inténtalo otra vez.") };
    },
    // P1S2 (S2): la foto, para el dueño (con su sesión: vuelve como enlace del navegador; quien la abre la libera después)
    photoUrl: async (id: number): Promise<string | null> => {
        const { status, response } = await request(`/custody/cases/${id}/photo`, "GET");
        if (status !== 200) return null;

        return URL.createObjectURL(await response.blob());
    },
    // .206
    statement: (id: number) => call<Statement>(`/custody/cases/${id}/statement`, "GET"),
    charges: (agencyId?: number) => call<AgencyChargeRow[]>(`/custody/charges${agencyId ? `?agency_id=${agencyId}` : ""}`, "GET"),
    cancelCharge: (id: number, reason?: string) => call<null>(`/custody/charges/${id}/cancel`, "POST", { reason }),
    // .204
    receipts: () => call<Receipt[]>("/custody/receipts", "GET"),
    // .298: «El chofer dice que se llevó… ¿Es así?» (counts: las que dice la agencia que le dio; sin counts, es así)
    pickups: () => call<PickupQuestion[]>("/custody/pickups", "GET"),
    answerPickup: (id: number, counts?: { item: string; quantity: number }[]) => call<null>(`/custody/pickups/${id}/answer`, "POST", { same: !counts, counts }),
    badQuestions: () => call<BadQuestion[]>("/custody/bad-pieces", "GET"),
    answerBad: (id: number, ok: boolean, why?: string) => call<null>(`/custody/bad-pieces/${id}/answer`, "POST", { ok, why }),
    badPhoto: async (id: number, who: "agency" | "driver"): Promise<string | null> => {
        const { status, response } = await request(`/custody/bad-pieces/${id}/photo/${who}`, "GET");
        return status === 200 ? URL.createObjectURL(await response.blob()) : null;
    },
    // S10: «Acepto y firmo»: además de «Conté yo estas piezas», el compromiso
    count: (type: Receipt["type"], id: number, counts: { product_id: number; variant_id: number | null; quantity: number }[]) =>
        call<{ recount?: boolean } | null>("/custody/receipts/count", "POST", { type, id, counts, signed: true, pledge: true }),
    // S10: el interruptor de cada agencia (solo el dueño) y la pregunta de un número (null: «No puedo contar ahora»)
    receiptsSwitch: (agencyId: number, on: boolean) => call<ReceiptsSwitch>("/custody/receipts/switch", "POST", { agency_id: agencyId, on }),
    // Revisión de la S10: done = ya no hay nada que responder (respondida, deshecha o la agencia se apagó): la ventana se cierra
    answerShelfCheck: (id: number, quantity: number | null) =>
        call<{ done: boolean }>(`/custody/shelf-checks/${id}/answer`, "POST", quantity === null ? { skip: true } : { quantity }),
    swap: (id: number, withId: number) => call<null>(`/custody/cases/${id}/swap`, "POST", { with: withId }),
    // .224
    riderBar: () => call<RiderBar>("/custody/rider-bar", "GET"),
    riders: (orderId?: number | string) =>
        call<{ agency_id: number | null; names: string[]; current: string | null }>(`/custody/riders${orderId ? `?order_id=${orderId}` : ""}`, "GET"),
    // Revisión de la .224: «Sí, ya la trajo» (la agencia; el dueño por ella, con un motivo). Se deshace dentro del minuto con undo
    owedBrought: (caseIds: number[], note?: string) => call<null>("/custody/owed", "POST", { case_ids: caseIds, note }),
    // S1: «Nunca salió: está en el estante» (la novedad marcada sin salir; el dueño por la agencia, con un motivo). Se deshace con undo
    neverLeft: (caseIds: number[], note?: string) => call<null>("/custody/never-left", "POST", { case_ids: caseIds, note }),
};
