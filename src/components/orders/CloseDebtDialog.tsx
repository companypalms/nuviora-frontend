// src/components/orders/CloseDebtDialog.tsx
// La pregunta: «¿Por qué no hay más que devolver?» (dueño, 23/12/2026, devolver lo pagado, versión 2). Para lo que no lleva devolución: el
// comprobante era falso, ya se le había devuelto… La cierran el Admin y el Gerente con su motivo; la deshace el Admin. No toca la caja.
import { FC, useEffect, useId, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { CLOSE_REASONS, dollars, type RefundDebt } from "./undeliveredRefund";

type Props = { open: boolean; debt: RefundDebt | null; orderId: number; onClose: () => void; onDone: () => void };

export const CloseDebtDialog: FC<Props> = ({ open, debt, orderId, onClose, onDone }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const titleId = useId();
    const [choice, setChoice] = useState("");
    const [note, setNote] = useState("");
    const [problem, setProblem] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    useEffect(() => { if (open) { setChoice(""); setNote(""); setProblem(null); } }, [open]);

    const send = async () => {
        const reason = [choice, note.trim()].filter(Boolean).join(". ");
        if (reason.length < 5) {
            setProblem("Elige un motivo o escríbelo (mínimo 5 letras).");
            return;
        }
        setBusy(true);
        setProblem(null);
        try {
            const { ok, response } = await request(`/orders/${orderId}/refund-debt/close`, "POST", { reason });
            const data = await response.json().catch(() => null);
            if (!ok) {
                setProblem(data?.message ?? "No se pudo guardar.");
                return;
            }
            toast.success(data?.message ?? "Listo: ya no sale por devolver.");
            onDone();
            onClose();
        } catch {
            setProblem("No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open={open} onClose={busy ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="xs" aria-labelledby={titleId}
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            <DialogContent sx={{ pt: 2.5 }}>
                <Typography id={titleId} component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>¿Por qué no hay más que devolver?</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 2 }}>
                    {debt ? `Quedan ${dollars(debt.usd)} ${debt.kind === "owed" ? "por devolver" : "por comprobar"}. ` : ""}Al cerrarlo ya no sale en «Tu día» y la caja no cambia. El pedido no se puede reabrir mientras esté así.
                </Typography>
                <Stack gap={1} role="group" aria-label="Motivo">
                    {CLOSE_REASONS.map((r) => (
                        <Button key={r} variant={choice === r ? "contained" : "outlined"} disableElevation disabled={busy} aria-pressed={choice === r} onClick={() => { setChoice(choice === r ? "" : r); setProblem(null); }}
                            sx={{ ...(choice === r ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", justifyContent: "flex-start" }}>{r}</Button>
                    ))}
                </Stack>
                <TextField fullWidth multiline minRows={2} label={choice ? "Nota (opcional)" : "Otro motivo"} value={note} onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 400 }} disabled={busy} sx={{ mt: 2 }} />
                {problem && <Typography role="alert" sx={{ fontSize: 14, color: t.red, mt: 1.5 }}>{problem}</Typography>}
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1 }}>
                <Button variant="outlined" onClick={onClose} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>Volver</Button>
                <Button variant="contained" disableElevation onClick={send} disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>{busy ? "Guardando…" : "Cerrar sin devolver"}</Button>
            </DialogActions>
        </Dialog>
    );
};
