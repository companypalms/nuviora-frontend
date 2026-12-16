// src/components/orders/ClientHistoryLine.tsx
// negocio-3 (dueño, 14/12/2026): la línea del historial del cliente, debajo de su nombre en las tarjetas de «Órdenes», en la vista
// simple y arriba del chat de «WhatsApp CRM». Responde: ¿este cliente ya pidió antes y qué pasó? Texto chico en gris y, si
// rechazó en la puerta, debajo un punto ámbar con su frase (el color nunca va solo: diseno, regla 23). Sin pedidos antes, nada.
// Pieza nueva dentro de pantallas de antes: va con el diseño nuevo.
import { FC } from "react";
import { Box, Stack, Typography } from "@mui/material";
import { geist, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import type { ClientHistory } from "./clientHistory";

export const ClientHistoryLine: FC<{ history?: ClientHistory | null; maxWidth?: number | string }> = ({ history, maxWidth }) => {
    const t = useTokens();
    if (!history) return null;

    return (
        <Box sx={{ ...geist, mt: 0.25, maxWidth }}>
            <Typography sx={{ fontSize: 12, lineHeight: 1.35, color: t.muted, overflowWrap: "anywhere" }}>{history.text}</Typography>
            {history.warning && (
                <Stack direction="row" spacing={0.5} alignItems="flex-start" sx={{ mt: 0.25 }}>
                    <Box sx={{ pt: "5px", flexShrink: 0 }}><Dot color={t.amber} size={7} /></Box>
                    <Typography sx={{ fontSize: 12, lineHeight: 1.35, color: t.ink, overflowWrap: "anywhere" }}>{history.warning}</Typography>
                </Stack>
            )}
        </Box>
    );
};
