// src/components/orders/RejectReasonPrompt.tsx
// panel-y-reportes-12 = negocio-5 (dueño, 14/12/2026): «¿Por qué no lo recibió?», la ventana que sale al pasar un pedido a
// «Rechazado» desde cualquier pantalla (la ventana de la orden, el ⋯ de la tarjeta, la vista simple). Responde una pregunta:
// ¿por qué el cliente no recibió el pedido en la puerta? Los 8 motivos como botones (diseno, regla 19), la nota (opcional;
// con «Otro», obligatoria), «Marcar rechazado» en tinta (apagado hasta elegir) y «Volver», que no cambia nada. A pantalla
// completa en el celular, con botones de 48 px. Pieza nueva dentro de pantallas de antes: va con el diseño nuevo.
import { FC, useEffect, useId, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { DOOR_OTHER, type DoorReason } from "../../common/doorReasons";
import { DoorReasonPicker } from "./DoorReasonPicker";
import { ClientPaidNotice } from "./ClientPaidNotice";
import { useRejectReasonPrompt } from "./rejectReason";

export const RejectReasonPrompt: FC = () => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const titleId = useId();
    const { open, suggested, suggestedNote, error, paid, resolve } = useRejectReasonPrompt();
    const [reason, setReason] = useState<DoorReason | "">("");
    const [note, setNote] = useState("");

    useEffect(() => {
        if (open) {
            setReason(suggested ?? "");
            setNote(suggestedNote ?? "");
        }
    }, [open, suggested, suggestedNote]);

    const finish = (value: { reason: DoorReason; note: string } | null) => {
        useRejectReasonPrompt.setState({ open: false, suggested: null, suggestedNote: null, error: null, paid: null, resolve: null });
        resolve?.(value);
    };

    const other = reason === DOOR_OTHER;
    const ready = reason !== "" && (!other || note.trim() !== "");

    return (
        <Dialog open={open} onClose={() => finish(null)} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby={titleId}
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            <DialogContent sx={{ pt: 2.5 }}>
                <Typography id={titleId} component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>¿Por qué no lo recibió?</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 2 }}>
                    Elige lo que pasó en la puerta. Se guarda en el historial del pedido y en «Pérdidas».
                    {suggested ? " Ya está marcado el motivo que pidió el Master: cámbialo si no es ese." : ""}
                </Typography>
                <ClientPaidNotice debt={paid} />
                <DoorReasonPicker label="Motivo" value={reason} onChange={setReason} />
                <TextField label={other ? "Escribe qué pasó" : "Nota (opcional)"} value={note} onChange={(e) => setNote(e.target.value)} fullWidth multiline
                    minRows={2} inputProps={{ maxLength: 255 }} sx={{ mt: 2 }} error={other && note.trim() === ""}
                    helperText={other ? "Con «Otro», escribe por qué no lo recibió." : " "} />
                {error && (
                    <Stack direction="row" spacing={0.75} alignItems="flex-start" role="alert" sx={{ mt: 1 }}>
                        <Box sx={{ pt: "6px" }}><Dot color={t.red} size={8} /></Box>
                        <Typography sx={{ fontSize: 14, color: t.red, overflowWrap: "anywhere" }}>{error}</Typography>
                    </Stack>
                )}
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <Button variant="outlined" onClick={() => finish(null)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>
                    Volver
                </Button>
                <Button variant="contained" disableElevation disabled={!ready} onClick={() => reason && finish({ reason, note: note.trim() })}
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, flex: { xs: 1, sm: "none" } }}>
                    Marcar rechazado
                </Button>
            </DialogActions>
        </Dialog>
    );
};
