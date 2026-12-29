import React, { useState, useEffect, useRef } from "react";
import {
    Box,
    Typography,
    Grid,
    TextField,
    MenuItem,
    IconButton,
    Paper,
    InputAdornment,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DeleteRounded from "@mui/icons-material/DeleteRounded";
import LockRounded from "@mui/icons-material/LockRounded";
import { CardMedia } from "@mui/material";

import { ButtonCustom, SelectCustom } from "../../components/custom";
import { useUserStore } from "../../store/user/UserStore";
import { request } from "../../common/request";
import { receiptUrl, orderPaymentReceiptUrl } from "../../common/receipts";
import { toast } from "react-toastify";
import { IResponse } from "../../interfaces/response-type";
import { green, red, blue, grey } from "@mui/material/colors";
import { adminOnlyDeleteText, approvable, notifyReceiptChecksChanged, receiptChecksKey, STATUS_META, useCanApprove, useReceiptChecks } from "../../components/orders/receipt-checks/receiptChecks";
import { ReceiptChecksPanel } from "../../components/orders/receipt-checks/ReceiptCheckViews";
import { canSavePayments, savePaymentsError } from "../../components/orders/payment_method/paymentRules";
import { badForCourier, COURIER_PAY_NOTE, methodOptions } from "../../components/orders/payment_method/courierMethods";
import { LOSES_PREPAID_ASK, losesPrepaid } from "../../components/orders/payment_method/prepaidToCash";
import { isEuros } from "../../lib/money";
import { PayerPhoneLine } from "../../components/orders/PayerPhoneLine";
import { payerPhoneOf } from "../../lib/payerPhone";

export type PaymentMethodType =
    | "DOLARES_EFECTIVO"
    | "BOLIVARES_EFECTIVO"
    | "EUROS_EFECTIVO"
    | "PAGOMOVIL"
    | "TRANSFERENCIA_BANCARIA_BOLIVARES"
    | "ZINLI"
    | "ZELLE"
    | "BINANCE"
    | "PAYPAL";

export interface PaymentMethod {
    method: PaymentMethodType;
    amount: number;
}

interface OrderPaymentSectionProps {
    order: any;
    onPaymentsChange?: (payments: PaymentMethod[]) => void;
    onUpdate?: () => void;
}

const PAYMENT_OPTIONS = [
    { value: "DOLARES_EFECTIVO", label: "Dólares" },
    { value: "BOLIVARES_EFECTIVO", label: "Bolívares (Efec)" },
    { value: "PAGOMOVIL", label: "Pago Móvil" },
    { value: "TRANSFERENCIA_BANCARIA_BOLIVARES", label: "Transf. Bs" },
    { value: "ZELLE", label: "Zelle" },
    { value: "BINANCE", label: "Binance" },
    { value: "PAYPAL", label: "PayPal" },
    { value: "EUROS_EFECTIVO", label: "Euros" },
    { value: "ZINLI", label: "Zinli" },
];

export const LiteOrderPaymentSection: React.FC<OrderPaymentSectionProps> = ({ order, onPaymentsChange, onUpdate }) => {
    const user = useUserStore((state) => state.user);
    const isAdmin = user.role?.description === 'Admin'; // .234: el candado de lo que solo borra el Admin
    // Revisión en pantalla (16/12/2026): una orden entregada solo la cambia el Admin (como el servidor y la ventana completa)
    const canEdit = order.status?.description !== 'Entregado' || isAdmin;
    // Efectivo sin validar (paso 1, pregunta 2 del dueño, 17/12/2026): los pagos solo los guardan los roles que deja el
    // servidor (Admin, Gerente, Master y Vendedor), como ya pasaba en la ventana completa con la Agencia. Los comprobantes
    // los sigue subiendo todo el que puede cambiar la orden (canEdit): la agencia tiene que subir la foto del cobro.
    const canEditPayments = canEdit && canSavePayments(user.role?.description);
    const canApprove = useCanApprove(); // revisión de la .234: el texto del candado
    const [rows, setRows] = useState<{ method: string, amount: string }[]>([]);
    const [uploading, setUploading] = useState(false);
    // .266 (revisión en pantalla): «Guardar Pagos» espera al «Cambiar estado» del mismo pedido (el candado del servidor, hasta
    // 20 segundos). Mientras espera, el botón dice «Guardando…» y se apaga: así se ve que el toque hizo algo y no se manda dos veces
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);

    // Load initial payments
    useEffect(() => {
        if (order.payments && order.payments.length > 0) {
            setRows(order.payments.map((p: any) => ({
                method: p.method,
                amount: String(p.amount)
            })));
        } else {
            setRows([{ method: "", amount: "" }]);
        }
    }, [order.payments]);

    const handleRowChange = (index: number, field: "method" | "amount", value: string) => {
        const newRows = [...rows];
        // @ts-ignore
        newRows[index][field] = value;
        setRows(newRows);
        propagateChanges(newRows);
    };

    const handleAddRow = () => {
        setRows([...rows, { method: "", amount: "" }]);
    };

    const handleRemoveRow = (index: number) => {
        const newRows = rows.filter((_, i) => i !== index);
        if (newRows.length === 0) newRows.push({ method: "", amount: "" });
        setRows(newRows);
        propagateChanges(newRows);
    };

    const propagateChanges = (currentRows: any[]) => {
        const serialized = currentRows
            .filter(r => r.method && r.amount && !isNaN(Number(r.amount)))
            .map(r => ({ method: r.method, amount: Number(r.amount) }));
        if (onPaymentsChange) onPaymentsChange(serialized);
    };

    const handleSave = async () => {
        // ... (existing handleSave logic remains same)
        const payments = rows
            .filter(r => r.method && r.amount)
            .map(r => {
                const isVes = ["BOLIVARES_EFECTIVO", "PAGOMOVIL", "TRANSFERENCIA_BANCARIA_BOLIVARES"].includes(r.method);
                return {
                    method: r.method,
                    amount: r.amount,
                    rate: isVes ? (Number(order.binance_rate) || 0) : undefined
                };
            });

        if (payments.length === 0 || savingRef.current) return;
        if (losesPrepaid(order, payments) && !window.confirm(LOSES_PREPAID_ASK)) return;

        savingRef.current = true;
        setSaving(true);
        try {
            const body = new URLSearchParams();
            payments.forEach((payment, index) => {
                body.append(`payments[${index}][method]`, payment.method);
                body.append(`payments[${index}][amount]`, payment.amount.toString());
                if (payment.rate) {
                    body.append(`payments[${index}][rate]`, payment.rate.toString());
                }
            });

            const { status, response } = await request(`/orders/${order.id}/payment`, "PUT", body);
            if (status === 200) {
                const data = await response.json().catch(() => null);
                toast.success(data?.message || "Pagos guardados"); // también si el pedido dejó de estar «Ya pagó»
                if (onUpdate) onUpdate();
                notifyReceiptChecksChanged(); // efectivo sin validar (paso 1): la revisión se pone al día con los pagos nuevos
            } else {
                // .266: el mensaje del servidor (por ejemplo, «La orden se está actualizando. Intenta de nuevo en unos segundos.»)
                const data = await response.json().catch(() => null);
                toast.error(savePaymentsError(status, data)); // efectivo sin validar (paso 1): nunca un texto de Laravel en inglés
            }
        } catch (e) {
            console.error(e);
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    const handleDeleteReceipt = async (receiptId: number | undefined) => {
        if (!receiptId) return;
        if (!window.confirm("¿Eliminar este comprobante?")) return;

        try {
            const { status, response } = await request(`/orders/${order.id}/payment-receipt/${receiptId}`, "DELETE");
            if (status === 200) {
                const data = await response.json().catch(() => null);
                toast.success(data?.message || "Comprobante eliminado"); // también si la encomienda dejó de estar «Ya pagó»
                if (onUpdate) onUpdate();
            } else {
                // .234: el motivo que da el servidor (por ejemplo, «solo el Admin lo puede borrar»)
                const data = await response.json().catch(() => null);
                toast.error(data?.message ?? "Error al eliminar");
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleReceiptUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = event.target.files;
        if (!files || files.length === 0) return;
        setUploading(true);
        try {
            const formData = new FormData();
            for (let i = 0; i < files.length; i++) {
                formData.append('payment_receipts[]', files[i]);
            }
            const { status, response } = await request(`/orders/${order.id}/payment-receipt`, "POST", formData, true);
            const data = await response.json().catch(() => null);
            if (status === 200) {
                // .234: si la misma foto ya estaba en la orden, el mensaje lo dice (no se subió otra vez)
                (data?.repeated > 0 ? toast.info : toast.success)(data?.message ?? 'Comprobante(s) subido(s)');
                if (onUpdate) onUpdate();
            } else {
                toast.error(data?.message ?? 'Error al subir');
            }
        } finally {
            setUploading(false);
            event.target.value = '';
        }
    };

    const getReceiptsList = () => {
        let list: { id?: number, url: string }[] = [];

        if (Array.isArray(order.receipts_gallery) && order.receipts_gallery.length > 0) {
            list = order.receipts_gallery.map((r: any) => ({ id: r.id, url: receiptUrl(r) }));
        } else if (Array.isArray(order.payment_receipts) && order.payment_receipts.length > 0) {
            list = order.payment_receipts.map((r: any) => ({ id: r.id, url: receiptUrl(r) }));
        } else if (order.payment_receipt) {
            list = [{ url: orderPaymentReceiptUrl(order) }];
        }
        return list;
    };

    const receipts = getReceiptsList();
    // Revisión de cada comprobante con IA (Fran, 2026-10-03); efectivo sin validar (paso 1): también se pone al día con los pagos
    const receiptChecks = useReceiptChecks(order.id, receiptChecksKey(receipts.map((r) => r.id), order.payments, order.agency_id), receipts.length > 0 && order.receipt_checks_mode !== "off");
    const borderFor = (id?: number) => {
        const c = receiptChecks.byReceipt(id);
        if (!c) return '1px solid #ddd';
        // Efectivo sin validar (paso 1): en un pedido solo en efectivo la revisión solo informa: la marca va en gris
        if (c.wrong_currency) return `3px solid ${red[700]}`; // la foto es de otra moneda (28/12/2026)
        if (receiptChecks.cashOnly) return `3px solid ${grey[400]}`;
        const color = c.approved ? 'success' : STATUS_META[c.status].color;
        const hex = { success: green[700], warning: '#ed6c02', error: red[700], info: blue[600] }[color as string];
        return hex ? `3px solid ${hex}` : '1px solid #ddd';
    };

    const totalPaid = rows.reduce((acc, row) => acc + (Number(row.amount) || 0), 0);
    const totalOrder = Number(order.current_total_price) || 0;
    const remaining = totalOrder - totalPaid;

    return (
        <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: '1px solid #eee', fontFamily: 'inherit' }}>
            {/* Header Clean */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="subtitle1" fontWeight="bold">Pagos y Comprobantes</Typography>
                <Box>
                    {remaining > 0.01 ? (
                        <Typography variant="body2" color="text.secondary">
                            Pendiente: <Box component="span" fontWeight="bold" color="error.main">${remaining.toFixed(2)}</Box>
                        </Typography>
                    ) : (
                        <Typography variant="body2" color="success.main" fontWeight="bold">
                            ✔ Los pagos anotados cubren el total {remaining < -0.01 && `(Vuelto: $${Math.abs(remaining).toFixed(2)})`}
                        </Typography>
                    )}
                </Box>
            </Box>

            {/* 2A: el teléfono desde donde pagó (solo llega a la vendedora, su líder, Admin, Gerente y Master) */}
            {payerPhoneOf(order.payments) && (
                <Box sx={{ mb: 1.5 }}>
                    <PayerPhoneLine phone={payerPhoneOf(order.payments)} />
                </Box>
            )}

            {!!order.courier_shipment && canEditPayments && (
                <Typography variant="body2" color={badForCourier(rows) ? "error.main" : "text.secondary"} sx={{ mb: 1 }}>{COURIER_PAY_NOTE}</Typography>
            )}

            {/* List of Payments - Minimalist Table-like rows */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {rows.map((row, index) => {
                    const isVes = ["BOLIVARES_EFECTIVO", "PAGOMOVIL", "TRANSFERENCIA_BANCARIA_BOLIVARES"].includes(row.method);
                    const rate = Number(order.binance_rate) || 0;
                    const amountBs = (Number(row.amount) * rate);

                    return (
                        <Box key={index}>
                            <Grid container spacing={1} alignItems="center">
                                <Grid size={{ xs: 7 }}>
                                    <SelectCustom
                                        fullWidth
                                        size="small"
                                        disabled={!canEditPayments}
                                        value={row.method}
                                        onChange={(e) => handleRowChange(index, "method", e.target.value as string)}
                                        displayEmpty
                                        variant="standard"
                                        sx={{ '& .MuiSelect-select': { py: 0.5, fontSize: '0.9rem' } }}
                                    >
                                        <MenuItem value="" disabled>Método...</MenuItem>
                                        {methodOptions(PAYMENT_OPTIONS, !!order.courier_shipment, row.method).map(opt => (
                                            <MenuItem key={opt.value} value={opt.value} disabled={opt.disabled}>{opt.label}</MenuItem>
                                        ))}
                                    </SelectCustom>
                                </Grid>
                                <Grid size={{ xs: 4 }}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        placeholder="0.00"
                                        disabled={!canEditPayments}
                                        value={row.amount}
                                        onChange={(e) => handleRowChange(index, "amount", e.target.value)}
                                        type="number"
                                        variant="standard"
                                        InputProps={{
                                            startAdornment: <InputAdornment position="start"><Typography variant="caption">{isEuros(row.method) ? "€" : "$"}</Typography></InputAdornment>,
                                            sx: { fontSize: '0.9rem' }
                                        }}
                                    />
                                </Grid>
                                <Grid size={{ xs: 1 }}>
                                    {canEditPayments && (
                                        <IconButton size="small" onClick={() => handleRemoveRow(index)} sx={{ p: 0.5, color: 'text.disabled' }}>
                                            <DeleteOutlineIcon fontSize="small" />
                                        </IconButton>
                                    )}
                                </Grid>
                            </Grid>
                            {isVes && rate > 0 && !isNaN(amountBs) && amountBs > 0 && (
                                <Typography variant="caption" sx={{ display: 'block', mt: 0.5, ml: 1, color: 'info.main', fontWeight: 'bold' }}>
                                    = Bs {amountBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Tasa: {rate})
                                </Typography>
                            )}
                        </Box>
                    );
                })}
            </Box>

            {/* Action Buttons Row */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
                {receipts.length > 0 && (
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        {receipts.map((r, i) => (
                            <Box key={i} sx={{ position: 'relative', width: 60, height: 60 }}>
                                <CardMedia
                                    component="img"
                                    image={r.url}
                                    alt={`Comprobante ${i + 1}`}
                                    sx={{ width: 60, height: 60, borderRadius: 2, cursor: 'pointer', border: borderFor(r.id), boxSizing: 'border-box' }}
                                    onClick={() => window.open(r.url, '_blank')}
                                />
                                {/* .234 (datos-3): un «No cuadra» o una copia de otro pago solo lo borra el Admin; los demás ven un candado */}
                                {!canEdit ? null : !isAdmin && receiptChecks.byReceipt(r.id)?.admin_only_delete ? (
                                    <IconButton
                                        size="small"
                                        aria-label="Solo el Admin puede borrar este comprobante"
                                        onClick={() => { const c = receiptChecks.byReceipt(r.id); toast.info(adminOnlyDeleteText(c, !receiptChecks.cashOnly && !!c && approvable(c) && canApprove(c), receiptChecks.cashOnly)); }}
                                        sx={{ position: 'absolute', top: -5, right: -5, bgcolor: 'rgba(255,255,255,0.9)', p: 0.2, boxShadow: 1, '&:hover': { bgcolor: 'white' } }}
                                    >
                                        <LockRounded sx={{ fontSize: 14 }} />
                                    </IconButton>
                                ) : (
                                    <IconButton
                                        size="small"
                                        onClick={() => handleDeleteReceipt(r.id)}
                                        sx={{
                                            position: 'absolute', top: -5, right: -5,
                                            bgcolor: 'rgba(255,255,255,0.9)', p: 0.2,
                                            color: red[500], boxShadow: 1,
                                            '&:hover': { bgcolor: 'white' }
                                        }}
                                    >
                                        <DeleteRounded sx={{ fontSize: 14 }} />
                                    </IconButton>
                                )}
                            </Box>
                        ))}
                    </Box>
                )}

                <ReceiptChecksPanel
                    orderId={order.id}
                    receiptIds={receipts.map((r) => r.id)}
                    checks={receiptChecks.checks}
                    block={receiptChecks.block}
                    mode={receiptChecks.mode}
                    cashOnly={receiptChecks.cashOnly}
                    onChanged={() => { receiptChecks.reload(); onUpdate?.(); }}
                />

                {!canEdit ? (
                    <Typography variant="caption" color="text.secondary">
                        Orden entregada: los pagos ya no se cambian. Si hay un error, avísale al Admin.
                    </Typography>
                ) : (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                    {canEditPayments ? (
                    <Typography
                        variant="caption"
                        color="primary"
                        sx={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 'bold' }}
                        onClick={handleAddRow}
                    >
                        <AddCircleOutlineIcon fontSize="inherit" /> Agregar Otro
                    </Typography>
                    ) : (
                    // Efectivo sin validar (paso 1, pregunta 2): la Agencia ya no guarda pagos; sí sube la foto del cobro (a la derecha)
                    <Typography variant="caption" color="text.secondary" sx={{ flex: 1, minWidth: 0 }}>
                        Los pagos los corrige la vendedora. Si el cliente pagó distinto, reporta la novedad «Cambió método de pago».
                    </Typography>
                    )}

                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <input
                            accept="image/*"
                            style={{ display: 'none' }}
                            id="lite-receipt-upload"
                            type="file"
                            multiple
                            onChange={handleReceiptUpload}
                        />
                        <label htmlFor="lite-receipt-upload">
                            <IconButton component="span" size="small" disabled={uploading} color={receipts.length > 0 ? "success" : "default"}>
                                <CloudUploadIcon fontSize="small" />
                            </IconButton>
                        </label>

                        {canEditPayments && (
                        <ButtonCustom
                            onClick={handleSave}
                            disabled={saving}
                            aria-busy={saving}
                            size="small"
                            sx={{ borderRadius: 4, px: 3, minHeight: 30 }}
                        >
                            {saving ? "Guardando…" : "Guardar Pagos"}
                        </ButtonCustom>
                        )}
                    </Box>
                </Box>
                )}
            </Box>
        </Paper>
    );
};
