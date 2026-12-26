// src/components/inventory/counts/countsApi.ts
// .205 El conteo firmado (dueño, 05/12/2026: "que cuenten todos los sábados al finalizar la jornada"; "tomar el inventario
// actual como casi cierto, hasta que yo lo valide 100%"): el conteo de la agencia y la pantalla «Conteos de las agencias».
// Las reglas, en el servidor (app/Services/Inventory/StockCounts.php).
import { request } from "../../../common/request";

export type CountProduct = { product_id: number; product: string; sizes: { variant_id: number | null; size: string | null; expected?: number; counted?: number }[];
    /** El inventario completo, en la segunda vuelta: qué pudo pasar (y en cada talla, lo que dice el sistema y lo que contó) */
    hints?: string[] };

/** El conteo abierto de la agencia (sin lo que debería haber: los campos van vacíos). */
export type AgencyCount = {
    id: number;
    kind: "weekly" | "spot" | "check" | "reset"; // S10: check = el conteo corto de la pregunta de un número; reset = el inventario completo (ResetCount.tsx)
    label: string;
    status: "open" | "recount";
    due: string;
    overdue: boolean;
    products: CountProduct[];
    /** Solo en el inventario completo: lo que su bodega tuvo y no está en la lista */
    others?: CountProduct[];
    street: string[];
};

export type CountLine = { product: string; size: string | null; expected: number; counted: number | null; recount: number | null; final: number; diff: number; verified: boolean; effect: string;
    /** .249: el «debería haber» puede estar inflado por piezas apartadas de pedidos ya cerrados (solo avisa) */
    inflated?: { pieces: number; orders: string[] } | null };

export type CountSummary = {
    id: number;
    agency: string;
    kind: string;
    kind_label: string;
    status: string;
    signed: string | null;
    note: string | null;
    accuracy: number | null;
    lines_total: number;
    diffs: number;
    short: number;
    lines?: CountLine[];
};

/** Un pedido que salió antes del inventario y sigue con el motorizado. */
export type ReadyOrder = { order_id: number; order: string; status: string; rider: string; since: string | null; products: string };
/** Una pieza que no ha vuelto. owed: se confirma con «Sí, ya la trajo» (no está en «Por recibir»). owner: la decide el dueño. */
export type ReadyPiece = { case_id: number; order_id: number; order: string; piece: string; quantity: number; rider: string; owed: boolean; owner: boolean };
/** «¿Se lo entregaron al cliente?»: una novedad que salió antes del inventario. with_rider: ya dijo «La tiene el motorizado». */
export type ReadyQuestion = { order_id: number; order: string; client: string; rider: string; since: string | null; payment_first: boolean; with_rider: boolean;
    pieces: { case_id: number; piece: string; quantity: number; photo_fresh: boolean; for_driver: boolean }[] };
/** Lo que le falta a la agencia para recibir órdenes (dueño, 25/12/2026; ReadyToStart en el servidor). */
export type ReadySteps = { signed: boolean; recount: boolean; /** Ya contestó si cambió alguna cantidad (26/12/2026). Un servidor de antes no lo manda */ checked?: boolean; orders: ReadyOrder[]; /** 26/12/2026. Un servidor de antes no lo manda */ questions?: ReadyQuestion[]; pieces: ReadyPiece[]; owner: ReadyPiece[] };
/** Lo mismo, para el dueño: si espera, lo que falta; si no, desde cuándo recibe y, si la dejó él, por qué. */
export type AgencyReady = ({ waits: true } & ReadySteps) | { waits: false; how: "done" | "owner"; at: string; why: string | null; /** Cuántas cantidades corrigió en la pregunta final; null: no se le preguntó */ fixed?: number | null };
/** Lo que la agencia tiene anotado, para la pregunta final. have null: no la ve ahora (viene en camino o está por contar). */
export type AmountProduct = { product_id: number; product: string; sizes: { variant_id: number | null; size: string | null; have: number | null }[] };

export type AgencyRow = {
    /** Un servidor de antes no lo manda */
    ready?: AgencyReady | null;
    agency_id: number;
    warehouse_id: number;
    agency: string;
    verified: number;
    products: number;
    /** El próximo conteo del sábado; null sin el punto cero (.249: el conteo del sábado está apagado) */
    next: string | null;
    open: { id: number; status: string; due: string; overdue: boolean; kind: string } | null;
    last: { when: string; accuracy: number | null } | null;
    // .206: el tablero de la agencia (este mes)
    board: { accuracy: number | null; returns_on_time: number | null; returns: number; receipt_issues: number; short_value: number; short_pieces: number; to_charge: number;
        /** Revisión de la S1: las veces que la agencia tocó «Nunca salió» este mes (no cuentan como «a tiempo») */
        never_left?: number };
    risk: { score: number; level: "bajo" | "medio" | "alto"; parts: string[] } | null; // .208
    /**
     * S10: la recepción firmada y a ciegas de esta agencia (su interruptor; since: «15/12 7:10»), cuántos envíos esperan su
     * conteo y la pregunta de un número de este mes (opcional: un servidor de antes no lo manda)
     */
    // revisión de la S10: unsure = no se pudo saber si falta (piezas que pueden andar en la calle o una caja sin firmar), con sus
    // notas para el dueño
    receipts?: { on: boolean; switch: boolean; since: string | null; waiting: number; checks: { asked: number; matched: number; unsure?: number }; unsure_notes?: string[] };
};

export type CountsOverview = {
    /** .249: si el conteo de cada sábado está encendido (necesita el punto cero). Un servidor de antes no lo manda. */
    weekly_on?: boolean;
    scoreboard: { verified: number; products: number; review: number; short_value: number; short_pieces: number };
    review: CountSummary[];
    agencies: AgencyRow[];
    history: CountSummary[];
};

export type AgencyProduct = CountProduct & { quantity: number; verified: boolean; verified_how: string | null; verified_when: string | null };

export type CountEntry = { product_id: number; variant_id: number | null; quantity: number };

/** .207: el vigilante del inventario. */
export type WatchFinding = { gravedad: "alta" | "media" | "baja"; titulo: string; prueba: string; que_hacer: string };
export type WatchAlert = {
    id: number; kind: string; kind_label: string; agency: string | null; title: string; score: number; status: "open" | "real" | "false_alarm";
    evidence: { lines: string[]; quote?: string }; note: string | null; when: string; decided_by: string | null;
    learned?: string | null; // .208: lo que el dueño decidió en las parecidas
    order_id?: number | null; // S8: «Ver el pedido»
};

/**
 * S8 · Las alarmas de robo: su propio interruptor (sin el punto cero). since: cuándo las encendió el dueño; returns_on: si
 * «Por devolver» está encendido (sin él, las que leen lo que vuelve no encuentran nada); open: cuántas esperan decisión.
 */
export type AlarmsState = { on: boolean; since: string | null; returns_on: boolean; punto_cero: boolean; ai: boolean; ai_daily: number; open: number };

/** .208: el conteo sorpresa por aprobar y la radiografía de cada agencia. */
export type SurpriseProposal = { id: number; agency_id: number; agency: string; products: { product_id: number; product: string; why: string }[] };
export type Radiography = { agency: string; week: string; source: "ai" | "numbers"; this_week: boolean;
    content: { que_pasa: string; se_repite: string; que_hacer: string[]; propuestas: string[] } };
export type WatchData = {
    enabled: boolean;
    punto_cero?: boolean;  // S8: sin él, el vigilante completo (el reporte de la mañana) no corre
    alarms?: AlarmsState;  // S8
    report: { date: string; verdict: "bien" | "atencion" | "grave"; summary: string; findings: WatchFinding[]; source: "ai" | "numbers" } | null;
    open: WatchAlert[];
    decided: WatchAlert[];
    proposals: SurpriseProposal[];
    radiographies: Radiography[];
};

type Result<T> = { ok: boolean; data?: T; message?: string };

const call = async <T,>(url: string, method: "GET" | "POST", body?: unknown): Promise<Result<T>> => {
    const { status, response } = await request(url, method, body);
    const json = await response.json?.().catch(() => ({})) ?? {};
    const ok = status >= 200 && status < 300;
    const firstError = json.errors ? Object.values(json.errors as Record<string, string[]>)[0]?.[0] : undefined;

    return { ok, data: json.data, message: json.message && !(firstError && !ok) ? json.message : firstError ?? (ok ? undefined : "No se pudo guardar. Revisa tu conexión e inténtalo otra vez.") };
};

export const countsApi = {
    agency: () => call<AgencyCount[]>("/stock-counts/agency", "GET"),
    ready: () => call<ReadySteps | null>("/stock-counts/ready", "GET"),
    readyAmounts: () => call<AmountProduct[] | null>("/stock-counts/ready/amounts", "GET"),
    /** Sin cantidades: «No, todo sigue igual» */
    readyAnswer: (counts: CountEntry[]) => call<null>("/stock-counts/ready/answer", "POST", { changed: counts.length > 0, counts }),
    /** «No, la mercancía volvió» o «La tiene el motorizado». El «Sí» es «Entregado», por el camino de siempre */
    readyOrder: (orderId: number, answer: "no" | "rider", lines?: { case_id: number; condition: "good" | "bad" }[]) =>
        call<null>(`/stock-counts/ready/orders/${orderId}`, "POST", { answer, lines }),
    allowStart: (agencyId: number, why: string) => call<null>(`/stock-counts/ready/${agencyId}/allow`, "POST", { why }),
    submit: (id: number, counts: CountEntry[]) => call<{ status: string }>(`/stock-counts/${id}/submit`, "POST", { counts, signed: true }),
    overview: () => call<CountsOverview>("/stock-counts/overview", "GET"),
    products: (warehouseId: number) => call<AgencyProduct[]>(`/stock-counts/products?warehouse_id=${warehouseId}`, "GET"),
    accept: (id: number) => call<null>(`/stock-counts/${id}/accept`, "POST", {}),
    reopen: (id: number) => call<null>(`/stock-counts/${id}/reopen`, "POST", {}),
    spot: (warehouseId: number, productIds: number[], note?: string) => call<null>("/stock-counts/spot", "POST", { warehouse_id: warehouseId, product_ids: productIds, note }),
    ownerEntry: (warehouseId: number, counts: CountEntry[], note: string) => call<null>("/stock-counts/owner-entry", "POST", { warehouse_id: warehouseId, counts, note }),
    verify: (warehouseId: number, productIds: number[]) => call<null>("/stock-counts/verify", "POST", { warehouse_id: warehouseId, product_ids: productIds }),
    // .207
    start: (id: number) => call<null>(`/stock-counts/${id}/start`, "POST", {}),
    watch: () => call<WatchData>("/inventory-watch", "GET"),
    decideAlert: (id: number, status: "real" | "false_alarm", note?: string) => call<null>(`/inventory-watch/alerts/${id}/decide`, "POST", { status, note }),
    toggleWatch: (enabled: boolean) => call<null>("/inventory-watch/toggle", "POST", { enabled }),
    // S8: las alarmas de robo
    alarms: () => call<{ state: AlarmsState; open: WatchAlert[] }>("/inventory-watch/alarms", "GET"),
    setAlarms: (on: boolean) => call<AlarmsState>("/inventory-watch/alarms", "POST", { on }),
    // .208
    approveSurprise: (id: number) => call<null>(`/inventory-watch/proposals/${id}/approve`, "POST", {}),
    dismissSurprise: (id: number) => call<null>(`/inventory-watch/proposals/${id}/dismiss`, "POST", {}),
};
