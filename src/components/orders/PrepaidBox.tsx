// src/components/orders/PrepaidBox.tsx
// .168 (dueño, 2026-11-21): el pedido que pagó por adelantado en el formulario de la tienda (pago móvil con la foto del
// comprobante). Arriba de todo, para que nadie le cobre otra vez al entregar, y cómo va su pago: lo que hizo el sistema
// (validarlo y avisarle por WhatsApp) y lo que le toca a la vendedora.
// .173: también la encomienda que cobró la vendedora (queda "Ya pagó" sola al registrar el pago completo).
// .223 (dueño, 14/12: "si la tasa de la tienda se aleja >5 % de Binance → «Revisar pago», sin confirmación automática"):
// "rate" (lo revisa administración en «Por aprobar») y "rate_manual" (con la revisión automática apagada).
// .234 (dueño, 14/12/2026: «Que no se entregue sin mi aprobación»; 15/12/2026: «Solo yo… soy el único que tiene ese
// poder»): con la tasa rara no se puede marcar «Entregado» hasta que el Admin apruebe el pago: el Admin tiene aquí «Aprobar el
// pago» (botón en tinta); los demás leen que lo aprueba el Admin. Ya entregado: «delivered» («no hace falta escribirle»).
// .286 (dueño, 23/12/2026, «Sí, apruebo la ficha»): sin mercancía no se le promete el envío. "no_stock" (el sistema le escribe solo
// cuando llegue), "no_stock_sent" (ya se le dijo que preparábamos su envío) y "no_stock_seller" (le escribe la vendedora).
// 28/12/2026 (dueño: «si ya pago debe aparecer en comprobante de pago de una vez en la orden, sino no ha pagado nada»): sin comprobante,
// el recuadro es ámbar y dice «FALTA EL COMPROBANTE» en vez de «NO COBRAR». Solo avisa.
// 23/12/2026 (devolver lo pagado): en un «Cancelado» o «Rechazado» no dice «NO COBRAR» ni promete avisarle: dice que pagó y que no se
// entregó y, si ya se le devolvió, cuánto. El estado manda aunque el recuadro sea el de antes de cancelarlo.
import React, { useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { useUserStore } from "../../store/user/UserStore";
import { inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { dollars, isUndelivered } from "./undeliveredRefund";
import { notifyReceiptChecksChanged } from "./receipt-checks/receiptChecks";

export interface PrepaidInfo {
    /** null en la encomienda con los pagos anotados completos que todavía no tiene comprobante (no está «Ya pagó») */
    at: string | null;
    /** 28/12/2026: dice que está pagado y no hay ningún comprobante */
    receipt_missing?: boolean;
    state: "validating" | "validated" | "confirmed" | "seller" | "review" | "rate" | "rate_manual" | "delivered" | "no_stock" | "no_stock_sent" | "no_stock_seller" | string;
    confirm_sent_at?: string | null;
    /** .173: "form" = el pago móvil del formulario; "seller" = el pago que registró la vendedora en una encomienda */
    source?: "form" | "seller" | string;
    /** 23/12/2026: lo que ya se le devolvió de un pedido que no se entregó (a la agencia no le llega) */
    refunded_usd?: number;
    /** .182: no mandó su ubicación ni con el recordatorio automático (o el recordatorio no salió) */
    location_missing?: boolean;
    /** .234: el pago con la tasa rara que todavía no aprobó el Admin (las dos tasas y la frase) */
    rate_hold?: { rate: number | null; system_rate: number | null; gap_pct: number | null; text: string } | null;
}

const STATE_TEXT: Record<string, { text: string; warn?: boolean }> = {
    validating: { text: "Revisando el comprobante." },
    validated: { text: "Pago validado. En unos minutos le llega al cliente el WhatsApp de \"ya confirmamos tu pago\"." },
    confirmed: { text: "Pago validado y confirmado al cliente por WhatsApp." },
    seller: { text: "Escríbele al cliente que ya confirmamos su pago: no se le pudo avisar solo (revisa el historial del pedido).", warn: true },
    review: { text: "El comprobante tiene un problema: revísalo antes de confirmarle el pago al cliente.", warn: true },
    // .223; .234: ya no promete «le llega solo» (depende de los 3 días y de que no se haya entregado). Revisión de la .234
    // (15/12/2026): sin afirmar el «5 %», que no vale si el sistema no tenía la Binance del día (el detalle va en rate_hold.text)
    rate: { text: "Revisar pago: la tasa con que pagó el cliente no cuadra con la Binance del sistema (o no se pudo comparar). No le confirmes el pago: todavía no se puede marcar «Entregado» hasta que el Admin apruebe el pago.", warn: true },
    rate_manual: { text: "Revisar pago: la tasa con que pagó el cliente no cuadra con la Binance del sistema (o no se pudo comparar; cuántos Bs serían con la del sistema está en el historial). No le confirmes el pago: todavía no se puede marcar «Entregado» hasta que el Admin apruebe el pago.", warn: true },
    // .234: ya entregado y sin problema en el comprobante
    delivered: { text: "El pedido ya se entregó: no hace falta escribirle que ya confirmamos su pago." },
    // .286: pagado y sin stock
    no_stock: { text: "Pago validado, pero no hay stock. Al cliente todavía no le dijimos que preparamos su envío: escríbele y ofrécele esperar o devolverle el dinero. Si llega el stock, el sistema le avisa solo.", warn: true },
    no_stock_sent: { text: "Ya le confirmamos el pago y le dijimos que preparábamos su envío, pero ahora no hay stock: escríbele y ofrécele esperar o devolverle el dinero.", warn: true },
    no_stock_seller: { text: "Ya pagó, pero no hay stock. Revisa su pago y escríbele: ofrécele esperar o devolverle el dinero. Cuando llegue el stock, avísale tú: el sistema no le escribe solo.", warn: true },
    registered: { text: "La vendedora registró el pago completo de la encomienda." },
};

const missingText = (agency: boolean, courier: boolean, fromForm: boolean) => {
    if (agency) return courier ? "Todavía no la mandes: falta el comprobante del pago. Pídeselo a la vendedora." : "Falta el comprobante del pago: pregúntale a la vendedora antes de cobrar.";
    if (fromForm) return "El cliente pagó en el formulario, pero su comprobante ya no está en el pedido. Revísalo antes de cobrarle y vuelve a subirlo.";
    return "Los pagos anotados cubren el total, pero no hay ningún comprobante. Súbelo y queda «✅ Ya pagó». Si el cliente todavía no pagó, no la mandes.";
};

export const PrepaidBox: React.FC<{ prepaid: PrepaidInfo; orderId?: number; status?: string | null; courier?: boolean; onApproved?: (prepaid: PrepaidInfo) => void }> = ({ prepaid, orderId, status, courier = false, onApproved }) => {
    const t = useTokens();
    const role = useUserStore((s) => s.user.role?.description);
    const isAdmin = role === "Admin";
    const [open, setOpen] = useState(false);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const missing = !!prepaid.receipt_missing;
    const s = missing ? { text: missingText(role === "Agencia", courier, prepaid.source === "form"), warn: false } : STATE_TEXT[prepaid.state] ?? STATE_TEXT.validating;
    const held = !!prepaid.rate_hold && ["rate", "rate_manual"].includes(prepaid.state);

    const approve = async () => {
        if (!orderId) return;
        setBusy(true);
        try {
            const { status, response } = await request(`/orders/${orderId}/prepaid-rate/approve`, "POST", { note: note.trim() || null });
            const data = await response.json().catch(() => null);
            if (status === 200) {
                toast.success(data?.message ?? "Pago aprobado.");
                setOpen(false);
                setNote("");
                notifyReceiptChecksChanged();
                if (data?.prepaid) onApproved?.(data.prepaid);
            } else {
                toast.error(data?.message ?? "No se pudo aprobar");
            }
        } catch {
            toast.error("Error de conexión");
        } finally {
            setBusy(false);
        }
    };


    if (isUndelivered(status)) {
        const back = Number(prepaid.refunded_usd ?? 0);
        return (
            <Box role="status" sx={{ p: 2, borderRadius: 3, border: 1, borderColor: "divider" }}>
                <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.25 }}>
                    {back > 0 ? `El cliente pagó y se le devolvieron ${dollars(back)}` : "El cliente pagó por adelantado y el pedido no se entregó"}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>{back > 0 ? "El pedido no se entregó." : "No se le cobra ni se le lleva nada."}</Typography>
            </Box>
        );
    }

    return (
        <Box role="status" sx={{ p: 2, borderRadius: 3, border: 2, borderColor: missing ? "warning.main" : "success.main", bgcolor: (th) => alpha(missing ? th.palette.warning.main : th.palette.success.main, 0.08) }}>
            <Stack direction="row" alignItems="center" gap={1}>
                {missing ? <WarningAmberRounded sx={{ color: "warning.main" }} /> : <CheckCircleRounded sx={{ color: "success.main" }} />}
                <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.25 }}>
                    {missing ? "FALTA EL COMPROBANTE" : prepaid.source === "seller" ? "YA PAGÓ POR ADELANTADO: NO COBRAR" : "YA PAGÓ POR ADELANTADO (pago móvil): NO COBRAR"}
                </Typography>
            </Stack>
            <Typography variant="body2" sx={{ mt: 1, fontWeight: s.warn ? 700 : 400, color: s.warn ? "warning.dark" : "text.primary" }}>{s.text}</Typography>
            {held && (
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {prepaid.rate_hold!.text.charAt(0).toUpperCase() + prepaid.rate_hold!.text.slice(1)}
                    {!isAdmin && " Solo el Admin aprueba este pago."}
                </Typography>
            )}
            {held && isAdmin && orderId && (
                <Button variant="contained" disableElevation onClick={() => setOpen(true)} sx={{ ...inkSx(t), ...tapSx, mt: 1.25, textTransform: "none" }}>
                    Aprobar el pago
                </Button>
            )}
            {prepaid.location_missing && (
                <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 700, color: "warning.dark" }}>
                    📍 Falta la ubicación: no la mandó ni con el recordatorio automático. Pídesela por WhatsApp.
                </Typography>
            )}
            <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
                <DialogTitle>Aprobar el pago con la tasa de la tienda</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ mb: 2 }}>
                        Úsalo cuando revisaste que el pago está bien (por ejemplo, en el banco). Queda en el historial del pedido y ya se puede marcar «Entregado».
                    </Typography>
                    <TextField autoFocus fullWidth multiline minRows={2} label="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 300 }} />
                </DialogContent>
                <DialogActions>
                    <Button variant="outlined" onClick={() => setOpen(false)} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                    <Button variant="contained" disableElevation disabled={busy} onClick={approve} sx={{ ...inkSx(t), ...tapSx }}>Aprobar el pago</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};
