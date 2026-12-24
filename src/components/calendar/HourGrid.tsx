// src/components/calendar/HourGrid.tsx
// «Tu día» por horas (24/12/2026): la cuadrícula de las 7:00 a las 19:00. A la izquierda lo del dueño, a la derecha lo que hace la
// IA mientras tanto (dueño: «qué voy a ir haciendo yo mientras la IA va haciendo otra cosa»). Lo que empieza a la misma hora es un
// bloque: va lado a lado, con «y» (a la vez) u «o» (una u otra) en medio. Tocar una tarea abre su ventana; arrastrarla le cambia
// la hora. La lista de «Sin hora todavía» y el arrastre viven en DayBoard.
import React, { FC, Fragment } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { useDraggable } from "@dnd-kit/core";
import { cardSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { CalendarItem, isClosed, minutesText, planKey, stageColor, stageOf } from "./calendar";
import { AgentTask, Block, DAY_END, DAY_START, STEP, blocksOf, columnsOf, hourText, priorityNow } from "./hours";

export type Landing = { start: number; end: number; with: string | null };
type Props = {
    items: CalendarItem[]; agent: AgentTask[]; choices: string[];
    /** Los minutos de ahora en la hora del dueño (null: es otro día, sin la línea roja). */
    now: number | null;
    /** Desde qué hora se dibuja, y cómo ver las de antes. */
    from: number; earlier?: { open: boolean; toggle: () => void } | null;
    /** El alto de 15 minutos. */
    quarter: number;
    land: Landing | null; laneRef: React.Ref<HTMLDivElement>; gridRef: React.Ref<HTMLDivElement>;
    onOpen: (item: CalendarItem) => void; onMode: (block: Block) => void; busy?: string | null;
};

/** Lo que se dibuja dura al menos 15 minutos, para poder leerlo. */
const drawn = (start: number, end: number) => ({ start: Math.max(DAY_START, start), end: Math.min(DAY_END, Math.max(end, start + STEP)) });

/** El cuadro de una tarea (también el que se ve pegado al dedo al arrastrarla). */
export const HourCard: FC<{ item: CalendarItem; height?: number; late?: boolean; hour?: string; ghost?: boolean }> = ({ item, height = 48, late, hour, ghost }) => {
    const t = useTokens();
    const closed = isClosed(item);
    const tall = height >= 40 && !ghost;
    const when = `${hour ?? (item.start != null ? hourText(item.start) : "")}${late ? " · se pasó" : ""}`;
    return (
        <Box sx={{ height: "100%", minWidth: 0, borderRadius: "7px", bgcolor: t.card, border: `1px solid ${ghost ? t.ink : t.line}`, borderLeft: `4px solid ${stageColor(stageOf(priorityNow(item)), t)}`,
            px: { xs: 0.5, sm: 0.875 }, py: "3px", overflow: "hidden", ...(ghost ? { boxShadow: "0 10px 28px rgba(0,0,0,.18)" } : {}) }}>
            <Typography component="div" sx={{ fontSize: 13, lineHeight: "17px", fontWeight: closed ? 400 : 600, color: closed ? t.faint : t.ink, textDecoration: item.status === "done" ? "line-through" : "none",
                ...(tall ? { display: "-webkit-box", WebkitLineClamp: Math.max(1, Math.floor((height - 26) / 17)), WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }
                    : { display: "flex", gap: 0.5, whiteSpace: "nowrap" }) }}>
                {tall ? item.title : <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{ghost ? `${when} · ` : ""}{item.title}</Box>}
                {!tall && late && <Box component="span" sx={{ color: t.red, fontWeight: 500, fontSize: 12, flex: "none", ml: "auto" }}>se pasó</Box>}
            </Typography>
            {tall && <Typography component="div" sx={{ fontSize: 12, lineHeight: "16px", color: late ? t.red : t.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{when} · {minutesText(item.minutes)}</Typography>}
        </Box>
    );
};

const HourItem: FC<{ item: CalendarItem; height: number; late: boolean; busy: boolean; onOpen: (i: CalendarItem) => void }> = ({ item, height, late, busy, onOpen }) => {
    const t = useTokens();
    const closed = isClosed(item);
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: planKey(item), disabled: closed || busy });
    return (
        <Box ref={setNodeRef} {...attributes} {...listeners} role="button" tabIndex={0} aria-disabled={undefined}
            aria-label={`${item.title}, a las ${hourText(item.start!)}, ${minutesText(item.minutes)}, prioridad ${priorityNow(item)}${closed ? ", ya está" : late ? ", se pasó su hora" : ""}. Enter la abre${closed ? "" : "; espacio la agarra para moverla"}.`}
            title={`${hourText(item.start!)} · ${item.title} · ${minutesText(item.minutes)}`}
            onClick={() => onOpen(item)}
            onKeyDown={(e) => { if (e.key === "Enter" && !isDragging) { e.preventDefault(); onOpen(item); } else listeners?.onKeyDown?.(e); }}
            sx={{ flex: 1, minWidth: 0, height: "100%", cursor: closed ? "pointer" : "grab", userSelect: "none", WebkitTouchCallout: "none", touchAction: "manipulation", opacity: isDragging ? 0.35 : busy ? 0.6 : 1,
                borderRadius: "7px", "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 1 }, "&:hover > div": { borderColor: t.faint } }}>
            <HourCard item={item} height={height} late={late} />
        </Box>
    );
};

export const HourGrid: FC<Props> = ({ items, agent, choices, now, from, earlier, quarter: q, land, laneRef, gridRef, onOpen, onMode, busy }) => {
    const t = useTokens();
    const narrow = q > 24; // el teléfono
    const y = (m: number) => ((m - from) / STEP) * q;
    const tall = y(DAY_END);
    const hours: number[] = [];
    for (let m = from; m < DAY_END; m += 30) hours.push(m);
    const blocks = blocksOf(items, choices).filter((b) => b.start >= from && b.start < DAY_END).map((b) => ({ ...drawn(b.start, b.end), block: b }));
    const auto = agent.filter((a) => a.start < DAY_END && a.start + a.minutes > from).map((a) => ({ ...drawn(Math.max(from, a.start), a.start + a.minutes), task: a }));
    const lane = { position: "relative", height: tall, borderLeft: `1px solid ${t.line}`, minWidth: 0,
        backgroundImage: `linear-gradient(${t.line} 1px, transparent 1px)`, backgroundSize: `100% ${q * 2}px` } as const;
    const columns = { display: "grid", gridTemplateColumns: { xs: "40px minmax(0, 1.65fr) minmax(0, 1fr)", md: "52px minmax(0, 1.8fr) minmax(0, 1fr)" } } as const;
    const head = { p: { xs: "8px 6px", sm: "10px" }, minWidth: 0 } as const;

    return (
        <Box ref={gridRef} sx={{ ...cardSx(t), overflow: "hidden" }}>
            <Box data-guide="dia-horas" data-guide-in sx={{ ...columns, borderBottom: `1px solid ${t.line}` }}>
                <span />
                <Box sx={head}>
                    <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>Tú</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>suelta una sobre otra para hacerlas juntas</Typography>
                </Box>
                <Box sx={head}>
                    <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>La IA</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>{narrow ? "mientras tanto" : "lo programado, mientras tanto"}</Typography>
                </Box>
            </Box>
            {earlier && (
                <Box sx={{ borderBottom: `1px solid ${t.line}`, px: 1.25, py: 0.25 }}>
                    <TextAction onClick={earlier.toggle} aria-expanded={earlier.open} sx={{ fontSize: 13, color: t.muted, minHeight: { xs: 44, sm: 32 } }}>
                        {earlier.open ? "Ocultar las horas que ya pasaron" : "Ver desde las 7:00"}
                    </TextAction>
                </Box>
            )}
            <Box sx={columns}>
                <Box aria-hidden sx={{ position: "relative", height: tall }}>
                    {hours.map((m) => (
                        <Typography key={m} component="span" sx={{ position: "absolute", top: y(m) + 2, right: { xs: 4, sm: 8 }, fontSize: 12, lineHeight: "16px", color: m % 60 ? t.faint : t.ink, fontWeight: m % 60 ? 400 : 600 }}>{hourText(m)}</Typography>
                    ))}
                </Box>
                <Box ref={laneRef} role="group" aria-label="Tus horas" sx={{ ...lane, bgcolor: land ? t.soft : "transparent", transition: "background-color 150ms" }}>
                    {columnsOf(blocks).map(({ at, column, of }) => {
                        const height = y(at.end) - y(at.start) - 2;
                        const { block } = at;
                        return (
                            <Box key={block.start} sx={{ position: "absolute", top: y(at.start) + 1, height, left: `${(column / of) * 100}%`, width: `${100 / of}%`, px: "3px", display: "flex", gap: "3px", zIndex: 1 }}>
                                {block.items.map((i, n) => (
                                    <Fragment key={planKey(i)}>
                                        {n > 0 && (
                                            <ButtonBase onClick={() => onMode(block)}
                                                aria-label={block.either ? "Una u otra. Cambiar a hacerlas a la vez" : "A la vez. Cambiar a una u otra"} title={block.either ? "Una u otra" : "A la vez"}
                                                sx={{ alignSelf: "center", flex: "none", height: 22, minWidth: 22, mx: "-12px", zIndex: 2, borderRadius: "11px", fontSize: 12, fontWeight: 600, bgcolor: t.ink, color: t.onInk,
                                                    "&::after": { content: '""', position: "absolute", inset: "-8px -4px" }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                                {block.either ? "o" : "y"}
                                            </ButtonBase>
                                        )}
                                        <HourItem item={i} height={height} busy={busy === planKey(i)} onOpen={onOpen} late={now !== null && !isClosed(i) && i.start! + i.minutes <= now} />
                                    </Fragment>
                                ))}
                            </Box>
                        );
                    })}
                    {land && (
                        <Box aria-hidden sx={{ position: "absolute", left: 3, right: 3, top: y(land.start), height: Math.max(q, y(land.end) - y(land.start)), border: `2px dashed ${t.ink}`, borderRadius: "7px", zIndex: 4, pointerEvents: "none",
                            fontSize: 12, fontWeight: 600, px: 0.75, bgcolor: `color-mix(in srgb, ${t.card} 75%, transparent)`, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                            {hourText(land.start)}{land.with ? ` · junto con «${land.with}»` : ""}
                        </Box>
                    )}
                    {now !== null && now >= from && now <= DAY_END && (
                        <>
                            {/* La línea pasa por detrás de las tareas (por delante parecería que están tachadas); la hora, por delante */}
                            <Box aria-hidden sx={{ position: "absolute", left: 0, right: 0, top: y(now), borderTop: `2px solid ${t.red}`, pointerEvents: "none" }} />
                            <Box aria-hidden sx={{ position: "absolute", right: 2, top: y(now) - 8, fontSize: 12, lineHeight: "16px", fontWeight: 600, bgcolor: t.red, color: t.card, px: 0.625, borderRadius: "8px", zIndex: 3, pointerEvents: "none" }}>{hourText(now)}</Box>
                        </>
                    )}
                </Box>
                <Box role="group" aria-label="Lo que hace la IA" sx={lane}>
                    {/* Lo que se pisa va corrido, no angosto: así se lee */}
                    {columnsOf(auto).map(({ at, column }, _, all) => {
                        // Si otra va encima, solo cabe el nombre y la hora
                        const covered = all.some((o) => o.column > column && o.at.start > at.start && o.at.start < at.end);
                        return (
                        <Box key={`${at.task.title}-${at.task.start}`} title={`${hourText(at.task.start)} · ${at.task.title}${at.task.asks ? " · espera tu «sí»" : ""}`}
                            sx={{ position: "absolute", top: y(at.start) + 1, height: y(at.end) - y(at.start) - 2, left: column * 8, right: 0, zIndex: column, px: "3px" }}>
                            <Box sx={{ height: "100%", borderRadius: "7px", bgcolor: t.soft, border: `1px solid ${t.line}`, borderLeft: `3px dashed ${t.gray}`, px: 0.5, py: "3px", overflow: "hidden" }}>
                                <Typography sx={{ fontSize: 12, lineHeight: "16px", overflowWrap: "break-word" }}>{at.task.short}</Typography>
                                <Typography sx={{ fontSize: 12, lineHeight: "16px", color: t.muted }}>{hourText(at.task.start)}</Typography>
                                {at.task.asks && !covered && <Typography sx={{ fontSize: 12, lineHeight: "16px", color: t.muted }}>espera tu «sí»</Typography>}
                            </Box>
                        </Box>
                        );
                    })}
                    {auto.length === 0 && <Typography sx={{ fontSize: 12, color: t.muted, p: 1 }}>Nada programado a estas horas.</Typography>}
                </Box>
            </Box>
        </Box>
    );
};
