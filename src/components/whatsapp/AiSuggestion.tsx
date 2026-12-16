// src/components/whatsapp/AiSuggestion.tsx
// La IA en WhatsApp, etapa C («La IA sugiere, la vendedora decide»): debajo del último mensaje del cliente, la respuesta que
// daría la IA con el manual que aprobó el dueño, la ficha del producto y los datos del pedido. «Usar» la manda como un mensaje
// de la vendedora, «Editar» la pone en el cuadro para cambiarla, u «Ocultar» (o nada): la IA nunca envía nada sola.
// La usan «WhatsApp CRM» y el chat del pedido. Es una pieza nueva dentro de pantallas de antes: va con el diseño nuevo.
// Si el interruptor está apagado, no hay nada que sugerir o la revisión la frenó, no se ve nada (el servidor dice por qué).
import React, { useEffect, useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { AutoAwesomeRounded } from "@mui/icons-material";
import { request } from "../../common/request";
import { appear, cardSx, geist, inkSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";

export type Suggestion = { id: number; text: string; example: boolean; topics: { id: number; topic: string }[] };

type Props = {
    /** Dónde se pide (POST): la del chat de «WhatsApp CRM» o la del chat del pedido. */
    url: string;
    /** Cambia cuando el cliente escribe algo nuevo (el chat y su último mensaje); null: no hay nada que pedir. */
    trigger: string | null;
    /** «Usar»: la manda la vendedora, como un mensaje suyo. Devuelve si salió. */
    onUse: (s: Suggestion) => Promise<boolean>;
    /** «Editar»: la pone en el cuadro de texto. */
    onEdit: (s: Suggestion) => void;
    sending?: boolean;
    /** Separación de los bordes del chat. */
    sx?: object;
};

/** Si el cliente manda varios mensajes seguidos, se espera un momento y se pide una sola vez (al último). */
const WAIT_MS = 800;
/** Si la IA tarda, se dice que está pensando (si está apagada, el servidor contesta antes y no se ve nada). */
const THINKING_MS = 1500;

export const AiSuggestion: React.FC<Props> = ({ url, trigger, onUse, onEdit, sending, sx }) => {
    const t = useTokens();
    const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
    const [thinking, setThinking] = useState(false);
    const [hidden, setHidden] = useState(false);
    const [using, setUsing] = useState(false);

    useEffect(() => {
        setSuggestion(null);
        setHidden(false);
        setThinking(false);
        if (trigger === null) return;
        // si el chat cambia o el cliente vuelve a escribir, lo que llegue tarde ya no se muestra
        let alive = true;
        const slow = window.setTimeout(() => { if (alive) setThinking(true); }, THINKING_MS);
        const ask = window.setTimeout(async () => {
            try {
                const { status, response } = await request(url, "POST");
                if (!alive || status !== 200) return;
                const json = await response.json();
                if (alive && json?.state === "ready" && json.suggestion) setSuggestion(json.suggestion as Suggestion);
            } catch {
                // sin sugerencia: la vendedora contesta como siempre
            } finally {
                if (alive) setThinking(false);
            }
        }, WAIT_MS);
        return () => {
            alive = false;
            window.clearTimeout(slow);
            window.clearTimeout(ask);
        };
    }, [url, trigger]);

    if (hidden) return null;
    if (!suggestion) {
        return thinking ? (
            <Box role="status" aria-live="polite" sx={{ ...geist, ...appear, fontSize: 12, color: t.muted, px: 2, py: 0.75, display: "flex", alignItems: "center", gap: 0.75, ...sx }}>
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
            <Stack direction="row" columnGap={2} rowGap={0.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                <Button variant="contained" disableElevation onClick={use} disabled={sending || using}
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    {using ? "Enviando…" : "Usar"}
                </Button>
                <TextAction onClick={() => { onEdit(suggestion); setHidden(true); }} disabled={sending || using}>Editar</TextAction>
                <Typography sx={{ fontSize: 12, color: t.muted }}>Tú decides: la IA no envía nada sola.</Typography>
            </Stack>
        </Box>
    );
};
