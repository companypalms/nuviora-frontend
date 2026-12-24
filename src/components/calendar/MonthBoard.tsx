// src/components/calendar/MonthBoard.tsx
// «El mes» (dueño, 24/12/2026: «sigamos con la semana y el mes por horas»): lo especial de cada fecha (pagos, revisiones y notas) y
// cuánto trabajo tiene cada día. Lo de todos los días no se repite: solo suma en el tiempo de la fecha. Tocar un día abre su lista;
// una nota se arrastra a otra fecha y conserva su hora. En el teléfono, cada cosa es un punto de su color.
import React, { FC, useState } from "react";
import { Box, ButtonBase, Stack, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { CollisionDetection, DndContext, DragEndEvent, DragOverEvent, DragOverlay, MouseSensor, TouchSensor, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { cardSx, plural, useTokens } from "../ui/design";
import { CalendarItem, MONTHS, WEEKDAYS, WEEKDAYS_SHORT, cap, isClosed, longDate, minutesText, planKey, stageColor, stageOf, weekdayOf } from "./calendar";
import { priorityNow } from "./hours";
import { ColorKey, ViewNav } from "./ViewNav";
import { DragCard, PlanCard } from "./WeekBoard";
import { DayView, byHour, cannotDrop, isSpecial, ownOf, workOf } from "./views";

type Props = {
    /** El primer día del mes y las semanas que lo cubren. */
    month: string; days: DayView[]; thisMonth: boolean; busy?: string | null; loading: boolean;
    onOpen: (item: CalendarItem, date: string) => void; onDay: (date: string) => void;
    onPass: (item: CalendarItem, from: string, to: string, start: number | null) => void;
    onRefuse: (why: string) => void; onMonth: (step: -1 | 0 | 1) => void;
};

const Cell: FC<{ day: DayView; out: boolean; hot: boolean; small: boolean; busy?: string | null; onOpen: Props["onOpen"]; onDay: Props["onDay"] }> = ({ day, out, hot, small, busy, onOpen, onDay }) => {
    const t = useTokens();
    const { setNodeRef } = useDroppable({ id: `cell:${day.date}`, data: { day }, disabled: out });
    const items = ownOf(day);
    const special = byHour(items.filter(isSpecial));
    const done = items.filter((i) => i.status === "done").length;
    const late = items.filter((i) => i.status === "overdue").length;
    const work = workOf(day);
    const line = day.off === "feriado" ? "feriado" : day.past ? (done ? `✓ ${done}` : "") : work ? minutesText(work) : "";
    const visible = special.slice(0, special.length > 3 ? 2 : 3);
    if (out) return <Box sx={{ borderTop: `1px solid ${t.line}`, borderLeft: `1px solid ${t.line}`, bgcolor: t.soft, p: "6px 8px", textAlign: { xs: "center", md: "left" } }}><Typography component="span" sx={{ fontSize: 13, color: t.faint }}>{Number(day.date.slice(8, 10))}</Typography></Box>;
    return (
        <Box ref={setNodeRef} data-guide={special.length ? "mes-dia" : undefined} data-guide-in sx={{ position: "relative", minWidth: 0, minHeight: { xs: 62, md: 112 }, p: { xs: "5px 2px", md: "6px 5px" }, borderTop: `1px solid ${t.line}`, borderLeft: `1px solid ${t.line}`,
            bgcolor: day.off ? t.soft : t.card, ...(hot ? { outline: `2px dashed ${t.ink}`, outlineOffset: -2 } : {}) }}>
            {/* El día entero se toca; las tareas van por encima */}
            <ButtonBase onClick={() => onDay(day.date)} aria-label={`${cap(longDate(day.date))}${day.off === "feriado" ? ", feriado" : ""}: ${special.length ? special.map((i) => i.title).join(", ") : "nada especial"}${line && day.off !== "feriado" ? `. ${day.past ? `${done} hechas` : line}` : ""}${late ? `. ${plural(late, "atrasada", "atrasadas")}` : ""}`}
                sx={{ position: "absolute", inset: 0, "&:hover": { bgcolor: "action.hover" }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: -2 } }} />
            <Stack direction="row" alignItems="center" justifyContent={{ xs: "center", md: "space-between" }} sx={{ position: "relative", pointerEvents: "none", mb: 0.5 }}>
                <Typography component="span" sx={{ fontSize: 13, fontWeight: 600, minWidth: 22, height: 22, lineHeight: "22px", textAlign: "center", borderRadius: "6px", px: 0.375, ...(day.today ? { bgcolor: t.ink, color: t.onInk } : { color: day.off ? t.muted : t.ink }) }}>{Number(day.date.slice(8, 10))}</Typography>
                {!small && <Typography component="span" sx={{ fontSize: 12, color: late ? t.red : t.muted, whiteSpace: "nowrap" }}>{late ? plural(late, "atrasada", "atrasadas") : line}</Typography>}
            </Stack>
            {small ? (
                <Stack direction="row" flexWrap="wrap" justifyContent="center" gap="3px" aria-hidden sx={{ position: "relative", pointerEvents: "none" }}>
                    {special.slice(0, 4).map((i) => <Box key={planKey(i)} sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: i.status === "overdue" ? t.red : isClosed(i) ? t.gray : stageColor(stageOf(priorityNow(i)), t) }} />)}
                </Stack>
            ) : (
                <>
                    {visible.map((i) => <DragCard key={planKey(i)} item={i} day={day} busy={busy === planKey(i)} onOpen={onOpen} guide={!day.past && i.note_id !== null && !isClosed(i) ? "mes-nota" : undefined} sx={{ mb: "3px" }}><PlanCard item={i} /></DragCard>)}
                    {special.length > visible.length && <Typography sx={{ position: "relative", pointerEvents: "none", fontSize: 12, color: t.muted, pl: 0.625 }}>y {special.length - visible.length} más</Typography>}
                </>
            )}
        </Box>
    );
};

export const MonthBoard: FC<Props> = ({ month, days, thisMonth, busy, loading, onOpen, onDay, onPass, onRefuse, onMonth }) => {
    const t = useTokens();
    const small = useMediaQuery((th: Theme) => th.breakpoints.down("md"));
    const [drag, setDrag] = useState<{ item: CalendarItem; date: string } | null>(null);
    const [hot, setHot] = useState<string | null>(null);
    const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }));
    const own = days.filter((d) => d.date.slice(0, 7) === month.slice(0, 7));
    const special = own.flatMap((d) => ownOf(d).filter(isSpecial));
    const pays = special.filter((i) => i.type === "payment").length;
    const notes = special.filter((i) => i.type !== "payment" && i.note_id !== null).length;
    const fixed = special.length - pays - notes;
    const most = own.filter((d) => !d.past).reduce<DayView | null>((a, d) => (workOf(d) > (a ? workOf(a) : 0) ? d : a), null);

    const collide: CollisionDetection = ({ droppableContainers, pointerCoordinates: at }) => {
        const c = at && droppableContainers.find((x) => {
            const r = x.node.current?.getBoundingClientRect();
            return !!r && at.x >= r.left && at.x < r.right && at.y >= r.top && at.y < r.bottom;
        });
        return c ? [{ id: c.id, data: { droppableContainer: c, value: 0 } }] : [];
    };
    const target = (e: Pick<DragOverEvent, "active" | "over">) => {
        const day = e.over?.data.current?.day as DayView | undefined;
        const { item, date } = e.active.data.current as { item: CalendarItem; date: string };
        return day && day.date !== date ? { day, item, date, why: cannotDrop(item, date, day) } : null;
    };
    const reset = () => { setDrag(null); setHot(null); };
    const drop = (e: DragEndEvent) => {
        const x = target(e);
        reset();
        if (!x) return;
        if (x.why) onRefuse(x.why);
        else onPass(x.item, x.date, x.day.date, x.item.start ?? null);
    };

    return (
        <Box>
            <ViewNav title={`${cap(MONTHS[Number(month.slice(5, 7)) - 1])} de ${month.slice(0, 4)}`} sub={loading ? "Cargando…" : `${plural(pays, "pago", "pagos")} · ${plural(fixed, "revisión o tarea fija", "revisiones y tareas fijas")} · ${plural(notes, "nota tuya", "notas tuyas")}`}
                what="Mes" home={thisMonth ? undefined : "Este mes"} onStep={onMonth} />
            <Typography sx={{ fontSize: 14, mt: 1.25, minHeight: 21 }}>
                {most && !loading && <>El día más cargado: <b>{WEEKDAYS[weekdayOf(most.date) - 1]} {Number(most.date.slice(8, 10))}</b>, {minutesText(workOf(most))}. </>}
                Toca un día para ver su lista{small ? "." : ", o arrastra una nota a otra fecha."}
            </Typography>
            <DndContext sensors={sensors} collisionDetection={collide} onDragStart={(e) => setDrag(e.active.data.current as { item: CalendarItem; date: string })}
                onDragOver={(e) => { const x = target(e); setHot(x && !x.why ? x.day.date : null); }} onDragEnd={drop} onDragCancel={reset}>
                <Box sx={{ ...cardSx(t), mt: 1.75, overflow: "hidden", display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", opacity: loading ? 0.6 : 1, transition: "opacity 150ms", "& > :nth-of-type(7n + 1)": { borderLeft: 0 } }}>
                    {WEEKDAYS_SHORT.map((d) => <Box key={d} sx={{ fontSize: 12, color: t.muted, p: { xs: "7px 0", md: "7px 8px" }, textAlign: { xs: "center", md: "left" } }}>{d}</Box>)}
                    {days.map((d) => <Cell key={d.date} day={d} out={d.date.slice(0, 7) !== month.slice(0, 7)} hot={hot === d.date} small={small} busy={busy} onOpen={onOpen} onDay={onDay} />)}
                </Box>
                <DragOverlay>{drag ? <PlanCard item={drag.item} ghost /> : null}</DragOverlay>
            </DndContext>
            <ColorKey />
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Lo de todos los días no se repite aquí: solo suma en el tiempo de cada fecha.</Typography>
        </Box>
    );
};
