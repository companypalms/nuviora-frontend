// src/components/calendar/calendar.ts
// El calendario del dueño (Etapa 3; "Tu día" desde la .107): tipos, llamadas y fechas. Qué toca cada día (y la regla del domingo) lo calcula el
// backend (Services\Calendar\Rules\Schedule): aquí solo se muestra. Solo el Admin.
import { api } from "../finance/finance";
import type { Tokens } from "../ui/design";
import type { AgentTask, Alarm, HourScope } from "./hours";
import type { InterviewBrief } from "./interview";
export { todayCaracas } from "../finance/finance";

export type ItemType = "payment" | "task" | "review";
/** .107 "Tu día": la prioridad de cada cosa (la cambia el dueño, para todos los días). */
export type Priority = "urgente" | "alta" | "normal" | "baja";
/** Las etapas del día, en el orden en que se hacen: lo urgente (atrasado o ya es su hora), alta, normal, baja y lo que tiene hora más tarde. */
export type StageKey = "urgent" | Exclude<Priority, "urgente"> | "later";
/** 24/12/2026: la etapa de cada prioridad («urgente» también se elige) y al revés. */
export const stageOf = (p: Priority): StageKey => (p === "urgente" ? "urgent" : p);
export const priorityOf = (s: StageKey): Priority | null => (s === "urgent" ? "urgente" : s === "later" ? null : s);
/** missed: su día pasó sin hacerse, pero no se acumula (las tareas de todos los días). */
export type ItemStatus = "pending" | "done" | "dismissed" | "overdue" | "missed";
/** .129: también todos los días (de lunes a sábado), algunos días de la semana y cada cierto número de días. */
/** 24/12/2026: y el primer jueves o el último viernes de cada mes (repeat_days: el día; repeat_every: cuál, 5 = el último). */
export type Repeat = "none" | "daily" | "weekly" | "every_days" | "monthly" | "monthly_weekday" | "twice_monthly";
export type NoteKind = "task" | "payment";

export type NoteFields = {
    title: string; details: string | null; date: string; time: string | null; kind: NoteKind; repeat: Repeat; repeat_until: string | null;
    /** .129: los días marcados (1 = lunes … 7 = domingo; null = el de la fecha) y cada cuántas semanas o días. */
    repeat_days?: number[] | null; repeat_every?: number | null;
};

/** source "auto": se tildó sola (el sistema vio que ya está hecho; "note" dice por qué). */
export type ItemMark = {
    status: "done" | "dismissed"; note: string | null; source: string; by: string | null; at: string | null;
    /** .108: la misma hora, en "Tu hora" (la que se muestra). */
    at_zone?: string | null;
};
/** .108 "Tu hora": la zona en que el dueño ve y anota las horas de su calendario ("Europe/Lisbon", "Portugal"). */
export type CalendarZone = { key: string; label: string };

/**
 * Un botón de un recordatorio: va a una página ("link"), lo marca como hecho ("mark", como "Están bien" de la tasa),
 * registra el pago de un gasto fijo de Finanzas ("pay": el gasto recurrente, con la ventana de pago de Finanzas) o abre la
 * decisión del ángulo que propuso la IA ("angle": .116). "review" (.219): abre «Revisa los batches nuevos» ahí mismo.
 */
/** S8: security abre «Seguridad del inventario» (las alarmas de robo) ahí mismo. .249: transfers, «Traslados olvidados». */
/** .234: retry «receipts» es «Revisar otra vez todos» (los comprobantes «Sin revisar», cuando la IA falló), ahí mismo. */
/** .250: team es «Registrar pago» al equipo (la primera vendedora o el primer líder que falta), ahí mismo. */
export type ItemAction = {
    label: string; link?: string; mark?: "done"; pay?: number; angle?: number; review?: boolean; security?: boolean; retry?: "receipts"; transfers?: boolean; team?: TeamPayTarget;
};

/**
 * .250 (dinero-13 = calendario-6): a quién se le registra un pago al equipo desde «Tu día»: una vendedora por su semana
 * (de lunes a domingo, cuando terminó) o el líder de editores por su quincena (cuando se congeló), con lo que ganó.
 */
export type TeamPayTarget = {
    kind: "seller_week" | "editor_leader"; user_id: number; name: string; start: string; end: string; earned: number;
    /** "Del lunes 7/12 al domingo 13/12" o "Del 1/12 al 15/12". */
    period: string;
};
/** .250: un pago al equipo ya registrado ("Pagado $20,50 el 14/12 desde Caja USD"), que se puede anular. */
export type TeamPaid = { id: number; text: string };

/** .116: el ángulo que propuso la IA y los de la ficha ("note": "Descansa hasta el 23/11", "Perdió en el testeo"). */
export type AngleProposal = {
    id: number; product: string; status: string; code: string | null; name: string | null; about: string | null; why: string | null;
    angles: { code: string; name: string | null; note: string | null }[];
};
export type AngleChoice = "accepted" | "other" | "existing";
export const fetchAngleProposal = (id: number) => api<AngleProposal>(`/meta/angle-proposals/${id}`);
export const decideAngle = (id: number, body: { choice: AngleChoice; name: string | null; about: string | null; code: string | null }) =>
    api<{ message: string }>(`/meta/angle-proposals/${id}/decide`, "POST", body);
/** .116: se decidió un ángulo: la pantalla "Tu día" se vuelve a pedir. */
const ANGLE_DECIDED = "calendar:angle-decided";
export const notifyAngleDecided = () => window.dispatchEvent(new Event(ANGLE_DECIDED));
export const onAngleDecided = (fn: () => void) => {
    window.addEventListener(ANGLE_DECIDED, fn);
    return () => window.removeEventListener(ANGLE_DECIDED, fn);
};

/**
 * El detalle de un pago de la semana: cada vendedora o agencia, su monto y una nota (de qué sale, en qué estado está). Plan
 * .250: en los pagos al equipo, pay («Registrar pago» a esa persona) o paid (su pago ya registrado, con «Anular»).
 */
export type ItemLine = { label: string; value: string; note: string | null; pay?: TeamPayTarget; paid?: TeamPaid;
    /** 23/12/2026: el pedido de esa línea: la línea lo abre («Dinero por devolver») */
    order_id?: number };

/** Una cosa del calendario en un día: una nota del dueño o un recordatorio del sistema. */
export type CalendarItem = {
    item_key: string;
    /** El día en que se muestra; due_date es el que le tocaba (distinto si se corrió por un domingo). */
    date: string; due_date: string;
    type: ItemType;
    /**
     * "daily": la rutina de todos los días (tasa, conciliación, por aprobar, inventario, últimos 3 días); "meta" (.67): Meta
     * Ads y los editores (el análisis, los encargos por aprobar, las entregas, que vayan al día y la banca).
     */
    group: "daily" | "meta" | null;
    source: "owner" | "assistant" | "system";
    title: string; details: string | null; time: string | null; repeat_label: string;
    /** Por qué importa (los recordatorios del sistema). */
    help: string | null;
    /** Todo en una frase ("Pago: Editores. El 15/11 cae domingo: se adelantó al sábado."). */
    text: string;
    status: ItemStatus; accumulates: boolean; auto: boolean; link: string | null; actions: ItemAction[]; lines: ItemLine[];
    note_id: number | null; note_fields: NoteFields | null; mark: ItemMark | null;
    /** .107: su prioridad, cuántos minutos toma y el lugar que le puso el dueño arrastrando (null = el automático). */
    priority: Priority; minutes: number; rank: number | null;
    /** .219: no frena nada (no cuenta como pendiente, ni para «Día completo» ni para la racha). */
    optional?: boolean;
    /**
     * Dueño, 15/12/2026: false en «La landing no abre», que no es trabajo del dueño. Sí cuenta como pendiente, pero no frena
     * «Día completo» y sola (un domingo) no lo hace completo; como Calendar::score en el servidor.
     */
    streak?: boolean;
    /** 24/12/2026 (la prioridad libre): en qué etapa quedó hoy, y la prioridad que tiene «solo hoy» (null: la de siempre). */
    stage?: StageKey; day_priority?: Priority | null;
    /**
     * 24/12/2026, el día por horas: a qué hora va (minutos desde la medianoche en la hora del dueño; null: sin hora), de dónde
     * salió esa hora, su alarma, desde qué hora se puede hacer, y con cuál quedó libre si era «una u otra».
     */
    start?: number | null; hour_scope?: HourScope | null; alarm?: Alarm; earliest?: number | null; freed_by?: string;
    /** 24/12/2026: espera la respuesta de alguien en Venezuela, y desde qué hora se acomoda por eso (en la hora del dueño). */
    venezuela?: boolean; after?: number | null;
    /** La pasó el dueño a este día (no fue por un domingo o un feriado). */
    moved_by_owner?: boolean;
    /** 24/12/2026: lo que va adentro de una línea que junta varias («Decisiones de hoy»; las partes de una revisión). */
    children?: CalendarItem[];
    /** En una revisión con partes: lo suyo ya está y falta alguna parte. En una parte: la cerró el dueño junto con la revisión. */
    own_done?: boolean; closed_with_parent?: boolean;
};

/** 24/12/2026: «Decisiones de hoy»: no se tilda entera, se resuelve una por una (DayGroups en el servidor). */
export const DECISIONS = "group:decisions";
export const isDecisions = (i: { item_key: string }) => i.item_key === DECISIONS;

/** .107: una etapa del día con sus cosas en orden, cada una con por qué va ahí ("Atrasada: era del 4/11."). */
export type PlanStage = { key: StageKey; label: string; minutes: number; items: { item_key: string; due_date: string; reason: string }[] };

/** Un recordatorio del sistema en la ventana "Recordatorios fijos". */
export type ReminderSetting = {
    key: string; title: string; help: string; type: ItemType; schedule: string; auto: boolean; on: boolean; weekday: number | null;
    priority: Priority; minutes: number;
    /** 24/12/2026: dentro de qué línea sale («Decisiones de hoy»; null: siempre en la suya) y si se sacó aparte. */
    inside: string | null; apart: boolean;
};
/** .107 expenses: la prioridad y los minutos de los gastos fijos que no tienen los suyos. */
export type CalendarSettings = {
    rules: ReminderSetting[]; weekdays: Record<string, string>; expenses: { priority: Priority; minutes: number };
    timezone: CalendarZone & { zones: CalendarZone[] };
};

export type RangeResponse = {
    from: string; to: string; today: string; started_on: string; days: Record<string, CalendarItem[]>;
    /** .107: cada día en el orden en que se hace (lo atrasado va en el de hoy). */
    plans: Record<string, PlanStage[]>;
    zone?: CalendarZone;
    /** 24/12/2026: lo programado de la IA cada día, los bloques en que se hace una u otra y «Hoy empiezo a las…». */
    agent?: Record<string, AgentTask[]>; choices?: string[]; day_start?: number;
    /** Ajuste del 15/12/2026: los feriados de ese rango (como un domingo: «Feriado: no se trabaja.»). */
    holidays?: string[];
};
/**
 * .108: el reloj de una tarea en su día. started_at null = en pausa; ends_at = cuándo se acaba si corre; later_at = la dejó
 * "Más tarde"; finished y on_time = ya se hizo, y si fue dentro de los minutos que tenía al empezar.
 */
export type ItemTimer = {
    minutes: number; extra_minutes: number; spent_seconds: number; started_at: string | null; ends_at: string | null;
    later_at: string | null; finished: boolean; on_time: boolean | null;
};
export type TodayResponse = {
    date: string; label: string; items: CalendarItem[]; overdue: CalendarItem[];
    /** Ajuste del 15/12/2026: hoy es feriado, y los feriados de los próximos 7 días (para «Mañana»). */
    holiday?: boolean; holidays?: string[];
    counts: { pending: number; overdue: number; done: number }; text: string;
    /** .107: el orden de hoy por etapas, y los minutos de trabajo que faltan (con lo atrasado). */
    plan: PlanStage[]; minutes_left: number;
    /** .108: el reloj de cada cosa (por planKey), cuánto sueles tardar (por item_key, en minutos), los números del día y la hora del servidor. */
    timers: Record<string, ItemTimer>; usual: Record<string, number>;
    /** .108: lo atrasado que se hizo o descartó hoy (cuenta en lo hecho de hoy). */
    resolved: CalendarItem[];
    score: { on_time: number; timed: number; streak: number; best: number };
    server_now: string;
    /** .108 "Tu hora": la zona de las horas de este calendario (los días siguen siendo los de Venezuela). */
    zone: CalendarZone;
    /** 24/12/2026: la de ahora (planKey: la del reloj, la de este bloque de horas o la primera), lo programado de la IA, los bloques
     *  en que se hace una u otra y «Hoy empiezo a las…». */
    focus?: string | null; agent?: AgentTask[]; choices?: string[]; day_start?: number;
    /** 24/12/2026: la frase en grande de arriba (vacía: sin frase). */
    phrase?: string;
    /** 24/12/2026: los consejos de «Tu asistente», recién calculados (null si fallaron: «Tu día» sale igual). */
    advice?: Advice | null;
    /** 24/12/2026: «Tu entrevista de la mañana» (null: hoy no toca, o falló: «Tu día» sale igual). */
    interview?: InterviewBrief | null;
    /** Lo calcula la pantalla al recibirlo: cuánto va adelantado el reloj del servidor (ms). */
    clock_offset?: number;
};
/**
 * 24/12/2026 «Tu asistente»: qué va primero, qué hacer con calma, qué puede esperar, si no cabe todo y si dos cosas se cruzan
 * (Calendar\Rules\Advice). Los id son planKey; las horas, minutos desde la medianoche del dueño. ask: falta pedirle a la IA lo de hoy.
 */
export type Advice = {
    off: boolean; mind: string; written: boolean; ask: boolean; ai: boolean;
    first: { id: string; title: string; reason: string } | null;
    calm: { id: string; title: string; minutes: number; start: number | null; reason: string } | null;
    wait: { items: { item_key: string; due_date: string; title: string }[]; to: string; label: string } | null;
    full: { work: number; left: number } | null;
    cross: { id: string; first: string; start: number; end: number; second: string; second_start: number; to: number | null } | null;
};
export type TimerAction = "start" | "pause" | "extend" | "later";
export type CalendarOptions = { kinds: Record<NoteKind, string>; repeats: Record<Repeat, string> };

export const fetchRange = (from: string, to: string) => api<RangeResponse>(`/calendar?from=${from}&to=${to}`);
/**
 * fresh: recién calculado (el servidor guarda lo de hoy un minuto, porque el número de arriba lo pide cada pantalla).
 * .108: cada respuesta se avisa a quien escucha (onToday): el reloj de los avisos, en cualquier pantalla, sabe al momento
 * cuándo se acaba el tiempo.
 */
export const fetchToday = (fresh = false) => api<TodayResponse>(`/calendar/today${fresh ? "?fresh=1" : ""}`).then((r) => {
    const d = { ...r, clock_offset: r.server_now ? Date.parse(r.server_now) - Date.now() : 0 };
    lastToday = d;
    todayListeners.forEach((fn) => fn(d));
    return d;
});
let lastToday: TodayResponse | null = null;
const todayListeners = new Set<(d: TodayResponse) => void>();
/** Escuchar cada "hoy" que llega (de cualquier pantalla); devuelve cómo dejar de escuchar. */
export const onToday = (fn: (d: TodayResponse) => void) => {
    todayListeners.add(fn);
    if (lastToday) fn(lastToday);
    return () => { todayListeners.delete(fn); };
};
/** .108: el reloj de una tarea de hoy: empezar (o seguir), pausar, +5 min o "Más tarde". */
export const timerAction = (action: TimerAction, item: { item_key: string; due_date: string }) =>
    api<{ message: string }>(`/calendar/timer/${action}`, "POST", { item_key: item.item_key, due_date: item.due_date });

/** Avisa que algo del calendario cambió (se tildó, se anotó, se pagó): el cuadro "Hoy" y el número de arriba se actualizan. */
const CHANGED = "calendar:changed";
export const notifyCalendarChanged = () => window.dispatchEvent(new Event(CHANGED));
export const onCalendarChanged = (fn: () => void) => {
    window.addEventListener(CHANGED, fn);
    return () => window.removeEventListener(CHANGED, fn);
};
export const fetchCalendarOptions = () => api<CalendarOptions>("/calendar/options");
export const saveNote = (id: number | null, body: NoteFields & { priority?: Priority; minutes?: number }) =>
    api<{ message: string }>(id ? `/calendar/notes/${id}` : "/calendar/notes", id ? "PUT" : "POST", body);
export const archiveNote = (id: number) => api<{ message: string }>(`/calendar/notes/${id}/archive`, "POST");
export const markItem = (item: CalendarItem, status: "done" | "dismissed", note?: string) =>
    api<{ message: string }>("/calendar/marks", "POST", { item_key: item.item_key, due_date: item.due_date, status, note: note || null });
export const unmarkItem = (item: CalendarItem) =>
    api<{ message: string }>("/calendar/marks", "DELETE", { item_key: item.item_key, due_date: item.due_date });
export const fetchCalendarSettings = () => api<CalendarSettings>("/calendar/settings");
export const saveCalendarSettings = (rules: Record<string, { on: boolean; weekday?: number; apart?: boolean }>) =>
    api<CalendarSettings & { message: string }>("/calendar/settings", "PUT", { rules });
/** .107: la prioridad o los minutos de una o varias cosas, para todos los días ("expense:*": todos los gastos fijos). */
export const saveItemPlan = (items: { item_key: string; priority?: Priority; minutes?: number }[]) =>
    api<{ message: string }>("/calendar/item-plan", "PUT", { items });
/** .107: el orden arrastrado de un grupo de prioridad, de arriba hacia abajo (la que llegó de otro grupo toma esta prioridad). */
export const saveOrder = (priority: Priority, itemKeys: string[]) =>
    api<{ message: string }>("/calendar/order", "PUT", { priority, item_keys: itemKeys });
/**
 * 24/12/2026, la prioridad libre: pasa una cosa a otra etapa, también desde Urgente. scope: solo ese día (date; hoy si no va) o
 * siempre. order: el grupo donde se soltó, de arriba hacia abajo (planKey). Devuelve la clave de «Deshacer».
 */
export const moveItem = (item: { item_key: string; due_date: string }, priority: Priority, scope: "today" | "always", extra: { order?: string[]; date?: string } = {}) =>
    api<{ message: string; undo: string }>("/calendar/move", "PUT", { item_key: item.item_key, due_date: item.due_date, priority, scope, ...extra });
export const undoMove = (undo: string) => api<{ message: string }>("/calendar/move/undo", "POST", { undo });
export const savePhrase = (phrase: string) => api<{ message: string; phrase: string }>("/calendar/phrase", "PUT", { phrase });
/** 24/12/2026: la IA escribe la frase de hoy (una vez al día) y su interruptor. */
export const writeAdvice = () => api<{ written: boolean }>("/calendar/advice", "POST");
export const saveAdviceAi = (on: boolean) => api<{ message: string }>("/calendar/advice-ai", "PUT", { on });
/** «Ocultar por hoy»: se recuerda en este equipo (es una comodidad: si se pierde, la tarjeta vuelve a salir). */
const HIDDEN = "tudia.asistente.oculto";
export const assistantHidden = (day: string) => { try { return localStorage.getItem(HIDDEN) === day; } catch { return false; } };
export const hideAssistant = (day: string | null) => { try { if (day) localStorage.setItem(HIDDEN, day); else localStorage.removeItem(HIDDEN); } catch { /* sin almacenamiento: solo por esta vez */ } };
export const resetOrder = () => api<{ message: string }>("/calendar/order", "DELETE");
/** .108 "Tu hora": la zona de las horas del calendario (todo lo demás del sistema sigue en hora de Venezuela). */
export const saveTimezone = (timezone: string) => api<{ message: string }>("/calendar/timezone", "PUT", { timezone });
export const VENEZUELA: CalendarZone = { key: "America/Caracas", label: "Venezuela" };

/** La rutina de todos los días va aparte, debajo de lo propio del día. */
export const isRoutine = (i: CalendarItem) => i.group === "daily";
/** .67: Meta Ads y los editores van en su propio bloque, entre lo propio del día y la rutina. */
export const isMeta = (i: CalendarItem) => i.group === "meta";
/** Lo propio del día: notas, pagos y las revisiones de la semana o del mes. */
export const isOwn = (i: CalendarItem) => i.group === null && !isDecisions(i);
/** Se tildó sola: no se puede deshacer (el sistema la vuelve a mirar). */
export const isAutoDone = (i: CalendarItem) => i.mark?.source === "auto";
/** El gasto fijo que se paga con "Registrar pago", si lo tiene. */
export const payTarget = (i: CalendarItem) => i.actions.find((a) => a.pay)?.pay ?? null;
/**
 * .250: las tareas que se tildan solas cuando cada persona tiene su pago registrado. La misma lista del servidor
 * (Calendar::PAID_BY_PAYMENT), que tampoco deja tildarlas a mano: la casilla y «Ya está hecha» abren «Registrar pago».
 */
export const PAID_BY_PAYMENT = ["rule:sellers_pay", "rule:editor_leader_pay"];
/** .250: «Registrar pago» de la primera persona del equipo que falta, si hay alguna. */
export const teamTarget = (i: CalendarItem) => i.actions.find((a) => a.team)?.team ?? null;
/** .250: una tarea de pago al equipo sin nada que pagar todavía (la semana no terminó): no se tilda a mano. */
export const locked = (i: CalendarItem) => PAID_BY_PAYMENT.includes(i.item_key) && teamTarget(i) === null;
/** .250: «Registrar pago» (sale de la caja ese día) y «Anular» con el motivo (vuelve a quedar por pagar). */
export const registerTeamPayment = (body: {
    kind: TeamPayTarget["kind"]; user_id: number; period_start: string; period_end: string; amount: string; currency: string; rate?: string; paid_at: string;
    financial_account_id: number | null;
}) => api<{ message: string }>("/finance/team-payments", "POST", body);
export const voidTeamPayment = (id: number, reason: string) => api<{ message: string }>(`/finance/team-payments/${id}/void`, "POST", { reason });

/* ── Fechas "AAAA-MM-DD" (al mediodía, para no pelear con las zonas horarias) ── */

export const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const WEEKDAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
export const WEEKDAYS_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const at = (ymd: string) => new Date(`${ymd}T12:00:00`);
const ymdOf = (d: Date) => d.toLocaleDateString("en-CA");

export const addDays = (ymd: string, n: number) => {
    const d = at(ymd);
    d.setDate(d.getDate() + n);
    return ymdOf(d);
};
/** 1 = lunes … 7 = domingo. */
export const weekdayOf = (ymd: string) => at(ymd).getDay() || 7;
export const mondayOf = (ymd: string) => addDays(ymd, 1 - weekdayOf(ymd));
export const monthStart = (ymd: string) => `${ymd.slice(0, 7)}-01`;
export const shiftMonth = (ymd: string, n: number) => {
    const d = at(monthStart(ymd));
    d.setMonth(d.getMonth() + n);
    return ymdOf(d);
};
export const daysInMonth = (ymd: string) => new Date(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)), 0).getDate();

/** Las semanas (de lunes a domingo) que cubren el mes, para la vista de mes. */
export const monthWeeks = (ymd: string): string[][] => {
    const first = monthStart(ymd);
    const last = `${ymd.slice(0, 7)}-${String(daysInMonth(ymd)).padStart(2, "0")}`;
    const weeks: string[][] = [];
    for (let d = mondayOf(first); d <= last; d = addDays(d, 7)) {
        weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
    }
    return weeks;
};

export const monthLabel = (ymd: string) => `${MONTHS[Number(ymd.slice(5, 7)) - 1]} ${ymd.slice(0, 4)}`;
/** La primera letra en mayúscula ("Jueves 29 de octubre"; el "capitalize" del CSS pondría "De Octubre"). */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "jueves 29 de octubre". */
export const longDate = (ymd: string) => `${WEEKDAYS[weekdayOf(ymd) - 1]} ${Number(ymd.slice(8, 10))} de ${MONTHS[Number(ymd.slice(5, 7)) - 1]}`;
/** "jue 22/10". */
export const shortDate = (ymd: string) => `${WEEKDAYS_SHORT[weekdayOf(ymd) - 1].toLowerCase()} ${Number(ymd.slice(8, 10))}/${Number(ymd.slice(5, 7))}`;

/** Cómo se ve cada tipo: pago en verde, tarea en azul, revisión de números en morado. */
export const TYPE_META: Record<ItemType, { label: string; color: "success" | "info" | "secondary" }> = {
    payment: { label: "Pago", color: "success" },
    task: { label: "Tarea", color: "info" },
    review: { label: "Revisión", color: "secondary" },
};

/** "weekdays" (de lunes a viernes) es un atajo de "weekly" con esos cinco días. */
export type RepeatPick = Repeat | "weekdays";
/** Cuál del mes: "el primer jueves", "el último viernes". */
export const NTH = ["primer", "segundo", "tercer", "cuarto", "último"];
/** Cuál de su mes es una fecha (el 5.º cuenta como el último). */
export const nthOf = (ymd: string) => Math.min(5, Math.ceil(Number(ymd.slice(8, 10)) / 7));

/** Las opciones de "Se repite", con el día de la fecha elegida: "Cada mes (el día 5)". */
export const repeatChoices = (date: string): { value: RepeatPick; label: string }[] => {
    const dayNum = date ? Number(date.slice(8, 10)) : 0;
    return [
        { value: "none", label: "Una vez, solo ese día" },
        { value: "daily", label: "De lunes a sábado" },
        { value: "weekdays", label: "De lunes a viernes" },
        { value: "weekly", label: "Los días que marque" },
        { value: "every_days", label: "Cada cierto número de días" },
        { value: "monthly", label: date ? (dayNum >= 31 ? "Cada mes (el último día)" : `Cada mes (el día ${dayNum})`) : "Cada mes" },
        { value: "monthly_weekday", label: "Cada mes, un lunes, martes…" },
        { value: "twice_monthly", label: "El 15 y el último de cada mes" },
    ];
};

/** .129: los días marcados de una nota semanal (la de antes, sin días, es la de su fecha). */
export const repeatDaysOf = (f: NoteFields): number[] => f.repeat_days ?? (f.date ? [weekdayOf(f.date)] : []);

/** .129: lo que eligió, en una frase: "Se repite cada semana, los martes y jueves, desde el 10/11 hasta el 30/11." */
export const repeatSentence = (f: NoteFields): string | null => {
    if (f.repeat === "none" || !f.date) return null;
    const dm = (ymd: string) => `${Number(ymd.slice(8, 10))}/${Number(ymd.slice(5, 7))}`;
    const plural = (w: string) => (w === "sábado" || w === "domingo" ? `${w}s` : w);
    const names = [...repeatDaysOf(f)].sort((a, b) => a - b).map((d) => plural(WEEKDAYS[d - 1]));
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}` : names[0];
    const every = f.repeat_every ?? 1;
    const dayNum = Number(f.date.slice(8, 10));
    const what: Record<Exclude<Repeat, "none">, string | null> = {
        daily: "todos los días, de lunes a sábado",
        weekly: names.length === 5 && !names.includes("sábados") && !names.includes("domingos") ? `de lunes a viernes${every > 1 ? `, cada ${every} semanas` : ""}` : list ? `${every > 1 ? `cada ${every} semanas` : "cada semana"}, los ${list}` : null,
        every_days: every >= 2 && every <= 60 ? `cada ${every} días` : null,
        monthly: dayNum >= 31 ? "cada mes, el último día" : `cada mes, el día ${dayNum}`,
        monthly_weekday: names[0] ? `cada mes, el ${NTH[every - 1] ?? NTH[0]} ${WEEKDAYS[repeatDaysOf(f)[0] - 1]}` : null,
        twice_monthly: "el 15 y el último de cada mes",
    };
    const text = what[f.repeat];
    return text ? `Se repite ${text}, desde el ${dm(f.date)}${f.repeat_until ? ` hasta el ${dm(f.repeat_until)}` : ", sin fecha de fin"}.` : null;
};

export const isClosed = (i: CalendarItem) => i.status === "done" || i.status === "dismissed";

/* ── .107 "Tu día" ── */

export const PRIORITIES: { key: Priority; label: string; hint: string }[] = [
    { key: "urgente", label: "Urgente", hint: "lo primero" },
    { key: "alta", label: "Alta", hint: "lo importante" },
    { key: "normal", label: "Normal", hint: "lo de siempre" },
    { key: "baja", label: "Baja", hint: "puede esperar" },
];
/** Los minutos que se eligen con un toque. */
export const MINUTE_CHOICES = [5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240];
/** Una cosa en un día (la misma nota puede salir en otro día). */
export const planKey = (i: { item_key: string; due_date: string }) => `${i.item_key}|${i.due_date}`;
/** "5 min", "1 h 25 min". */
export const minutesText = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
/** Dónde se hace: la rutina, Meta Ads, un pago o una nota tuya. */
export const whereOf = (i: CalendarItem) =>
    isDecisions(i) ? "Por decidir" : i.group === "daily" ? "Rutina" : i.group === "meta" ? "Meta Ads y editores" : i.type === "payment" ? "Pago"
        : i.source !== "system" ? (i.source === "assistant" ? "Nota de tu asistente" : "Tu nota") : i.type === "review" ? "Revisión de números" : "Tarea fija";

/** Una nota nueva en esa fecha: una tarea de ese día. */
export const emptyNote = (date: string): NoteFields => ({ title: "", details: null, date, time: null, kind: "task", repeat: "none", repeat_until: null,
    repeat_days: null, repeat_every: null });
/** .107: lo que se elige al anotar, además de la nota: prioridad normal y 15 minutos. */
export const NOTE_PLAN = { priority: "normal" as Priority, minutes: 15 };

/** El color de cada etapa: rojo lo urgente, ámbar lo de prioridad alta; lo demás en grises (siempre con su nombre al lado). */
export const stageColor = (key: StageKey, t: Tokens) =>
    key === "urgent" ? t.red : key === "alta" ? t.amber : key === "normal" ? t.ink : key === "baja" ? t.gray : t.muted;

/** "Hecho por Francisco · 29/10 15:46", o "Se tildó sola: …". */
export const markLine = (item: CalendarItem) => {
    const m = item.mark;
    if (!m) return null;
    if (m.source === "auto") return `Se tildó sola: ${m.note ?? "el sistema vio que ya está hecho."}`;
    // .108: la hora en "Tu hora"
    const at = m.at_zone ?? m.at;
    const when = at ? ` · ${shortDate(at.slice(0, 10)).split(" ")[1]} ${at.slice(11, 16)}` : "";
    return `${m.status === "done" ? "Hecho" : "Descartado"}${m.by ? ` por ${m.by}` : ""}${when}${m.note ? ` · ${m.note}` : ""}`;
};
