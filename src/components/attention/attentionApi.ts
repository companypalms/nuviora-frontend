// src/components/attention/attentionApi.ts
// La IA como primera línea, etapa B («Confirmar con el botón»; dueño, 15/12/2026): lo que lee y cambia la pantalla «Atención
// automática». Las reglas viven en el servidor (app/Services/Attention/ConfirmByButton.php): aquí solo se leen y se mandan las
// decisiones del dueño.
import { request } from "../../common/request";

export type AttentionTemplate = {
    name: string;
    active: boolean;
    status: string;
    /** La nueva (la crea el dueño en Meta con este texto). */
    is_new: boolean;
    text: string;
    buttons: string[];
    examples: string[];
};

export type AttentionProduct = { id: number; name: string; on: boolean; orders_30d: number };

export type AttentionRowStatus = "waiting_pay" | "waiting_location" | "ready" | "done" | "seller" | "skipped";

export type AttentionRow = {
    id: number;
    order_id: number;
    order: string;
    order_status: string | null;
    status: AttentionRowStatus;
    label: string;
    reason: string | null;
    pay: string | null;
    at: string | null;
    seller: string | null;
};

export type AttentionState = {
    on: boolean;
    since: string | null;
    products: AttentionProduct[];
    templates: AttentionTemplate[];
    /** Encendido, con productos y con las plantillas «Activa» en Meta: confirma de verdad. */
    ready: boolean;
    account: { id: number; name: string } | null;
    wait_minutes: number;
    score: { closed_today: number; to_sellers_today: number; delivered: { closed: number; delivered: number } };
    today: AttentionRow[];
};

type Result<T> = { ok: boolean; data?: T; message?: string };

const call = async <T,>(url: string, method: "GET" | "POST", body?: unknown): Promise<Result<T>> => {
    try {
        const { status, response } = await request(url, method, body as Record<string, unknown> | undefined);
        const json = await response.json?.().catch(() => ({})) ?? {};
        const ok = status >= 200 && status < 300;

        return { ok, data: json.data, message: json.message ?? (ok ? undefined : "No se pudo guardar. Revisa tu conexión e inténtalo otra vez.") };
    } catch {
        return { ok: false, message: "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar." };
    }
};

export const attentionApi = {
    state: () => call<AttentionState>("/attention/confirm", "GET"),
    toggle: (on: boolean) => call<AttentionState>("/attention/confirm/switch", "POST", { on }),
    products: (ids: number[]) => call<AttentionState>("/attention/confirm/products", "POST", { product_ids: ids }),
    /** «Revisar en Meta»: el dueño acaba de crear o aprobar la plantilla. */
    recheck: () => call<AttentionState>("/attention/confirm/recheck", "POST"),
};
