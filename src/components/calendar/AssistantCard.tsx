// src/components/calendar/AssistantCard.tsx
// 24/12/2026 (dueño: «que la IA también me dé recomendaciones como mi asistente de qué es lo más importante, lo menos importante, que
// me diga frases»): «Tu asistente», entre el marcador y la misión. Una frase corta y hasta tres consejos con su porqué y su botón;
// y, solo si pasa, «No cabe todo» y «Se cruzan». Qué va primero y las horas lo decide el servidor con reglas fijas
// (Calendar\Rules\Advice); la IA solo escribe la frase y el porqué de lo primero, una vez al día y si está encendida. Nada se mueve
// solo. En el teléfono salen la frase y lo primero; lo demás, al tocar «Ver los otros consejos».
import React, { FC, ReactNode, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import { appear, cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { Advice, hideAssistant, minutesText, saveAdviceAi } from "./calendar";
import { hourText } from "./hours";

/** «1 h 30 min» sin partirse entre dos líneas. */
const span = (minutes: number) => minutesText(minutes).replace(/ /g, "\u00a0");

type Row = { key: string; label: string; title: string; why?: string; button?: string; onClick?: () => void; warn?: boolean };

type Props = {
    advice: Advice; today: string;
    /** La IA está escribiendo lo de hoy. */
    writing: boolean;
    /** La misión de ahora ya es lo primero, o hay un reloj corriendo: sin botón. */
    firstIsNow: boolean;
    busy: boolean;
    onFirst: (id: string) => void; onCalm: (id: string, start: number) => void; onWait: () => void; onCross: (id: string, to: number) => void;
    /** Se escondió o se volvió a mostrar (las horas avisan del cruce si aquí no se ve). */
    hidden: boolean; onHidden: (hidden: boolean) => void;
};

export const AssistantCard: FC<Props> = ({ advice, today, writing, firstIsNow, busy, onFirst, onCalm, onWait, onCross, hidden, onHidden }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const [all, setAll] = useState(false);
    const { first, calm, wait, full, cross } = advice;

    const rows: Row[] = [];
    if (first) rows.push({ key: "first", label: "Lo primero", title: first.title, why: first.reason, ...(firstIsNow ? {} : { button: "Hacerla ahora", onClick: () => onFirst(first.id) }) });
    if (calm) {
        const start = calm.start;
        rows.push({ key: "calm", label: "Para hacer con calma", title: `${calm.title} · ${span(calm.minutes)}`, why: calm.reason,
            ...(start === null ? {} : { button: `Ponerla a las ${hourText(start)}`, onClick: () => onCalm(calm.id, start) }) });
    }
    if (wait) {
        rows.push({ key: "wait", label: "Puede esperar", title: wait.items.map((i) => i.title).join(", "), why: `${wait.items.length === 1 ? "Es una nota tuya" : "Son notas tuyas"}, sin dinero ni clientes esperando.`,
            button: `${wait.items.length === 1 ? "Pasarla" : "Pasarlas"} ${wait.label}`, onClick: onWait });
    }
    if (full) {
        rows.push({ key: "full", label: "No cabe todo", warn: true,
            title: full.left > 0 ? `Te faltan ~${span(full.work)} y quedan ${span(full.left)} hasta las 19:00` : `Te faltan ~${span(full.work)} y ya pasaron las 19:00`,
            why: wait ? "Haz lo primero y pasa lo que puede esperar." : "Haz lo primero. Lo demás sigue mañana." });
    }
    if (cross) {
        const to = cross.to;
        rows.push({ key: "cross", label: "Se cruzan", warn: true, title: `${cross.first} (${hourText(cross.start)}) y ${cross.second} (${hourText(cross.second_start)})`,
            why: `La primera termina a las ${hourText(cross.end)}.`, ...(to === null ? {} : { button: `Pasar la segunda a las ${hourText(to)}`, onClick: () => onCross(cross.id, to) }) });
    }
    const shown = phone && !all ? rows.slice(0, 1) : rows;
    const more = rows.length - 1;
    const hide = (on: boolean) => { hideAssistant(on ? today : null); onHidden(on); };

    return (
        <Box component="section" aria-label="Tu asistente" data-guide="dia-asistente" sx={{ ...cardSx(t), mt: 2, p: { xs: 2, sm: "16px 20px" }, ...appear }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>Tu asistente</Typography>
                <TextAction onClick={() => hide(!hidden)} sx={{ fontSize: 13, color: t.muted, minHeight: { xs: 44, sm: 32 }, my: { xs: -1, sm: -0.5 } }}>{hidden ? "Mostrar" : "Ocultar por hoy"}</TextAction>
            </Stack>
            {!hidden && (
                <>
                    {(writing || advice.mind) && (
                        <Typography role={writing ? "status" : undefined} sx={{ fontSize: { xs: 16, sm: 18 }, lineHeight: 1.4, mt: 0.5, maxWidth: "36em", textWrap: "pretty", overflowWrap: "anywhere", color: writing ? t.muted : t.ink }}>
                            {writing ? "Tu asistente está mirando tu día…" : advice.mind}
                        </Typography>
                    )}
                    {advice.off && !first && advice.mind && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>No hay pagos atrasados.</Typography>}
                    {shown.length > 0 && (
                        <Box sx={{ mt: 1.75 }}>
                            {shown.map((r) => <AdviceRow key={r.key} row={r} busy={busy} />)}
                        </Box>
                    )}
                    {phone && more > 0 && (
                        <TextAction onClick={() => setAll((a) => !a)} aria-expanded={all} sx={{ display: "block", width: "100%", minHeight: 44, fontSize: 14, color: t.muted, mt: 0.5, mb: -1 }}>
                            {all ? "Ver menos" : more === 1 ? "Ver el otro consejo" : `Ver los otros ${plural(more, "consejo", "consejos")}`}
                        </TextAction>
                    )}
                </>
            )}
        </Box>
    );
};

const AdviceRow: FC<{ row: Row; busy: boolean }> = ({ row, busy }) => {
    const t = useTokens();
    return (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "150px minmax(0, 1fr) auto" }, columnGap: 2.25, rowGap: 0.25, alignItems: "center", borderTop: `1px solid ${t.line}`, py: 1.5, "&:last-of-type": { pb: 0.5 } }}>
            <Typography component="h3" sx={{ fontSize: 13, color: row.warn ? t.ink : t.muted, fontWeight: row.warn ? 600 : 400, alignSelf: "start", pt: { sm: "2px" } }}>
                {row.warn && <Box component="span" aria-hidden sx={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", bgcolor: t.amber, mr: 0.875, verticalAlign: "1px" }} />}{row.label}
            </Typography>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 15, fontWeight: 600, lineHeight: 1.4, overflowWrap: "anywhere" }}>{row.title}</Typography>
                {row.why && <Typography sx={{ fontSize: 14, color: t.muted, maxWidth: "62ch", overflowWrap: "anywhere" }}>{row.why}</Typography>}
            </Box>
            {row.button && (
                <Button variant="outlined" onClick={row.onClick} disabled={busy} sx={{ ...lineSx(t), ...tapSx, width: { xs: "100%", sm: "auto" }, mt: { xs: 1, sm: 0 }, textTransform: "none" }}>{row.button}</Button>
            )}
        </Box>
    );
};

const Line: FC<{ children: ReactNode }> = ({ children }) => <Typography component="li" sx={{ fontSize: 14, mt: 0.75 }}>{children}</Typography>;

/** ⋮ › «La IA de tu asistente»: qué hace, qué lee y cuánto cuesta, antes de encenderla. */
export const AssistantAiDialog: FC<{ open: boolean; on: boolean; onClose: () => void; onSaved: () => void }> = ({ open, on, onClose, onSaved }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const [saving, setSaving] = useState(false);
    const save = async () => {
        setSaving(true);
        try { toast.success((await saveAdviceAi(!on)).message); onSaved(); } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" fullScreen={phone} PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>La IA de tu asistente</DialogTitle>
            <DialogContent>
                <Typography sx={{ fontSize: 14 }}>Está <b>{on ? "encendida" : "apagada"}</b>. {on ? "Si la apagas, los consejos siguen saliendo, con frases de una lista fija." : "Los consejos ya salen sin ella, con frases de una lista fija."}</Typography>
                <Box component="ul" sx={{ m: 0, mt: 1.5, pl: 2.5, color: t.ink }}>
                    <Line><b>Qué hace:</b> una vez al día escribe la frase de arriba y por qué conviene hacer lo primero. El orden no lo decide ella.</Line>
                    <Line><b>Qué lee:</b> los títulos de tus tareas, su prioridad, sus minutos, si están atrasadas y tu frase. Si escribes un nombre en un título, también lo lee.</Line>
                    <Line><b>Qué no lee:</b> los detalles de tus notas ni lo que hay dentro de «Decisiones de hoy». Los montos, teléfonos y correos van tapados.</Line>
                    <Line><b>Cuánto cuesta:</b> entre 1 y 4 centavos de dólar al mes, calculado.</Line>
                </Box>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} sx={{ color: t.ink }}>Cerrar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving} sx={{ ...inkSx(t), ...tapSx }}>{on ? "Apagarla" : "Encenderla"}</Button>
            </DialogActions>
        </Dialog>
    );
};
