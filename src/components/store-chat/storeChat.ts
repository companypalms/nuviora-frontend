// src/components/store-chat/storeChat.ts
// .158 "Chat de la tienda": los datos que manda el servidor (StoreChatReport, StoreChat, StoreChatExam), compartidos por la
// página y el examen. Chat en las landings (15/12/2026): las landings de cada producto, lo que leyó de cada una, cómo se pide
// hoy y lo que cuesta (solo lo ve el dueño). Paso 2 (el botón en tus landings): «A quién» de cada producto, «¿Vende más con el
// chat?» y si cada cliente del chat hizo su pedido. Paso 3 (lo que no sabe, por WhatsApp): «Escribirle solo por WhatsApp», su
// plantilla y cómo va el mensaje de cada cliente «Por contactar».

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

/** «A quién» de un producto: la mitad de las visitas (se compara) o todas; desde cuándo se mide y cómo terminó la medición. */
export type ChatMode = "half" | "all";
export type ChatRollout = { mode: ChatMode; since: string | null; decided_at: string | null; verdict: "better" | "worse" | "owner" | null; warned_at: string | null };

/**
 * read_landing: lee lo que dice la landing (sin precios); unasked_phone: guarda el WhatsApp que el cliente escribe sin que se lo
 * pidan; rollout: «A quién» de cada producto (lo arma el servidor; el panel manda modes). Paso 3: whatsapp («Escribirle solo
 * por WhatsApp») y su tope del día, que se guardan aparte (ChatWhatsapp).
 */
export type StoreChatSettings = {
    enabled: boolean; product_ids: number[]; daily_answers: number; per_visitor: number; support_phone: string; hours: string; policies: string;
    read_landing: boolean; unasked_phone: boolean; rollout: Record<string, ChatRollout> | []; whatsapp?: boolean; whatsapp_daily?: number;
};

/** «A quién» de un producto como lo dejó el dueño o el veredicto (sin decidir: la mitad). */
export const modeOf = (s: StoreChatSettings, id: number): ChatMode => (!Array.isArray(s.rollout) && s.rollout[String(id)]?.mode === "all" ? "all" : "half");

/** Un lado de «¿Vende más con el chat?»: visitas, pedidos, pedidos por cada 100 visitas (lo que decide) y efectividad (solo para mirar). */
export type ChatSide = { visits: number; orders: number; per100: number | null; delivered: number; closed: number; effectiveness: number | null };

/** «¿Vende más con el chat?» de un producto: measuring, better, worse o no_sample, con su texto. */
export type ChatCompare = {
    product_id: number; name: string; enabled: boolean; mode: ChatMode; since: string; until: string; days: number; on: ChatSide; off: ChatSide;
    verdict: { key: "measuring" | "better" | "worse" | "no_sample"; text: string; drop: number | null }; decided: "better" | "worse" | "owner" | null;
};

/**
 * El botón en tus landings: en cuántos productos sale y en qué modo, los pedidos de hoy tras el chat y la comparación de cada
 * producto. waiting: los marcados que todavía no empiezan (quedaron marcados desde antes del botón): salen al tocar «Guardar».
 */
export type ChatLandings = { on: number; half: number; all: number; waiting?: number[]; orders_today: number; compare: ChatCompare[] };

/** Los números de la comparación, como los escribe el dueño: "2,9" (o "—"). */
export const per100 = (n: number | null) => (n === null ? "—" : n.toLocaleString("es-VE", { maximumFractionDigits: 1 }));

/**
 * Paso 3: cómo va el mensaje del sistema a un cliente del chat. waiting: por escribirle (en horario); sent: se le escribió; order:
 * tenía un pedido abierto (le llegó a su vendedora, con la duda en el «Historial» del pedido); joined: ese día ya se le había
 * escrito (la duda quedó en su chat); failed: no salió (vuelve al dueño). null: lo atiende el dueño, como antes.
 */
export type WaStatus = "waiting" | "sent" | "order" | "joined" | "failed";
export type CallbackWhatsapp = { status: WaStatus | null; error: string | null; at: string | null; replied: boolean };

/** .161 un cliente "Por contactar": lo que el chat no supo responder y el WhatsApp que dejó (paso 3: y cómo va su mensaje). */
export type Callback = { id: number; product: string; question: string; phone: string; wa: string; test: boolean; at: string | null; whatsapp?: CallbackWhatsapp };

/** Paso 3: «Escribirle solo por WhatsApp», su tope, los de hoy y la plantilla duda_del_chat (con el texto para crearla en Meta). */
export type ChatWhatsappState = {
    on: boolean; daily: number; daily_max: number; today: number; open: boolean; waiting: number;
    template: { name: string; active: boolean; status: string; unreachable: boolean; text: string; examples: string[]; category: string; language: string };
};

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

/** ordered: el cliente (en la tienda) hizo su pedido del formulario en ese producto después de hablar con el chat. */
export type Conversation = { id: number; product: string; test: boolean; questions: number; unanswered: boolean; at: string | null; cost: number | null; ordered?: boolean; messages: ChatMessage[] };

/** used: con qué tasa da los precios el chat (como el formulario): la última que mandó la landing (saved) o la del sistema. */
export type ChatRate = { binance: number | null; at: string | null; fresh: boolean; used: "page" | "saved" | "system" | null; used_rate: number | null; used_at: string | null; used_fresh: boolean };

export type StoreChatData = {
    settings: StoreChatSettings; mode: "openai" | "example" | "unavailable";
    rate: ChatRate;
    /** «Otra tienda» del formulario: la tasa con que da los precios de sus productos (cada landing manda la suya) */
    store_rates?: (ChatRate & { shop_id: number; shop: string | null })[];
    today: { answers: number; cap: number }; cost: ChatCost; products: StoreChatProduct[]; unanswered: Unanswered[]; conversations: Conversation[]; callbacks: Callback[];
    landings: ChatLandings;
    /** Paso 3: los que el sistema resolvió solo por WhatsApp (7 días) y el interruptor con su plantilla (null: no se pudo leer). */
    handled?: Callback[]; whatsapp?: ChatWhatsappState | null;
    note: string; button: string;
    exam: { questions: ExamQuestion[]; groups: Record<string, string>; expects: Record<string, string> };
};
