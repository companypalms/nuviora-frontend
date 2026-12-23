import { FC, useCallback, useEffect, useState } from "react";
import { Box, Button, Chip, IconButton, Paper, Stack, Tooltip, Typography } from "@mui/material";
import ReceiptLongRounded from "@mui/icons-material/ReceiptLongRounded";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { fmtMoney } from "../../lib/money";
import { RefundDialog } from "./RefundDialog";
import { UndeliveredRefundDialog, VoidRefundDialog } from "./UndeliveredRefundDialog";
import { CloseDebtDialog } from "./CloseDebtDialog";
import { PAID_STATE, bolivares, dollars, isUndelivered, paidLineText, type UndeliveredInfo } from "./undeliveredRefund";
import { REFUND_METHODS } from "../../common/refunds";

type Refund = {
    id: number;
    amount_usd: number;
    method: string | null;
    refunded_at: string;
    notes: string | null;
    reason_label?: string | null; // .249: el motivo (null en los de antes)
    has_receipt: boolean;
    // 23/12/2026: el dinero de un pedido pagado que no se entregó
    undelivered?: boolean;
    amount_bs?: number | null;
    voided_at?: string | null;
    void_reason?: string | null;
    voided_by?: string | null;
    user_name: string | null;
};

type Props = {
    order: { id: number; name: string; status?: { description?: string }; refunded_usd?: number | string; payments?: unknown };
    canRegister: boolean;
    onChange: () => void;
};

/**
 * Reembolsos de la orden (devoluciones, tarea 3b). Desde el 23/12/2026, también en un «Cancelado» o «Rechazado» que el cliente pagó: qué
 * pagó y si llegó, «Devolver el dinero» (Admin y Gerente) y «Anular» (Admin). La vendedora lo ve; a la agencia no le llega.
 */
export const OrderRefundsCard: FC<Props> = ({ order, canRegister, onChange }) => {
    const [refunds, setRefunds] = useState<Refund[]>([]);
    const [refunded, setRefunded] = useState(0);
    const [refundable, setRefundable] = useState(0);
    const [methods, setMethods] = useState<string[]>(REFUND_METHODS);
    const [open, setOpen] = useState(false);
    const [undelivered, setUndelivered] = useState<UndeliveredInfo | null>(null);
    const [voiding, setVoiding] = useState<Refund | null>(null);
    const [closing, setClosing] = useState(false); // «No hay más que devolver»
    const [undoing, setUndoing] = useState(false);
    const status = order.status?.description;

    const load = useCallback(async () => {
        const { ok, response } = await request(`/orders/${order.id}/refunds`, 'GET');
        if (!ok) return;
        const json = await response.json();
        setRefunds(json.data.refunds ?? []);
        setRefunded(Number(json.data.refunded_usd ?? 0));
        setRefundable(Number(json.data.refundable_usd ?? 0));
        setUndelivered(json.data.undelivered ?? null);
        if (json.data.methods?.length) setMethods(json.data.methods);
    }, [order.id]);

    // y cuando cambia de estado, de pagos o de devuelto con la ventana abierta
    useEffect(() => { load(); }, [load, status, order.refunded_usd, order.payments]);

    const download = async (r: Refund) => {
        const { ok, response } = await request(`/orders/${order.id}/refunds/${r.id}/receipt`, 'GET');
        if (!ok) {
            toast.error('No se pudo abrir el comprobante');
            return;
        }
        const url = URL.createObjectURL(await response.blob());
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    };

    const delivered = status === 'Entregado';
    const closed = isUndelivered(status) && undelivered?.paid ? undelivered : null;
    if (refunds.length === 0 && !closed && !(canRegister && delivered)) return null;
    const saved = () => { load(); onChange(); };
    const undoClose = async () => {
        setUndoing(true);
        try {
            const { ok, response } = await request(`/orders/${order.id}/refund-debt/close`, 'DELETE');
            const json = await response.json().catch(() => null);
            if (ok) toast.success(json?.message ?? 'Deshecho');
            else toast.error(json?.message ?? 'No se pudo deshacer');
            saved();
        } catch {
            toast.error('Error de conexión');
        } finally {
            setUndoing(false);
        }
    };

    return (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 4, bgcolor: 'background.paper', mb: 3, boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }} spacing={1}>
                <Box>
                    <Typography variant="h6" fontWeight="bold">Devoluciones</Typography>
                    <Typography variant="caption" color="text.secondary">
                        {closed || refunds.some((r) => r.undelivered) ? 'El dinero que se le devuelve al cliente.' : 'Reembolsos al cliente. El producto se queda con él.'}
                    </Typography>
                </Box>
                {refunded > 0 && <Chip color="warning" label={closed ? `Se le devolvió ${dollars(refunded)}` : `Reembolsado ${fmtMoney(refunded, 'USD')}`} sx={{ fontWeight: 'bold' }} />}
            </Stack>

            {closed && (
                <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" fontWeight="bold">El cliente pagó y el pedido no se entregó</Typography>
                    {closed.lines.map((line, i) => (
                        <Typography key={i} variant="body2" color="text.secondary">{paidLineText(line)} · {PAID_STATE[line.state].text}</Typography>
                    ))}
                    {closed.remaining_usd > 0 && !closed.closed && closed.sale !== 'charged' && <Typography variant="body2" sx={{ mt: 0.5 }}>Queda por devolver: <b>{dollars(closed.remaining_usd)}</b></Typography>}
                    {closed.closed
                        ? <Typography variant="body2" sx={{ mt: 0.5 }}><b>No hay más que devolver.</b> {closed.closed.reason}</Typography>
                        : closed.blocked && <Typography variant="body2" sx={{ mt: 0.5 }}>{closed.blocked}</Typography>}
                    {!closed.can_open && !closed.closed && closed.remaining_usd > 0 && <Typography variant="caption" color="text.secondary">La anota el Admin o el Gerente.</Typography>}
                </Box>
            )}

            {refunds.length === 0 ? (
                <Typography variant="body2" color="text.secondary">{closed ? 'Todavía no se le ha devuelto nada.' : 'Sin reembolsos.'}</Typography>
            ) : (
                <Stack spacing={1}>
                    {refunds.map((r) => (
                        <Stack key={r.id} direction="row" spacing={1} alignItems="center" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography variant="body2" fontWeight="bold" sx={r.voided_at ? { textDecoration: 'line-through', color: 'text.secondary' } : undefined}>
                                    {r.undelivered ? dollars(r.amount_usd) : fmtMoney(r.amount_usd, 'USD')}{r.amount_bs ? ` (${bolivares(r.amount_bs)})` : ''}{r.method ? ` · ${r.method}` : ''}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" display="block">
                                    {r.refunded_at}{r.user_name ? ` · registró ${r.user_name}` : ''}
                                </Typography>
                                {r.reason_label && <Typography variant="caption" display="block" fontWeight="bold">Motivo: {r.reason_label}</Typography>}
                                {r.voided_at && <Typography variant="caption" display="block">Anulada{r.voided_by ? ` por ${r.voided_by}` : ''}: {r.void_reason}</Typography>}
                                {r.notes && <Typography variant="caption" display="block">{r.notes}</Typography>}
                            </Box>
                            {r.has_receipt && (
                                <Tooltip title="Ver comprobante">
                                    <IconButton size="small" onClick={() => download(r)}><ReceiptLongRounded fontSize="small" /></IconButton>
                                </Tooltip>
                            )}
                            {r.undelivered && !r.voided_at && undelivered?.can_void && (
                                <Button size="small" color="inherit" onClick={() => setVoiding(r)} sx={{ minHeight: { xs: 48, sm: 40 }, textTransform: 'none' }}>Anular</Button>
                            )}
                        </Stack>
                    ))}
                </Stack>
            )}

            {canRegister && delivered && refundable > 0 && (
                <Button variant="outlined" color="warning" size="small" sx={{ mt: 2 }} onClick={() => setOpen(true)}>
                    Registrar devolución
                </Button>
            )}

            {closed?.can_open && (
                <Button variant="outlined" color="warning" sx={{ mt: 2, minHeight: { xs: 48, sm: 40 }, textTransform: 'none' }} onClick={() => setOpen(true)}>
                    Devolver el dinero
                </Button>
            )}

            {closed?.can_close && (
                <Button color="inherit" sx={{ mt: 2, ml: closed.can_open ? 1 : 0, minHeight: { xs: 48, sm: 40 }, textTransform: 'none' }} onClick={() => setClosing(true)}>
                    No hay más que devolver
                </Button>
            )}
            {closed?.can_undo_close && (
                <Button color="inherit" disabled={undoing} sx={{ mt: 2, minHeight: { xs: 48, sm: 40 }, textTransform: 'none' }} onClick={undoClose}>
                    Deshacer «No hay más que devolver»
                </Button>
            )}

            <CloseDebtDialog open={closing} debt={closed?.debt ?? null} orderId={order.id} onClose={() => setClosing(false)} onDone={saved} />
            <UndeliveredRefundDialog open={open && !delivered} onClose={() => setOpen(false)} order={order} onSaved={saved} />
            <VoidRefundDialog refund={voiding} orderId={order.id} onClose={() => setVoiding(null)} onDone={saved} />
            <RefundDialog
                open={open && delivered}
                onClose={() => setOpen(false)}
                orderId={order.id}
                orderName={order.name}
                refundable={refundable}
                methods={methods}
                onSaved={saved}
            />
        </Paper>
    );
};
