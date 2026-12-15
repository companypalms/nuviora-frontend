// src/components/rates/RateConfirmDialog.tsx
// Plan «.236» (dinero-5 = n8n-10, dueño 14/12/2026): si una tasa cambia más de un 5 % contra la guardada, antes de guardarla se
// pregunta «¿Seguro?», con la tasa de antes y la nueva (un cero de más o de menos cambia los Bs de todos los pedidos). Lo que dice
// cada línea viene del servidor (ExchangeRates::confirmText). «Corregir» cierra sin guardar.
import { FC } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";

/** Un cambio grande, como lo manda POST /currency con code big_change. */
export interface RateBigChange {
    key: string;
    label: string;
    before: number;
    after: number;
    pct: number;
    message: string;
}

type Props = { changes: RateBigChange[]; saving?: boolean; onConfirm: () => void; onClose: () => void };

export const RateConfirmDialog: FC<Props> = ({ changes, saving = false, onConfirm, onClose }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" fullScreen={phone} PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>¿Seguro?</DialogTitle>
            <DialogContent>
                <Stack spacing={1.25}>
                    {changes.map((c) => (
                        <Box key={c.key} sx={{ ...cardSx(t), p: "12px 14px", display: "flex", gap: 1.25, alignItems: "flex-start" }}>
                            {/* la señal: ámbar, porque puede ser un error al escribir */}
                            <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: t.amber, mt: "7px", flex: "none" }} />
                            <Typography sx={{ fontSize: 15, overflowWrap: "anywhere" }}>{c.message}</Typography>
                        </Box>
                    ))}
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        Los bolívares de cada pedido salen de esta tasa. Si es un error al escribir, toca «Corregir».
                    </Typography>
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
                <Button variant="outlined" onClick={onClose} disabled={saving} sx={{ ...lineSx(t), ...tapSx }}>Corregir</Button>
                <Button variant="contained" disableElevation onClick={onConfirm} disabled={saving} sx={{ ...inkSx(t), ...tapSx }}>Sí, guardar</Button>
            </DialogActions>
        </Dialog>
    );
};
