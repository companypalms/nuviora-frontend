// Pide el motivo cuando una orden se pasa a "Cancelado" desde cualquier pantalla (Kanban, ficha, vista simple):
// sendOrderStatus (common/orderStatus.ts) llama a askCancelReason antes de enviar el cambio. Se monta una sola vez, en App.
import { FC, useEffect, useState } from "react";
import { Alert, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { ButtonCustom } from "../custom";
import { CancelReasonField } from "./CancelReasonField";
import { ClientPaidNotice } from "./ClientPaidNotice";
import { CancelAnswer, isValidCancel, useCancelReasonPrompt } from "./cancelReason";

export const CancelReasonPrompt: FC = () => {
    const { open, door, error, paid, resolve } = useCancelReasonPrompt();
    const [reason, setReason] = useState("");
    const [category, setCategory] = useState("");

    useEffect(() => {
        if (open) {
            setReason("");
            setCategory("");
        }
    }, [open, door]);

    const finish = (value: CancelAnswer | null) => {
        useCancelReasonPrompt.setState({ open: false, door: false, error: null, paid: null, resolve: null });
        resolve?.(value);
    };

    return (
        <Dialog open={open} onClose={() => finish(null)} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                Cancelar orden
                <IconButton onClick={() => finish(null)}>
                    <CloseRoundedIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent>
                <ClientPaidNotice debt={paid} />
                {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
                <CancelReasonField value={reason} onChange={setReason} category={category} onCategory={setCategory} door={door} />
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
                <ButtonCustom variant="outlined" onClick={() => finish(null)}>
                    Volver
                </ButtonCustom>
                <ButtonCustom variant="contained" color="error" disabled={!isValidCancel(reason, category, door)} onClick={() => finish({ reason: reason.trim(), category })}>
                    Confirmar cancelación
                </ButtonCustom>
            </DialogActions>
        </Dialog>
    );
};
