// src/components/calendar/views.ts
// La semana y el mes por horas (dueño, 24/12/2026: «organizar de manera perfecta mi día, mi semana y mi mes»): lo que las dos
// pantallas miran igual. Lo especial de una fecha (un pago, una revisión, una nota) resalta; lo de todos los días va en gris y en
// el mes no se repite, solo suma. Una nota se pasa de día; lo demás cambia de hora, no de día: de su día dependen los reportes.
import { CalendarItem, addDays, isClosed, isDecisions, isOwn, planKey, shortDate, weekdayOf } from "./calendar";
import { DAY_END, DAY_START, STEP } from "./hours";

/** Un día en la semana o en el mes. off: no se trabaja. items undefined: todavía cargando. */
export type DayView = { date: string; items: CalendarItem[] | undefined; off: "domingo" | "feriado" | null; past: boolean; today: boolean };

/** ¿Es de casi todos los días? (como Schedule::isRoutine en el servidor: cinco o más por semana). */
const everyDay = ({ note_fields: f }: CalendarItem) =>
    !!f && (f.repeat === "daily" || (f.repeat === "weekly" && (f.repeat_days?.length ?? 1) >= 5 && (f.repeat_every ?? 1) <= 1));
export const isSpecial = (i: CalendarItem) => isOwn(i) && !everyDay(i);

/** Lo que se ve en la semana y el mes: lo descartado no. */
export const shown = (items: CalendarItem[] | undefined) => (items ?? []).filter((i) => i.status !== "dismissed");
/** Lo propio de esa fecha: hoy trae también lo atrasado, que en el mes ya se ve en su día. */
export const ownOf = (d: DayView) => shown(d.items).filter((i) => i.due_date === d.date || i.date === d.date);
/** Lo que falta por hacer ese día (lo que quedó libre en «una u otra» no suma). */
export const pendingOf = (items: CalendarItem[] | undefined) => (items ?? []).filter((i) => !isClosed(i) && i.status !== "missed" && !i.freed_by);
export const minutesOf = (items: CalendarItem[]) => items.reduce((n, i) => n + i.minutes, 0);
/** El trabajo de un día: lo que falta o, si ya pasó, lo que se hizo. */
export const workOf = (d: DayView) => minutesOf(d.past ? (d.items ?? []).filter((i) => i.status === "done") : pendingOf(d.items));

/** Por hora, y lo que no tiene, al final. */
export const byHour = (items: CalendarItem[]) => [...items].sort((a, b) => (a.start ?? 9999) - (b.start ?? 9999));

/** Los que tienen su día en «Recordatorios fijos». */
const WEEKDAY_RULES = ["rule:sellers_pay", "rule:agencies_pay", "rule:review_week", "rule:editors_week", "rule:learnings_week"];
/** Por qué no se pasa a otro día (null: es una nota, sí se pasa). */
export const fixedDay = (i: CalendarItem): string | null => {
    if (i.note_id !== null) return null;
    if (isDecisions(i) || i.group !== null) return "Esta sale cada día que hace falta: aquí le cambias la hora, no el día.";
    const where = i.item_key.startsWith("expense:") ? " Su día se cambia en Finanzas." : WEEKDAY_RULES.includes(i.item_key) ? " Su día se cambia en «Recordatorios fijos»." : "";
    return `${i.type === "payment" ? "Un pago" : i.type === "review" ? "Una revisión" : "Esta tarea"} cambia de hora, no de día: de su día dependen tus reportes.${where}`;
};

/** Por qué no se puede soltar ahí (null: se puede). */
export const cannotDrop = (item: CalendarItem, from: string, to: DayView): string | null => {
    if (to.past) return "Ese día ya pasó.";
    if (to.date === from) return null;
    const fixed = fixedDay(item);
    if (fixed) return fixed;
    if (to.off) return to.off === "domingo" ? "El domingo no se trabaja." : "Ese día es feriado: no se trabaja.";
    return to.items?.some((i) => i.item_key === item.item_key && planKey(i) !== planKey(item)) ? "Ese día ya sale esta misma tarea." : null;
};

/** A qué hora caería: de 15 en 15, sin salirse del día ni quedar antes de ahora. */
export const snap = (item: CalendarItem, minute: number, now: number | null) => {
    const first = Math.max(DAY_START, item.earliest ?? 0, now === null ? 0 : Math.ceil(now / STEP) * STEP);
    return Math.max(first, Math.min(DAY_END - Math.max(STEP, item.minutes), Math.round(minute / STEP) * STEP));
};

/** Los días a los que se puede pasar una nota, de hoy en adelante (sin domingos ni los feriados que se conocen). */
export const dayChoices = (today: string, own: string, holidays: string[]): { value: string; label: string }[] => {
    const out: { value: string; label: string }[] = [];
    for (let n = 0; n <= 60; n++) {
        const d = addDays(today, n);
        if (d === own || (weekdayOf(d) !== 7 && !holidays.includes(d))) out.push({ value: d, label: shortDate(d).replace(/^./, (c) => c.toUpperCase()) });
    }
    if (!out.some((o) => o.value === own)) out.unshift({ value: own, label: shortDate(own).replace(/^./, (c) => c.toUpperCase()) });
    return out;
};
