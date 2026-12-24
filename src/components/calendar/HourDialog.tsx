// src/components/calendar/HourDialog.tsx
// «Tu día» por horas (24/12/2026): la ventana de una tarea. A qué hora va (sola o junto con otra), cuánto toma, su prioridad, su
// alarma, su día (las notas) y hasta cuándo vale el cambio: solo hoy, todos los lunes o siempre (dueño: «necesito poder colocar que quiero que cierta
// tarea se haga a cierta hora todos los días… mucha flexibilidad»). Una frase dice lo que va a quedar antes de tocar «Listo».
// También: lo de siempre de la tarea (cómo y por qué, sus botones, «Ya la hice»), hacerla ahora, pasarla a otro día o descartarla.
// Hace todo lo que se puede hacer arrastrando, para quien no puede o no quiere arrastrar.
import React, { FC, useState } from "react";
import { Box, Button, Collapse, Dialog, DialogActions, DialogContent, IconButton, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import CheckRounded from "@mui/icons-material/CheckRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { CalendarItem, MINUTE_CHOICES, PRIORITIES, Priority, isAutoDone, isClosed, isDecisions, locked, markLine, minutesText, notifyCalendarChanged, payTarget, planKey, shortDate, teamTarget, whereOf } from "./calendar";
import { ALARMS, Alarm, Block, DAY_END, DAY_START, HourPatch, HourScope, STEP, everyWeekday, hourText, landing, priorityNow } from "./hours";
import { ItemParts } from "./ItemParts";
import { ChoiceButton, MinuteChoices, PriorityChoices } from "./PlanMenu";
import { saveWaits } from "./interview";
import { fixedDay } from "./views";
import { Guide } from "../guide/Guide";
import { ItemDetails, RowHandlers } from "./TaskRow";

type Props = RowHandlers & {
    item: CalendarItem; date: string;
    /** Todo lo de ese día (para decir con cuál se junta) y su bloque, si va con otra. */
    items: CalendarItem[]; block: Block | null;
    /** Los minutos de ahora (null: es otro día). */
    now: number | null;
    zoneLabel: string; busy?: string | null;
    /** Las notas se pueden pasar al día que sigue para trabajar. */
    next: string | null;
    /** Los días a los que se puede pasar una nota (el suyo incluido). */
    days: { value: string; label: string }[];
    onClose: () => void;
    onSave: (item: CalendarItem, patch: HourPatch, scope: HourScope) => void;
    onMode: (block: Block) => void;
    onMoveDay: (item: CalendarItem, to: string, patch?: HourPatch) => void;
};

const NO_HOUR = -1;

/** ¿Sale un solo día de la semana, o una vez al mes? Entonces «todos los lunes» y «siempre» son lo mismo. */
const oneWeekday = (i: CalendarItem) => {
    const f = i.note_fields;
    return !!f && (f.repeat === "monthly" || f.repeat === "monthly_weekday" || f.repeat === "twice_monthly" || (f.repeat === "weekly" && (f.repeat_days?.length ?? 1) < 2));
};

const Label: FC<{ children: React.ReactNode }> = ({ children }) => {
    const t = useTokens();
    return <Typography component="h3" sx={{ fontSize: 13, fontWeight: 500, color: t.muted, mt: 2, mb: 0.75 }}>{children}</Typography>;
};

export const HourDialog: FC<Props> = ({ item, date, items, block, now, zoneLabel, busy, next, days, onClose, onSave, onMode, onMoveDay, ...handlers }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const closed = isClosed(item);
    const decisions = isDecisions(item);
    const once = item.note_fields?.repeat === "none";
    const late = item.status === "overdue";
    const day = now === null ? "Solo ese día" : "Solo hoy";
    const [start, setStart] = useState<number>(item.start ?? NO_HOUR);
    const [minutes, setMinutes] = useState(item.minutes);
    const [priority, setPriority] = useState<Priority>(priorityNow(item));
    const [alarm, setAlarm] = useState<Alarm>(item.alarm ?? "both");
    const [scope, setScope] = useState<HourScope>("day");
    const [to, setTo] = useState(date);
    const away = to !== date; // a otro día: solo esta vez, y las que chocan se corren
    const [why, setWhy] = useState(false);
    const summed = item.children?.some((c) => !isClosed(c)) ?? false;
    const isBusy = busy === planKey(item);

    const timed = items.filter((i) => i.start != null && i.status !== "dismissed");
    const spot = (m: number) => landing(timed, { ...item, minutes }, m);
    const options: { value: number; label: string }[] = [];
    for (let m = Math.max(DAY_START, item.earliest ?? 0); m + Math.min(minutes, STEP) <= DAY_END; m += STEP) {
        if (m + minutes > DAY_END && m !== start) break;
        const s = away ? { with: null } : spot(m);
        options.push({ value: m, label: `${hourText(m)}${s.with ? ` · junto con «${s.with}»` : !away && now !== null && m + STEP <= now ? " · ya pasó" : ""}` });
    }
    if (start !== NO_HOUR && !options.some((o) => o.value === start)) options.unshift({ value: start, label: hourText(start) });

    const scopes: { key: HourScope; label: string }[] = once || late || away ? [] : [
        { key: "day", label: day }, ...(oneWeekday(item) ? [] : [{ key: "weekday" as const, label: everyWeekday(date).replace(/^./, (c) => c.toUpperCase()) }]), { key: "always", label: "Siempre" },
    ];
    const kept = scope !== "day" && item.start != null && item.hour_scope !== scope; // la misma hora, pero para más días
    const patch: HourPatch = {
        ...((start === NO_HOUR ? null : start) !== (item.start ?? null) || kept ? { start: start === NO_HOUR ? null : start } : {}),
        ...(minutes !== item.minutes ? { minutes } : {}),
        ...(priority !== priorityNow(item) ? { priority } : {}),
        ...(alarm !== (item.alarm ?? "both") ? { alarm } : {}),
    };
    const dirty = away || Object.keys(patch).length > 0;
    const at = start === NO_HOUR ? null : away || start === item.start ? { start, with: null } : spot(start);
    const dayLabel = days.find((d) => d.value === to)?.label.toLowerCase();
    const until = away ? (once || late ? null : "solo esta vez") : late ? "solo hoy" : once ? null : scope === "day" ? day.toLowerCase() : scope === "weekday" ? everyWeekday(date) : "siempre";
    const said = [
        away ? `Pasa al ${dayLabel}` : null,
        at ? `${at.with ? `Junto con «${at.with}», a` : away ? "a" : "A"} las ${hourText(at.start)}` : away ? "sin hora" : "Sin hora",
        minutesText(minutes), PRIORITIES.find((p) => p.key === priority)!.label.toLowerCase(), until,
    ].filter(Boolean).join(" · ") + (at ? `. ${alarm === "both" ? "Te aviso al empezar y al terminar" : alarm === "end" ? "Te aviso al terminar" : "Sin alarma"}.` : ".");

    const [waits, setWaits] = useState(!!item.venezuela);
    const toggleWaits = async () => {
        setWaits(!waits);
        try { toast.success((await saveWaits(item.item_key, !waits)).message, { autoClose: 2500 }); notifyCalendarChanged(); } catch (e) { setWaits(waits); toast.error(`No se guardó: ${(e as Error).message}`); }
    };
    const done = (run: () => void) => () => { onClose(); run(); };
    const pay = payTarget(item);
    const team = teamTarget(item);
    const lock = locked(item);
    const note = item.note_id !== null;
    const parts = block?.items.filter((i) => !isClosed(i)) ?? [];

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" fullScreen={phone} aria-labelledby="hora-titulo" PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            {!closed && <Guide guide="calendario-tarea" />}
            <Stack direction="row" alignItems="flex-start" spacing={1} sx={{ px: 3, pt: 2 }}>
                <Box sx={{ flex: 1, minWidth: 0, pt: 0.75 }}>
                    <Typography id="hora-titulo" component="h2" sx={{ fontSize: 18, fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}>{item.title}</Typography>
                    <Typography sx={{ fontSize: 13, color: late ? t.red : t.muted, mt: 0.25 }}>{late ? `Atrasada: era del ${shortDate(item.date).split(" ")[1]}` : `${whereOf(item)}${item.repeat_label ? ` · ${item.repeat_label}` : ""}`}</Typography>
                </Box>
                <IconButton onClick={onClose} aria-label="Cerrar" sx={{ width: 44, height: 44, mr: -1.5 }}><CloseRounded /></IconButton>
            </Stack>
            <DialogContent sx={{ pt: 1 }}>
                {closed ? (
                    <>
                        <Typography sx={{ fontSize: 14, color: t.muted }}>{markLine(item)}</Typography>
                        {item.children && <ItemParts item={item} busy={busy} {...handlers} />}
                    </>
                ) : (
                    <>
                        {decisions ? <ItemParts item={item} busy={busy} openFirst {...handlers} /> : (
                            <>
                                <TextAction onClick={() => setWhy((o) => !o)} aria-expanded={why} sx={{ fontSize: 13, color: t.muted, minHeight: 32 }}>{why ? "Ocultar" : "Cómo y por qué"}</TextAction>
                                <Collapse in={why} unmountOnExit>
                                    <ItemDetails item={item} busy={isBusy} onDone={handlers.onDone} onPay={handlers.onPay} onTeamPay={handlers.onTeamPay} onTeamVoid={handlers.onTeamVoid} />
                                    {item.children && <ItemParts item={item} busy={busy} {...handlers} />}
                                </Collapse>
                            </>
                        )}
                        <Box data-guide="tarea-hora" sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.25fr)", columnGap: 1 }}>
                            <Label>¿Qué día?</Label>
                            <Label>¿A qué hora? ({zoneLabel})</Label>
                            <TextField select fullWidth value={to} disabled={!note} onChange={(e) => setTo(e.target.value)} inputProps={{ "aria-label": `Día de ${item.title}` }}
                                SelectProps={{ MenuProps: { slotProps: { paper: { sx: { maxHeight: 360 } } } } }} sx={{ "& .MuiInputBase-root": { minHeight: 48 } }}>
                                {(note ? days : days.filter((d) => d.value === date)).map((d) => <MenuItem key={d.value} value={d.value}>{d.label}</MenuItem>)}
                            </TextField>
                            <TextField select fullWidth value={start} onChange={(e) => setStart(Number(e.target.value))} inputProps={{ "aria-label": `Hora de ${item.title}` }}
                                helperText={item.earliest && item.earliest > DAY_START ? `Está lista desde las ${hourText(item.earliest)}.` : undefined}
                                SelectProps={{ MenuProps: { slotProps: { paper: { sx: { maxHeight: 360 } } } } }} sx={{ "& .MuiInputBase-root": { minHeight: 48 } }}>
                                <MenuItem value={NO_HOUR}>Sin hora</MenuItem>
                                {options.map((o) => <MenuItem key={o.value} value={o.value} sx={{ whiteSpace: "normal" }}>{o.label}</MenuItem>)}
                            </TextField>
                        </Box>
                        {away && !once && !late && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Pasa de día solo esta vez. Las demás siguen en su día.</Typography>}
                        {fixedDay(item) && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>{fixedDay(item)}</Typography>}
                        {scopes.length > 0 && (
                            <>
                                <Label>¿Para qué días?</Label>
                                <Box data-guide="tarea-dias" role="group" aria-label="Para qué días" sx={{ display: "grid", gridTemplateColumns: `repeat(${scopes.length}, minmax(0, 1fr))`, gap: 0.75 }}>
                                    {scopes.map((s) => <ChoiceButton key={s.key} on={scope === s.key} onClick={() => setScope(s.key)} sx={{ px: 0.5, minWidth: 0, fontSize: 13, minHeight: 48 }}>{s.label}</ChoiceButton>)}
                                </Box>
                            </>
                        )}
                        {block && parts.length > 1 && !away && start === item.start && (
                            <>
                                <Label>Va con {parts.filter((i) => i !== item).map((i) => `«${i.title}»`).join(" y ")}</Label>
                                <Box role="group" aria-label="Cómo se hace el bloque" sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.75 }}>
                                    <ChoiceButton on={!block.either} onClick={() => { if (block.either) onMode(block); }} sx={{ minHeight: 48 }}>A la vez</ChoiceButton>
                                    <ChoiceButton on={block.either} onClick={() => { if (!block.either) onMode(block); }} sx={{ minHeight: 48 }}>Una u otra</ChoiceButton>
                                </Box>
                            </>
                        )}
                        {/* 24/12/2026: lo que espera a alguien de Venezuela no se acomoda antes de las 8:00 de allá; vale para siempre */}
                        {!decisions && (
                            <ChoiceButton on={waits} onClick={() => void toggleWaits()} sx={{ mt: 1.5, minHeight: 44, width: "100%", fontSize: 13 }}>{waits ? "✓ Espera respuesta de Venezuela" : "Espera respuesta de Venezuela"}</ChoiceButton>
                        )}
                        {waits && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>«Acomodar mi día» no la pone antes de las 8:00 de allá{item.after ? ` (las ${hourText(item.after)} para ti)` : ""}. Tú sí puedes.</Typography>}
                        <Label>¿Cuánto te toma?</Label>
                        {summed ? <Typography sx={{ fontSize: 14 }}>{minutesText(item.minutes)}: es la suma de lo que falta adentro.</Typography> : (
                            <>
                                <Box data-guide="tarea-minutos"><MinuteChoices minutes={minutes} onPick={setMinutes} /></Box>
                                {!MINUTE_CHOICES.includes(minutes) && <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>Ahora: {minutesText(minutes)}.</Typography>}
                            </>
                        )}
                        <Label>Prioridad</Label>
                        <PriorityChoices value={priority} onPick={setPriority} />
                        <Label>Alarma</Label>
                        <Box data-guide="tarea-alarma" role="group" aria-label="Alarma" sx={{ display: "grid", gridTemplateColumns: "1.6fr 1.1fr 1fr", gap: 0.75 }}>
                            {ALARMS.map((a) => <ChoiceButton key={a.key} on={alarm === a.key} onClick={() => setAlarm(a.key)} sx={{ px: 0.5, minWidth: 0, fontSize: 13, minHeight: 48 }}>{a.label}</ChoiceButton>)}
                        </Box>
                        <Stack direction="row" useFlexGap flexWrap="wrap" columnGap={2} sx={{ mt: 1, "& .MuiButtonBase-root": { fontSize: 14, color: t.muted, minHeight: { xs: 44, sm: 32 } } }}>
                            {handlers.onNow && <TextAction onClick={done(() => handlers.onNow!(item))}>Hacerla ahora</TextAction>}
                            {note && next && <TextAction onClick={done(() => onMoveDay(item, next))}>Pasar al {shortDate(next)}</TextAction>}
                            {note && <TextAction onClick={done(() => handlers.onEdit(item))}>Editar la nota</TextAction>}
                            <TextAction onClick={done(() => handlers.onDismiss(item))}>{decisions ? "Descartar todas por hoy" : handlers.otherDay ? "Descartar ese día" : "Descartar hoy"}</TextAction>
                        </Stack>
                        {!note && !handlers.otherDay && <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>Si hoy no la haces, mañana sale como atrasada.</Typography>}
                    </>
                )}
            </DialogContent>
            {/* Lo que va a quedar, siempre a la vista */}
            {!closed && <Typography role="status" sx={{ fontSize: 13, px: 3, py: 1.25, bgcolor: t.soft, borderTop: `1px solid ${t.line}`, overflowWrap: "anywhere" }}>{said}</Typography>}
            <DialogActions sx={{ px: 3, py: 1.5, ...(closed ? { borderTop: `1px solid ${t.line}` } : {}), "& .MuiButton-root": { flex: { xs: 1, sm: "none" } } }}>
                {closed ? (!isAutoDone(item) && !(decisions && item.status === "done") && <Button variant="outlined" onClick={done(() => handlers.onUndo(item))} sx={{ ...lineSx(t), ...tapSx }}>Deshacer</Button>)
                    : !decisions && !lock && (
                        <Button variant="outlined" startIcon={<CheckRounded />} disabled={isBusy} sx={{ ...lineSx(t), ...tapSx }} onClick={done(() => (team ? handlers.onTeamPay(item, team) : pay !== null ? handlers.onPay(item, pay) : handlers.onDone(item)))}>
                            {team || pay !== null ? "Registrar pago" : "Ya la hice"}
                        </Button>
                    )}
                <Button variant="contained" disableElevation disabled={isBusy} sx={{ ...inkSx(t), ...tapSx }} onClick={done(() => { if (closed || !dirty) return; if (away) onMoveDay(item, to, { ...patch, start: start === NO_HOUR ? null : start }); else onSave(item, patch, once ? "always" : late ? "day" : scope); })}>
                    {closed || !dirty ? "Cerrar" : "Guardar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
