// src/components/store-chat/storeChat.ts
// .158 "Chat de la tienda": los datos que manda el servidor (StoreChatReport, StoreChat, StoreChatExam), compartidos por la
// página y el examen. Chat en las landings (15/12/2026): las landings de cada producto, lo que leyó de cada una, cómo se pide
// hoy y lo que cuesta (solo lo ve el dueño).

export type ChatStatus = "answered" | "unknown" | "blocked" | "failed" | "limit" | "callback";

export type ChatMessage = {
    id: number; question: string; answer: string; status: ChatStatus; reason: string | null; raw: string | null;
    ready: boolean; note: string; button: string; at?: string;
};

/** .160: la respuesta espera al menos ms, para que "Tu asesora está escribiendo…" se vea natural aunque la IA conteste rápido. */
export const atLeast = async <T>(ms: number, promise: Promise<T>): Promise<T> => {
    const [result] = await Promise.all([promise, new Promise((resolve) => setTimeout(resolve, ms))]);
    return result;
};

/** read_landing: lee lo que dice la landing (sin precios); unasked_phone: guarda el WhatsApp que el cliente escribe sin que se lo pidan. */
export type StoreChatSettings = {
    enabled: boolean; product_ids: number[]; daily_answers: number; per_visitor: number; support_phone: string; hours: string; policies: string;
    read_landing: boolean; unasked_phone: boolean;
};

/** .161 un cliente "Por contactar": lo que el chat no supo responder y el WhatsApp que dejó. */
export type Callback = { id: number; product: string; question: string; phone: string; wa: string; test: boolean; at: string | null };

/** Una landing del producto (la de más visitas de los últimos 30 días primero); readable: está en «Direcciones de tu tienda». */
export type ChatLanding = { url: string; label: string; visits: number; readable: boolean };

/** Lo que el chat leyó de una landing (sin precios), o por qué no pudo. */
export type LandingRead = { url: string; ok: boolean; text: string; at: string; error: string | null };

/** .159 "Lo que sabe el chat" de un producto: su ficha y sus "Más detalles"; desde el chat en las landings, también cómo se pide hoy y su landing. */
export type ChatKnowledge = {
    product_id: number; name: string; has_profile: boolean; has_ficha: boolean; ficha: Record<string, string | null>;
    labels: Record<string, string>; details: string; max: number;
    price_bs: number | null; form_on: boolean; how: string[]; offers: string[]; sizes: { on: string[]; out: string[] };
    landings: ChatLanding[]; landing: LandingRead | null; landing_on: boolean; landing_max: number; landing_hours: number;
};

/** La landing de entrada: la de más visitas que se puede leer (o la primera). */
export const defaultLanding = (landings: ChatLanding[] | undefined): string => (landings?.find((l) => l.readable) ?? landings?.[0])?.url ?? "";

/** Lo que cuesta el chat (ia-3): con el precio del modelo en el servidor; sin precio, solo los tokens. */
export type ChatCost = {
    model: string; price: { input: number; cached: number; output: number; date: string | null; source: string | null } | null;
    today_usd: number | null; today_answers: number; today_unpriced: number; avg_answer_usd: number | null; cap_usd: number | null;
    tokens: { answers: number; in: number; cached: number; out: number } | null; days: number;
};

/** "≈ $0,006": lo que cuesta la IA (solo en las pantallas del dueño; al cliente nunca se le dan dólares). */
export const usd = (n: number) => `≈ $${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: n < 0.1 ? 4 : 2 })}`;

export type LastExam = { ok: number; total: number; at: string | null };

/** .162: por qué no hay precio en Bs (o si la tasa está vieja): no_price, no_rate, old_rate o null. */
export type PriceIssue = "no_price" | "no_rate" | "old_rate" | null;

export type StoreChatProduct = { id: number; name: string; price_bs: number | null; price_issue: PriceIssue; enabled: boolean; last_exam: LastExam | null; landings: ChatLanding[] };

export type ExamQuestion = { id: number; group: string; question: string; expect: string };

/** Una respuesta del examen, con su nota: ok true = ✓; false o null = ⚠ (null: la revisa el dueño). */
export type ExamResult = ChatMessage & { question_id: number; group: string; expect: string; ok: boolean | null; grade: string };

export type Unanswered = { id: number; product_id: number | null; product: string; question: string; status: ChatStatus; reason: string | null; test: boolean; at: string | null };

export type Conversation = { id: number; product: string; test: boolean; questions: number; unanswered: boolean; at: string | null; cost: number | null; messages: ChatMessage[] };

export type StoreChatData = {
    settings: StoreChatSettings; mode: "openai" | "example" | "unavailable";
    /** used: con qué tasa da los precios el chat (como el formulario): la última que mandó la landing (saved) o la del sistema. */
    rate: { binance: number | null; at: string | null; fresh: boolean; used: "page" | "saved" | "system" | null; used_rate: number | null; used_at: string | null; used_fresh: boolean };
    today: { answers: number; cap: number }; cost: ChatCost; products: StoreChatProduct[]; unanswered: Unanswered[]; conversations: Conversation[]; callbacks: Callback[];
    note: string; button: string;
    exam: { questions: ExamQuestion[]; groups: Record<string, string>; expects: Record<string, string> };
};
