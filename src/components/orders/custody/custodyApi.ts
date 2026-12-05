// src/components/orders/custody/custodyApi.ts
// .202 Por devolver (dueño, 05/12/2026: "todo motorizado que salga con una orden tiene que regresar a la agencia con los
// productos que están en esa orden si no entregó"): lo que la agencia tiene que recibir de vuelta (la columna del Kanban y
// la ventana del día siguiente) y la pantalla «Piezas en la calle» del dueño. Las reglas, en el servidor
// (app/Services/Inventory/CustodyCases.php).
import { request } from "../../../common/request";

export type CustodyPiece = {
    id: number;
    kind: "return" | "exchange";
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
};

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
    show: (id: number) => call<CustodyPiece & { history: { when: string; text: string }[] }>(`/custody/cases/${id}`, "GET"),
    decide: (id: number, decision: "found" | "lost" | "charge" | "wait", note?: string) => call<null>(`/custody/cases/${id}/decide`, "POST", { decision, note }),
};
