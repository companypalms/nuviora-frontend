// src/components/calendar/PlanMenu.tsx
// .107 "Tu día": el botón "5 min" de cada cosa y su ventanita para cambiar, con un toque, la prioridad (alta, normal, baja)
// y cuántos minutos toma. Se guarda para todos los días: en los recordatorios fijos, para todos sus días; en una nota, para
// todas sus fechas. El orden del día cambia solo (DayPlan, en el backend).
import React, { FC, useState } from "react";
import { Box, ButtonBase, Popover, SxProps, Theme, Typography } from "@mui/material";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import { geist, useTokens } from "../ui/design";
import { CalendarItem, MINUTE_CHOICES, PRIORITIES, Priority, isClosed, minutesText, priorityOf } from "./calendar";
import { TextAction } from "../ui/designParts";

export type PlanPatch = { priority?: Priority; minutes?: number };
/** 24/12/2026, la prioridad libre: el cambio vale solo hoy o siempre. */
export type Scope = "today" | "always";

/** Los botones de elegir uno (prioridad o minutos): el elegido en tinta. */
export const ChoiceButton: FC<{ on: boolean; onClick: () => void; children: React.ReactNode; label?: string; sx?: SxProps<Theme> }> = ({ on, onClick, children, label, sx }) => {
    const t = useTokens();
    return (
        <ButtonBase onClick={onClick} aria-pressed={on} aria-label={label}
            sx={[{ minHeight: 40, minWidth: 48, px: 1.5, borderRadius: "8px", fontSize: 14, fontWeight: on ? 600 : 500,
                border: `1px solid ${on ? t.ink : t.line}`, bgcolor: on ? t.ink : "transparent", color: on ? t.onInk : t.ink,
                transition: "background-color 150ms, border-color 150ms", "&:hover": { borderColor: t.ink },
                "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }, ...(Array.isArray(sx) ? sx : [sx])]}>
            {children}
        </ButtonBase>
    );
};

/** Las cuatro prioridades, en una fila. */
export const PriorityChoices: FC<{ value: Priority | null; onPick: (p: Priority) => void }> = ({ value, onPick }) => (
    <Box role="group" aria-label="Prioridad" sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 0.75 }}>
        {PRIORITIES.map((p) => (
            <ChoiceButton key={p.key} on={value === p.key} onClick={() => onPick(p.key)} label={`Prioridad ${p.label.toLowerCase()}: ${p.hint}`} sx={{ px: 0.5, minWidth: 0, fontSize: 13 }}>
                {p.label}
            </ChoiceButton>
        ))}
    </Box>
);

export const MinuteChoices: FC<{ minutes: number; onPick: (m: number) => void }> = ({ minutes, onPick }) => (
    <Box role="group" aria-label="Minutos" sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 0.75 }}>
        {MINUTE_CHOICES.map((m) => (
            <ChoiceButton key={m} on={minutes === m} onClick={() => onPick(m)} label={minutesText(m)} sx={{ px: 0.25, minWidth: 0, fontSize: 13, whiteSpace: "nowrap" }}>{minutesText(m)}</ChoiceButton>
        ))}
    </Box>
);

/** Elegir la prioridad y los minutos (la ventana de "Anotar"). */
export const PlanPicker: FC<{ priority: Priority; minutes: number; onChange: (patch: PlanPatch) => void }> = ({ priority, minutes, onChange }) => {
    const t = useTokens();
    const custom = !MINUTE_CHOICES.includes(minutes);
    return (
        <Box>
            <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.75 }}>Prioridad</Typography>
            <PriorityChoices value={priority} onPick={(p) => onChange({ priority: p })} />
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.75, mb: 0.75 }}>¿Cuánto te toma?</Typography>
            <MinuteChoices minutes={minutes} onPick={(m) => onChange({ minutes: m })} />
            {custom && <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.75 }}>Ahora: {minutesText(minutes)}.</Typography>}
        </Box>
    );
};

/**
 * La ventanita de una cosa. La prioridad se elige y después se dice si es solo hoy o siempre (24/12/2026, dueño: «una tarea urgente
 * yo la debería poder pasar a alta o normal»); los minutos se guardan al tocar. La abren el botón "5 min" y «Cambiar la prioridad» del menú.
 */
export const PlanPopover: FC<{
    item: CalendarItem; anchor: HTMLElement | null; onClose: () => void;
    onSave: (item: CalendarItem, patch: PlanPatch) => void; onStage: (item: CalendarItem, priority: Priority, scope: Scope) => void; otherDay?: boolean;
}> = ({ item, anchor, onClose, onSave, onStage, otherDay }) => {
    const t = useTokens();
    const [chosen, setChosen] = useState<Priority | null>(null);
    const now = item.stage ? priorityOf(item.stage) ?? item.priority : item.priority;
    const close = () => { setChosen(null); onClose(); };
    const stage = (scope: Scope) => { const p = chosen!; close(); onStage(item, p, scope); };
    const once = item.note_fields?.repeat === "none";
    const label = PRIORITIES.find((p) => p.key === chosen)?.label;
    const custom = !MINUTE_CHOICES.includes(item.minutes);
    return (
        <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={close}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { ...geist, p: 2, width: 320, maxWidth: "calc(100vw - 32px)", borderRadius: "12px", border: `1px solid ${t.line}`, boxShadow: "0 8px 24px rgba(0,0,0,.12)" } } }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 1.5, overflowWrap: "anywhere" }}>{item.title}</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.75 }}>Prioridad</Typography>
            <PriorityChoices value={chosen ?? now} onPick={(p) => setChosen(p === now && !item.day_priority ? null : p)} />
            {chosen ? (
                <Box role="status" sx={{ mt: 1.5 }}>
                    <Typography sx={{ fontSize: 14, mb: 1 }}>¿Hasta cuándo va en {label}?</Typography>
                    <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.75 }}>
                        <ChoiceButton on onClick={() => stage("today")} sx={{ minHeight: 48 }}>{otherDay ? "Solo ese día" : "Solo hoy"}</ChoiceButton>
                        <ChoiceButton on={false} onClick={() => stage("always")} sx={{ minHeight: 48 }}>{once ? "Hasta hacerla" : "Siempre"}</ChoiceButton>
                    </Box>
                    <TextAction onClick={() => setChosen(null)} sx={{ fontSize: 13, color: t.muted, mt: 1, minHeight: 32 }}>Cancelar</TextAction>
                </Box>
            ) : item.children?.some((c) => !isClosed(c)) ? (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.75 }}>Toma {minutesText(item.minutes)}: es la suma de lo que falta adentro.</Typography>
            ) : (
                <>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.75, mb: 0.75 }}>¿Cuánto te toma?</Typography>
                    <MinuteChoices minutes={item.minutes} onPick={(m) => { close(); onSave(item, { minutes: m }); }} />
                    {custom && <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.75 }}>Ahora: {minutesText(item.minutes)}.</Typography>}
                    <Typography sx={{ fontSize: 12, color: t.faint, mt: 1.5 }}>
                        {item.note_id ? "Los minutos se guardan para esta nota, en todas sus fechas." : item.item_key.startsWith("expense:") ? "Los minutos se guardan para este gasto, en todos sus vencimientos." : "Los minutos se guardan para todos los días."}
                    </Typography>
                </>
            )}
        </Popover>
    );
};

/** El botón "5 min" de una cosa: abre la ventanita (o, en «Tu día», la ventana con su hora: onHour). */
export const PlanChip: FC<{
    item: CalendarItem; disabled?: boolean;
    onSave: (item: CalendarItem, patch: PlanPatch) => void; onStage: (item: CalendarItem, priority: Priority, scope: Scope) => void; otherDay?: boolean; onHour?: (item: CalendarItem) => void;
}> = ({ item, onSave, onStage, otherDay, disabled, onHour }) => {
    const t = useTokens();
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    return (
        <>
            <ButtonBase onClick={(e) => (onHour ? onHour(item) : setAnchor(e.currentTarget))} disabled={disabled}
                aria-label={`${minutesText(item.minutes)}, prioridad ${item.priority}. ${onHour ? "Ponerle hora o cambiarla" : "Cambiar el tiempo o la prioridad"}: ${item.title}`}
                sx={{ flex: "none", minHeight: { xs: 40, sm: 32 }, px: 1, borderRadius: "8px", gap: 0.5, fontSize: 13, color: t.muted, border: `1px solid ${t.line}`,
                    whiteSpace: "nowrap", "&:hover": { borderColor: t.faint, color: t.ink }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                <ScheduleRoundedIcon sx={{ fontSize: 15 }} />{onHour ? `${item.time ?? "Poner hora"} · ` : ""}{minutesText(item.minutes)}
            </ButtonBase>
            {!onHour && <PlanPopover item={item} anchor={anchor} onClose={() => setAnchor(null)} onSave={onSave} onStage={onStage} otherDay={otherDay} />}
        </>
    );
};
