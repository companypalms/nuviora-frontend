// src/components/orders/UndeliveredMoneyBox.tsx
// El recuadro de arriba de un «Cancelado» o «Rechazado» que el cliente pagó (dueño, 23/12/2026, devolver lo pagado, versión 2): responde
// «¿ya se le devolvió su dinero?». «POR DEVOLVER», «REVISA SI PAGÓ», «DINERO DEVUELTO» o «No hay más que devolver». Lo manda el servidor
// (undelivered_refund); a la agencia no le llega nada. Es el mismo en la ventana completa y en la simple.
import { FC } from "react";
import { Box, Stack, Typography } from "@mui/material";
import { cardSx, geist, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { moneyBox, type UndeliveredInfo } from "./undeliveredRefund";

export const UndeliveredMoneyBox: FC<{ info: UndeliveredInfo }> = ({ info }) => {
    const t = useTokens();
    const box = moneyBox(info);
    if (!box) return null;
    return (
        <Stack direction="row" gap={1} alignItems="flex-start" role="status" sx={{ ...cardSx(t), ...geist, color: t.ink, p: 2 }}>
            <Box sx={{ display: "flex", pt: "8px" }}><Dot color={t[box.tone]} size={10} /></Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.35 }}>{box.title}</Typography>
                {box.lines.map((line) => <Typography key={line} sx={{ fontSize: 14, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>{line}</Typography>)}
            </Box>
        </Stack>
    );
};
