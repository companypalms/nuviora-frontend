// src/components/calendar/Speak.tsx
// Contestar la entrevista hablando (dueño, 24/12/2026): toca, habla y «Listo». Lo que dijo queda escrito en la casilla para revisarlo.
// Si falla al convertirla, la grabación no se pierde: se puede volver a intentar. Usa la grabadora del chat interno.
import { FC, useEffect, useRef, useState } from "react";
import { Box, Button, CircularProgress, IconButton, Stack, Typography } from "@mui/material";
import MicNoneRounded from "@mui/icons-material/MicNoneRounded";
import { toast } from "react-toastify";
import { inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { useVoiceRecorder } from "../internal-chat/chat/useVoiceRecorder";
import { sendVoice } from "./interview";

type Props = {
    target: "todo" | "meta";
    /** El botón: con texto, o solo el micrófono con su nombre para el lector de pantalla. */
    label: string; icon?: boolean;
    hint: string; disabled?: boolean;
    onText: (text: string) => void;
    /** Mientras graba o escribe, los botones de la pregunta esperan. */
    onHold: (hold: boolean) => void;
};
type Take = { audio: File; seconds: number };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export const Speak: FC<Props> = ({ target, label, icon, hint, disabled, onText, onHold }) => {
    const t = useTokens();
    const [asking, setAsking] = useState(false); // el navegador está pidiendo permiso
    const [writing, setWriting] = useState(false);
    const [failed, setFailed] = useState<{ take: Take | null; message: string } | null>(null);
    const since = useRef(0);
    const done = useRef<HTMLButtonElement>(null);

    const write = async (take: Take) => {
        setFailed(null);
        setWriting(true);
        try {
            const r = await sendVoice(take.audio, take.seconds, target);
            onText(r.text);
            if (r.example) toast.info("Es un ejemplo: en esta PC tu voz no se convierte de verdad.");
        } catch (e) {
            // Si el servidor dijo que no (no se oyó nada, o ya es el tope de hoy), repetirla no sirve
            const { message, status } = e as Error & { status?: number };
            setFailed({ take: status === 422 ? null : take, message });
        } finally { setWriting(false); }
    };
    const voice = useVoiceRecorder((audio) => void write({ audio, seconds: Math.round((Date.now() - since.current) / 1000) }));
    const start = async () => {
        setFailed(null);
        setAsking(true);
        try {
            await voice.start();
            since.current = Date.now();
        } catch (e) {
            const name = (e as Error).name;
            setFailed({ take: null, message: name === "NotFoundError" ? "No encuentro un micrófono en este equipo." : name === "NotAllowedError" ? "El micrófono está bloqueado. Toca el candado junto a la dirección, permite el micrófono y prueba otra vez." : "No se pudo usar el micrófono. Mira si otro programa lo está usando." });
        } finally { setAsking(false); }
    };

    const hold = asking || voice.recording || writing;
    const tell = useRef(onHold);
    tell.current = onHold;
    useEffect(() => { tell.current(hold); }, [hold]);
    useEffect(() => () => tell.current(false), []);
    useEffect(() => { if (voice.recording) done.current?.focus({ preventScroll: true }); }, [voice.recording]);

    if (!voice.supported) return null;
    const panel = { flexBasis: "100%", mt: icon ? 0 : 1.5, p: "12px 16px", borderRadius: "10px", bgcolor: t.soft } as const;

    if (voice.recording) {
        return (
            <Box role="group" aria-label="Te estoy escuchando" sx={panel}>
                <Stack direction="row" alignItems="center" spacing={1.25}>
                    <Box aria-hidden sx={{ width: 10, height: 10, flex: "none", borderRadius: "50%", bgcolor: t.red, animation: "speak 1.4s ease-in-out infinite", "@keyframes speak": { "50%": { opacity: 0.25 } }, "@media (prefers-reduced-motion: reduce)": { animation: "none" } }} />
                    <Typography role="status" sx={{ fontSize: 16, fontWeight: 600 }}>Te escucho</Typography>
                    <Typography sx={{ fontSize: 15, color: t.muted, fontVariantNumeric: "tabular-nums" }}>{clock(voice.seconds)} de 5:00</Typography>
                </Stack>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, maxWidth: "58ch", textWrap: "pretty" }}>{hint}</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                    <Button ref={done} variant="contained" disableElevation onClick={() => voice.stop(true)} sx={{ ...inkSx(t), ...tapSx, minWidth: 104 }}>Listo</Button>
                    <Button variant="outlined" onClick={() => voice.stop(false)} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                </Stack>
            </Box>
        );
    }
    if (writing) {
        return (
            <Stack direction="row" alignItems="center" spacing={1.5} role="status" sx={{ ...panel, minHeight: 48 }}>
                <CircularProgress size={18} sx={{ color: t.ink }} />
                <Typography sx={{ fontSize: 15 }}>Escribiendo lo que dijiste…</Typography>
            </Stack>
        );
    }
    return (
        <>
            {/* Con una grabación por convertir no se empieza otra: se perdería */}
            {failed?.take ? null : icon ? <IconButton aria-label={label} onClick={() => void start()} disabled={disabled || asking} sx={{ width: 48, height: 48, flex: "none", color: t.ink, border: `1px solid ${t.line}`, borderRadius: "8px" }}><MicNoneRounded /></IconButton>
                : <Button variant="outlined" startIcon={<MicNoneRounded />} onClick={() => void start()} disabled={disabled || asking} sx={{ ...lineSx(t), ...tapSx, mt: 1.5, minHeight: 48, width: { xs: 1, sm: "auto" } }}>{asking ? "Permite el micrófono…" : label}</Button>}
            {failed && (
                <Box role="alert" sx={panel}>
                    <Typography sx={{ fontSize: 14 }}><Box component="span" aria-hidden sx={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", bgcolor: t.amber, mr: 1, verticalAlign: "1px" }} />{failed.message}{failed.take && " Tu grabación sigue aquí."}</Typography>
                    {failed.take && (
                        <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
                            <Button variant="outlined" onClick={() => void write(failed.take!)} sx={{ ...lineSx(t), ...tapSx }}>Reintentar</Button>
                            <Button onClick={() => setFailed(null)} sx={{ ...tapSx, color: t.muted }}>Descartarla</Button>
                        </Stack>
                    )}
                </Box>
            )}
        </>
    );
};
