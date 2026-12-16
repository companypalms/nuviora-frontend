// src/components/whatsapp/AiSuggestion.tsx
// La IA en WhatsApp, etapa C («La IA sugiere, la vendedora decide»): debajo del último mensaje del cliente, la respuesta que
// daría la IA con el manual que aprobó el dueño, la ficha del producto y los datos del pedido. «Usar y enviar» la manda ya, como
// un mensaje de la vendedora; «Editar» la pone en el cuadro para cambiarla; u «Ocultar» (o nada): la IA nunca envía nada sola.
// La usan «WhatsApp CRM» y el chat del pedido. Es una pieza nueva dentro de pantallas de antes: va con el diseño nuevo.
// Va dentro de la lista de mensajes, después del último (así nunca tapa la pregunta ni el cuadro de escribir), y avisa cuando
// aparece (onShown) para que el chat baje hasta ella.
// Si el interruptor está apagado, no hay nada que sugerir o la revisión la frenó, no se ve nada (el servidor dice por qué).
import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { AutoAwesomeRounded } from "@mui/icons-material";
import { request } from "../../common/request";
import { appear, cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";

export type Suggestion = { id: number; text: string; example: boolean; topics: { id: number; topic: string }[] };

type Props = {
    /** Dónde se pide (POST): la del chat de «WhatsApp CRM» o la del chat del pedido. */
    url: string;
    /** Cambia cuando el cliente escribe algo nuevo (el chat y su último mensaje); null: no hay nada que pedir. */
    trigger: string | null;
    /** «Usar y enviar»: la manda la vendedora, como un mensaje suyo. Devuelve si salió (si no, la tarjeta sigue ahí). */
    onUse: (s: Suggestion) => Promise<boolean>;
    /** «Editar»: la pone en el cuadro de texto (y le pone el cursor). */
    onEdit: (s: Suggestion) => void;
    /** Apareció «Pensando…» o la sugerencia: el chat baja para que se vean la pregunta y la respuesta. */
    onShown?: () => void;
    /** El fondo de atrás es siempre oscuro (el chat del pedido): «Pensando…» va en un gris claro que se lee. */
    dark?: boolean;
    sending?: boolean;
    /** Separación y ancho dentro de la lista de mensajes. */
    sx?: object;
};

/** Se pide cuando la vendedora se queda en el chat (si pasa de largo, no se gasta nada) y una sola vez si el cliente manda varios. */
const WAIT_MS = 2000;
/** Si la IA tarda, se dice que está pensando (si está apagada, el servidor contesta antes y no se ve nada). */
const THINKING_MS = 1200;
/** Otra pantalla la está escribiendo o el servidor ya tiene muchas a la vez («busy»): se vuelve a preguntar. */
const RETRY_MS = 4000;
const MAX_RETRIES = 8;
/** Apagadas (o sin IA en el servidor): no se vuelven a pedir por un rato; si el dueño las prende, aparecen solas después. */
const PAUSE_MS = 5 * 60 * 1000;
let pausedUntil = 0;

export const AiSuggestion: React.FC<Props> = ({ url, trigger, onUse, onEdit, onShown, dark, sending, sx }) => {
    const t = useTokens();
    const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
    const [thinking, setThinking] = useState(false);
    const [hidden, setHidden] = useState(false);
    const [using, setUsing] = useState(false);
    const shownRef = useRef(onShown);
    shownRef.current = onShown;

    useEffect(() => {
        setSuggestion(null);
        setHidden(false);
        setThinking(false);
        if (trigger === null) return;
        // si el chat cambia o el cliente vuelve a escribir, lo que llegue tarde ya no se muestra
        let alive = true;
        let slow = 0;
        let timer = 0;
        const ask = async (tries: number) => {
            if (Date.now() < pausedUntil) return;
            window.clearTimeout(slow);
            slow = window.setTimeout(() => { if (alive) setThinking(true); }, THINKING_MS);
            let retry = false;
            try {
                const { status, response } = await request(url, "POST");
                if (!alive || status !== 200) return;
                const json = await response.json();
                if (!alive) return;
                if (json?.state === "ready" && json.suggestion) setSuggestion(json.suggestion as Suggestion);
                else if (json?.state === "busy" && tries < MAX_RETRIES) retry = true;
                else if (json?.state === "off" || json?.state === "unavailable") pausedUntil = Date.now() + PAUSE_MS;
            } catch {
                // sin sugerencia: la vendedora contesta como siempre
            } finally {
                window.clearTimeout(slow);
                if (alive && retry) {
                    setThinking(true);
                    timer = window.setTimeout(() => ask(tries + 1), RETRY_MS);
                } else if (alive) {
                    setThinking(false);
                }
            }
        };
        timer = window.setTimeout(() => ask(0), WAIT_MS);
        return () => {
            alive = false;
            window.clearTimeout(slow);
            window.clearTimeout(timer);
        };
    }, [url, trigger]);

    useEffect(() => {
        if (thinking || suggestion) shownRef.current?.();
    }, [thinking, suggestion]);

    if (hidden) return null;
    if (!suggestion) {
        return thinking ? (
            <Box role="status" aria-live="polite" sx={{ ...geist, ...appear, fontSize: 12, color: dark ? "rgba(255,255,255,0.72)" : t.muted, px: 0.5, py: 0.75,
                display: "flex", alignItems: "center", gap: 0.75, ...sx }}>
                <AutoAwesomeRounded sx={{ fontSize: 16 }} aria-hidden /> Pensando una respuesta…
            </Box>
        ) : null;
    }

    const use = async () => {
        setUsing(true);
        try {
            if (await onUse(suggestion)) setHidden(true);
        } finally {
            setUsing(false);
        }
    };

    return (
        <Box role="region" aria-label="Respuesta sugerida" sx={{ ...geist, ...cardSx(t), ...appear, color: t.ink, p: "10px 12px", ...sx }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 12, color: t.muted, minWidth: 0 }}>
                    <AutoAwesomeRounded sx={{ fontSize: 16, flex: "none" }} aria-hidden />
                    <span>{suggestion.example ? "Respuesta sugerida · Ejemplo (esta PC no tiene IA)" : "Respuesta sugerida · Escrita por la IA"}</span>
                </Stack>
                <TextAction onClick={() => setHidden(true)} sx={{ fontSize: 12, color: t.muted, flex: "none" }}>Ocultar</TextAction>
            </Stack>
            <Typography sx={{ fontSize: 14, mt: 0.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{suggestion.text}</Typography>
            {suggestion.topics.length > 0 && (
                <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.25, overflowWrap: "anywhere" }}>
                    Del manual: {suggestion.topics.map((x) => x.topic).join(" · ")}
                </Typography>
            )}
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 1 }}>
                <Button variant="contained" disableElevation onClick={use} disabled={sending || using}
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    {using ? "Enviando…" : "Usar y enviar"}
                </Button>
                <Button variant="outlined" onClick={() => { onEdit(suggestion); setHidden(true); }} disabled={sending || using}
                    sx={{ ...lineSx(t), ...tapSx, textTransform: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    Editar
                </Button>
            </Stack>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>«Usar y enviar» se la manda ya al cliente, como tuya. Tú decides: la IA no envía nada sola.</Typography>
        </Box>
    );
};
