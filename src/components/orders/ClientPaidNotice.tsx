// src/components/orders/ClientPaidNotice.tsx
// Al cancelar o rechazar (dueño, 23/12/2026: «Sí, apruebo la ficha», devolver lo pagado, versión 2): si el cliente ya pagó, la ventana lo
// dice antes de confirmar, para que ese dinero no se olvide. El monto lo manda el servidor (GET /orders/{id}/door-reasons), y solo a quien
// lo puede ver: a la agencia no le llega. Solo avisa: no frena la cancelación.
import { FC } from "react";
import { Box, Stack, Typography } from "@mui/material";
import { cardSx, geist, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { clientPaidText, type RefundDebt } from "./undeliveredRefund";

export const ClientPaidNotice: FC<{ debt?: RefundDebt | null }> = ({ debt }) => {
    const t = useTokens();
    const text = clientPaidText(debt);
    if (!text) return null;
    return (
        <Stack direction="row" gap={1} alignItems="flex-start" role="status" sx={{ ...cardSx(t), ...geist, color: t.ink, p: 1.5, mb: 2 }}>
            <Box sx={{ display: "flex", pt: "7px" }}><Dot color={t.amber} size={8} /></Box>
            <Box>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{text.title}</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.25 }}>{text.detail}</Typography>
            </Box>
        </Stack>
    );
};
