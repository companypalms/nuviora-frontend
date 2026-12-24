// src/components/calendar/WeekBoard.tsx
// «Tu semana» por horas (dueño, 24/12/2026: «sigamos con la semana y el mes por horas»): de lunes a sábado (el domingo, solo si
// tiene algo), de las 7:00 a las 19:00, con cuánto trabajo tiene cada día. Lo que no tiene hora queda arriba de su día. Una tarea se
// arrastra a otra hora y una nota, también a otro día; las que chocan se corren. Quien no arrastra toca la tarea: su ventana
// (HourDialog) hace lo mismo. En el teléfono es una lista por día.
import React, { FC, useRef, useState } from "react";
import { Box, Button, ButtonBase, Skeleton, Stack, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import AutoFixHighRounded from "@mui/icons-material/AutoFixHighRounded";
import { CollisionDetection, DndContext, DragEndEvent, DragMoveEvent, DragOverlay, DragStartEvent, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { cardSx, inkSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { CalendarItem, MONTHS, WEEKDAYS, WEEKDAYS_SHORT, cap, isClosed, longDate, minutesText, planKey, stageColor, stageOf, weekdayOf } from "./calendar";
import { DAY_END, DAY_START, STEP, columnsOf, hourText, priorityNow } from "./hours";
import { ColorKey, ViewNav } from "./ViewNav";
import { DayView, byHour, cannotDrop, isSpecial, minutesOf, shown, snap, workOf } from "./views";

type Props = {
    days: DayView[]; thisWeek: boolean; zoneLabel: string; busy?: string | null;
    /** Los minutos de ahora en la hora del dueño. */
    now: number;
    onOpen: (item: CalendarItem, date: string) => void; onDay: (date: string) => void; onNew: (date: string, start: number) => void;
    onHour: (item: CalendarItem, date: string, start: number | null) => void; onPass: (item: CalendarItem, from: string, to: string, start: number | null) => void;
    onRefuse: (why: string) => void; onArrange: () => void; onWeek: (step: -1 | 0 | 1) => void;
};
type Drag = { item: CalendarItem; date: string };

/** El alto de 15 minutos. */
const QUARTER = 22;
/** Cuántas sin hora se ven por día; las demás, en su lista. */
const TRAY = 5;
const top = (m: number) => ((m - DAY_START) / STEP) * QUARTER;
const day2 = (d: string) => Number(d.slice(8, 10));

/** El cuadro de una tarea: con hora (height) o en la lista de arriba. */
export const PlanCard: FC<{ item: CalendarItem; height?: number; hour?: string; lines?: number; ghost?: boolean; narrow?: boolean }> = ({ item, height, hour, lines = 2, ghost, narrow }) => {
    const t = useTokens();
    const closed = isClosed(item);
    const special = isSpecial(item);
    const tall = height !== undefined && height >= 38;
    return (
        <Box sx={{ height: height === undefined ? "auto" : "100%", minWidth: 0, overflow: "hidden", borderRadius: "7px", border: `1px solid ${ghost ? t.ink : t.line}`, px: 0.625, py: "1px",
            borderLeft: `4px solid ${closed || !special ? t.gray : stageColor(stageOf(priorityNow(item)), t)}`, bgcolor: special || ghost ? t.card : t.soft, ...(ghost ? { boxShadow: "0 10px 28px rgba(0,0,0,.18)" } : {}) }}>
            <Typography component="div" sx={{ fontSize: 12, lineHeight: "16px", fontWeight: closed || !special ? 400 : 600, color: closed ? t.faint : special ? t.ink : t.muted, textDecoration: item.status === "done" ? "line-through" : "none",
                overflow: "hidden", overflowWrap: "anywhere", ...(height !== undefined && !tall ? { whiteSpace: "nowrap", textOverflow: "ellipsis" }
                    : { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: height === undefined ? lines : Math.max(1, Math.floor((height - 20) / 16)) }) }}>
                {hour ? `${hour} · ` : ""}{item.title}
            </Typography>
            {tall && <Typography component="div" sx={{ fontSize: 12, lineHeight: "16px", color: t.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {hourText(item.start!)}{narrow ? "" : ` · ${minutesText(item.minutes)}`}</Typography>}
        </Box>
    );
};

/** Una tarea que se toca o se arrastra. */
export const DragCard: FC<{ item: CalendarItem; day: DayView; busy: boolean; onOpen: (i: CalendarItem, d: string) => void; sx?: object; guide?: string; children: React.ReactNode }> = ({ item, day, busy, onOpen, sx, guide, children }) => {
    const t = useTokens();
    const still = isClosed(item) || day.past || busy;
    const { listeners, setNodeRef, isDragging } = useDraggable({ id: `${day.date}#${planKey(item)}`, data: { item, date: day.date }, disabled: still });
    return (
        <ButtonBase ref={setNodeRef} data-guide={guide} {...listeners} onClick={(e) => { e.stopPropagation(); onOpen(item, day.date); }}
            aria-label={`${item.title}, ${longDate(day.date)}, ${item.start != null ? `a las ${hourText(item.start)}` : "sin hora"}, ${minutesText(item.minutes)}${isClosed(item) ? ", ya está" : item.status === "overdue" ? ", atrasada" : ""}`}
            title={`${item.start != null ? `${hourText(item.start)} · ` : ""}${item.title} · ${minutesText(item.minutes)}`}
            sx={{ display: "block", width: "100%", textAlign: "left", font: "inherit", borderRadius: "7px", cursor: still ? "pointer" : "grab", userSelect: "none", WebkitTouchCallout: "none", touchAction: "manipulation",
                opacity: isDragging ? 0.35 : busy ? 0.6 : 1, "&:hover > div": { borderTopColor: t.faint, borderRightColor: t.faint, borderBottomColor: t.faint }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 1 }, ...sx }}>
            {children}
        </ButtonBase>
    );
};

const Drop: FC<{ id: string; day: DayView; hot?: boolean; onClick?: (e: React.MouseEvent<HTMLDivElement>) => void; sx?: object; children: React.ReactNode }> = ({ id, day, hot, onClick, sx, children }) => {
    const t = useTokens();
    const { setNodeRef } = useDroppable({ id, data: { day } });
    return <Box ref={setNodeRef} onClick={onClick} sx={{ minWidth: 0, borderLeft: `1px solid ${t.line}`, bgcolor: hot || day.off ? t.soft : "transparent", opacity: day.past ? 0.6 : 1, ...sx }}>{children}</Box>;
};

/** «Martes es tu día más cargado: 3 h 15 min. Sábado es el más libre: 1 h.» */
const Fact: FC<{ days: DayView[] }> = ({ days }) => {
    const left = days.filter((d) => !d.past && d.items && (!d.off || workOf(d) > 0)).map((d) => ({ name: cap(WEEKDAYS[weekdayOf(d.date) - 1]), work: workOf(d), off: !!d.off }));
    const sorted = [...left].sort((a, b) => b.work - a.work);
    const most = sorted[0];
    const least = sorted.filter((d) => !d.off).pop();
    return (
        <Typography sx={{ fontSize: 14, mt: 1.25 }}>
            {!days.some((d) => !d.past) ? "Esta semana ya pasó." : !most ? "" : most.work === 0 ? "No tienes nada anotado para estos días." : (
                <><b>{most.name}</b> es tu día más cargado: {minutesText(most.work)}.{least && least.work < most.work && <> <b>{least.name}</b> es el más libre: {least.work ? minutesText(least.work) : "nada anotado"}.</>}</>
            )}
        </Typography>
    );
};

export const WeekBoard: FC<Props> = ({ days, thisWeek, zoneLabel, busy, now, onOpen, onDay, onNew, onHour, onPass, onRefuse, onArrange, onWeek }) => {
    const t = useTokens();
    const small = useMediaQuery((th: Theme) => th.breakpoints.down("md"));
    const [drag, setDrag] = useState<Drag | null>(null);
    const [land, setLand] = useState<{ date: string; start: number | null } | null>(null);
    const minute = useRef(0);
    const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }));

    /** En qué día (y a qué hora, por la parte de arriba de lo que se arrastra) está el mouse o el dedo. */
    const collide: CollisionDetection = ({ droppableContainers, pointerCoordinates: at, collisionRect }) => {
        if (!at) return [];
        for (const c of droppableContainers) {
            const r = c.node.current?.getBoundingClientRect();
            if (!r || at.x < r.left || at.x >= r.right || at.y < r.top || at.y >= r.bottom) continue;
            if (String(c.id).startsWith("lane:")) minute.current = DAY_START + ((collisionRect.top - r.top) / QUARTER) * STEP;
            return [{ id: c.id, data: { droppableContainer: c, value: 0 } }];
        }
        return [];
    };
    const spot = (e: Pick<DragMoveEvent, "active" | "over">): { date: string; start: number | null; why: string | null } | null => {
        const day = e.over?.data.current?.day as DayView | undefined;
        const { item, date } = e.active.data.current as Drag;
        if (!day) return null;
        return { date: day.date, why: cannotDrop(item, date, day), start: String(e.over!.id).startsWith("lane:") ? snap(item, minute.current, day.today ? now : null) : null };
    };
    const begin = (e: DragStartEvent) => setDrag(e.active.data.current as Drag);
    const moving = (e: DragMoveEvent) => {
        const s = spot(e);
        const next = s && !s.why ? { date: s.date, start: s.start } : null;
        setLand((was) => (was?.date === next?.date && was?.start === next?.start ? was : next));
    };
    const reset = () => { setDrag(null); setLand(null); };
    const drop = (e: DragEndEvent) => {
        const s = spot(e);
        const { item, date } = e.active.data.current as Drag;
        reset();
        if (!s || (s.date === date && s.start === (item.start ?? null))) return;
        if (s.why) onRefuse(s.why);
        else if (s.date === date) onHour(item, date, s.start);
        else onPass(item, date, s.date, s.start);
    };

    const [a, z] = [days[0].date, days[days.length - 1].date];
    const [ma, mz] = [MONTHS[Number(a.slice(5, 7)) - 1], MONTHS[Number(z.slice(5, 7)) - 1]];
    const most = Math.max(240, ...days.map(workOf));
    const columns = `46px repeat(${days.length}, minmax(0, 1fr))`;
    const open = days.some((d) => !d.past && !d.off);
    const head = (d: DayView) => (d.off && !workOf(d) ? (d.off === "domingo" ? "no se trabaja" : "feriado") : workOf(d) ? minutesText(workOf(d)) : d.past ? "" : "libre");

    return (
        <Box>
            <ViewNav title={thisWeek ? "Tu semana" : "Semana"} sub={`Del ${day2(a)}${ma === mz ? "" : ` de ${ma}`} al ${day2(z)} de ${mz} · hora de ${zoneLabel}`} what="Semana" home={thisWeek ? undefined : "Esta semana"} onStep={onWeek} />
            <Fact days={days} />
            {open && (
                <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.25} sx={{ mt: 1.5 }}>
                    <Button data-guide="semana-acomodar" variant="contained" disableElevation startIcon={<AutoFixHighRounded />} onClick={onArrange} disabled={busy === "day" || days.some((d) => !d.items)} sx={{ ...inkSx(t), ...tapSx, width: { xs: "100%", sm: "auto" } }}>Acomodar mi semana</Button>
                    {!small && <Typography sx={{ fontSize: 13, color: t.muted }}>Arrastra una tarea a otra hora, o una nota a otro día.</Typography>}
                </Stack>
            )}
            {small ? days.filter((d) => !d.past || !thisWeek).map((d) => {
                const left = byHour(shown(d.items).filter((i) => d.past || !isClosed(i)));
                const routine = left.filter((i) => !isSpecial(i));
                return (
                    <Box key={d.date} component="section" aria-label={longDate(d.date)} sx={{ ...cardSx(t), ...(d.today ? { borderColor: t.ink } : {}), px: 1.75, py: 0.75, mt: 1.25 }}>
                        <ButtonBase data-guide="semana-dias" onClick={() => onDay(d.date)} sx={{ width: "100%", minHeight: 44, justifyContent: "space-between", gap: 1, font: "inherit", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                            <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>{d.today ? "Hoy, " : ""}{d.today ? WEEKDAYS[weekdayOf(d.date) - 1] : cap(WEEKDAYS[weekdayOf(d.date) - 1])} {day2(d.date)}</Typography>
                            <Typography sx={{ fontSize: 13, color: t.muted }}>{head(d)}</Typography>
                        </ButtonBase>
                        {!d.items ? <Skeleton height={44} /> : left.filter(isSpecial).map((i) => <DayLine key={planKey(i)} item={i} guide="semana-tocar" onOpen={() => onOpen(i, d.date)} />)}
                        {routine.length > 0 && <TextAction onClick={() => onDay(d.date)} sx={{ fontSize: 13, color: t.muted, minHeight: 44 }}>{left.length > routine.length ? "Y " : ""}{routine.length} de todos los días · {minutesText(minutesOf(routine))}</TextAction>}
                    </Box>
                );
            }) : (
                <DndContext sensors={sensors} collisionDetection={collide} onDragStart={begin} onDragMove={moving} onDragOver={moving} onDragEnd={drop} onDragCancel={reset}>
                    <Box sx={{ ...cardSx(t), mt: 1.75 }}>
                        <Box data-guide="semana-dias" data-guide-in sx={{ display: "grid", gridTemplateColumns: columns, position: "sticky", top: 0, zIndex: 3, bgcolor: t.card, borderBottom: `1px solid ${t.line}`, borderRadius: "10px 10px 0 0" }}>
                            <span />
                            {days.map((d) => (
                                <ButtonBase key={d.date} onClick={() => onDay(d.date)} aria-label={`${cap(longDate(d.date))}: ${head(d) || "nada"}. Ver su lista`}
                                    sx={{ display: "block", textAlign: "left", font: "inherit", p: "8px 8px 7px", minHeight: 62, minWidth: 0, borderLeft: `1px solid ${t.line}`, opacity: d.past ? 0.6 : 1, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: -2 } }}>
                                    <Typography component="span" sx={{ fontSize: 14, fontWeight: 600, lineHeight: "20px", display: "inline-block", ...(d.today ? { bgcolor: t.ink, color: t.onInk, borderRadius: "6px", px: 0.875, ml: "-3px" } : {}) }}>
                                        {WEEKDAYS_SHORT[weekdayOf(d.date) - 1]} {day2(d.date)}</Typography>
                                    <Typography sx={{ fontSize: 12, color: t.muted, whiteSpace: "nowrap", minHeight: 18 }}>{d.items ? head(d) : "…"}</Typography>
                                    <Box aria-hidden sx={{ height: 4, borderRadius: 2, bgcolor: t.soft, mt: 0.5, overflow: "hidden" }}><Box sx={{ height: "100%", width: `${(workOf(d) / most) * 100}%`, bgcolor: t.ink, transition: "width 200ms" }} /></Box>
                                </ButtonBase>
                            ))}
                        </Box>
                        <Box data-guide="semana-sin-hora" data-guide-in sx={{ display: "grid", gridTemplateColumns: columns, borderBottom: `1px solid ${t.line}` }}>
                            <Typography sx={{ fontSize: 11, lineHeight: 1.25, color: t.muted, p: "7px 4px 0 6px" }}>Sin hora</Typography>
                            {days.map((d) => {
                                const waiting = shown(d.items).filter((i) => i.start == null && !isClosed(i));
                                const routine = waiting.filter((i) => !isSpecial(i));
                                const special = waiting.filter(isSpecial);
                                const more = special.length > TRAY + 1 ? special.length - TRAY : 0;
                                return (
                                    <Drop key={d.date} id={`tray:${d.date}`} day={d} hot={land?.date === d.date && land.start === null} sx={{ p: "5px 4px", minHeight: 60 }}>
                                        {!d.items && <Skeleton height={36} />}
                                        {special.slice(0, more ? TRAY : undefined).map((i) => <DragCard key={planKey(i)} item={i} day={d} busy={busy === planKey(i)} onOpen={onOpen} sx={{ mb: "3px" }}><PlanCard item={i} /></DragCard>)}
                                        {(more > 0 || routine.length > 0) && <ButtonBase onClick={() => onDay(d.date)} sx={{ font: "inherit", fontSize: 12, lineHeight: "16px", color: t.muted, textAlign: "left", display: "block", width: "100%", minHeight: 28, px: 0.625, borderRadius: "7px", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                                            {more > 0 && <Box component="span" sx={{ display: "block", fontWeight: 600, color: t.ink }}>y {more} más</Box>}
                                            {routine.length > 0 && `+ ${routine.length} de cada día · ${minutesText(minutesOf(routine))}`}</ButtonBase>}
                                    </Drop>
                                );
                            })}
                        </Box>
                        <Box sx={{ display: "grid", gridTemplateColumns: columns, position: "relative" }}>
                            {/* Lo que señala la guía: las primeras horas (la semana entera no cabe en la pantalla) */}
                            <Box data-guide="semana-arrastrar" data-guide-in aria-hidden sx={{ position: "absolute", left: 46, right: 0, top: top(DAY_START + 60), height: QUARTER * 12, pointerEvents: "none" }} />
                            <Box aria-hidden sx={{ position: "relative" }}>
                                {Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, n) => DAY_START + n * 60).map((m) => <Typography key={m} component="span" sx={{ position: "absolute", right: 6, top: top(m), fontSize: 11, color: t.muted }}>{hourText(m)}</Typography>)}
                            </Box>
                            {days.map((d) => {
                                const timed = byHour(shown(d.items).filter((i) => i.start != null && i.start < DAY_END && i.start + i.minutes > DAY_START))
                                    .map((i) => { const start = Math.max(DAY_START, i.start!); return { item: i, start, end: Math.min(DAY_END, Math.max(i.start! + i.minutes, start + STEP)) }; });
                                return (
                                    <Drop key={d.date} id={`lane:${d.date}`} day={d}
                                        onClick={(e) => { if (e.target === e.currentTarget && !d.past && !d.off) onNew(d.date, Math.max(d.today ? Math.ceil(now / STEP) * STEP : 0, DAY_START + Math.floor(e.nativeEvent.offsetY / (QUARTER * 2)) * 30)); }}
                                        sx={{ position: "relative", height: top(DAY_END), backgroundImage: `repeating-linear-gradient(to bottom, ${t.line} 0 1px, transparent 1px ${QUARTER * 4}px)`, borderRadius: d === days[days.length - 1] ? "0 0 10px 0" : 0 }}>
                                        {columnsOf(timed).map(({ at, column, of }) => {
                                            const height = ((at.end - at.start) / STEP) * QUARTER - 2;
                                            return (
                                                <DragCard key={planKey(at.item)} item={at.item} day={d} busy={busy === planKey(at.item)} onOpen={onOpen}
                                                    sx={{ position: "absolute", top: top(at.start) + 1, height, left: `calc(${(column / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }}>
                                                    <PlanCard item={at.item} height={height} narrow={of > 1} />
                                                </DragCard>
                                            );
                                        })}
                                        {land?.date === d.date && land.start !== null && drag && (
                                            <Box aria-hidden sx={{ position: "absolute", left: 2, right: 2, top: top(land.start) + 1, height: (Math.max(STEP, drag.item.minutes) / STEP) * QUARTER - 2, border: `2px dashed ${t.ink}`, borderRadius: "7px", bgcolor: t.soft, opacity: 0.92,
                                                fontSize: 12, lineHeight: "16px", fontWeight: 600, px: 0.625, overflow: "hidden", pointerEvents: "none", zIndex: 2 }}>{hourText(land.start)}</Box>
                                        )}
                                        {d.today && now >= DAY_START && now <= DAY_END && <Box aria-hidden sx={{ position: "absolute", left: 0, right: 0, top: top(now), height: 2, bgcolor: t.red, zIndex: 1, pointerEvents: "none" }} />}
                                    </Drop>
                                );
                            })}
                        </Box>
                    </Box>
                    <DragOverlay>{drag ? <PlanCard item={drag.item} hour={land ? (land.start === null ? "Sin hora" : hourText(land.start)) : undefined} ghost /> : null}</DragOverlay>
                </DndContext>
            )}
            <ColorKey />
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>El tiempo de cada día es lo que ya se sabe hoy. «Decisiones de hoy» y los avisos salen ese mismo día.</Typography>
        </Box>
    );
};

/** Una tarea en una lista de un día: su color, su nombre y cuándo. */
export const DayLine: FC<{ item: CalendarItem; onOpen: () => void; guide?: string }> = ({ item, onOpen, guide }) => {
    const t = useTokens();
    const closed = isClosed(item);
    const special = isSpecial(item);
    return (
        <ButtonBase data-guide={guide} onClick={onOpen} sx={{ width: "100%", minHeight: 48, py: 0.75, gap: 1.25, textAlign: "left", justifyContent: "flex-start", font: "inherit", borderTop: `1px solid ${t.line}`, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: -2 } }}>
            <Box aria-hidden sx={{ width: 4, alignSelf: "stretch", borderRadius: "2px", flex: "none", bgcolor: closed || !special ? t.gray : stageColor(stageOf(priorityNow(item)), t) }} />
            <Typography component="span" sx={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: special && !closed ? 600 : 400, color: closed ? t.faint : special ? t.ink : t.muted, textDecoration: item.status === "done" ? "line-through" : "none", overflowWrap: "anywhere" }}>{item.title}</Typography>
            <Typography component="span" sx={{ fontSize: 13, color: item.status === "overdue" ? t.red : t.muted, whiteSpace: "nowrap" }}>
                {item.status === "overdue" ? "atrasada" : item.status === "missed" ? "no se hizo" : item.status === "dismissed" ? "descartada" : item.start != null ? hourText(item.start) : closed ? "hecha" : "sin hora"} · {minutesText(item.minutes)}</Typography>
        </ButtonBase>
    );
};
