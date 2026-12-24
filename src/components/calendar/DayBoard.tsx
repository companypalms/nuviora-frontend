// src/components/calendar/DayBoard.tsx
// «Tu día» por horas (dueño, 24/12/2026: «que se vean como un bloque de tiempo por horas… desde las 7 de la mañana… hasta las 7 de
// la noche»): a la izquierda lo que todavía no tiene hora, por prioridad; a la derecha las horas. Todo se acomoda arrastrando: de la
// lista a una hora, de una hora a otra, encima de otra (van juntas) y de vuelta a la lista (sin hora). Con el mouse, con el dedo
// (apretar un momento y arrastrar) o con el teclado (espacio, flechas, espacio). Quien no quiere arrastrar toca la tarea: su ventana
// (HourDialog) hace lo mismo. Lo que se mueve arrastrando vale solo ese día; el aviso ofrece «Que sea siempre».
// Cambiar de grupo cambia la prioridad ese día; el orden dentro de un grupo se guarda para todos los días (.107).
import React, { FC, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import AutoFixHighRounded from "@mui/icons-material/AutoFixHighRounded";
import {
    Announcements, CollisionDetection, DndContext, DragEndEvent, DragMoveEvent, DragOverEvent, DragOverlay, DragStartEvent, KeyboardCode, KeyboardCoordinateGetter, KeyboardSensor,
    MouseSensor, TouchSensor, closestCorners, useDroppable, useSensor, useSensors,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { lineSx, tapSx, useTokens } from "../ui/design";
import { Section, TextAction } from "../ui/designParts";
import { CalendarItem, PRIORITIES, PlanStage, Priority, isClosed, minutesText, planKey, priorityOf, stageColor, stageOf } from "./calendar";
import { HourCard, HourGrid, Landing } from "./HourGrid";
import { AgentTask, Block, DAY_END, DAY_START, HourPatch, STEP, blocksOf, crossings, hourText, landing, priorityNow } from "./hours";
import { RowHandlers, TaskRow } from "./TaskRow";

type Props = RowHandlers & {
    stages: PlanStage[];
    /** Lo de ese día (abierto y hecho) y lo programado de la IA. */
    items: CalendarItem[]; agent: AgentTask[]; choices: string[]; dayStart: number;
    /** Los minutos de ahora en la hora del dueño (null: es otro día). */
    now: number | null;
    busy?: string | null;
    /** La de ahora (planKey): en la lista lo dice. */
    current?: string | null;
    onReorder: (priority: Priority, keys: string[], moved: string, crossed: boolean) => void;
    /** Una hora (o ninguna) solo para ese día. */
    onDrop: (item: CalendarItem, patch: HourPatch) => void;
    onOpen: (item: CalendarItem) => void; onMode: (block: Block) => void;
    onStart: (minutes: number) => void; onArrange: () => void; onClear: () => void;
    /** «Tu asistente» ya dice arriba que dos se cruzan. */
    quietCross?: boolean;
    timingOf?: (key: string) => string | undefined;
    zoneLabel?: string;
};

type Groups = Record<Priority, string[]>;
const DROP = "drop:";
const LANE = "lane";

const findGroup = (groups: Groups, id: string): Priority | null => {
    if (id.startsWith(DROP)) return id.slice(DROP.length) as Priority;
    return (Object.keys(groups) as Priority[]).find((p) => groups[p].includes(id)) ?? null;
};

const SortableRow: FC<Omit<React.ComponentProps<typeof TaskRow>, "handle" | "dragging"> & { id: string }> = ({ id, ...row }) => {
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
    return (
        <Box ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} sx={{ opacity: isDragging ? 0.35 : 1 }}>
            <TaskRow {...row} handle={{ ...attributes, ...listeners, ref: setActivatorNodeRef }} />
        </Box>
    );
};

/** El hueco de un grupo: se puede soltar ahí aunque esté vacío. */
const GroupDrop: FC<{ id: string; empty: boolean; hot: boolean; hint: string; children: React.ReactNode }> = ({ id, empty, hot, hint, children }) => {
    const t = useTokens();
    const { setNodeRef } = useDroppable({ id });
    return (
        <Box ref={setNodeRef} sx={{ minHeight: empty ? 44 : 8, borderRadius: "10px", transition: "background-color 150ms", bgcolor: hot ? t.soft : "transparent", outline: hot ? `2px dashed ${t.gray}` : "none" }}>
            {empty && <Box sx={{ border: `1.5px dashed ${t.line}`, borderRadius: "10px", p: "10px 12px" }}><Typography sx={{ fontSize: 13, color: t.muted }}>{hint}</Typography></Box>}
            {children}
        </Box>
    );
};

/** El hueco de las horas (mide la columna del dueño). */
const useLane = () => useDroppable({ id: LANE }).setNodeRef;
const GridDrop: FC<React.ComponentProps<typeof HourGrid> & { box: React.RefObject<HTMLDivElement | null> }> = ({ box, ...grid }) => {
    const drop = useLane();
    return <HourGrid {...grid} laneRef={(el) => { drop(el); box.current = el; }} />;
};

export const DayBoard: FC<Props> = ({ stages, items, agent, choices, dayStart, now, busy, current, onReorder, onDrop, onOpen, onMode, onStart, onArrange, onClear, quietCross, timingOf, zoneLabel = "Venezuela", ...handlers }) => {
    const t = useTokens();
    const small = useMediaQuery((th: Theme) => th.breakpoints.down("md"));
    const quarter = small ? 28 : 24;
    const byKey = useMemo<Record<string, CalendarItem>>(() => Object.fromEntries(items.map((i) => [planKey(i), i])), [items]);
    const visible = useMemo(() => items.filter((i) => i.status !== "dismissed"), [items]);
    const timed = useMemo(() => visible.filter((i) => i.start != null && i.start >= DAY_START && i.start < DAY_END), [visible]);
    const outside = visible.filter((i) => i.start != null && (i.start < DAY_START || i.start >= DAY_END) && !isClosed(i)).sort((a, b) => a.start! - b.start!);
    const open = items.filter((i) => !isClosed(i));
    const waiting = open.filter((i) => i.start == null);

    // En el orden del día, lo que no tiene hora; lo que ya la tiene va en las horas
    const fromProps = useMemo<Groups>(() => {
        const out: Groups = { urgente: [], alta: [], normal: [], baja: [] };
        for (const s of stages) for (const e of s.items) {
            const i = byKey[planKey(e)];
            if (i && !isClosed(i) && i.start == null) out[priorityOf(s.key) ?? priorityNow(i)].push(planKey(e));
        }
        return out;
    }, [stages, byKey]);
    const [groups, setGroups] = useState<Groups>(fromProps);
    const [active, setActive] = useState<string | null>(null);
    const [startGroup, setStartGroup] = useState<Priority | null>(null);
    const [land, setLand] = useState<Landing | null>(null);
    const [hot, setHot] = useState<Priority | null>(null);
    const [all, setAll] = useState(false);
    // Lo que llega del servidor manda, salvo mientras se arrastra
    useEffect(() => { if (!active) setGroups(fromProps); }, [fromProps, active]);

    // Las horas que ya pasaron se pliegan, salvo que quede algo sin hacer en ellas
    const past = now === null ? DAY_START : Math.max(DAY_START, Math.min(DAY_END - 180, Math.floor(now / 60) * 60 - 60));
    const oldest = Math.min(past, ...timed.filter((i) => !isClosed(i)).map((i) => Math.floor(i.start! / 60) * 60));
    const from = all ? DAY_START : oldest;

    const grid = useRef<HTMLDivElement | null>(null);
    const lane = useRef<HTMLDivElement | null>(null);
    const list = useRef<HTMLDivElement | null>(null);
    const minute = useRef(0);
    const ghost = useRef<Landing | null>(null);

    /** Encima de las horas, a cuál apunta la parte de arriba de lo que se arrastra; si no, el grupo más cercano de la lista. */
    const collide: CollisionDetection = (args) => {
        const g = grid.current?.getBoundingClientRect();
        const l = lane.current?.getBoundingClientRect();
        const at = args.pointerCoordinates ?? { x: args.collisionRect.left + 12, y: args.collisionRect.top + 4 };
        if (g && l && at.x >= g.left && at.x <= g.right && at.y >= l.top - 12 && at.y <= l.bottom + 12) {
            minute.current = from + ((args.collisionRect.top - l.top) / quarter) * STEP;
            const droppableContainer = args.droppableContainers.find((c) => c.id === LANE);
            return droppableContainer ? [{ id: LANE, data: { droppableContainer, value: 0 } }] : [];
        }
        const box = list.current?.getBoundingClientRect();
        if (!box || at.x < box.left - 24 || at.x > box.right + 24 || at.y < box.top - 40 || at.y > box.bottom + 40) return [];
        return closestCorners({ ...args, droppableContainers: args.droppableContainers.filter((c) => c.id !== LANE) });
    };

    /** Con el teclado: en las horas, 15 minutos por flecha; la izquierda vuelve a la lista y la derecha va a las horas. */
    const steps: KeyboardCoordinateGetter = (event, args) => {
        const l = lane.current?.getBoundingClientRect();
        const { currentCoordinates: c, context } = args;
        const inLane = context.over?.id === LANE;
        if (l && !inLane && event.code === KeyboardCode.Right) {
            event.preventDefault();
            const m = Math.max(from, now === null ? dayStart : Math.max(dayStart, Math.ceil(now / STEP) * STEP));
            return { x: l.left + 4, y: l.top + ((Math.min(m, DAY_END - STEP) - from) / STEP) * quarter };
        }
        if (l && inLane) {
            if (event.code === KeyboardCode.Up || event.code === KeyboardCode.Down) {
                event.preventDefault();
                const y = c.y + (event.code === KeyboardCode.Up ? -quarter : quarter);
                return { x: c.x, y: Math.max(l.top, Math.min(l.bottom - quarter, y)) };
            }
            if (event.code === KeyboardCode.Left) {
                event.preventDefault();
                const target = context.droppableRects.get(`${DROP}${byKey[String(args.active)] ? priorityNow(byKey[String(args.active)]) : "normal"}`);
                return target ? { x: target.left, y: target.top } : undefined;
            }
            return undefined;
        }
        const only = context.droppableContainers;
        const containers = Object.assign(Object.create(only), { getEnabled: () => only.getEnabled().filter((d) => d.id !== LANE), get: (id: string) => only.get(id) });
        return sortableKeyboardCoordinates(event, { ...args, context: { ...context, droppableContainers: containers } });
    };
    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
        useSensor(KeyboardSensor, { coordinateGetter: steps, keyboardCodes: { start: [KeyboardCode.Space], cancel: [KeyboardCode.Esc], end: [KeyboardCode.Space, KeyboardCode.Enter] } }),
    );

    const titleOf = (id: string | number) => byKey[String(id)]?.title ?? "la tarea";
    const placeOf = (id: string | number | undefined) => {
        if (id === LANE) return ghost.current ? `a las ${hourText(ghost.current.start)}${ghost.current.with ? `, junto con ${ghost.current.with}` : ""}` : "en las horas";
        const g = id === undefined ? null : findGroup(groups, String(id));
        return g ? `sin hora, en ${PRIORITIES.find((p) => p.key === g)!.label}` : "";
    };
    const announcements: Announcements = {
        onDragStart: ({ active: a }) => `Agarraste ${titleOf(a.id)}. Muévela con las flechas: la derecha la lleva a las horas y la izquierda a la lista. Suéltala con espacio.`,
        onDragMove: ({ active: a, over }) => (over?.id === LANE ? `${titleOf(a.id)}, ${placeOf(LANE)}.` : undefined),
        onDragOver: ({ active: a, over }) => (over ? `${titleOf(a.id)}, ${placeOf(over.id)}.` : `${titleOf(a.id)} está fuera.`),
        onDragEnd: ({ active: a, over }) => (over ? `Soltaste ${titleOf(a.id)}, ${placeOf(over.id)}.` : `${titleOf(a.id)} volvió a su lugar.`),
        onDragCancel: ({ active: a }) => `${titleOf(a.id)} volvió a su lugar.`,
    };

    const reset = () => { setActive(null); setLand(null); setHot(null); ghost.current = null; };
    const begin = ({ active: a }: DragStartEvent) => { setActive(String(a.id)); setStartGroup(findGroup(groups, String(a.id))); };
    /** Dónde caería, a la vista mientras se arrastra (y fuera en cuanto sale de las horas). */
    const moving = ({ active: a, over }: Pick<DragMoveEvent, "active" | "over">) => {
        const item = byKey[String(a.id)];
        const next = over?.id === LANE && item ? landing(timed, item, minute.current) : null;
        ghost.current = next;
        setLand((was) => (was?.start === next?.start && was?.with === next?.with ? was : next));
    };
    const hovering = ({ active: a, over }: DragOverEvent) => {
        moving({ active: a, over });
        const to = over && over.id !== LANE ? findGroup(groups, String(over.id)) : null;
        setHot(to);
        const mine = findGroup(groups, String(a.id));
        if (!to || !mine || mine === to) return; // lo que viene de las horas no se mete en la lista hasta soltarlo
        setGroups((g) => {
            const target = g[to].filter((k) => k !== a.id);
            const at = String(over!.id).startsWith(DROP) ? target.length : Math.max(0, target.indexOf(String(over!.id)));
            return { ...g, [mine]: g[mine].filter((k) => k !== a.id), [to]: [...target.slice(0, at), String(a.id), ...target.slice(at)] };
        });
    };
    /** El orden de un grupo se guarda entero: lo que tiene hora va después, donde estaba. */
    const save = (p: Priority, keys: string[], moved: string, crossed: boolean) => {
        const others = (stages.find((s) => priorityOf(s.key) === p)?.items ?? []).map(planKey).filter((k) => !keys.includes(k) && k !== moved && byKey[k]?.start != null);
        onReorder(p, [...keys, ...others], moved, crossed);
    };
    const drop = ({ active: a, over }: DragEndEvent) => {
        const id = String(a.id);
        const item = byKey[id];
        const spot = over?.id === LANE && item ? landing(timed, item, minute.current) : null;
        const to = over && over.id !== LANE ? findGroup(groups, String(over.id)) : null;
        reset();
        if (!item) { setGroups(fromProps); return; }
        if (spot) {
            setGroups(fromProps);
            if (spot.start !== item.start) onDrop(item, { start: spot.start });
            return;
        }
        if (!to) { setGroups(fromProps); return; }
        if (item.start != null) { onDrop(item, { start: null, ...(to !== priorityNow(item) ? { priority: to } : {}) }); return; }
        let keys = groups[to];
        if (over && !String(over.id).startsWith(DROP) && keys.includes(String(over.id))) keys = arrayMove(keys, keys.indexOf(id), keys.indexOf(String(over.id)));
        setGroups({ ...groups, [to]: keys });
        if (startGroup !== to || fromProps[to].join() !== keys.join()) save(to, keys, id, startGroup !== to);
    };
    const move = (p: Priority, id: string, dir: -1 | 1) => {
        const keys = groups[p];
        const i = keys.indexOf(id);
        if (i < 0 || i + dir < 0 || i + dir >= keys.length) return;
        const next = arrayMove(keys, i, i + dir);
        setGroups((g) => ({ ...g, [p]: next }));
        save(p, next, id, false);
    };

    const reasons = useMemo(() => Object.fromEntries(stages.flatMap((s) => s.items.map((i) => [planKey(i), i.reason]))), [stages]);
    // En el grupo de una prioridad no se repite "Prioridad alta" (lo dice el grupo) ni "en el orden que pusiste" (se ve):
    // solo "Es la más corta."
    const shortReason = (r?: string) => (r && /^(Prioridad \p{L}+[.:]|La pusiste en Urgente\.$)/u.test(r) ? (r.endsWith("la más corta.") ? "Es la más corta." : undefined) : r?.startsWith("Es a las ") ? undefined : r); // la hora ya está en su botón
    const rowProps = (id: string) => ({
        item: byKey[id], reason: [current === id ? "Es la de ahora." : null, shortReason(reasons[id])].filter(Boolean).join(" ") || undefined, busy: busy === id, busyKey: busy, timing: timingOf?.(id), narrow: true, ...handlers, onHour: onOpen,
    });
    const known = (keys: string[]) => keys.filter((k) => byKey[k]);
    const crossed = quietCross ? [] : crossings(blocksOf(timed, choices)).slice(0, 2);
    const starts: number[] = [];
    for (let m = DAY_START; m <= 960; m += 30) starts.push(m);

    return (
        <DndContext sensors={sensors} collisionDetection={collide} onDragStart={begin} onDragMove={moving} onDragOver={hovering} onDragEnd={drop} onDragCancel={() => { reset(); setGroups(fromProps); }}
            accessibility={{ announcements, screenReaderInstructions: { draggable: "Para mover una tarea: espacio para agarrarla, flechas para moverla, espacio para soltarla, Escape para cancelar." } }}>
            <Stack data-guide="dia-acomodar" direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1} sx={{ mt: 1.5 }}>
                <TextField select size="small" label={now === null ? "Ese día empiezo a las" : "Hoy empiezo a las"} value={dayStart} onChange={(e) => onStart(Number(e.target.value))}
                    sx={{ width: { xs: "100%", sm: 170 }, "& .MuiInputBase-root": { minHeight: { xs: 48, sm: 40 } } }}>
                    {starts.map((m) => <MenuItem key={m} value={m}>{hourText(m)}</MenuItem>)}
                </TextField>
                <Button variant="outlined" startIcon={<AutoFixHighRounded />} onClick={onArrange} disabled={busy === "day"} sx={{ ...lineSx(t), ...tapSx, flex: { xs: 1, sm: "none" }, whiteSpace: "nowrap" }}>
                    {now === null ? "Acomodar ese día" : "Acomodar mi día"}
                </Button>
                {open.some((i) => i.start != null) && <TextAction onClick={onClear} disabled={busy === "day"} sx={{ fontSize: 14, color: t.muted, minHeight: { xs: 48, sm: 40 }, px: 0.5 }}>Quitar las horas</TextAction>}
            </Stack>
            {crossed.map(([a, b]) => (
                <Typography key={a.start} role="status" sx={{ fontSize: 14, mt: 1.25, pl: 1.25, borderLeft: `3px solid ${t.amber}`, overflowWrap: "anywhere" }}>
                    <b>Se cruzan:</b> «{a.items[0].title}» ({hourText(a.start)}) y «{b.items[0].title}» ({hourText(b.start)}). Mueve una de las dos, o suelta una sobre la otra para hacerlas juntas.
                </Typography>
            ))}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "320px minmax(0, 1fr)" }, gap: { xs: 2.5, md: 2.5 }, alignItems: "start", mt: 2 }}>
                <Box ref={list} component="section" aria-label="Sin hora todavía" sx={{ order: { xs: 2, md: 1 }, minWidth: 0,
                    // En computadora acompaña a las horas al bajar: así se arrastra también a las de la tarde
                    ...(small ? {} : { position: "sticky", top: 12, maxHeight: "calc(100dvh - 24px)", overflowY: "auto", overscrollBehavior: "auto", pr: 0.5, scrollbarWidth: "thin" }) }}>
                    <Box data-guide={waiting.length ? "dia-sin-hora" : undefined}>
                    <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Sin hora todavía</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        {waiting.length === 0 ? "Todo tiene su hora." : `${waiting.length} · ~${minutesText(waiting.reduce((n, i) => n + i.minutes, 0))}. Arrástralas por ⋮⋮ a una hora, o toca «Poner hora».`}
                    </Typography>
                    </Box>
                    {PRIORITIES.map((p) => {
                        const keys = known(groups[p.key]);
                        const empty = keys.length === 0;
                        if (small && empty) return null; // en el teléfono, solo los grupos que tienen algo
                        return (
                            <Section key={p.key} dot={stageColor(stageOf(p.key), t)} name={p.label} mt={1.75}
                                hint={empty ? p.hint : `${keys.length} · ~${minutesText(keys.reduce((n, k) => n + byKey[k].minutes, 0))}`}>
                                <SortableContext id={`${DROP}${p.key}`} items={keys} strategy={verticalListSortingStrategy}>
                                    <GroupDrop id={`${DROP}${p.key}`} empty={empty} hot={active !== null && hot === p.key} hint={p.key === "urgente" ? "Nada urgente sin hora." : `Nada en ${p.label.toLowerCase()} sin hora.`}>
                                        {keys.map((k, i) => <SortableRow key={k} id={k} {...rowProps(k)} onMove={(dir) => move(p.key, k, dir)} canUp={i > 0} canDown={i < keys.length - 1} />)}
                                    </GroupDrop>
                                </SortableContext>
                            </Section>
                        );
                    })}
                </Box>
                <Box component="section" aria-label="Las horas" sx={{ order: { xs: 1, md: 2 }, minWidth: 0 }}>
                    <GridDrop box={lane} gridRef={grid} laneRef={null} items={timed} agent={agent} choices={choices} now={now} from={from} quarter={quarter} land={land} onOpen={onOpen} onMode={onMode} busy={busy}
                        earlier={oldest > DAY_START ? { open: all, toggle: () => setAll((o) => !o) } : null} />
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>
                        Horas de {zoneLabel}. Toca una tarea para abrirla; arrástrala para cambiarla de hora{small ? " (aprieta un momento)" : ""}.
                    </Typography>
                    {outside.length > 0 && (
                        <Section name="Fuera de estas horas" hint="antes de las 7:00 o después de las 19:00" mt={2}>
                            {outside.map((i) => <TaskRow key={planKey(i)} {...rowProps(planKey(i))} />)}
                        </Section>
                    )}
                </Box>
            </Box>
            <DragOverlay>
                {active && byKey[active] ? (byKey[active].start != null
                    ? <HourCard item={byKey[active]} hour={land ? hourText(land.start) : "Sin hora"} ghost />
                    : <TaskRow {...rowProps(active)} handle={{}} dragging />) : null}
            </DragOverlay>
        </DndContext>
    );
};
