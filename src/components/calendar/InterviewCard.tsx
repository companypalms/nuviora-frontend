// src/components/calendar/InterviewCard.tsx
// «Tu entrevista de la mañana» dentro de «Tu día» (24/12/2026): antes de hacerla, la invitación a empezar; ya puesta en su día, cuánto
// de hoy lo acerca a sus metas y cuánto lleva hecho (números de verdad: los minutos de sus tareas). Y la ventana de su IA.
import React, { FC, ReactNode, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import { toast } from "react-toastify";
import { appear, cardSx, geist, inkSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { minutesText } from "./calendar";
import { InterviewBrief, NUMBER, saveInterviewAi } from "./interview";

const span = (m: number) => minutesText(m).replace(/ /g, "\u00a0");

type Props = {
    brief: InterviewBrief; busy: boolean;
    /** La frase de hoy de «Tu asistente», y si la entrevista se acaba de guardar. */
    mind: string | null; fresh: boolean;
    onStart: () => void; onSkip: () => void; onUndo: (undo: string) => void;
};

export const InterviewCard: FC<Props> = ({ brief, busy, mind, fresh, onStart, onSkip, onUndo }) => {
    const t = useTokens();
    const { day } = brief;
    if (brief.status === "skipped") return null;
    if (day) {
        const all = day.adds > 0 && day.done >= day.adds;
        return (
            <Box component="section" aria-label="Tus metas hoy" data-guide="dia-entrevista" sx={{ ...cardSx(t), mt: 2, p: { xs: 2, sm: "16px 20px" }, ...appear }}>
                {fresh && <Typography role="status" sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 15, fontWeight: 600, color: t.green, mb: 1 }}><CheckCircleRounded sx={{ fontSize: 20 }} />Listo. Este es tu día.</Typography>}
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1.5}>
                    <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600, textWrap: "balance" }}>
                        {day.adds === 0 ? "Hoy es para ponerte al día" : all ? "Hiciste todo lo que hoy suma a tus metas" : day.done > 0 ? `Llevas ${span(day.done)} de ${span(day.adds)} para tus metas` : `${span(day.adds)} de hoy son para tus metas`}
                    </Typography>
                    {day.undo && <TextAction disabled={busy} onClick={() => onUndo(day.undo!)} sx={{ fontSize: 13, color: t.muted, flex: "none", minHeight: { xs: 44, sm: 32 } }}>Deshacer</TextAction>}
                </Stack>
                {day.adds > 0 && <LinearProgress variant="determinate" value={Math.min(100, (day.done / day.adds) * 100)} aria-label={`${minutesText(day.done)} de ${minutesText(day.adds)} para tus metas`}
                    sx={{ mt: 1.25, height: 6, borderRadius: 3, bgcolor: t.soft, "& .MuiLinearProgress-bar": { bgcolor: all ? t.green : t.ink, borderRadius: 3, transition: "transform 200ms" } }} />}
                {day.top && (
                    <Typography sx={{ fontSize: 15, mt: 1.25, overflowWrap: "anywhere" }}>
                        <Box component="span" sx={{ color: t.muted }}>Lo más importante: </Box>{day.top.title}
                        {day.top.done && <Box component="span" sx={{ color: t.green, fontWeight: 600 }}> · hecho</Box>}
                    </Typography>
                )}
                {mind && <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75, maxWidth: "62ch", textWrap: "pretty" }}>{mind}</Typography>}
            </Box>
        );
    }
    const open = brief.status === "open";
    return (
        <Box component="section" aria-label="Tu entrevista de hoy" data-guide="dia-entrevista" sx={{ ...cardSx(t), borderColor: t.ink, mt: 2, p: { xs: 2, sm: "20px 24px" }, ...appear }}>
            <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3 }}>{open ? "Tu entrevista quedó a medias" : "Tu entrevista de hoy"}</Typography>
            <Typography sx={{ fontSize: 15, color: t.muted, mt: 0.5, maxWidth: "58ch", textWrap: "pretty" }}>
                {open ? `Vas en la pregunta ${NUMBER[brief.step ?? "todo"]} de 5. Lo que contestaste está guardado.` : "Cinco preguntas, unos 10 minutos. Me cuentas, hablando o escribiendo, qué quieres hacer, vemos qué te acerca a tus metas y te propongo el día con sus horas."}
            </Typography>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 2 }}>
                <Button variant="contained" disableElevation disabled={busy} onClick={onStart} sx={{ ...inkSx(t), ...tapSx, px: 3 }}>{open ? "Seguir donde iba" : "Empezar"}</Button>
                <TextAction disabled={busy} onClick={onSkip} sx={{ fontSize: 14, color: t.muted, minHeight: 44 }}>Hoy no</TextAction>
            </Stack>
        </Box>
    );
};

const Line: FC<{ children: ReactNode }> = ({ children }) => <Typography component="li" sx={{ fontSize: 14, mt: 0.75 }}>{children}</Typography>;

/** ⋮ › «La IA de tu entrevista»: qué hace, qué lee y cuánto cuesta, antes de encenderla. */
export const InterviewAiDialog: FC<{ open: boolean; on: boolean; onClose: () => void; onSaved: () => void }> = ({ open, on, onClose, onSaved }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const [saving, setSaving] = useState(false);
    const save = async () => {
        setSaving(true);
        try { toast.success((await saveInterviewAi(!on)).message); onSaved(); } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" fullScreen={phone} PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>La IA de tu entrevista</DialogTitle>
            <DialogContent>
                <Typography sx={{ fontSize: 14 }}>Está <b>{on ? "encendida" : "apagada"}</b>. {on ? "Si la apagas, la entrevista sigue: tú marcas qué suma a tus metas." : "La entrevista funciona sin ella: escribes una cosa por renglón y tú marcas qué suma."}</Typography>
                <Box component="ul" sx={{ m: 0, mt: 1.5, pl: 2.5, color: t.ink }}>
                    <Line><b>Qué hace:</b> separa lo que escribes en tareas, calcula cuánto toman, ve cuáles esperan a alguien en Venezuela y te dice qué suma a tus metas y por qué.</Line>
                    <Line><b>Qué no hace:</b> no pone las horas ni mueve nada. Eso lo decides tú, con «Ponerlo en mi día».</Line>
                    <Line><b>Qué lee:</b> lo que escribes, con los nombres que uses; los títulos de tus tareas; tus metas en palabras, y si las del mes van a ritmo. Los montos, teléfonos y correos van tapados.</Line>
                    <Line><b>Si hablas:</b> tu voz se manda a la IA tal como la dices, para escribirla. Nuviora no guarda el audio. Funciona también con esta IA apagada.</Line>
                    <Line><b>Cuánto cuesta:</b> alrededor de 1 dólar al mes haciéndola todos los días, o 1 dólar y medio si además hablas 5 minutos cada día. Son cálculos. Tope: 12 consultas y 10 minutos de voz al día.</Line>
                </Box>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} sx={{ color: t.ink }}>Cerrar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving} sx={{ ...inkSx(t), ...tapSx }}>{on ? "Apagarla" : "Encenderla"}</Button>
            </DialogActions>
        </Dialog>
    );
};
