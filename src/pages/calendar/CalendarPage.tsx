// src/pages/calendar/CalendarPage.tsx
// El calendario del dueño (Etapa 3). .107 "Tu día" (dueño, 2026-11-06: "que mis tareas diarias sean mucho más fáciles de
// organizar, de leer y de hacer, por orden de prioridad, urgencia y tiempo que toman"; "rediseña toda la pantalla… utilizando
// conceptos de gamificación"): la pantalla responde una sola pregunta, "¿qué hago ahora?". De arriba hacia abajo: qué día es
// y qué tan fresco está; la semana (cada día con su anillo de avance; tocar uno lo abre); el marcador (por hacer, el tiempo
// de trabajo que falta y las hechas) con su barra; las etapas del día como un mapa (urgente → alta → normal → baja); la misión
// de ahora en grande, con "Hecho" (la siguiente entra sola); "Lo que sigue" por etapas, que se acomoda arrastrando (se guarda
// para todos los días); lo que tiene hora más tarde; lo hecho hoy, plegado; y mañana, plegado. El orden lo arma el backend
// (Calendar\Rules\DayPlan). Todo se puede deshacer. Solo el Admin (la ruta y el backend).
// .108 (dueño: "un sistema de tiempo de cuánto me debe tomar cada tarea y con notificaciones de que se agotó el tiempo"): la
// misión tiene su reloj (Empezar, Pausar, +5 min, Más tarde, Hecho; uno a la vez, guardado en el sistema); el marcador dice
// lo hecho a tiempo y la racha; "Activar avisos en este equipo" pide el permiso del navegador. Los avisos de "se acabó el
// tiempo" y "ya es la hora" los da CalendarTimerMonitor, en cualquier pantalla.
// 24/12/2026 (dueño: «toda la mañana me aparecen demasiadas tareas… que exclusivamente aparezca lo más esencial»): lo que solo
// espera un sí o un no va en una línea, «Decisiones de hoy (3)», y se resuelve ahí mismo; arriba, su frase en grande; y cualquier
// tarea, también una urgente, se pasa a otra prioridad (arrastrando o en su botón de minutos), solo hoy o siempre.
// Y (dueño: «organizar de manera perfecta mi día, mi semana y mi mes») arriba se elige Día, Semana o Mes: la semana por horas (WeekBoard)
// y el mes con lo especial de cada fecha (MonthBoard); tocar un día abre su lista (DaySheet).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, ButtonBase, Collapse, IconButton, LinearProgress, ListItemIcon, Menu, MenuItem, Skeleton, Stack, Typography } from "@mui/material";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import AddRounded from "@mui/icons-material/AddRounded";
import CalendarMonthRounded from "@mui/icons-material/CalendarMonthRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import EmojiEventsRounded from "@mui/icons-material/EmojiEventsRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import ForumRounded from "@mui/icons-material/ForumRounded";
import EventAvailableRounded from "@mui/icons-material/EventAvailableRounded";
import LocalFireDepartmentRounded from "@mui/icons-material/LocalFireDepartmentRounded";
import NotificationsActiveRounded from "@mui/icons-material/NotificationsActiveRounded";
import HelpOutlineRounded from "@mui/icons-material/HelpOutlineRounded";
import MoreVertRounded from "@mui/icons-material/MoreVertRounded";
import ReplayRounded from "@mui/icons-material/ReplayRounded";
import ReportProblemRounded from "@mui/icons-material/ReportProblemRounded";
import PublicRounded from "@mui/icons-material/PublicRounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { appear, cardSx, geist, inkSx, plural, useTokens } from "../../components/ui/design";
import { Scoreboard, Section, TextAction } from "../../components/ui/designParts";
import { AssistantAiDialog, AssistantCard } from "../../components/calendar/AssistantCard";
import { Interview } from "../../components/calendar/InterviewFlow";
import { InterviewAiDialog, InterviewCard } from "../../components/calendar/InterviewCard";
import { skipInterview, undoInterview } from "../../components/calendar/interview";
import { AutomationPanel } from "../../components/calendar/AutomationPanel";
import { DayPhrase } from "../../components/calendar/DayPhrase";
import { MissionNow } from "../../components/calendar/MissionNow";
import { DaySheet } from "../../components/calendar/DaySheet";
import { Guide } from "../../components/guide/Guide";
import { useGuideStore } from "../../components/guide/stops";
import { MonthBoard } from "../../components/calendar/MonthBoard";
import { WeekBoard } from "../../components/calendar/WeekBoard";
import { DayView, dayChoices } from "../../components/calendar/views";
import { NoteDialog, NoteOpen } from "../../components/calendar/NoteDialog";
import { PlanPatch, Scope } from "../../components/calendar/PlanMenu";
import { RemindersDialog } from "../../components/calendar/RemindersDialog";
import { ZoneDialog } from "../../components/calendar/ZoneDialog";
import { DayBoard } from "../../components/calendar/DayBoard";
import { HourDialog } from "../../components/calendar/HourDialog";
import { TaskRow } from "../../components/calendar/TaskRow";
import { useCalendarActions } from "../../components/calendar/useCalendarActions";
import { DayStat, WeekStrip } from "../../components/calendar/WeekStrip";
import {
    CalendarItem, PlanStage, Priority, RangeResponse, StageKey, TimerAction, TodayResponse, addDays, cap, emptyNote, fetchRange, fetchToday, isClosed, isDecisions,
    VENEZUELA, WEEKDAYS, longDate, markItem, minutesText, mondayOf, monthStart, monthWeeks, shiftMonth, notifyCalendarChanged, onAngleDecided, onToday, planKey, priorityOf, resetOrder, stageOf, saveItemPlan, saveOrder, timerAction, todayCaracas, unmarkItem, assistantHidden, writeAdvice, weekdayOf,
} from "../../components/calendar/calendar";
import { Block, HourPatch, HourScope, arrangeDay, arrangeWeek, blocksOf, clearHours, groupKey, hourPad, landing, moveDays, moveToDay, nextWorkday, saveBlock, saveDayStart, saveHours, undoHours } from "../../components/calendar/hours";
import { clockText, hourIn, minuteIn, runningOf } from "../../components/calendar/timer";

const STAGE_ORDER: StageKey[] = ["urgent", "alta", "normal", "baja", "later"];
const LABELS: Record<StageKey, string> = { urgent: "Urgente", alta: "Alta", normal: "Normal", baja: "Baja", later: "A su hora" };
/** 24/12/2026: el día, la semana o el mes (en la dirección: ?vista=). */
type View = "dia" | "semana" | "mes";
const VIEWS: { key: View; label: string }[] = [{ key: "dia", label: "Día" }, { key: "semana", label: "Semana" }, { key: "mes", label: "Mes" }];
const isYmd = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
const dm = (ymd: string) => `${Number(ymd.slice(8, 10))}/${Number(ymd.slice(5, 7))}`;

/** "Hacerla ahora" se recuerda en este navegador solo por hoy (es una comodidad: si se pierde, manda el orden). */
const PICK = (day: string) => `tudia.ahora.${day}`;
const readPick = (day: string) => { try { return localStorage.getItem(PICK(day)); } catch { return null; } };
const writePick = (day: string, key: string | null) => {
    try { if (key) localStorage.setItem(PICK(day), key); else localStorage.removeItem(PICK(day)); } catch { /* sin almacenamiento: solo por esta vez */ }
};

/** 24/12/2026: la línea que tiene adentro esta cosa («Decisiones de hoy»), si va en una. */
const parentOf = (d: TodayResponse, item: CalendarItem) => [...d.items, ...d.overdue].find((i) => i.children?.some((c) => planKey(c) === planKey(item)));
/** Lo que queda en una línea sin esta parte: ¿alguna abierta? (en una revisión, también lo suyo). */
const lastPart = (parent: CalendarItem, item: CalendarItem) =>
    !parent.children!.some((c) => !isClosed(c) && planKey(c) !== planKey(item)) && (isDecisions(parent) || !!parent.own_done);

/** Marcar una parte: sale de su línea; con la última, la línea queda hecha. */
const applyPart = (d: TodayResponse, parent: CalendarItem, item: CalendarItem, status: "done" | "dismissed"): TodayResponse => {
    const children = parent.children!.map((c) => (planKey(c) === planKey(item) ? { ...c, status } : c));
    if (lastPart(parent, item)) return applyMark({ ...d, items: d.items.map((i) => (i === parent ? { ...i, children } : i)), overdue: d.overdue.map((i) => (i === parent ? { ...i, children } : i)) }, { ...parent, children: undefined }, "done");
    const left = children.filter((c) => !isClosed(c)).length;
    const next = { ...parent, children, minutes: Math.max(0, parent.minutes - item.minutes), title: isDecisions(parent) ? `Decisiones de hoy (${left})` : parent.title };
    const swap = (i: CalendarItem) => (i === parent ? next : i);
    return { ...d, items: d.items.map(swap), overdue: d.overdue.map(swap), minutes_left: Math.max(0, d.minutes_left - item.minutes) };
};

/** Lo que se ve al marcar algo, antes de que el servidor conteste: cambia su estado y sale del orden del día. */
const applyMark = (d: TodayResponse, item: CalendarItem, status: "done" | "dismissed"): TodayResponse => {
    const parent = parentOf(d, item);
    if (parent) return applyPart(d, parent, item, status);
    const pk = planKey(item);
    const set = (i: CalendarItem) => (planKey(i) === pk ? { ...i, status, children: i.children?.map((c) => (isClosed(c) ? c : { ...c, status })) } : i);
    // lo atrasado que se resuelve pasa a "resuelto hoy" (cuenta en lo hecho de hoy)
    const late = d.overdue.find((i) => planKey(i) === pk);
    return {
        ...d,
        items: d.items.map(set),
        overdue: d.overdue.filter((i) => planKey(i) !== pk),
        resolved: late ? [...(d.resolved ?? []), { ...late, status }] : d.resolved ?? [],
        plan: d.plan.map((s) => ({ ...s, items: s.items.filter((x) => planKey(x) !== pk), minutes: s.items.some((x) => planKey(x) === pk) ? s.minutes - item.minutes : s.minutes }))
            .filter((s) => s.items.length > 0),
        minutes_left: Math.max(0, d.minutes_left - item.minutes),
    };
};

/** Lo que se ve al arrastrar: el grupo de esa prioridad en el orden nuevo (la que llegó de otro grupo sale del suyo). */
const orderPlan = (plan: PlanStage[], byKey: Record<string, CalendarItem>, p: Priority, keys: string[]): PlanStage[] => {
    const entries = plan.flatMap((s) => s.items);
    return STAGE_ORDER.map((key) => {
        const list = key === stageOf(p) ? keys.map((k) => entries.find((e) => planKey(e) === k)).filter((e): e is PlanStage["items"][number] => !!e)
            : (plan.find((s) => s.key === key)?.items ?? []).filter((e) => !keys.includes(planKey(e)));
        return { key, label: LABELS[key], minutes: list.reduce((n, x) => n + (byKey[planKey(x)]?.minutes ?? 0), 0), items: list };
    }).filter((s) => s.items.length > 0);
};
const withStage = (items: CalendarItem[], p: Priority, keys: string[]) => items.map((i) => (keys.includes(planKey(i)) && !isClosed(i) ? { ...i, stage: stageOf(p) } : i));

/** .108: los avisos del navegador en este equipo: "default" (sin preguntar), "granted", "denied" o "none" (no hay). */
const notifPermission = (): NotificationPermission | "none" => (typeof window !== "undefined" && "Notification" in window ? Notification.permission : "none");
const NOTIF_SKIP = "tudia.avisos.despues";
const skipped = () => { try { return localStorage.getItem(NOTIF_SKIP) === todayCaracas(); } catch { return false; } };

/** Lo que el reloj ya hizo, en palabras: "En pausa · 3:20", "12 min · a tiempo". */
const timingText = (t: TodayResponse["timers"][string] | undefined) => {
    if (!t) return undefined;
    if (t.finished) return `${minutesText(Math.max(1, Math.round(t.spent_seconds / 60)))} · ${t.on_time ? "a tiempo" : "más de lo pensado"}`;
    if (t.started_at) return "Corriendo";
    return t.spent_seconds > 0 ? `En pausa · ${clockText(t.spent_seconds)}` : undefined;
};

const PageSkeleton: React.FC = () => (
    <Box>
        <Skeleton width={160} height={34} />
        <Skeleton variant="rounded" height={64} sx={{ mt: 2, borderRadius: "10px" }} />
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, mt: 2 }}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={58} />)}</Box>
        <Skeleton variant="rounded" height={170} sx={{ mt: 2, borderRadius: "10px" }} />
        {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={58} sx={{ mt: 1, borderRadius: "10px" }} />)}
    </Box>
);

/** El aviso de abajo con "Deshacer" (todo se puede deshacer). */
const UndoLine: React.FC<{ text: string; onUndo: () => void }> = ({ text, onUndo }) => (
    <span>{text} · <TextAction onClick={onUndo} sx={{ color: "inherit", fontWeight: 600 }}>Deshacer</TextAction></span>
);

export const CalendarPage: React.FC = () => {
    const t = useTokens();
    const today = todayCaracas();
    const [params, setParams] = useSearchParams();
    const asked = params.get("dia");
    const selected = isYmd(asked) ? asked : today;
    const seen = params.get("vista");
    const view: View = seen === "semana" || seen === "mes" ? seen : "dia";
    const go = (v: View, d: string) => setParams({ ...(v === "dia" ? {} : { vista: v }), ...(d === today ? {} : { dia: d }) }, { replace: v === view });
    const select = (d: string) => go("dia", d);

    const [data, setData] = useState<TodayResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
    const [week, setWeek] = useState<RangeResponse | null>(null);
    const [tick, setTick] = useState(0);
    const [slow, setSlow] = useState(false);
    const [cheer, setCheer] = useState<string | null>(null);
    const [picked, setPicked] = useState<string | null>(() => readPick(today));
    const [busy, setBusy] = useState<string | null>(null);
    const [dialog, setDialog] = useState<NoteOpen | null>(null);
    const [remindersOpen, setRemindersOpen] = useState(false);
    const [zoneOpen, setZoneOpen] = useState(false);
    const [aiOpen, setAiOpen] = useState(false); // la IA de «Tu asistente»: encenderla o apagarla
    const [writing, setWriting] = useState(false);
    const [asking, setAsking] = useState(false); // «Tu entrevista de la mañana»: mientras contesta, lo demás del día se esconde
    const [talkAi, setTalkAi] = useState(false); // la ventana de su IA
    const [fresh, setFresh] = useState(false); // la acaba de poner en su día
    const [taken, setTaken] = useState<{ row: "wait" | "cross"; at: TodayResponse | null } | null>(null); // consejo recién aceptado: se quita ya, sin esperar lo nuevo del servidor
    const [quiet, setQuiet] = useState(() => assistantHidden(today)); // escondió «Tu asistente» por hoy
    const [month, setMonth] = useState<RangeResponse | null>(null);
    const [listOf, setListOf] = useState<string | null>(null); // la lista de un día, en la semana o el mes
    const [menu, setMenu] = useState<HTMLElement | null>(null);
    const [doneOpen, setDoneOpen] = useState(false);
    const [nextOpen, setNextOpen] = useState(false);
    const [hourOf, setHourOf] = useState<{ key: string; date: string } | null>(null); // la ventana de una tarea (planKey y el día en que se mira)
    const [clock, setClock] = useState(() => Date.now()); // la línea roja de las horas
    const [notif, setNotif] = useState(notifPermission);
    const [notifLater, setNotifLater] = useState(skipped);

    const refresh = useCallback(() => setTick((x) => x + 1), []);
    const changed = useCallback(() => { refresh(); notifyCalendarChanged(); }, [refresh]);
    const { actions: payActions, onStage, payDialog } = useCalendarActions(refresh);
    useEffect(() => onAngleDecided(refresh), [refresh]); // .116: la tarea del ángulo se va al decidir

    // Lo de hoy (recién calculado después de un cambio) y, cada minuto mientras está abierta, lo que diga el servidor (lo que
    // tiene hora sube a urgente cuando llega su hora)
    // .108: lo de hoy llega de cualquier lado (esta pantalla, el aviso del reloj, el ícono del calendario): se queda lo más
    // nuevo según la hora del servidor (dos pedidos seguidos pueden contestar al revés)
    useEffect(() => onToday((r) => {
        setData((prev) => (!prev || !prev.server_now || r.server_now >= prev.server_now ? r : prev));
        setError(null);
        setFetchedAt(new Date());
    }), []);
    const loadToday = useCallback((fresh: boolean) => fetchToday(fresh).then(() => undefined).catch((e: Error) => setError(e.message)), []);
    useEffect(() => { loadToday(tick > 0); }, [tick, loadToday]);
    useEffect(() => {
        const id = window.setInterval(() => { if (!document.hidden) loadToday(false); }, 60_000);
        return () => window.clearInterval(id);
    }, [loadToday]);
    // «Tu asistente»: si falta la frase de hoy, la IA la escribe una sola vez (el servidor no deja pedirla dos)
    const ask = !!data?.advice?.ask && view === "dia" && selected === today && !quiet;
    useEffect(() => {
        if (!ask) return;
        setWriting(true);
        writeAdvice().then(() => fetchToday(true)).catch(() => undefined).finally(() => setWriting(false));
    }, [ask]);
    useEffect(() => {
        const id = window.setInterval(() => setClock(Date.now()), 20_000);
        return () => window.clearInterval(id);
    }, []);
    useEffect(() => {
        if (data || error) return;
        const id = window.setTimeout(() => setSlow(true), 8000);
        return () => window.clearTimeout(id);
    }, [data, error]);

    // La semana del día elegido (de lunes a sábado), y el día que sigue a hoy para "Mañana"
    const monday = mondayOf(selected);
    const weekDays = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(monday, i)), [monday]);
    // Revisión en pantalla (16/12/2026): se pide hasta el domingo (la semana de arriba sigue de lunes a sábado): antes, al abrir un
    // domingo, su día nunca llegaba y el recuadro gris de «cargando» no se quitaba
    const sunday = addDays(monday, 6);
    const tomorrow = nextWorkday(today, data?.holidays);
    const tomorrowInWeek = weekDays.includes(tomorrow);
    const [nextDay, setNextDay] = useState<RangeResponse | null>(null);
    useEffect(() => {
        let alive = true;
        fetchRange(monday, sunday).then((r) => { if (alive) setWeek(r); }).catch(() => undefined);
        return () => { alive = false; };
    }, [monday, sunday, tick]);
    // El mes que se mira, con los días de las otras semanas que lo completan
    const monthFirst = monthStart(selected);
    const monthDays = useMemo(() => monthWeeks(monthFirst).flat(), [monthFirst]);
    useEffect(() => {
        if (view !== "mes") return;
        let alive = true;
        fetchRange(monthDays[0], monthDays[monthDays.length - 1]).then((r) => { if (alive) setMonth(r); }).catch((e: Error) => toast.error(`No se pudo abrir el mes: ${e.message}`));
        return () => { alive = false; };
    }, [view, monthDays, tick]);
    useEffect(() => {
        if (tomorrowInWeek) return;
        let alive = true;
        fetchRange(tomorrow, tomorrow).then((r) => { if (alive) setNextDay(r); }).catch(() => undefined);
        return () => { alive = false; };
    }, [tomorrow, tomorrowInWeek, tick]);
    useEffect(() => {
        if (!cheer) return;
        const id = window.setTimeout(() => setCheer(null), 6000);
        return () => window.clearTimeout(id);
    }, [cheer]);

    const byKey = useMemo(() => Object.fromEntries([...(data?.overdue ?? []), ...(data?.resolved ?? []), ...(data?.items ?? [])].map((i) => [planKey(i), i])), [data]);
    const order = useMemo(() => (data?.plan ?? []).flatMap((s) => s.items.map((i) => ({ ...i, stage: s }))).filter((o) => byKey[planKey(o)]), [data, byKey]);
    const pickedEntry = picked ? order.find((o) => planKey(o) === picked) : undefined;
    // .108: si un reloj corre, esa es la misión de ahora
    const running = runningOf(data);
    const runningEntry = running ? order.find((o) => planKey(o) === running.key) : undefined;
    // 24/12/2026: si no, la de este bloque de horas (focus, del servidor) o la primera del orden
    const usual = order.find((o) => planKey(o) === data?.focus) ?? order[0];
    const current = runningEntry ?? pickedEntry ?? usual ?? null;
    // .108: lo hecho hoy incluye lo atrasado que se resolvió hoy
    const closedToday = [...(data?.items ?? []).filter(isClosed), ...(data?.resolved ?? [])];
    const dayTotal = (data?.items.length ?? 0) + (data?.overdue.length ?? 0) + (data?.resolved?.length ?? 0);
    // .219: lo que no frena nada (revisar los batches nuevos) no impide «Día completo». Dueño, 15/12/2026: lo que no cuenta para
    // la racha («La landing no abre») tampoco, y si es lo único de hoy no lo hace completo (como Calendar::score en el servidor)
    const blocks = (k: string) => !byKey[k]?.optional && byKey[k]?.streak !== false;
    const onlyAlerts = !!data && data.items.length > 0 && data.items.every((i) => i.streak === false);
    const allDone = !!data && !onlyAlerts && order.every((o) => !blocks(planKey(o)));
    // .265: sin nada o con solo avisos ya resueltos, la tarjeta «Nada para hoy» o «Nada más por hacer» dice si no se trabaja (arriba no se repite)
    const nothingLeft = dayTotal === 0 || (onlyAlerts && order.length === 0);
    // con el día completo, lo que no cuenta y sigue pendiente queda a la vista
    const alertLeft = allDone && order.some((o) => byKey[planKey(o)]?.streak === false);

    const stats: Record<string, DayStat> = useMemo(() => {
        const out: Record<string, DayStat> = {};
        for (const d of weekDays) {
            const items = d === today && data ? data.items : week?.days[d];
            if (!items) continue;
            out[d] = { total: items.length, closed: items.filter(isClosed).length, overdue: d === today ? (data?.overdue.length ?? 0) : items.filter((i) => i.status === "overdue").length };
        }
        return out;
    }, [weekDays, week, data, today]);

    /* ── Lo que se hace con una cosa ── */

    const pick = (key: string | null) => { setPicked(key); writePick(today, key); };
    const celebrate = (before: TodayResponse, item: CalendarItem) => {
        // una parte cuenta cuando es la última de su línea
        const parent = parentOf(before, item);
        if (parent && !lastPart(parent, item)) return;
        const key = planKey(parent ?? item);
        const stage = before.plan.find((s) => s.items.some((x) => planKey(x) === key));
        if (!stage) return;
        // un domingo con solo «La landing no abre» no es un día completo
        if (before.items.length > 0 && before.items.every((i) => i.streak === false)) return;
        const left = before.plan.filter((s) => s.items.some((x) => planKey(x) !== key && blocks(planKey(x))));
        if (left.length === 0) setCheer("¡Día completo! Terminaste todo lo de hoy.");
        else if (stage.items.length === 1) setCheer(`¡${stage.label} lista! ${left[0] ? `Sigue: ${left[0].label}.` : ""}`);
    };
    const mark = async (item: CalendarItem, status: "done" | "dismissed") => {
        const pk = planKey(item);
        const before = data;
        setBusy(pk);
        if (before && (byKey[pk] || parentOf(before, item))) setData(applyMark(before, item, status));
        if (picked === pk) pick(null);
        try {
            await markItem(item, status);
            if (before) celebrate(before, item);
            toast.success(<UndoLine text={`${status === "done" ? "Hecho" : item.date > today ? "Descartado ese día" : "Descartado hoy"}: ${item.title}`} onUndo={() => undo(item)} />, { autoClose: 5000 });
            changed();
        } catch (e) {
            if (before) setData(before);
            toast.error((e as Error).message);
        } finally { setBusy(null); }
    };
    const undo = async (item: CalendarItem) => {
        try { toast.success((await unmarkItem(item)).message, { autoClose: 1500 }); changed(); } catch (e) { toast.error((e as Error).message); }
    };
    const savePlan = async (item: CalendarItem, patch: PlanPatch) => {
        const before = data;
        if (before) setData({ ...before, items: before.items.map((i) => (i.item_key === item.item_key ? { ...i, ...patch } : i)), overdue: before.overdue.map((i) => (i.item_key === item.item_key ? { ...i, ...patch } : i)) });
        try { toast.success((await saveItemPlan([{ item_key: item.item_key, ...patch }])).message, { autoClose: 2000 }); changed(); } catch (e) { if (before) setData(before); toast.error((e as Error).message); }
    };
    // 24/12/2026, la prioridad libre: a otra prioridad, solo hoy (o solo el día que se planea) o siempre; se ve al momento
    const showOrder = (p: Priority, keys: string[]): (() => void) => {
        const [d, w] = [data, week];
        if (otherDay) {
            if (w?.plans?.[selected]) setWeek({ ...w, days: { ...w.days, [selected]: withStage(w.days[selected] ?? [], p, keys) }, plans: { ...w.plans, [selected]: orderPlan(w.plans[selected], dayByKey, p, keys) } });
        } else if (d) setData({ ...d, items: withStage(d.items, p, keys), overdue: withStage(d.overdue, p, keys), plan: orderPlan(d.plan, byKey, p, keys) });
        return () => { if (otherDay) setWeek(w); else setData(d); }; // si no se guardó, vuelve
    };
    const stage = async (item: CalendarItem, p: Priority, scope: Scope, order?: string[]) => {
        const target = (otherDay ? dayPlan : data?.plan ?? []).find((s) => s.key === stageOf(p))?.items.map(planKey).filter((k) => k !== planKey(item)) ?? [];
        const back = showOrder(p, order ?? [...target, planKey(item)]);
        const ok = await onStage(item, p, scope, { ...(order ? { order } : {}), ...(otherDay ? { date: selected } : {}) });
        if (!ok) back();
    };
    /* 24/12/2026: las horas del día (el que se mira: hoy u otro). Se ve al momento; si no se guarda, vuelve */
    const changeDays = (fn: (list: CalendarItem[], day: string) => CalendarItem[]) => {
        const [d, w, m] = [data, week, month];
        const days = (r: RangeResponse | null) => r && { ...r, days: Object.fromEntries(Object.entries(r.days).map(([day, list]) => [day, fn(list, day)])) };
        setWeek(days(w));
        setMonth(days(m));
        if (d) setData({ ...d, items: fn(d.items, today), overdue: fn(d.overdue, today).filter((i) => d.overdue.some((o) => planKey(o) === planKey(i))) });
        return () => { setData(d); setWeek(w); setMonth(m); };
    };
    const changeItems = (fn: (i: CalendarItem) => CalendarItem, date: string) => changeDays((list, day) => (day === date ? list.map(fn) : list));
    /** Lo de un día: hoy, con lo atrasado; otro, lo que haya llegado (undefined: todavía no). */
    const itemsOn = (d: string): CalendarItem[] | undefined => (d === today ? data && [...data.overdue, ...data.resolved, ...data.items] : week?.days[d] ?? month?.days[d] ?? nextDay?.days[d]) ?? undefined;
    const hoursToast = useRef<string | null>(null);
    const hoursDone = (r: { message: string; undo: string }, always?: () => void) => {
        // Un aviso a la vez, cada uno con el suyo: con el mismo, el nuevo se pierde mientras el anterior se está yendo
        if (hoursToast.current) toast.dismiss(hoursToast.current);
        const id = `tudia-horas-${r.undo}`;
        hoursToast.current = id;
        const back = async () => {
            toast.dismiss(id);
            try { toast.success((await undoHours(r.undo)).message, { autoClose: 1500 }); changed(); } catch (e) { toast.error((e as Error).message); }
        };
        const link = { color: "inherit", fontWeight: 600, minHeight: 32 } as const;
        const body = (
            <span>{r.message}<br />
                {always && <><TextAction onClick={() => { toast.dismiss(id); always(); }} sx={link}>Que sea siempre</TextAction> · </>}
                <TextAction onClick={back} sx={link}>Deshacer</TextAction>
            </span>
        );
        toast.success(body, { toastId: id, autoClose: 8000, closeOnClick: false });
        changed();
    };
    /** room: desde la semana, las que chocan se corren (no se juntan). */
    const setHour = async (item: CalendarItem, patch: HourPatch, scope: HourScope, date = selected, room = false) => {
        const start = patch.start == null || room ? patch.start : landing(itemsOn(date) ?? [], { ...item, minutes: patch.minutes ?? item.minutes }, patch.start).start;
        const back = changeItems((i) => (planKey(i) !== planKey(item) ? i : {
            ...i, ...patch, start: patch.start === undefined ? i.start : start, time: patch.start === undefined ? i.time : start == null ? null : hourPad(start),
            priority: i.priority, day_priority: patch.priority ?? i.day_priority, stage: patch.priority ? stageOf(patch.priority) : i.stage,
        }), date);
        setBusy(planKey(item));
        try {
            const r = await saveHours(item, date, scope, patch, room ? { room } : {});
            const once = item.note_fields?.repeat === "none" || item.status === "overdue";
            hoursDone(r, scope === "day" && !once ? () => void setHour(item, patch, "always", date, room) : undefined);
        } catch (e) { back(); toast.error(`No se guardó: ${(e as Error).message}`); } finally { setBusy(null); }
    };
    /** Pasa una nota a otro día: se ve al momento; si no se guarda, vuelve. */
    const passDay = async (item: CalendarItem, from: string, to: string, patch: HourPatch = {}) => {
        const pk = planKey(item);
        const { priority, start = null, ...rest } = patch;
        const there: CalendarItem = { ...item, ...rest, date: to, start, time: start === null ? null : hourPad(start), status: "pending", ...(priority ? { day_priority: priority, stage: stageOf(priority) } : {}) };
        const back = changeDays((list, day) => {
            const others = day === from || day === to ? list.filter((i) => planKey(i) !== pk) : list;
            return day === to ? [...others, there] : others;
        });
        setBusy(pk);
        try { hoursDone(await moveToDay(item, to, patch)); } catch (e) { back(); toast.error(`No se guardó: ${(e as Error).message}`); } finally { setBusy(null); }
    };
    const wholeDay = async (run: () => Promise<{ message: string; undo: string }>) => {
        setBusy("day");
        try { hoursDone(await run()); } catch (e) { toast.error(`No se guardó: ${(e as Error).message}`); } finally { setBusy(null); }
    };
    const setMode = async (block: Block) => {
        const key = groupKey(block.items);
        const flip = (list: string[] = []) => (block.either ? list.filter((k) => k !== key) : [...list, key]);
        const [d, w] = [data, week];
        if (d) setData({ ...d, choices: flip(d.choices) });
        if (w) setWeek({ ...w, choices: flip(w.choices) });
        try { toast.success((await saveBlock(block.items.map((i) => i.item_key), !block.either)).message, { autoClose: 2500 }); changed(); }
        catch (e) { setData(d); setWeek(w); toast.error(`No se guardó: ${(e as Error).message}`); }
    };
    const setStart = async (start: number) => {
        const before = data;
        if (before) setData({ ...before, day_start: start });
        try { toast.success((await saveDayStart(start)).message, { autoClose: 2500 }); changed(); } catch (e) { setData(before); toast.error(`No se guardó: ${(e as Error).message}`); }
    };
    // Dentro de un grupo, el orden es para todos los días. Lo que cambia de grupo (y el orden de Urgente, que lo llenan los
    // atrasos) vale solo por ese día: el aviso ofrece dejarlo siempre
    const reorder = async (p: Priority, keys: string[], moved: string, crossed: boolean, stages: PlanStage[]) => {
        const item = (otherDay ? dayByKey : byKey)[moved];
        if (!item) return;
        if (crossed || p === "urgente") { await stage(item, p, "today", keys); return; }
        const ruleKeys = (list: string[]) => list.map((k) => k.split("|")[0]);
        const prev = stages.find((s) => priorityOf(s.key) === p)?.items.map(planKey) ?? [];
        const back = showOrder(p, keys);
        try {
            const r = await saveOrder(p, ruleKeys(keys));
            const restore = async () => {
                try { await saveOrder(p, ruleKeys(prev)); toast.success("Volvió como estaba.", { autoClose: 1500 }); changed(); } catch (e) { toast.error((e as Error).message); }
            };
            toast.success(<UndoLine text={r.message.replace(/\.$/, "")} onUndo={restore} />, { autoClose: 5000 });
            changed();
        } catch (e) { back(); toast.error((e as Error).message); }
    };
    // .108: el reloj. Empezar se ve al momento (corre uno a la vez); lo demás espera al servidor
    const onTimer = async (action: TimerAction, item: CalendarItem) => {
        const pk = planKey(item);
        const before = data;
        if (before && action === "start") {
            const nowIso = new Date(Date.now() + (before.clock_offset ?? 0)).toISOString();
            const timers = Object.fromEntries(Object.entries(before.timers).map(([k, t]) => [k, t.started_at && k !== pk
                ? { ...t, started_at: null, ends_at: null, spent_seconds: t.spent_seconds + Math.max(0, Math.floor((Date.parse(nowIso) - Date.parse(t.started_at)) / 1000)) } : t]));
            const own = timers[pk] ?? { minutes: item.minutes, extra_minutes: 0, spent_seconds: 0, started_at: null, ends_at: null, later_at: null, finished: false, on_time: null };
            setData({ ...before, timers: { ...timers, [pk]: { ...own, started_at: own.started_at ?? nowIso, later_at: null } } });
        }
        setBusy(pk);
        try {
            const r = await timerAction(action, item);
            if (action !== "start") toast.success(r.message, { autoClose: 1500 });
            if (action === "later" && picked === pk) pick(null);
            changed();
        } catch (e) {
            if (before) setData(before);
            toast.error((e as Error).message);
        } finally { setBusy(null); }
    };
    const askNotif = async () => {
        if (notifPermission() === "none") return;
        try { setNotif(await Notification.requestPermission()); } catch { setNotif(notifPermission()); }
    };
    const notifAfter = () => { setNotifLater(true); try { localStorage.setItem(NOTIF_SKIP, todayCaracas()); } catch { /* solo por esta vez */ } };

    const backToAuto = async () => {
        setMenu(null);
        try { toast.success((await resetOrder()).message); changed(); } catch (e) { toast.error((e as Error).message); }
    };
    const handlers = {
        onDone: (i: CalendarItem) => mark(i, "done"),
        onDismiss: (i: CalendarItem) => mark(i, "dismissed"),
        onUndo: undo,
        onEdit: (i: CalendarItem) => { if (i.note_id && i.note_fields) setDialog({ id: i.note_id, fields: i.note_fields, plan: { priority: i.priority, minutes: i.minutes } }); },
        onPay: payActions.onPay,
        // .250: «Registrar pago» a una vendedora o al líder de editores, y «Anular» su pago
        onTeamPay: payActions.onTeamPay,
        onTeamVoid: payActions.onTeamVoid,
        onPlan: savePlan,
        onStage: (i: CalendarItem, p: Priority, scope: Scope) => void stage(i, p, scope),
        otherDay: selected !== today,
        onHour: (i: CalendarItem) => setHourOf({ key: planKey(i), date: selected }),
    };
    const onNow = (i: CalendarItem) => { pick(planKey(i)); window.scrollTo({ top: 0, behavior: "smooth" }); };

    /* ── Lo que se ve ── */

    // .108 "Tu hora": las horas del calendario en la zona del dueño (los días siguen siendo los de Venezuela)
    const zone = data?.zone ?? VENEZUELA;

    const otherDay = selected !== today;
    const dayItems = otherDay ? week?.days[selected] : undefined;
    const restDay = weekdayOf(selected) === 7 ? "Domingo: no se trabaja." : week?.holidays?.includes(selected) ? "Feriado: no se trabaja." : null;
    const dayPlan = otherDay ? week?.plans?.[selected] ?? [] : [];
    const dayByKey = Object.fromEntries((dayItems ?? []).map((i) => [planKey(i), i]));
    // 24/12/2026: el día por horas (hoy, o el que se planea)
    const boardItems = otherDay ? dayItems ?? [] : [...(data?.overdue ?? []), ...(data?.resolved ?? []), ...(data?.items ?? [])];
    const boardChoices = (otherDay ? week?.choices : data?.choices) ?? [];
    const minuteToday = minuteIn(clock + (data?.clock_offset ?? 0), zone.key, today);
    const minuteNow = otherDay ? null : minuteToday;
    const hourDate = hourOf?.date ?? selected;
    const hourItems = itemsOn(hourDate) ?? [];
    const hourItem = hourOf ? hourItems.find((i) => planKey(i) === hourOf.key) : undefined;
    // «Pasar al…» solo si ese día no sale ya la misma tarea (una que se repite)
    const holidays = [...new Set([...(data?.holidays ?? []), ...(week?.holidays ?? []), ...(month?.holidays ?? [])])];
    const dayAfter = nextWorkday(hourDate < today ? today : hourDate, holidays);
    const moveTo = hourItem && (itemsOn(dayAfter) ?? []).some((i) => i.item_key === hourItem.item_key) ? null : dayAfter;
    const board = {
        items: boardItems, agent: (otherDay ? week?.agent?.[selected] : data?.agent) ?? [], choices: boardChoices, dayStart: data?.day_start ?? 420, now: minuteNow, busy, zoneLabel: zone.label,
        onDrop: (i: CalendarItem, patch: HourPatch) => void setHour(i, patch, "day"), onOpen: handlers.onHour, onMode: (b: Block) => void setMode(b), onStart: (m: number) => void setStart(m),
        onArrange: () => void wholeDay(() => arrangeDay(selected)), onClear: () => void wholeDay(() => clearHours(selected)),
    };
    // 24/12/2026: la semana y el mes. Cada día, con lo suyo y si se trabaja
    const dayView = (d: string): DayView => ({ date: d, items: itemsOn(d), past: d < today, today: d === today, off: weekdayOf(d) === 7 ? "domingo" : holidays.includes(d) ? "feriado" : null });
    const weekViews = [...weekDays, sunday].map(dayView).filter((d) => d.off !== "domingo" || !!d.items?.length);
    /** Tocar una cosa: su ventana. Lo que quedó atrasado se resuelve en hoy; lo que pasó sin hacerse se ve en su día. */
    const openItem = (i: CalendarItem, date: string) => {
        setListOf(null);
        if (date >= today || isClosed(i)) setHourOf({ key: planKey(i), date });
        else if (byKey[planKey(i)]) setHourOf({ key: planKey(i), date: today });
        else select(date);
    };
    const newNote = (date: string, start?: number) => { setListOf(null); setDialog({ id: null, fields: { ...emptyNote(date < today ? today : date), time: start === undefined ? null : hourPad(start) } }); };
    const refuse = (why: string) => { toast.info(why, { toastId: `tudia-no-${why}`, autoClose: 6000 }); };
    // «Tu asistente»: solo si queda algo por hacer. Lo que se acaba de tildar no espera al servidor para irse
    const said = data?.advice && !nothingLeft && !allDone ? data.advice : null;
    const isOpen = (id: string) => !!byKey[id] && !isClosed(byKey[id]);
    const waits = said?.wait?.items.filter((i) => isOpen(planKey(i))) ?? [];
    const tookNow = (row: "wait" | "cross") => taken?.row === row && taken.at === data;
    const take = (row: "wait" | "cross", run: () => Promise<{ message: string; undo: string }>) => void wholeDay(async () => { const r = await run(); setTaken({ row, at: data }); return r; });
    const assistant = said && { ...said, first: said.first && isOpen(said.first.id) ? said.first : null, calm: said.calm && isOpen(said.calm.id) && byKey[said.calm.id].start == null ? said.calm : null,
        wait: said.wait && waits.length > 0 && !tookNow("wait") ? { ...said.wait, items: waits } : null, cross: tookNow("cross") ? null : said.cross };
    // «Tu entrevista de la mañana»: antes de hacerla ocupa el lugar de «Tu asistente» (una cosa a la vez);
    // ya puesta en su día, dice cuánto suma a sus metas, y de «Tu asistente» quedan solo sus avisos
    const talk = data?.interview ?? null;
    const talked = !!talk?.day;
    const pending = !!talk && !talked && talk.status !== "skipped";
    const helper = !assistant || pending ? null : !talked ? assistant : assistant.full || assistant.cross ? { ...assistant, mind: "", first: null, calm: null, wait: null } : null;
    const interviewing = asking && view === "dia" && !otherDay;
    const startTalk = () => { setFresh(false); if (view !== "dia" || otherDay) select(today); setAsking(true); };
    const skipTalk = async () => {
        setBusy("day");
        try { toast.info((await skipInterview()).message + " Si cambias de idea, está en ⋮.", { autoClose: 4000 }); changed(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
    };
    const undoTalk = async (undo: string) => {
        setBusy("day");
        try { toast.success((await undoInterview(undo)).message, { autoClose: 2500 }); setFresh(false); pick(null); changed(); } catch (e) { toast.error((e as Error).message); changed(); } finally { setBusy(null); }
    };
    /** La guía espera a que se vea lo que señala. */
    const guideReady = !!data && (view === "semana" ? weekViews.every((d) => d.items) : view === "mes" ? month?.from === monthDays[0] : !otherDay || !!week);
    const nextSource = tomorrowInWeek ? week : nextDay;
    const nextItems = nextSource?.days[tomorrow] ?? [];
    const nextPlan = nextSource?.plans?.[tomorrow] ?? [];
    const nextMinutes = nextPlan.reduce((n, s) => n + s.minutes, 0);

    return (
        <Layout sticky={interviewing}>
            <Box data-guide-root sx={{ ...geist, color: t.ink, maxWidth: 1040, mx: "auto", px: { xs: 0, sm: 1 }, pb: 6 }}>
                {/* 24/12/2026 («pop-ups que me vayan guiando»): la primera vez que ve el día, la semana o el mes. Cuando ya cargó */}
                {guideReady && !interviewing && <Guide key={view} guide={`calendario-${view}`} moment={selected} />}
                {/* 0. Su frase (24/12/2026) */}
                <Box data-guide="dia-frase"><DayPhrase phrase={data?.phrase} loading={!data && !error} onSaved={(phrase) => { setData((d) => d && { ...d, phrase }); notifyCalendarChanged(); }} /></Box>
                {/* «Tu entrevista de la mañana»: una pregunta a la vez y nada más a la vista */}
                {interviewing ? <Interview onClose={() => { setAsking(false); changed(); window.scrollTo({ top: 0 }); }} onSaved={() => { setAsking(false); setFresh(true); pick(null); changed(); window.scrollTo({ top: 0 }); }} /> : <>
                {/* 1. Día, semana o mes (24/12/2026) */}
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.25} sx={{ mb: 1.75 }}>
                    <Box data-guide="dia-vistas" role="group" aria-label="Qué ver" sx={{ display: "flex", bgcolor: t.soft, borderRadius: "10px", p: "3px", width: { xs: "100%", sm: "auto" } }}>
                        {VIEWS.map((v) => (
                            <ButtonBase key={v.key} aria-pressed={view === v.key} onClick={() => go(v.key, selected)}
                                sx={{ ...geist, flex: { xs: 1, sm: "none" }, minHeight: { xs: 48, sm: 38 }, px: 2.25, fontSize: 14, borderRadius: "8px", color: view === v.key ? t.ink : t.muted, fontWeight: view === v.key ? 600 : 400,
                                    ...(view === v.key ? { bgcolor: t.card, boxShadow: `0 0 0 1px ${t.line}` } : {}), "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 1 } }}>{v.label}</ButtonBase>
                        ))}
                    </Box>
                    <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flex: "none" }}>
                        <Button data-guide="dia-anotar" variant="contained" disableElevation startIcon={<AddRounded />} onClick={() => newNote(view === "dia" ? selected : today)}
                            sx={{ ...inkSx(t), minHeight: { xs: 44, sm: 40 } }}>Anotar</Button>
                        <IconButton data-guide="dia-ayuda" aria-label="Enséñame cómo se usa" title="Enséñame cómo se usa" onClick={() => useGuideStore.getState().askAgain([`calendario-${view}`, "calendario-tarea", "calendario-nota"])} sx={{ width: 44, height: 44 }}><HelpOutlineRounded /></IconButton>
                        <IconButton data-guide="dia-opciones" aria-label="Más opciones del calendario" onClick={(e) => setMenu(e.currentTarget)} sx={{ width: 44, height: 44 }}><MoreVertRounded /></IconButton>
                    </Stack>
                </Stack>
                <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
                    <MenuItem onClick={() => { setMenu(null); go("mes", selected); }}><ListItemIcon><CalendarMonthRounded fontSize="small" /></ListItemIcon>Ver el mes</MenuItem>
                    <MenuItem onClick={() => { setMenu(null); setRemindersOpen(true); }}><ListItemIcon><TuneRounded fontSize="small" /></ListItemIcon>Recordatorios fijos</MenuItem>
                    <MenuItem onClick={() => { setMenu(null); setZoneOpen(true); }}><ListItemIcon><PublicRounded fontSize="small" /></ListItemIcon>Tu hora: {zone.label}</MenuItem>
                    {data?.advice && <MenuItem onClick={() => { setMenu(null); setAiOpen(true); }}><ListItemIcon><AutoAwesomeRounded fontSize="small" /></ListItemIcon>La IA de tu asistente: {data.advice.ai ? "encendida" : "apagada"}</MenuItem>}
                    {talk && talk.status !== "new" && <MenuItem onClick={() => { setMenu(null); startTalk(); }}><ListItemIcon><ForumRounded fontSize="small" /></ListItemIcon>{talked ? "Volver a hacer mi entrevista" : "Hacer mi entrevista de hoy"}</MenuItem>}
                    {talk && <MenuItem onClick={() => { setMenu(null); setTalkAi(true); }}><ListItemIcon><AutoAwesomeRounded fontSize="small" /></ListItemIcon>La IA de tu entrevista: {talk.ai ? "encendida" : "apagada"}</MenuItem>}
                    <MenuItem onClick={backToAuto}><ListItemIcon><ReplayRounded fontSize="small" /></ListItemIcon>Volver al orden automático</MenuItem>
                </Menu>

                {view === "dia" && (
                    <>
                        {/* 2. Qué día es, qué tan fresco está y la semana */}
                        <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>Tu día</Typography>
                        <Typography sx={{ fontSize: 13, color: t.muted }}>
                            {cap(longDate(today))}{fetchedAt ? ` · al día a las ${hourIn(fetchedAt.getTime() + (data?.clock_offset ?? 0), zone.key)}` : ""}
                            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{fetchedAt ? ` (hora de ${zone.label})` : ""}</Box>
                        </Typography>
                        <WeekStrip days={weekDays} stats={stats} today={today} selected={selected} onSelect={select} />
                        <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.75 }}>
                            {otherDay ? <TextAction onClick={() => select(today)} sx={{ fontSize: 13, color: t.muted }}>Volver a hoy</TextAction> : <span />}
                            <TextAction onClick={() => go("mes", selected)} sx={{ fontSize: 13, color: t.muted }}>Ver el mes</TextAction>
                        </Stack>
                    </>
                )}

                {!data && !error ? (
                    <Box sx={{ mt: 2 }}>
                        <PageSkeleton />
                        {slow && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Sigue cargando…</Typography>}
                    </Box>
                ) : !data ? (
                    <Box role="alert" sx={{ ...cardSx(t), p: 3, mt: 2 }}>
                        <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir tu día</Typography></Stack>
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>Revisa tu conexión a internet y vuelve a intentar.</Typography>
                        <Button variant="contained" disableElevation sx={{ ...inkSx(t), mt: 2 }} onClick={() => loadToday(true)}>Reintentar</Button>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
                    </Box>
                ) : view === "semana" ? (
                    <WeekBoard days={weekViews} thisWeek={monday === mondayOf(today)} zoneLabel={zone.label} busy={busy} now={minuteToday} onOpen={openItem} onDay={setListOf} onNew={newNote} onRefuse={refuse}
                        onHour={(i, d, start) => void setHour(i, { start }, "day", d, true)} onPass={(i, from, to, start) => void passDay(i, from, to, { start })}
                        onArrange={() => void wholeDay(() => arrangeWeek(monday < today ? today : monday, weekDays[5]))} onWeek={(s) => go("semana", s === 0 ? today : addDays(monday, s * 7) === mondayOf(today) ? today : addDays(monday, s * 7))} />
                ) : view === "mes" ? (
                    <MonthBoard month={monthFirst} days={monthDays.map(dayView)} thisMonth={monthFirst === monthStart(today)} busy={busy} loading={month?.from !== monthDays[0]} onOpen={openItem} onDay={setListOf} onRefuse={refuse}
                        onPass={(i, from, to, start) => void passDay(i, from, to, { start })} onMonth={(s) => { const m = shiftMonth(monthFirst, s); go("mes", s === 0 || m === monthStart(today) ? today : m); }} />
                ) : otherDay ? (
                    /* Otro día: lo que viene (para planearlo) o lo que pasó */
                    <Box sx={{ mt: 2, ...appear }} key={selected}>
                        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>{cap(longDate(selected))}</Typography>
                        {/* Revisión en pantalla (16/12/2026): el domingo y el feriado lo dicen siempre, también con algo anotado */}
                        {dayItems && restDay && <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>{restDay}</Typography>}
                        {!dayItems ? <Skeleton variant="rounded" height={120} sx={{ mt: 1.5, borderRadius: "10px" }} />
                            : dayItems.length === 0 ? (restDay ? null : <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>No hay nada anotado para este día.</Typography>)
                            : selected > today ? (
                                <>
                                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                                        {plural(dayItems.length, "cosa", "cosas")} · ~{minutesText(dayPlan.reduce((n, s) => n + s.minutes, 0))} de trabajo. Ponles hora arrastrando.
                                    </Typography>
                                    <DayBoard stages={dayPlan} {...board} {...handlers} onReorder={(p, keys, moved, crossed) => reorder(p, keys, moved, crossed, dayPlan)} />
                                </>
                            ) : (
                                <>
                                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                                        Hiciste {dayItems.filter((i) => i.status === "done").length} de {dayItems.length}. Lo que quedó atrasado también sale en Urgente, hoy.
                                    </Typography>
                                    <Box sx={{ mt: 1.5 }}>{dayItems.map((i) => <TaskRow key={planKey(i)} item={i} busy={busy === planKey(i)} busyKey={busy} {...handlers} />)}</Box>
                                </>
                            )}
                    </Box>
                ) : (
                    <>
                        {/* Revisión en pantalla (16/12/2026): un feriado o un domingo con algo anotado también dice que no se trabaja */}
                        {!nothingLeft && (data.holiday || weekdayOf(today) === 7) && (
                            <Typography sx={{ fontSize: 14, color: t.muted, mt: 2 }}>
                                {data.holiday ? "Es feriado: no se trabaja." : "Es domingo: no se trabaja."} Abajo queda lo anotado para hoy.
                            </Typography>
                        )}
                        {/* 24/12/2026: «Tu entrevista de la mañana»: la invitación arriba de todo */}
                        {talk && pending && <InterviewCard brief={talk} busy={busy !== null} mind={null} fresh={false} onStart={startTalk} onSkip={() => void skipTalk()} onUndo={(u) => void undoTalk(u)} />}
                        {/* 3. El marcador y su barra */}
                        {dayTotal > 0 && (
                            <>
                                <Scoreboard tiles={[
                                    { label: "Por hacer", help: "Lo que te falta hoy (con lo atrasado) y la suma de sus minutos. Cambia los minutos de cada tarea con un toque en su botón de tiempo.",
                                        // Revisión en pantalla (16/12/2026): en el teléfono los minutos van debajo (se salían del cuadro)
                                        value: <>{order.length}<Box component="span" sx={{ fontSize: { xs: 12, sm: 13 }, fontWeight: 400, color: t.muted, ml: { xs: 0, sm: 0.75 }, display: { xs: "block", sm: "inline" }, whiteSpace: "nowrap" }}>
                                            {data.minutes_left > 0 ? `~${minutesText(data.minutes_left)}` : ""}</Box></> },
                                    { label: "A tiempo hoy", help: "Las tareas que hiciste con el reloj dentro de sus minutos. Toca «Empezar» en la misión para medir tu tiempo.",
                                        value: data.score.timed > 0 ? `${data.score.on_time} de ${data.score.timed}` : "—",
                                        color: data.score.timed > 0 && data.score.on_time === data.score.timed ? t.green : undefined },
                                    { label: <><LocalFireDepartmentRounded sx={{ fontSize: 14, verticalAlign: "-2px", mr: 0.25 }} />Racha</>, value: plural(data.score.streak, "día", "días"),
                                        help: `Días de trabajo seguidos en que terminaste todo (hecho o descartado). El domingo no la corta. Tu mejor racha: ${plural(data.score.best, "día", "días")}.` },
                                ]} />
                                <LinearProgress variant="determinate" value={dayTotal ? (closedToday.length / dayTotal) * 100 : 0} aria-label={`${closedToday.length} de ${dayTotal} hechas`}
                                    sx={{ mt: 1.25, height: 6, borderRadius: 3, bgcolor: t.soft, "& .MuiLinearProgress-bar": { bgcolor: allDone ? t.green : t.ink, borderRadius: 3, transition: "transform 200ms" } }} />
                            </>
                        )}

                        {notif === "default" && !notifLater && dayTotal > 0 && (
                            <Box sx={{ ...cardSx(t), mt: 2, p: "12px 14px", display: "flex", gap: 1.5, alignItems: "flex-start" }}>
                                <NotificationsActiveRounded sx={{ color: t.muted, mt: "2px" }} />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography sx={{ fontSize: 14, fontWeight: 500 }}>Activa los avisos en este equipo</Typography>
                                    <Typography sx={{ fontSize: 13, color: t.muted }}>Para saber cuándo se acaba el tiempo de una tarea aunque estés en otra pestaña. Funciona mientras Nuviora esté abierto.</Typography>
                                    <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 1 }}>
                                        <Button variant="contained" disableElevation onClick={askNotif} sx={{ ...inkSx(t), minHeight: { xs: 44, sm: 36 } }}>Activar avisos</Button>
                                        <TextAction onClick={notifAfter} sx={{ fontSize: 13, color: t.muted }}>Ahora no</TextAction>
                                    </Stack>
                                </Box>
                            </Box>
                        )}
                        {notif === "denied" && !notifLater && dayTotal > 0 && (
                            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.5 }}>
                                Los avisos del navegador están bloqueados en este equipo: el aviso de tiempo sale igual dentro de Nuviora, con su sonido. Para activarlos, toca el candado junto a la dirección › Notificaciones › Permitir. · <TextAction onClick={notifAfter} sx={{ color: t.muted }}>Entendido</TextAction>
                            </Typography>
                        )}

                        {/* 24/12/2026: «Tu asistente»: qué va primero, qué hacer con calma y qué puede esperar */}
                        {talk && talked && <InterviewCard brief={talk} busy={busy !== null} mind={allDone || writing ? null : data.advice?.mind ?? null} fresh={fresh} onStart={startTalk} onSkip={() => void skipTalk()} onUndo={(u) => void undoTalk(u)} />}
                        {helper && (
                            <AssistantCard advice={helper} today={today} writing={writing} busy={busy !== null} hidden={quiet} onHidden={setQuiet}
                                firstIsNow={!!runningEntry || (!!current && planKey(current) === helper.first?.id)} onFirst={(id) => pick(id)}
                                onCalm={(id, start) => { const i = byKey[id]; if (i) void setHour(i, { start }, "day", today); }}
                                onWait={() => { const w = helper.wait; if (w) take("wait", () => moveDays(w.items, w.to)); }}
                                onCross={(id, to) => { const i = byKey[id]; if (i) take("cross", () => saveHours(i, today, "day", { start: to }, { whole: true, room: true })); }} />
                        )}

                        {/* 4. La misión de ahora */}
                        {cheer && (
                            <Box role="status" sx={{ mt: 2, p: "10px 14px", borderRadius: "8px", display: "flex", gap: 1, alignItems: "center", bgcolor: t.greenSoft, color: t.greenInk, ...appear }}>
                                <CheckCircleRounded sx={{ fontSize: 20 }} /><Typography sx={{ fontSize: 14, color: "inherit" }}>{cheer}</Typography>
                            </Box>
                        )}
                        {nothingLeft ? (
                            <Box sx={{ ...cardSx(t), p: 3, mt: 2, textAlign: "center" }}>
                                <EventAvailableRounded sx={{ fontSize: 36, color: t.faint }} />
                                <Typography sx={{ fontSize: 16, fontWeight: 600, mt: 1 }}>{dayTotal === 0 ? "Nada para hoy" : "Nada más por hacer"}</Typography>
                                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                                    {data?.holiday ? "Es feriado: no se trabaja." : weekdayOf(today) === 7 ? "Es domingo: no se trabaja." : "No hay recordatorios ni notas para hoy. Si tienes algo que hacer, anótalo."}
                                </Typography>
                            </Box>
                        ) : allDone ? (
                            <Box role="status" sx={{ ...cardSx(t), p: 3, mt: 2, textAlign: "center", ...appear }}>
                                <EmojiEventsRounded sx={{ fontSize: 48, color: t.green }} />
                                <Typography sx={{ fontSize: 20, fontWeight: 600, mt: 0.5 }}>Día completo</Typography>
                                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75 }}>
                                    Hiciste {plural(closedToday.filter((i) => i.status === "done").length, "cosa", "cosas")} hoy{data.score.timed > 0 ? `, ${data.score.on_time} de ${data.score.timed} a tiempo` : ""}.
                                </Typography>
                                <Typography sx={{ fontSize: 14, color: t.muted }}>
                                    Racha: {plural(data.score.streak, "día seguido", "días seguidos")}. Tu mejor racha: {plural(data.score.best, "día", "días")}.
                                </Typography>
                                {nextItems.length > 0 && (
                                    <Typography sx={{ fontSize: 14, color: t.muted }}>El {longDate(tomorrow)} tienes {plural(nextItems.length, "cosa", "cosas")} · ~{minutesText(nextMinutes)}.</Typography>
                                )}
                                {/* calendario-4: lo que no frena nada sigue abajo, con su botón */}
                                {!alertLeft && order.length > 0 && <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75 }}>Si te sobra tiempo: {byKey[planKey(order[0])]?.title.toLowerCase().replace(/^./, (c) => c.toUpperCase())}. Está abajo.</Typography>}
                                {alertLeft && <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75 }}>Lo que queda abajo no cuenta para tu racha, pero revísalo.</Typography>}
                            </Box>
                        ) : current && byKey[planKey(current)] && (
                            <MissionNow key={planKey(current)} item={byKey[planKey(current)]} reason={current.reason} stage={current.stage}
                                n={closedToday.length + 1} total={closedToday.length + order.length} busy={busy === planKey(current)} busyKey={busy}
                                goal={talk?.day?.marks[planKey(current)]} picked={!runningEntry && !!pickedEntry && pickedEntry !== usual} onBackToOrder={() => pick(null)} {...handlers}
                                timer={data.timers[planKey(current)]} offset={data.clock_offset} usual={data.usual[current.item_key]} onTimer={onTimer} zoneLabel={zone.label} />
                        )}

                        {/* 5. El día por horas: lo que no tiene hora, a la izquierda; se acomoda arrastrando */}
                        {(order.length > 0 || closedToday.some((i) => i.start != null)) && (
                            <Box sx={{ mt: 3.5 }}>
                                <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>Tus horas</Typography>
                                <DayBoard stages={data.plan} {...board} {...handlers} quietCross={!!helper?.cross && !quiet} current={current && !allDone ? planKey(current) : null} onNow={onNow}
                                    onReorder={(p, keys, moved, crossed) => reorder(p, keys, moved, crossed, data.plan)} timingOf={(k) => timingText(data.timers[k])} />
                            </Box>
                        )}

                        {/* 6. Lo hecho hoy y mañana, plegados */}
                        {closedToday.length > 0 && (
                            <Section icon={<CheckCircleRounded />} name={`Hechas hoy (${closedToday.length})`} mt={3}>
                                <TextAction onClick={() => setDoneOpen((o) => !o)} aria-expanded={doneOpen} sx={{ fontSize: 13, color: t.muted }}>
                                    {doneOpen ? "Ocultar" : "Ver lo que hiciste"}<ExpandMoreRounded sx={{ fontSize: 16, verticalAlign: "-3px", transform: doneOpen ? "rotate(180deg)" : "none" }} />
                                </TextAction>
                                <Collapse in={doneOpen} unmountOnExit><Box sx={{ mt: 1 }}>{closedToday.map((i) => <TaskRow key={planKey(i)} item={i} busy={busy === planKey(i)} busyKey={busy} timing={timingText(data.timers[planKey(i)])} {...handlers} />)}</Box></Collapse>
                            </Section>
                        )}
                        {nextItems.length > 0 && (
                            <Section icon={<CalendarMonthRounded />} name={`${cap(tomorrow === addDays(today, 1) ? "mañana" : `el ${WEEKDAYS[weekdayOf(tomorrow) - 1]}`)} ${dm(tomorrow)}`}
                                hint={`${plural(nextItems.length, "cosa", "cosas")} · ~${minutesText(nextMinutes)}`} mt={3}>
                                <TextAction onClick={() => setNextOpen((o) => !o)} aria-expanded={nextOpen} sx={{ fontSize: 13, color: t.muted }}>
                                    {nextOpen ? "Ocultar" : "Ver lo que viene"}<ExpandMoreRounded sx={{ fontSize: 16, verticalAlign: "-3px", transform: nextOpen ? "rotate(180deg)" : "none" }} />
                                </TextAction>
                                <Collapse in={nextOpen} unmountOnExit>
                                    <Box sx={{ mt: 1 }}>
                                        {nextPlan.flatMap((s) => s.items).map((e) => nextItems.find((i) => planKey(i) === planKey(e)))
                                            .filter((i): i is CalendarItem => !!i).map((i) => <TaskRow key={planKey(i)} item={i} compact busy={busy === planKey(i)} {...handlers} />)}
                                        <TextAction onClick={() => select(tomorrow)} sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>Planear ese día</TextAction>
                                    </Box>
                                </Collapse>
                            </Section>
                        )}

                        {/* 7. Qué dejaría de hacer él, y cómo */}
                        <Box data-guide="dia-automatizar"><AutomationPanel /></Box>
                    </>
                )}
                </>}
            </Box>
            <InterviewAiDialog open={talkAi} on={!!talk?.ai} onClose={() => setTalkAi(false)} onSaved={() => { setTalkAi(false); changed(); }} />
            {listOf && view !== "dia" && <DaySheet day={dayView(listOf)} onClose={() => setListOf(null)} onOpen={openItem} onGo={(d) => { setListOf(null); select(d); }} onNew={newNote} />}
            <NoteDialog open={dialog} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); changed(); }} zoneLabel={zone.label} />
            <ZoneDialog open={zoneOpen} onClose={() => setZoneOpen(false)} onSaved={() => { setZoneOpen(false); changed(); }} />
            <AssistantAiDialog open={aiOpen} on={!!data?.advice?.ai} onClose={() => setAiOpen(false)} onSaved={() => { setAiOpen(false); changed(); }} />
            <RemindersDialog open={remindersOpen} onClose={() => setRemindersOpen(false)} onSaved={() => { setRemindersOpen(false); changed(); }} />
            {hourItem && (
                <HourDialog key={`${hourOf!.key}@${hourDate}`} item={hourItem} date={hourDate} items={hourItems} now={hourDate === today ? minuteToday : null} zoneLabel={zone.label} busy={busy} {...handlers} otherDay={hourDate !== today}
                    onNow={hourDate === today ? (i) => { if (view !== "dia" || otherDay) select(today); onNow(i); } : undefined} days={dayChoices(today, hourDate, holidays)}
                    block={blocksOf(hourItems.filter((i) => i.status !== "dismissed"), boardChoices).find((b) => b.items.length > 1 && b.items.includes(hourItem)) ?? null}
                    next={moveTo} onClose={() => setHourOf(null)} onSave={(i, patch, scope) => void setHour(i, patch, scope, hourDate)}
                    onMode={(b) => void setMode(b)} onMoveDay={(i, to, patch) => void passDay(i, hourDate, to, patch)} />
            )}
            {payDialog}
        </Layout>
    );
};
