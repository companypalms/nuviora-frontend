// src/components/owner-panel/ownerPanel.ts
// Panel del dueño (Etapa 2, guias/DICCIONARIO-METRICAS.md): tipos, llamadas y formatos. Los números y sus
// explicaciones vienen calculados del backend (Metrics\Rules): aquí solo se muestran.
import { api, money, pct } from "../finance/finance";
export { money, pct, day } from "../finance/finance";

export type Preset = "today" | "yesterday" | "7d" | "month" | "last_month" | "custom";
export type ViewKey = "sales" | "money" | "funnel" | "losses" | "team" | "whatsapp";

export const PRESETS: { key: Preset; label: string }[] = [
    { key: "today", label: "Hoy" },
    { key: "yesterday", label: "Ayer" },
    { key: "7d", label: "Últimos 7 días" },
    { key: "month", label: "Este mes" },
    { key: "last_month", label: "Mes pasado" },
    { key: "custom", label: "Elegir fechas" },
];

/** Las secciones que se prenden y apagan con "Ver". Las que tienen "soon" llegan en los próximos pasos. */
export const VIEWS: { key: ViewKey; label: string; soon?: boolean }[] = [
    { key: "sales", label: "Ventas" },
    { key: "money", label: "Dinero" },
    { key: "funnel", label: "Embudo" },
    { key: "losses", label: "Pérdidas" },
    { key: "team", label: "Equipo" },
    { key: "whatsapp", label: "WhatsApp" },
];

export type Option = { id: number; name: string };
export type PanelOptions = { shops: Option[]; cities: Option[]; products: Option[] };

// panel-y-reportes-11: «origin» ('' | 'form' | 'shopify') y «payment» ('' | 'prepaid' | 'cod'), además de tienda, ciudad y producto
export type Filters = { preset: Preset; from: string; to: string; shop: string; city: string; product: string; origin: string; payment: string };

/** Los filtros vacíos (todo el negocio), para arrancar y para «Quitar filtros». */
export const NO_FILTERS = { shop: "", city: "", product: "", origin: "", payment: "" } as const;

/** panel-y-reportes-11: «Origen» y «Pago», los mismos de Metrics\Filters en el servidor. */
export const ORIGINS = [{ id: "form", name: "Formulario propio" }, { id: "shopify", name: "Shopify" }];
export const PAYMENTS = [{ id: "prepaid", name: "Pago adelantado" }, { id: "cod", name: "Pago al recibir" }];

export type PeriodInfo = { preset: string; label: string; from: string; to: string; until: string; days: number; compare_label?: string };

/** "hours": un tiempo ("40 min", "3,5 h", "2,1 días"); "hours_total": horas sumadas ("62 h"). */
export type MetricFormat = "count" | "money" | "percent" | "hours" | "hours_total";

/** Si subir es bueno ("higher"), malo ("lower", un costo) o ninguna de las dos ("none", una cantidad). */
export type Better = "higher" | "lower" | "none";

export type MetricCardData = {
    key: string; label: string; help: string; detail: string | null; format: MetricFormat;
    value: number | null; previous: number | null; change: number | null; change_unit: "percent" | "points"; neutral: boolean;
    better: Better;
    /** En false no se compara con el período anterior (lo de ahora mismo, o una estimación): se muestra "note". */
    compare: boolean;
    note: string | null;
    /** Una explicación más, para el cursor (de dónde sale una estimación). */
    extra?: string | null;
    /** La meta del dueño para este número (Metas y límites), si puso una. */
    goal?: CardGoal;
};

/* ── Metas y alertas (diccionario §6). Solo el Admin. Qué es cada meta y cómo se compara viene del backend
   (Metrics\Rules\GoalRules y AlertRules); aquí solo se muestra y se edita. ── */

/** met: cumplida · on_track: va bien · behind: va atrasada (amarillo) · below: no llegó (rojo) · neutral: todavía no se sabe. */
export type GoalStatus = "met" | "on_track" | "behind" | "below" | "neutral";

/** La meta de una tarjeta, con su texto ya escrito ("Meta del mes: $6.000. Llevas…"). */
export type CardGoal = {
    label: string; value: number; red: number | null; format: MetricFormat; better: Better;
    /** % de la meta que ya se lleva (solo dinero). */
    progress: number | null;
    /** Lo que todavía puede sumar lo que está en camino (solo dinero, estimado). */
    pending: number | null;
    status: GoalStatus;
    /** "Este mes": dónde deberías ir hoy y cómo terminarías a este ritmo. */
    pace: { expected: number; projection: number } | null;
    text: string;
};

/** pending: está abajo de su meta pero todavía puede llegar con lo que tiene en camino (gris). */
export type AlertLevel = "yellow" | "red" | "pending";

/** text: lo entero (para el cursor); short: lo corto, para la línea de la alerta. */
export type AlertItem = { id: number | null; name: string | null; level: AlertLevel; value: number; text: string; short: string };

export type PanelAlert = {
    type: string; level: AlertLevel; title: string; help: string; section: ViewKey; role: string | null; items: AlertItem[];
    /** Los días que miró la alerta, si no son los del panel (hoy siempre son los del panel). */
    period?: { preset: Preset; from?: string; to?: string } | null;
};

/** Las alertas del período y con los filtros elegidos ("period": "Este mes"); el dinero sin entregar es lo de ahora. */
export type AlertsResponse = { configured: boolean; alerts: PanelAlert[]; period: string; updated_at: string };

export type TeamGoal = { value: number | null; red: number | null; alert: boolean; people: { id: number; value: number }[] };
export type AlertLimits = { yellow: number | null; red: number | null; on: boolean };

/** Metas del negocio de un mes: ventas, ganancia y efectividad (null = sin meta). */
export type MonthGoals = Record<string, number | null>;

export type GoalsConfig = {
    /** Las metas del negocio de cada mes: "2026-10" => metas. Un mes sin ninguna meta no aparece. */
    months: Record<string, MonthGoals>;
    team: Record<string, TeamGoal>;
    alerts: Record<string, AlertLimits>;
    updated_by: string | null;
    updated_at: string | null;
};

export type GoalDef = { label: string; format: MetricFormat; better: Better; help: string; role?: string | null; title?: string };

/** Tus números del mes anterior (para poner las metas de un mes), en textos cortos para debajo de cada casilla. */
export type GoalReference = {
    month: string; label: string; business: Record<string, string>; team: Record<string, string>; alerts: Record<string, string>;
};

/** Un mes cuyas metas se pueden poner: el que corre y el siguiente. "previous": el mes de antes (para copiar sus metas). */
export type GoalMonth = { key: string; name: string; current: boolean; previous: string };

export type GoalsResponse = {
    config: GoalsConfig;
    catalog: { business: Record<string, GoalDef>; team: Record<string, GoalDef>; alerts: Record<string, GoalDef> };
    people: { sellers: Option[]; agencies: Option[] };
    months: GoalMonth[];
    /** Por cada mes que se puede poner, los números de su mes anterior. */
    references: Record<string, GoalReference>;
};

/** Las metas del negocio del mes que corre, para la franja de arriba del Dashboard del Admin. Sin metas: la referencia. */
export type GoalsSummary = {
    configured: boolean; month: string; updated_at: string;
    cards: Pick<MetricCardData, "key" | "label" | "help" | "detail" | "format" | "value" | "neutral" | "goal">[];
    reference?: { label: string; business: Record<string, string> };
};

export const fetchAlerts = (f: Filters) => api<AlertsResponse>(`/owner-panel/alerts?${query(f)}`);
export const fetchGoalsSummary = () => api<GoalsSummary>("/owner-panel/goals/summary");
export const fetchGoals = () => api<GoalsResponse>("/owner-panel/goals");
export const saveGoals = (c: Pick<GoalsConfig, "months" | "team" | "alerts">) => api<GoalsResponse>("/owner-panel/goals", "PUT", c);

/** Lo que tienen en común las respuestas de todas las secciones. */
export type SectionBase = {
    period: PeriodInfo; previous: PeriodInfo; maturing: boolean; maturity_days: number; pending: number; updated_at: string;
    cards: MetricCardData[];
};

export type StatusKey = "delivered" | "open" | "not_delivered";

export type SeriesPoint = {
    date: string; created: number; delivered: number; open: number; not_delivered: number; revenue: number;
    effectiveness: number | null; ticket: number | null;
};

export type Granularity = "day" | "week" | "month";

export type SalesResponse = SectionBase & {
    status: { key: StatusKey; label: string; help: string; count: number }[];
    series: { granularity: Granularity; points: SeriesPoint[]; help: string };
    excluded: { exchange: number; return: number; help: string };
};

export type MoneyPoint = {
    date: string; revenue: number; product: number; commissions: number; shipping: number; ads: number; expenses: number;
    profit: number; open: number; pending: number;
};

export type WaterfallStep = { key: string; label: string; help: string; kind: "start" | "cost" | "total"; amount: number };

export type ProductProfit = {
    product_id: number | null; name: string; others?: boolean; revenue: number; costs: number; ads: number; profit: number; delivered: number;
};

export type MoneyResponse = SectionBase & {
    filtered: boolean;
    waterfall: WaterfallStep[];
    series: { granularity: Granularity; points: MoneyPoint[]; help: string };
    products: { rows: ProductProfit[]; help: string };
    receivables: { rows: { agency_id: number | null; name: string; usd: number }[]; total: number; help: string };
    warnings: string[];
};

export const fetchOptions = () => api<PanelOptions>("/owner-panel/options");

const query = (f: Filters) => {
    const qs = new URLSearchParams({ preset: f.preset });
    if (f.preset === "custom") {
        qs.set("from", f.from);
        qs.set("to", f.to);
    }
    if (f.shop) qs.set("shop_id", f.shop);
    if (f.city) qs.set("city_id", f.city);
    if (f.product) qs.set("product_id", f.product);
    if (f.origin) qs.set("origin", f.origin);
    if (f.payment) qs.set("payment", f.payment);
    return qs.toString();
};

export type FunnelStep = {
    key: "created" | "assigned" | "confirmed" | "on_route" | "delivered"; label: string; help: string; count: number;
    of_created: number | null; of_previous: number | null; median_hours: number | null; timed: number;
    stayed: { cancelled: number; rejected: number; open: number; total: number } | null;
};

export type FunnelResponse = SectionBase & {
    relation: string | null;
    steps: FunnelStep[];
    previous_steps: { key: string; of_created: number | null }[];
    help: string;
};

export const fetchSales = (f: Filters) => api<SalesResponse>(`/owner-panel/sales?${query(f)}`);
export const fetchMoney = (f: Filters) => api<MoneyResponse>(`/owner-panel/money?${query(f)}`);
export const fetchFunnel = (f: Filters) => api<FunnelResponse>(`/owner-panel/funnel?${query(f)}`);

export type CountRow = { key?: string; label: string; count: number };

export type LatestReason = { order_number: string; cancelled_at: string; category: string; stage: string; who: string; reason: string };

export type LossesResponse = SectionBase & {
    reasons: { rows: CountRow[]; help: string };
    stages: { rows: CountRow[]; help: string };
    who: { rows: CountRow[]; help: string };
    novelties: { rows: CountRow[]; help: string };
    latest: { rows: LatestReason[]; help: string };
    /** .249: ¿por qué cambian o devuelven? (por motivo y por producto; cuenta pedidos, no dinero) */
    returns_why?: ReturnsWhy;
    /** panel-y-reportes-12: ¿por qué no lo recibieron? (los rechazados y los cancelados después de salir, la misma lista) */
    door?: { rows: DoorRow[]; help: string };
};

/** Un motivo de la lista de la puerta («none»: «Sin motivo elegido», los rechazos de antes), con cuántos de cada tipo. */
export type DoorRow = { key: string; label: string; rejected: number; cancelled: number; total: number };

/** Las claves de los motivos: talla, defecto, no_esperado, otro y none («Sin motivo (de antes)»). */
export type ReturnsWhy = {
    by_reason: { key: string; label: string; exchanges: number; refunds: number; total: number }[];
    by_product: { product: string; counts: Record<string, number>; total: number }[];
    labels: Record<string, string>;
    help: string;
};

export type InsightsAnalysis = {
    resumen: string;
    hallazgos: { titulo: string; detalle: string; pedidos_aprox: number; gravedad: "alta" | "media" | "baja" }[];
    mejoras: { accion: string; como: string; responsable: string; impacto: "alto" | "medio" | "bajo" }[];
    vendedoras: { nombre: string; observacion: string }[];
};

export type InsightsResponse = {
    status: "ok" | "few" | "unavailable" | "error";
    message?: string;
    analyzed: number;
    written: number;
    generated_at?: string;
    cached?: boolean;
    example?: boolean;
    analysis?: InsightsAnalysis;
};

/* ── Equipo: los KPIs de cada persona de un rol. Qué KPIs tiene cada rol y su explicación vienen del backend
   (Metrics\Team): esta pantalla sirve igual para un rol nuevo. ── */

export type TeamColumn = {
    key: string; label: string; help: string; format: MetricFormat; better: Better;
    /** Todavía puede cambiar en un período reciente: se compara en gris. */
    matures: boolean;
    /** Es lo de ahora mismo: no se compara. */
    now: boolean;
    /** Se marca a quien tiene el doble del promedio o más. */
    flag: boolean;
    /** Su detalle también va en la tabla, debajo del número («De N chats contestados · M sin contestar»). */
    table_detail?: boolean;
    /** La meta del dueño para todas (la rayita del ranking) y su rojo. */
    goal?: { value: number; red: number | null };
};

export type TeamValues = Record<string, number | null>;

export type TeamRow = {
    id: number; name: string; group: string | null; values: TeamValues; previous: TeamValues | null;
    /** No llega al mínimo de su rol: va al final del ranking, en gris. */
    low_data: boolean;
    flags: string[];
    /** El detalle de los KPIs con "table_detail" (los demás detalles van solo en las tarjetas). */
    details?: Record<string, string>;
    /** KPI => si llega a su meta ("ok"), ya no llega (amarillo o rojo) o todavía puede llegar ("pending"). Sin marca: pocos datos. */
    goal_levels?: Record<string, "ok" | AlertLevel>;
    /** Lo mejor que puede llegar a ser cada KPI si se entrega lo que tiene en camino, y cuántos pedidos tiene en camino. */
    best?: Record<string, number | null>;
    open?: number | null;
};

export type TeamTable = {
    columns: TeamColumn[]; rank_by: string; base: { key: string; min: number; label: string }; rows: TeamRow[];
};

export type TeamRoleData = TeamTable & {
    key: string; label: string; help: string; filters_note: string | null; totals: TeamValues; totals_previous: TeamValues;
    totals_details?: Record<string, string>;
};

export type TeamResponse = SectionBase & {
    roles: { key: string; label: string; people: number }[];
    coverage: { missing: string[]; unmeasured: { role: string; note: string }[] };
    role: TeamRoleData;
};

export type CountOf = { label: string; count: number; of: number };

export type TeamBlock =
    | { type: "bars"; title: string; subtitle: string; help: string; rows: CountOf[]; empty?: string }
    | ({ type: "table"; title: string; help: string } & TeamTable);

export type TeamPerson = {
    id: number; name: string; group: string | null; role: string; compare_label: string;
    cards: MetricCardData[]; blocks: TeamBlock[];
};

export const fetchTeam = (f: Filters, role: string) => api<TeamResponse>(`/owner-panel/team?${query(f)}&role=${encodeURIComponent(role)}`);
export const fetchTeamPerson = (f: Filters, role: string, id: number) =>
    api<TeamPerson>(`/owner-panel/team/person?${query(f)}&role=${encodeURIComponent(role)}&id=${id}`);

/**
 * Cuánto cambió un número contra el período anterior, como las tarjetas: los porcentajes en puntos y lo demás en %.
 * null si no se compara (lo de ahora mismo, o falta uno de los dos).
 */
export const teamChange = (col: TeamColumn, value: number | null | undefined, before: number | null | undefined) => {
    if (col.now || value === null || value === undefined || before === null || before === undefined) return null;
    if (col.format === "percent") return Math.round((value - before) * 10) / 10;
    return before !== 0 ? Math.round(((value - before) / Math.abs(before)) * 1000) / 10 : null;
};

/** El orden del ranking: lo mejor primero; los de pocos datos y los sin valor, al final (igual que el backend). */
export const sortTeam = (rows: TeamRow[], key: string, better: Better) =>
    [...rows].sort((a, b) => {
        if (a.low_data !== b.low_data) return a.low_data ? 1 : -1;
        const va = a.values[key] ?? null;
        const vb = b.values[key] ?? null;
        if ((va === null) !== (vb === null)) return va === null ? 1 : -1;
        if (va !== null && vb !== null && va !== vb) return better === "lower" ? va - vb : vb - va;
        return a.name.localeCompare(b.name, "es");
    });

export const fetchLosses = (f: Filters) => api<LossesResponse>(`/owner-panel/losses?${query(f)}`);

/* ── WhatsApp (whatsapp-11 y n8n-11): las personas que escribieron y cada mensaje automático. Los números y sus
   explicaciones vienen del backend (Metrics\Rules\WhatsappRules). El tiempo de respuesta de cada vendedora está en Equipo. ── */

export type WhatsappTemplateRow = {
    /** El nombre en Meta y el de palabras simples. */
    template: string; label: string;
    /** Salieron (Meta las aceptó) y las que Meta rechazó. */
    sent: number; failed: number;
    /** Contestaron: el cliente escribió después, antes del siguiente automático y dentro de las 24 horas. */
    replied: number; replied_pct: number | null;
    /** De los pedidos que lo recibieron, cuántos están entregados hoy; y de los que contestaron. */
    orders: number; delivered: number; delivered_pct: number | null; replied_orders: number; delivered_replied: number;
};

export type WhatsappResponse = SectionBase & {
    persons: { wrote: number; wrote_before: number; new: number; ordered: number; help: string; filters_note: string | null };
    templates: { rows: WhatsappTemplateRow[]; help: string; columns: Record<"sent" | "replied" | "delivered", string>; replies_open: boolean };
    /** Solo si el período empieza antes del 14/04/2026, cuando el sistema todavía no separaba lo automático. */
    since_note: string | null;
};

export const fetchWhatsapp = (f: Filters) => api<WhatsappResponse>(`/owner-panel/whatsapp?${query(f)}`);
export const fetchInsights = (f: Filters, force = false) =>
    api<InsightsResponse>(`/owner-panel/losses/insights?${query(f)}${force ? "&force=1" : ""}`);

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-11" => "noviembre". */
export const monthName = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1] ?? ym;
const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** Lo que dice el cursor sobre una barra: "lunes 26/10", "Semana del 19/10" u "octubre 2026". */
export const pointTitle = (date: string, granularity: Granularity) => {
    const d = new Date(`${date}T12:00:00`);
    if (granularity === "month") return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    if (granularity === "week") return `Semana del ${shortDay(date)}`;
    return `${WEEKDAYS[d.getDay()]} ${shortDay(date)}`;
};

/** La etiqueta corta bajo cada barra: "26/10" o "oct". */
export const pointLabel = (date: string, granularity: Granularity) =>
    granularity === "month" ? MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3) : shortDay(date);

const intFmt = new Intl.NumberFormat("es-VE", { maximumFractionDigits: 0 });
export const count = (v: number | null | undefined) => (v === null || v === undefined ? "—" : intFmt.format(v));

const oneDecimal = new Intl.NumberFormat("es-VE", { maximumFractionDigits: 1 });

/** Un tiempo en horas, como lo dice una persona: "40 min", "3,5 h", "2,1 días". */
export const duration = (hours: number | null | undefined) => {
    if (hours === null || hours === undefined) return "—";
    if (hours < 1) return `${Math.round(hours * 60)} min`;
    if (hours < 48) return `${oneDecimal.format(hours)} h`;
    return `${oneDecimal.format(hours / 24)} días`;
};

export const formatValue = (v: number | null, format: MetricFormat) =>
    format === "money" ? money(v) : format === "percent" ? pct(v) : format === "hours" ? duration(v)
        : format === "hours_total" ? (v === null ? "—" : `${oneDecimal.format(v)} h`) : count(v);

/** Fecha corta para los gráficos: "26/10". */
export const shortDay = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;

/* ── Lo que el panel recuerda en este navegador (secciones prendidas y período). Si el navegador no deja guardar,
   el panel funciona igual con lo de siempre. ── */

const PREFS_KEY = "nuviora.ownerPanel.v1";
/** teamRole: el rol que se mira en Equipo (si ya no existe, el backend muestra las vendedoras). */
type Prefs = { views: ViewKey[]; preset: Preset; teamRole: string };
const DEFAULT_PREFS: Prefs = { views: ["sales"], preset: "7d", teamRole: "sellers" };

export const loadPrefs = (): Prefs => {
    try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (!raw) return DEFAULT_PREFS;
        const p = JSON.parse(raw) as Partial<Prefs>;
        return {
            views: Array.isArray(p.views) ? p.views.filter((v) => VIEWS.some((x) => x.key === v && !x.soon)) : DEFAULT_PREFS.views,
            preset: PRESETS.some((x) => x.key === p.preset) && p.preset !== "custom" ? p.preset! : DEFAULT_PREFS.preset,
            teamRole: typeof p.teamRole === "string" && /^[a-z_]{1,30}$/.test(p.teamRole) ? p.teamRole : DEFAULT_PREFS.teamRole,
        };
    } catch {
        return DEFAULT_PREFS;
    }
};

export const savePrefs = (p: Prefs) => {
    try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    } catch {
        /* sin almacenamiento: no pasa nada */
    }
};
