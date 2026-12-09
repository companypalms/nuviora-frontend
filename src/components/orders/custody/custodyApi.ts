// src/components/orders/custody/custodyApi.ts
// .202 Por devolver (dueño, 05/12/2026: "todo motorizado que salga con una orden tiene que regresar a la agencia con los
// productos que están en esa orden si no entregó"): lo que la agencia tiene que recibir de vuelta (la columna del Kanban y
// la ventana del día siguiente) y la pantalla «Piezas en la calle» del dueño. Las reglas, en el servidor
// (app/Services/Inventory/CustodyCases.php).
import { request } from "../../../common/request";

export type CustodyPiece = {
    id: number;
    kind: "return" | "exchange" | "transfer_short" | "transfer_over" | "purchase_short" | "purchase_diff" | "count_short";
    order_id: number;
    order: string;
    client: string;
    agency_id: number;
    agency: string;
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
};

/** .206: el justificante de un faltante. */
export type Statement = {
    case_id: number; agency: string; piece: string; why: string; missing: number; price: number; value: number; status: string; decision: string | null;
} & (
    | { kind: "count"; balance: { qty: number; text: string }; lines: { at: string; qty: number; text: string }[]; expected: number; counted: number; counted_text: string; explanation?: string }
    | { kind: "history"; history: { when: string; text: string }[] }
);

/** .206: un descuento a la agencia por un faltante. */
export type AgencyChargeRow = { id: number; case_id: number | null; description: string; quantity: number; amount: number; status: string; status_label: string; closure_id: number | null; created: string };

/** .204: lo que viene hacia la agencia y espera que lo cuente (sin cantidades: los campos van vacíos). */
export type Receipt = {
    type: "transfer" | "purchase";
    id: number;
    label: string;
    from: string;
    since: string;
    since_at: string | null;
    products: { product_id: number; product: string; sizes: { variant_id: number | null; size: string | null }[] }[];
};

export type CustodyCard = {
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
    status: string;
    pieces: number;
    products: string;
    since: string;
    since_at: string;
    after_close: boolean;
};

export type MorningStreet = { id: number; name: string; status: string; agency: string; since: string; product: string };

export type Overview = {
    scoreboard: { street: number; to_return: number; overdue: number; to_decide_value: number; to_decide: number };
    street: StreetOrder[];
    open: CustodyPiece[];
    to_decide: CustodyPiece[];
    history: CustodyPiece[];
    agencies: { id: number; name: string }[];
    switch?: ReturnsSwitch;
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
    arrive: (lines: { case_id: number; qty: number; damaged?: boolean }[], note?: string) => call<null>("/custody/arrive", "POST", { lines, note }),
    undo: (caseIds: number[]) => call<null>("/custody/undo", "POST", { case_ids: caseIds }),
    answer: (answers: { case_id: number; arrived: boolean; damaged?: boolean; reason?: string; note?: string }[]) => call<null>("/custody/answer", "POST", { answers }),
    overview: (agencyId?: number, q?: string) => {
        const params = new URLSearchParams();
        if (agencyId) params.set("agency_id", String(agencyId));
        if (q) params.set("q", q);
        const qs = params.toString();

        return call<Overview>(`/custody/overview${qs ? `?${qs}` : ""}`, "GET");
    },
    toggle: (on: boolean) => call<ReturnsSwitch>("/custody/switch", "POST", { on }), // .218
    show: (id: number) => call<CustodyPiece & { history: { when: string; text: string }[] }>(`/custody/cases/${id}`, "GET"),
    decide: (id: number, decision: string, note?: string, amount?: number) => call<null>(`/custody/cases/${id}/decide`, "POST", { decision, note, amount }),
    // .206
    statement: (id: number) => call<Statement>(`/custody/cases/${id}/statement`, "GET"),
    charges: (agencyId?: number) => call<AgencyChargeRow[]>(`/custody/charges${agencyId ? `?agency_id=${agencyId}` : ""}`, "GET"),
    cancelCharge: (id: number, reason?: string) => call<null>(`/custody/charges/${id}/cancel`, "POST", { reason }),
    // .204
    receipts: () => call<Receipt[]>("/custody/receipts", "GET"),
    count: (type: Receipt["type"], id: number, counts: { product_id: number; variant_id: number | null; quantity: number }[]) =>
        call<null>("/custody/receipts/count", "POST", { type, id, counts, signed: true }),
    swap: (id: number, withId: number) => call<null>(`/custody/cases/${id}/swap`, "POST", { with: withId }),
};
