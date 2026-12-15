// src/components/clients/LeaderAlarms.tsx
// CLIENTE · S4 (dueño, 15/12/2026): cuando el cliente toca «Sí, me lo entregaron» en un pedido que se canceló después de salir
// con el motorizado, «debe ser una alarma en su Kanban, algo bien visual, que ella tenga que prestar atención… y buscarle una
// solución», con la explicación «a detalle y muy fácil de entender» y «un pequeño manual o tutorial de qué es lo que debe hacer
// ella como líder». Es la primera columna del Kanban de la líder de vendedoras (en rojo, solo cuando hay alguna) y, en la vista
// Lite, una tarjeta roja arriba. Cada alarma abre su ventana: qué pasó, qué hacer paso a paso, el pedido y su motorizado, lo que
// escribió el cliente y «Marcar resuelto» con lo que encontró. El dueño decide lo demás en «Piezas en la calle».
import { useCallback, useEffect, useState } from "react";
import { Box, Button, ButtonBase, Dialog, IconButton, Stack, TextField, Typography, alpha, useMediaQuery, useTheme } from "@mui/material";
import { CloseRounded, ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { appear, cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, NumberedSteps, Section, TextAction } from "../ui/designParts";
import { useUserStore } from "../../store/user/UserStore";
import { AlarmChat, AlarmFacts, AlarmStory } from "./AlarmEvidence";
import { CLIENTS_EVENT, clientsApi, clientsChanged, type DeliveryAlarm, type LeaderAlarms } from "./clientsApi";

/** Revisión: «se canceló», «se rechazó» o, si hay de los dos, «no se entregaron» (un rechazo no es una cancelación). */
const ended = (alarms: DeliveryAlarm[]) => {
    const rejected = alarms.filter((a) => a.trigger === "Rechazado").length;
    if (alarms.length === 1) return rejected ? "pero se rechazó" : "pero se canceló";
    if (rejected === 0) return "pero se cancelaron";
    return rejected === alarms.length ? "pero se rechazaron" : "pero no se entregaron (se cancelaron o se rechazaron)";
};

/** Las alarmas de la líder: se leen al abrir, cada minuto (con la pestaña a la vista) y cuando algo cambia. */
const useLeaderAlarms = () => {
    const isLeader = useUserStore((s) => !!s.user?.leader_group && s.user?.role?.description === "Vendedor");
    const [data, setData] = useState<LeaderAlarms | null>(null);
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
        if (!isLeader) return;
        const res = await clientsApi.leader();
        if (res.ok && res.data) {
            setData(res.data);
            setFailed(false);
        } else {
            setFailed(true);
        }
    }, [isLeader]);
    useEffect(() => {
        load();
        const onChange = () => load();
        window.addEventListener(CLIENTS_EVENT, onChange);
        const timer = window.setInterval(() => document.visibilityState === "visible" && load(), 60_000);
        return () => {
            window.removeEventListener(CLIENTS_EVENT, onChange);
            window.clearInterval(timer);
        };
    }, [load]);

    return { isLeader, data, failed, load };
};

/** La ventana de una alarma: todo lo que hace falta para revisarla y marcarla resuelta. */
export const AlarmReviewDialog = ({ alarm, steps, findings, onClose }: { alarm: DeliveryAlarm; steps: string[]; findings: { key: string; label: string }[]; onClose: () => void }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [finding, setFinding] = useState<string | null>(null);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const save = async () => {
        if (!finding) return;
        setBusy(true);
        const res = await clientsApi.leaderDone(alarm.id, finding, note.trim() || undefined);
        setBusy(false);
        if (res.ok) {
            toast.success(res.message ?? "Listo.");
            clientsChanged();
            onClose();
        } else {
            toast.error(res.message ?? "No se pudo guardar.");
        }
    };

    return (
        <Dialog open onClose={busy ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="alarm-title"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "14px", color: t.ink } }}>
            <Box sx={{ p: { xs: 2, sm: 2.5 }, pb: 1 }}>
                <Stack direction="row" spacing={1} alignItems="flex-start">
                    <ReportProblemRounded sx={{ color: t.red, mt: 0.25 }} aria-hidden />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography id="alarm-title" sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3 }}>
                            El cliente dice que sí recibió {alarm.order}
                        </Typography>
                    </Box>
                    <IconButton aria-label="Cerrar" onClick={onClose} disabled={busy}><CloseRounded /></IconButton>
                </Stack>
            </Box>
            <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2, overflowY: "auto" }}>
                {/* En el celular, la explicación baja con lo demás: arriba queda solo el título */}
                <Typography sx={{ fontSize: 14, color: t.muted }}>
                    Pero el pedido se {alarm.trigger === "Rechazado" ? "rechazó" : "canceló"}: puede ser que el motorizado se lo entregó, cobró en su cuenta y dijo que el cliente no lo quiso. Revísalo con calma y dile al dueño qué encontraste.
                </Typography>
                <Section name="Qué pasó" hint="(hora de Venezuela)" mt={1}>
                    <AlarmStory a={alarm} />
                </Section>
                <Section name="Qué tienes que hacer, paso a paso">
                    <NumberedSteps steps={steps} size={14} label="Qué tienes que hacer" />
                </Section>
                <Section name="El pedido y su motorizado">
                    <Box sx={{ ...cardSx(t), px: 1.5, py: 1 }}><AlarmFacts a={alarm} /></Box>
                </Section>
                <Section name="Lo que escribió el cliente después">
                    <AlarmChat a={alarm} />
                </Section>
                <Section name="¿Qué encontraste?" hint="toca una">
                    <Stack spacing={1} role="radiogroup" aria-label="Qué encontraste">
                        {findings.map((f) => {
                            const on = finding === f.key;
                            return (
                                <ButtonBase key={f.key} role="radio" aria-checked={on} onClick={() => setFinding(f.key)}
                                    sx={{ ...tapSx, justifyContent: "flex-start", textAlign: "left", px: 1.5, py: 1, borderRadius: "10px", fontSize: 14,
                                        border: `${on ? 2 : 1}px solid ${on ? t.ink : t.line}`, bgcolor: on ? t.soft : t.card,
                                        "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                    {f.label}
                                </ButtonBase>
                            );
                        })}
                    </Stack>
                    <TextField label="Nota para el dueño (opcional)" placeholder="Ej.: le pagó a una cuenta Banesco que no es nuestra" value={note}
                        onChange={(e) => setNote(e.target.value)} fullWidth multiline minRows={2} size="small" sx={{ mt: 1.5 }} inputProps={{ maxLength: 500 }} />
                </Section>
            </Box>
            <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end"
                sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5, borderTop: `1px solid ${t.line}` }}>
                <Button onClick={onClose} disabled={busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Después</Button>
                <Button onClick={save} disabled={busy || !finding} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                    {busy ? "Guardando…" : "Marcar resuelto"}
                </Button>
            </Stack>
        </Dialog>
    );
};

/** Una alarma en la columna o en la tarjeta de la vista Lite. */
const AlarmCard = ({ a, onOpen }: { a: DeliveryAlarm; onOpen: () => void }) => {
    const t = useTokens();
    return (
        <ButtonBase onClick={onOpen} aria-label={`Revisar la alarma de ${a.order}`}
            sx={{ ...cardSx(t), ...appear, display: "block", width: "100%", textAlign: "left", p: 1.5, borderLeft: `4px solid ${t.red}`,
                "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
            <Stack direction="row" spacing={0.75} alignItems="center">
                <Dot color={t.red} size={8} />
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{a.order}</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted, ml: "auto !important" }}>{a.answered_at}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, mt: 0.5 }}>El cliente tocó «Sí, me lo entregaron», pero el pedido se {a.trigger === "Rechazado" ? "rechazó" : "canceló"}.</Typography>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                {[a.products, a.agency, a.rider ? `lo llevaba ${a.rider}` : null, a.seller].filter(Boolean).join(" · ")}
            </Typography>
            <Typography sx={{ fontSize: 13, fontWeight: 600, mt: 0.75, textDecoration: "underline", textUnderlineOffset: 3 }}>Revisar paso a paso</Typography>
        </ButtonBase>
    );
};

/** La primera columna del Kanban de la líder, en rojo, solo cuando hay alarmas. */
export const LeaderAlarmColumn = () => {
    const t = useTokens();
    const { isLeader, data, failed, load } = useLeaderAlarms();
    const [open, setOpen] = useState<DeliveryAlarm | null>(null);
    const alarms = data?.data ?? [];
    if (!isLeader || (alarms.length === 0 && !failed)) return null;

    return (
        <Box component="section" aria-label="Alarmas: el cliente dice que sí lo recibió"
            sx={{ ...geist, display: "flex", flexDirection: "column", width: 300, flexShrink: 0, height: "100%", borderRadius: "10px", overflow: "hidden",
                bgcolor: alpha(t.red, 0.06), border: `2px solid ${t.red}` }}>
            <Box sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${t.line}`, flexShrink: 0 }}>
                <Stack direction="row" alignItems="center" spacing={1}>
                    <ReportProblemRounded sx={{ fontSize: 18, color: t.red }} aria-hidden />
                    <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, flex: 1, minWidth: 0 }}>
                        Alarmas · {alarms.length}
                    </Typography>
                </Stack>
                <Typography sx={{ fontSize: 12, color: t.ink, mt: 0.5 }}>
                    {alarms.length === 1 ? `Un cliente dice que sí recibió su pedido, ${ended(alarms)}. Revísalo y márcalo resuelto.`
                        : `${alarms.length} clientes dicen que sí recibieron su pedido, ${ended(alarms)}. Revisa cada uno y márcalo resuelto.`}
                </Typography>
            </Box>
            <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", p: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
                {failed && alarms.length === 0 && (
                    <Typography sx={{ fontSize: 13, color: t.muted }}>No pude revisar las alarmas. <TextAction onClick={load}>Reintentar</TextAction></Typography>
                )}
                {alarms.map((a) => <AlarmCard key={a.id} a={a} onOpen={() => setOpen(a)} />)}
            </Box>
            {open && data && <AlarmReviewDialog alarm={open} steps={data.steps} findings={data.findings} onClose={() => setOpen(null)} />}
        </Box>
    );
};

/** En la vista Lite (no tiene Kanban): una tarjeta roja arriba, con la lista. */
export const LeaderAlarmBanner = () => {
    const t = useTokens();
    const { isLeader, data } = useLeaderAlarms();
    const [list, setList] = useState(false);
    const [open, setOpen] = useState<DeliveryAlarm | null>(null);
    const alarms = data?.data ?? [];
    if (!isLeader || alarms.length === 0) return null;

    return (
        <Box sx={{ ...geist, ...appear, ...cardSx(t), border: `2px solid ${t.red}`, bgcolor: alpha(t.red, 0.06), p: 1.5, mb: 1.5 }} role="alert">
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                    <ReportProblemRounded sx={{ color: t.red }} aria-hidden />
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                        {plural(alarms.length, "alarma", "alarmas")}: {alarms.length === 1 ? `un cliente dice que sí recibió su pedido, ${ended(alarms)}` : `clientes que dicen que sí recibieron su pedido, ${ended(alarms)}`}
                    </Typography>
                </Stack>
                <Button onClick={() => (alarms.length === 1 ? setOpen(alarms[0]) : setList(true))} variant="contained" disableElevation
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", flexShrink: 0 }}>Revisar</Button>
            </Stack>
            <Dialog open={list} onClose={() => setList(false)} fullWidth maxWidth="xs" PaperProps={{ sx: { ...geist, p: 2, borderRadius: "14px" } }}>
                <Typography sx={{ fontSize: 18, fontWeight: 600, mb: 1.5 }}>Alarmas por revisar</Typography>
                <Stack spacing={1.5}>
                    {alarms.map((a) => <AlarmCard key={a.id} a={a} onOpen={() => { setList(false); setOpen(a); }} />)}
                </Stack>
            </Dialog>
            {open && data && <AlarmReviewDialog alarm={open} steps={data.steps} findings={data.findings} onClose={() => setOpen(null)} />}
        </Box>
    );
};
