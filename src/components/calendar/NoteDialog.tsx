// src/components/calendar/NoteDialog.tsx
// "Anotar" en el calendario (o editar una nota): qué hay que hacer, la fecha, la hora si quiere, si es una tarea o un pago,
// y si se repite y hasta cuándo (.129: todos los días, algunos días de la semana cada 1 a 4 semanas, cada cierto número de
// días, cada mes o el 15 y el último, con una frase que dice lo que eligió). Lo revisa el backend (NoteRules) y, si algo
// está mal, se marca la casilla con el motivo. .107: también su prioridad y cuánto toma (vienen en normal y 15 minutos),
// con el estilo nuevo y a pantalla completa en el celular.
import React, { FC, useState } from "react";
import {
    Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
    useMediaQuery,
} from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import { geist, inkSx, useTokens } from "../ui/design";
import {
    NOTE_PLAN, NTH, NoteFields, NoteKind, Priority, Repeat, RepeatPick, WEEKDAYS, WEEKDAYS_SHORT, archiveNote, repeatChoices, repeatDaysOf, repeatSentence, saveNote, nthOf, weekdayOf,
} from "./calendar";
import { ChoiceButton, PlanPicker } from "./PlanMenu";
import { Guide } from "../guide/Guide";

export type NoteOpen = { id: number | null; fields: NoteFields; plan?: { priority: Priority; minutes: number } };

type Props = {
    /** null: cerrada. id null: nota nueva en esa fecha. */
    open: NoteOpen | null;
    onClose: () => void;
    onSaved: () => void;
    /** .108 "Tu hora": de qué zona es la hora que se anota ("Portugal"). */
    zoneLabel?: string;
};

/** ¿Es de lunes a viernes, todas las semanas? */
const isWeekdays = (f: NoteFields) => f.repeat === "weekly" && (f.repeat_every ?? 1) === 1 && (f.repeat_days ?? []).join() === "1,2,3,4,5";

export const NoteDialog: FC<Props> = (props) => (props.open ? <NoteForm key={`${props.open.id}-${props.open.fields.date}`} {...props} open={props.open} /> : null);

const NoteForm: FC<Props & { open: NoteOpen }> = ({ open, onClose, onSaved, zoneLabel = "Venezuela" }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const [f, setF] = useState<NoteFields>(open.fields);
    const [plan, setPlan] = useState(open.plan ?? NOTE_PLAN);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const set = <K extends keyof NoteFields>(key: K, value: NoteFields[K]) => {
        setF((x) => ({ ...x, [key]: value }));
        setErrors((e) => ({ ...e, [key]: "" }));
    };

    // .129: al cambiar cómo se repite, los días y "cada cuánto" empiezan en lo de siempre (el día de la fecha, cada semana, cada 2 días)
    // 24/12/2026: «De lunes a viernes» son los cinco días marcados; «Cada mes, un lunes, martes…» empieza en el de la fecha
    const [weekdays, setWeekdays] = useState(() => isWeekdays(open.fields));
    const pickRepeat = (p: RepeatPick) => {
        const r: Repeat = p === "weekdays" ? "weekly" : p;
        setWeekdays(p === "weekdays");
        setF((x) => ({
            ...x, repeat: r,
            repeat_days: p === "weekdays" ? [1, 2, 3, 4, 5] : r === "weekly" ? (x.repeat === "monthly_weekday" ? null : x.repeat_days) ?? (x.date ? [weekdayOf(x.date)] : []) : r === "monthly_weekday" ? [x.date ? weekdayOf(x.date) : 1] : null,
            repeat_every: p === "weekdays" ? 1 : r === "weekly" ? (x.repeat === "weekly" ? x.repeat_every ?? 1 : 1) : r === "every_days" ? (x.repeat === "every_days" ? x.repeat_every ?? 2 : 2)
                : r === "monthly_weekday" ? (x.date ? nthOf(x.date) : 1) : null,
        }));
        setErrors((e) => ({ ...e, repeat: "", repeat_days: "", repeat_every: "" }));
    };
    const days = repeatDaysOf(f);
    const toggleDay = (d: number) => set("repeat_days", days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort((a, b) => a - b));
    const sentence = repeatSentence(f);

    const save = async () => {
        setSaving(true);
        try {
            const r = await saveNote(open.id, {
                ...f, repeat_until: f.repeat === "none" ? null : f.repeat_until,
                repeat_days: f.repeat === "weekly" || f.repeat === "monthly_weekday" ? days : null, repeat_every: ["weekly", "every_days", "monthly_weekday"].includes(f.repeat) ? f.repeat_every ?? null : null, ...plan,
            });
            toast.success(r.message);
            onSaved();
        } catch (e) {
            const err = e as Error & { errors?: Record<string, string[]> };
            if (err.errors) setErrors(Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v[0]])));
            toast.error(err.message);
        } finally { setSaving(false); }
    };

    const remove = async () => {
        if (open.id === null) return;
        setSaving(true);
        try {
            toast.success((await archiveNote(open.id)).message);
            onSaved();
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={phone} PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <Guide guide="calendario-nota" />
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>{open.id ? "Editar nota" : "Anotar"}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ mt: 1 }}>
                    <TextField
                        label="¿Qué hay que hacer?"
                        value={f.title}
                        onChange={(e) => set("title", e.target.value)}
                        error={!!errors.title}
                        helperText={errors.title || " "}
                        autoFocus
                        fullWidth
                        inputProps={{ maxLength: 150 }}
                    />
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                        <TextField
                            label={f.repeat === "none" ? "Fecha" : "Desde"} type="date" value={f.date} onChange={(e) => set("date", e.target.value)}
                            error={!!errors.date} helperText={errors.date || " "} InputLabelProps={{ shrink: true }} fullWidth
                        />
                        <TextField
                            label="Hora (si quieres)" type="time" value={f.time ?? ""} onChange={(e) => set("time", e.target.value || null)}
                            error={!!errors.time} helperText={errors.time || `Hora de ${zoneLabel}`} InputLabelProps={{ shrink: true }} fullWidth
                        />
                    </Stack>
                    <PlanPicker priority={plan.priority} minutes={plan.minutes} onChange={(p) => setPlan((x) => ({ ...x, ...p }))} />
                    {(errors.priority || errors.minutes) && <Typography sx={{ fontSize: 13, color: t.red }}>{errors.priority || errors.minutes}</Typography>}
                    <Box>
                        <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5 }}>¿Es una tarea o un pago?</Typography>
                        <ToggleButtonGroup exclusive size="small" value={f.kind} onChange={(_, v: NoteKind | null) => v && set("kind", v)}>
                            <ToggleButton value="task">Tarea</ToggleButton>
                            <ToggleButton value="payment">Pago</ToggleButton>
                        </ToggleButtonGroup>
                    </Box>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                        <TextField
                            select data-guide="nota-repetir" label="¿Cada cuánto se hace?" value={weekdays ? "weekdays" : f.repeat} onChange={(e) => pickRepeat(e.target.value as RepeatPick)}
                            error={!!errors.repeat} helperText={errors.repeat || " "} fullWidth
                        >
                            {repeatChoices(f.date).map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
                        </TextField>
                        {f.repeat !== "none" && (
                            <TextField
                                label="Hasta (si termina)" type="date" value={f.repeat_until ?? ""} onChange={(e) => set("repeat_until", e.target.value || null)}
                                error={!!errors.repeat_until} helperText={errors.repeat_until || "Vacío: se repite siempre"} InputLabelProps={{ shrink: true }} fullWidth
                            />
                        )}
                    </Stack>
                    {f.repeat === "weekly" && !weekdays && (
                        <Box>
                            <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.75 }}>¿Qué días?</Typography>
                            <Box role="group" aria-label="Días de la semana" sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.75 }}>
                                {WEEKDAYS_SHORT.map((w, i) => (
                                    <ChoiceButton key={w} on={days.includes(i + 1)} onClick={() => toggleDay(i + 1)} label={WEEKDAYS[i]} sx={{ minWidth: 0, px: 0, minHeight: 44, fontSize: 13 }}>{w}</ChoiceButton>
                                ))}
                            </Box>
                            {errors.repeat_days && <Typography sx={{ fontSize: 13, color: t.red, mt: 0.5 }}>{errors.repeat_days}</Typography>}
                            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.75, mb: 0.75 }}>¿Cada cuántas semanas?</Typography>
                            <Box role="group" aria-label="Cada cuántas semanas" sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 0.75 }}>
                                {[1, 2, 3, 4].map((n) => (
                                    <ChoiceButton key={n} on={(f.repeat_every ?? 1) === n} onClick={() => set("repeat_every", n)} label={n === 1 ? "Todas las semanas" : `Cada ${n} semanas`}
                                        sx={{ minWidth: 0, px: 0.5 }}>{n === 1 ? "Todas" : `Cada ${n}`}</ChoiceButton>
                                ))}
                            </Box>
                            {errors.repeat_every && <Typography sx={{ fontSize: 13, color: t.red, mt: 0.5 }}>{errors.repeat_every}</Typography>}
                        </Box>
                    )}
                    {f.repeat === "monthly_weekday" && (
                        <Stack direction="row" spacing={2}>
                            <TextField select label="¿Cuál del mes?" value={f.repeat_every ?? 1} onChange={(e) => set("repeat_every", Number(e.target.value))} error={!!errors.repeat_every} helperText={errors.repeat_every} fullWidth>
                                {NTH.map((n, i) => <MenuItem key={n} value={i + 1}>El {n}</MenuItem>)}
                            </TextField>
                            <TextField select label="¿Qué día?" value={days[0] ?? 1} onChange={(e) => set("repeat_days", [Number(e.target.value)])} error={!!errors.repeat_days} helperText={errors.repeat_days} fullWidth>
                                {WEEKDAYS.map((w, i) => <MenuItem key={w} value={i + 1}>{w}</MenuItem>)}
                            </TextField>
                        </Stack>
                    )}
                    {f.repeat === "every_days" && (
                        <TextField
                            label="¿Cada cuántos días?" type="number" value={f.repeat_every ?? ""} onChange={(e) => set("repeat_every", e.target.value === "" ? null : Number(e.target.value))}
                            inputProps={{ min: 2, max: 60, inputMode: "numeric" }} InputProps={{ endAdornment: <InputAdornment position="end">días</InputAdornment> }}
                            error={!!errors.repeat_every} helperText={errors.repeat_every || "De 2 a 60, contando desde la fecha de inicio."} sx={{ maxWidth: { sm: 280 } }}
                        />
                    )}
                    {sentence && (
                        <Box role="status" sx={{ p: "8px 12px", borderRadius: "8px", bgcolor: t.soft }}>
                            <Typography sx={{ fontSize: 14 }}>{sentence}</Typography>
                            {["monthly", "twice_monthly", "every_days"].includes(f.repeat) && (
                                <Typography sx={{ fontSize: 13, color: t.muted }}>
                                    Si un día cae domingo: {f.kind === "payment" ? "el pago se adelanta al sábado" : "la tarea pasa al lunes"}.
                                </Typography>
                            )}
                        </Box>
                    )}
                    <TextField
                        label="Detalles (si quieres)" value={f.details ?? ""} onChange={(e) => set("details", e.target.value || null)}
                        error={!!errors.details} helperText={errors.details || " "} multiline minRows={2} fullWidth
                    />
                    {confirmDelete && (
                        <Alert severity="warning" action={
                            <Stack direction="row" gap={1}>
                                <Button size="small" onClick={() => setConfirmDelete(false)}>No</Button>
                                <Button size="small" color="error" variant="contained" onClick={remove} disabled={saving}>Sí, borrar</Button>
                            </Stack>
                        }>
                            {f.repeat === "none" ? "¿Borrar esta nota?" : "¿Borrar esta nota en todas sus fechas?"} Lo que ya tildaste queda guardado.
                        </Alert>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                {open.id !== null && !confirmDelete && (
                    <Button color="error" onClick={() => setConfirmDelete(true)} sx={{ mr: "auto" }}>Borrar</Button>
                )}
                <Button onClick={onClose} sx={{ color: t.ink }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || f.title.trim() === "" || !f.date} sx={{ ...inkSx(t), minHeight: { xs: 48, sm: 40 } }}>Guardar</Button>
            </DialogActions>
        </Dialog>
    );
};
