// src/components/calendar/hours.ts
// «Tu día» por horas (dueño, 24/12/2026: «que se vean como un bloque de tiempo por horas… desde las 7 de la mañana hasta las 7
// de la noche»): las llamadas y las cuentas de la pantalla. Quién se corre, qué cabe y qué se junta lo decide el servidor
// (Calendar\Rules\DayHours); aquí solo se dibuja y se adelanta lo que se ve mientras contesta. Las horas son minutos desde la
// medianoche en la hora del dueño (540 = 9:00).
import { api } from "../finance/finance";
import { CalendarItem, Priority, WEEKDAYS, addDays, isClosed, planKey, priorityOf, weekdayOf } from "./calendar";

export const DAY_START = 420;
export const DAY_END = 1140;
export const STEP = 15;
/** El cuarto de hora que queda a unos 15 minutos de ahora (entre 13 y 27): las horas van de 15 en 15 y nunca se queda corto. */
export const quarterAfter = (now: number) => Math.min(24 * 60 - STEP, Math.ceil((now + STEP - 2) / STEP) * STEP);
/** Cuánto pasa a durar algo que terminaba a las `end` para que le queden unos 15 minutos más desde ahora. */
export const stretched = (minutes: number, end: number, now: number) => Math.min(240, minutes + STEP * Math.max(1, Math.ceil((now + STEP - 2 - end) / STEP)));

export type HourScope = "day" | "weekday" | "always";
export type Alarm = "both" | "end" | "none";
export const ALARMS: { key: Alarm; label: string }[] = [
    { key: "both", label: "Al empezar y al terminar" }, { key: "end", label: "Solo al terminar" }, { key: "none", label: "Sin alarma" },
];
/** start null: sin hora. Solo va lo que cambia. */
export type HourPatch = { start?: number | null; minutes?: number; priority?: Priority; alarm?: Alarm };
/** Lo programado de la IA (AgentDay en el servidor); asks: espera el «sí» del dueño. */
export type AgentTask = { title: string; short: string; start: number; minutes: number; asks: boolean };
export type Block = { start: number; end: number; items: CalendarItem[]; either: boolean };

type Ref = { item_key: string; due_date: string };
type Saved = { message: string; undo: string };
export const saveHours = (item: Ref, date: string, scope: HourScope, patch: HourPatch, extra: { whole?: boolean; join?: boolean; room?: boolean } = {}) =>
    api<Saved>("/calendar/hours", "PUT", { item_key: item.item_key, due_date: item.due_date, date, scope, ...patch, ...extra });
export const arrangeDay = (date: string) => api<Saved>("/calendar/hours/arrange", "POST", { date });
export const arrangeWeek = (date: string, to: string) => api<Saved>("/calendar/hours/arrange", "POST", { date, to });
export const clearHours = (date: string) => api<Saved>("/calendar/hours", "DELETE", { date });
export const undoHours = (undo: string) => api<{ message: string }>("/calendar/hours/undo", "POST", { undo });
export const saveBlock = (itemKeys: string[], either: boolean) => api<{ message: string }>("/calendar/blocks", "PUT", { item_keys: itemKeys, either });
/** Pasa una nota a otro día; con patch, ya con su hora (las que chocan se corren). */
export const moveToDay = (item: Ref, to: string, patch: HourPatch = {}) => api<Saved>("/calendar/day", "PUT", { item_key: item.item_key, due_date: item.due_date, to, ...patch, room: true });
/** Pasa varias notas al mismo día («Puede esperar»), con un solo «Deshacer». */
export const moveDays = (items: Ref[], to: string) => api<Saved>("/calendar/days", "PUT", { items: items.map(({ item_key, due_date }) => ({ item_key, due_date })), to });
export const saveDayStart = (start: number) => api<{ message: string }>("/calendar/day-start", "PUT", { start });

/** 540 → "9:00". */
export const hourText = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
/** 540 → "09:00" (para zonedMs). */
export const hourPad = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** La prioridad que tiene ese día (la de solo hoy gana). */
export const priorityNow = (i: CalendarItem): Priority => (i.stage ? priorityOf(i.stage) : null) ?? i.day_priority ?? i.priority;
export const startOf = (i: CalendarItem): number | null => i.start ?? null;

/** Las del bloque, en una clave que no depende del orden (DayHours::groupKey). */
export const groupKey = (items: CalendarItem[]) => [...new Set(items.map((i) => i.item_key))].sort().join(",");

/** Lo que empieza a la misma hora va junto y dura lo que la más larga. */
export const blocksOf = (items: CalendarItem[], choices: string[] = []): Block[] => {
    const at = new Map<number, CalendarItem[]>();
    for (const i of items) { const s = startOf(i); if (s !== null) at.set(s, [...(at.get(s) ?? []), i]); }
    return [...at.entries()].sort(([a], [b]) => a - b)
        .map(([start, list]) => ({ start, end: start + Math.max(1, ...list.map((i) => i.minutes)), items: list, either: list.length > 1 && choices.includes(groupKey(list)) }));
};
/** La más larga de un bloque: su reloj es el del bloque entero. */
export const longestOf = (items: CalendarItem[]) => items.reduce((a, b) => (b.minutes > a.minutes ? b : a));

/** Dos bloques abiertos que se pisan sin ser el mismo: «Se cruzan». */
export const crossings = (blocks: Block[]): [Block, Block][] => {
    const open = blocks.map((b) => ({ ...b, items: b.items.filter((i) => !isClosed(i)) })).filter((b) => b.items.length > 0)
        .map((b) => ({ ...b, end: b.start + Math.max(...b.items.map((i) => i.minutes)) }));
    return open.flatMap((b, n) => (open[n + 1] && open[n + 1].start < b.end ? [[b, open[n + 1]] as [Block, Block]] : []));
};

/** Dónde caería al soltarla ahí: con otra (junto con) o sola. Es un adelanto: lo confirma el servidor. */
export const landing = (items: CalendarItem[], item: CalendarItem, raw: number): { start: number; end: number; with: string | null } => {
    const snapped = Math.round(raw / STEP) * STEP;
    const start = Math.max(DAY_START, item.earliest ?? 0, Math.min(DAY_END - item.minutes, snapped));
    const on = blocksOf(items.filter((i) => !isClosed(i) && planKey(i) !== planKey(item))).find((b) => b.start <= start && start < b.end && b.start >= (item.earliest ?? 0));
    return on ? { start: on.start, end: Math.max(on.end, on.start + item.minutes), with: on.items[0].title } : { start, end: start + item.minutes, with: null };
};

/** Lo que se pisa va lado a lado: en qué columna y entre cuántas. */
export const columnsOf = <T extends { start: number; end: number }>(list: T[]): { at: T; column: number; of: number }[] => {
    const ends: number[] = [];
    const placed = list.map((at) => {
        let column = ends.findIndex((e) => e <= at.start);
        if (column < 0) column = ends.length;
        ends[column] = at.end;
        return { at, column };
    });
    return placed.map((p) => ({ ...p, of: 1 + Math.max(...placed.filter((o) => o.at.start < p.at.end && p.at.start < o.at.end).map((o) => o.column)) }));
};

/** «todos los lunes», «todos los sábados». */
export const everyWeekday = (date: string) => { const w = WEEKDAYS[weekdayOf(date) - 1]; return `todos los ${w}${weekdayOf(date) > 5 ? "s" : ""}`; };

/** El día que sigue para trabajar (ni domingo ni feriado). */
export const nextWorkday = (d: string, holidays: string[] = []) => {
    let next = addDays(d, 1);
    for (let i = 0; i < 7 && (weekdayOf(next) === 7 || holidays.includes(next)); i++) next = addDays(next, 1);
    return next;
};
