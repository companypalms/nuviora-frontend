// src/components/orders/receipt-checks/ReceiptCheckViews.tsx
// Lo que se ve de la revisión con IA: una marca sobre cada comprobante y, debajo, el detalle con el motivo
// (Fran, 2026-10-03). La agencia también lo ve, para pedir otra foto si no se lee.
// .234 (dueño, 14/12/2026 y 15/12/2026): un «Revisando» de más de 5 minutos tiene «Aprobar» y «Revisar otra vez»; el
// pago con la tasa rara y el que fue a otra cuenta solo los aprueba el Admin (los demás leen por qué); el aviso de que no se
// puede entregar sale también con la revisión apagada (la tasa rara frena en cualquier modo). Arreglos chicos en una pantalla
// de antes: conservan su estilo. «Aprobar el comprobante» se comparte con «Por aprobar» › «Comprobantes».
// Efectivo sin validar, paso 1 (dueño, 17/12/2026; secciones/dinero › regla 106): en un pedido solo en dólares y/o bolívares
// en efectivo (lo dice el servidor), una línea gris arriba y cada revisión en gris, sin «Aprobar»: lo que vio la IA queda
// solo como información. El freno de la tasa rara sigue en rojo. También un arreglo chico: conserva el estilo.
// Dueño, 28/12/2026: en esos pedidos, la foto que es claramente de otra moneda (wrong_currency) sí va en rojo y con «Aprobar».
import React, { useState } from "react";
import {
    Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography,
} from "@mui/material";
import { CheckCircleRounded, ErrorRounded, HelpRounded, RefreshRounded, VisibilityOffRounded, WarningRounded } from "@mui/icons-material";
import moment from "moment";
import { toast } from "react-toastify";
import { request } from "../../../common/request";
import { ownMessage } from "../../../common/loadError";
import { useUserStore } from "../../../store/user/UserStore";
import { approvable, ReceiptCheckStatus, ReceiptCheckView, statusMeta, useCanApprove } from "./receiptChecks";

const ICON: Record<ReceiptCheckStatus, React.ReactElement> = {
    pending: <CircularProgress size={14} color="inherit" />,
    ok: <CheckCircleRounded fontSize="small" />,
    warning: <WarningRounded fontSize="small" />,
    fail: <ErrorRounded fontSize="small" />,
    unreadable: <VisibilityOffRounded fontSize="small" />,
    error: <HelpRounded fontSize="small" />,
};

/** Marca pequeña sobre la miniatura del comprobante. Efectivo sin validar (paso 1): en un pedido solo en efectivo (muted), en gris. */
export const ReceiptCheckChip: React.FC<{ check?: ReceiptCheckView; muted?: boolean }> = ({ check, muted = false }) => {
    if (!check) return null;
    const meta = statusMeta(check);
    const gray = muted && !check.wrong_currency;
    const label = check.approved ? "Aprobado" : meta.short;
    return (
        <Chip
            size="small"
            icon={check.approved ? <CheckCircleRounded fontSize="small" /> : ICON[check.status]}
            label={label}
            color={gray ? "default" : check.approved ? "success" : meta.color}
            sx={{ position: "absolute", left: 6, bottom: 6, zIndex: 2, fontWeight: 700, height: 22, "& .MuiChip-label": { px: 0.75 } }}
        />
    );
};

const fmtSummary = (s: Record<string, string | number>) => {
    const parts: string[] = [];
    if (s.monto !== undefined) {
        const n = Number(s.monto);
        parts.push(s.moneda === "VES" ? `Bs. ${n.toLocaleString("es-VE", { minimumFractionDigits: 2 })}` : `${s.moneda ?? ""} ${n.toFixed(2)}`.trim());
    }
    if (s.banco) parts.push(String(s.banco));
    if (s.referencia) parts.push(`Ref. ${s.referencia}`);
    if (s.fecha) parts.push(moment(String(s.fecha)).format("DD/MM/YYYY") + (s.hora ? ` ${s.hora}` : ""));
    return parts.join(" · ");
};

/**
 * «Aprobar el comprobante», con su nota opcional (en el pedido y en «Por aprobar» › «Comprobantes»). onApproved pone al día
 * lo que se ve: después de aprobar y, desde el paso 1 de efectivo sin validar, también si el servidor dice que ya no se
 * puede aprobar (422: por ejemplo, el pedido pasó a ser solo en efectivo y su comprobante no necesita aprobación).
 */
export const ApproveReceiptDialog: React.FC<{ orderId: number | null; check: ReceiptCheckView | null; onClose: () => void; onApproved: () => void }> = ({ orderId, check, onClose, onApproved }) => {
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const approve = async () => {
        if (!check || !orderId) return;
        setBusy(true);
        try {
            const { status, response } = await request(`/orders/${orderId}/receipt-checks/${check.id}/approve`, "POST", { note: note.trim() || null });
            const data = await response.json().catch(() => null);
            if (status === 200) {
                toast.success(data?.message ?? "Comprobante aprobado.");
                setNote("");
                onApproved();
                onClose();
            } else if (status === 422) {
                // Efectivo sin validar (paso 1): lo que se ve estaba viejo; se dice por qué y se pone al día (la tarjeta se va de la lista)
                toast.error(ownMessage(data) ?? "Este comprobante ya no se puede aprobar: el pedido cambió.");
                onApproved();
                onClose();
            } else {
                // 409: el pedido se está guardando (el mismo candado que «Guardar Pagos» y «Entregado»); se puede volver a intentar
                toast.error(ownMessage(data) ?? (status === 409 ? "La orden se está actualizando. Intenta de nuevo en unos segundos."
                    : status === 403 ? "No tienes permiso para aprobar este comprobante." : `No se pudo aprobar (error ${status}).`));
            }
        } catch {
            toast.error("Error de conexión");
        } finally {
            setBusy(false);
        }
    };
    return (
        <Dialog open={!!check} onClose={onClose} fullWidth maxWidth="xs">
            <DialogTitle>Aprobar el comprobante</DialogTitle>
            <DialogContent>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Úsalo cuando verificaste el pago por tu cuenta (por ejemplo, en el banco). Ya no va a bloquear la entrega y queda una nota en la orden.
                </Typography>
                <TextField autoFocus fullWidth multiline minRows={2} label="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 300 }} />
            </DialogContent>
            <DialogActions>
                <Button color="inherit" onClick={onClose}>Cancelar</Button>
                <Button variant="contained" color="success" disabled={busy} onClick={approve}>Aprobar</Button>
            </DialogActions>
        </Dialog>
    );
};

interface PanelProps {
    orderId: number;
    receiptIds: (number | undefined)[];
    checks: ReceiptCheckView[];
    block: string | null;
    mode: string;
    onChanged: () => void;
    /** Efectivo sin validar (paso 1): el servidor dice que el pedido es solo en dólares y/o bolívares en efectivo (cash_only). */
    cashOnly?: boolean;
}

/**
 * Efectivo sin validar (paso 1): la línea gris de arriba en un pedido solo en efectivo. Quien guarda pagos o aprueba lee por
 * qué no hay nada que aprobar; la agencia (y quien entrega), lo que tiene que hacer para entregar.
 */
const cashOnlyLine = (role: string, enforce: boolean) => ["Admin", "Gerente", "Master", "Vendedor"].includes(role)
    ? "Pedido solo en efectivo: su comprobante no necesita aprobación. " + (enforce ? "Solo frena la entrega si la foto es de otra moneda" : "La revisión está en «Solo avisa»: si la foto es de otra moneda la marca, pero no frena la entrega")
        + "; lo demás que vio la revisión queda como información. Si cambias los pagos, la agencia tiene que subir otra foto, salvo que solo corrijas la moneda y la foto ya sea de esa."
    : "Pedido solo en efectivo: para marcarlo «Entregado» hace falta la foto del cobro, en la moneda anotada. Si cambian los pagos, súbela otra vez.";

/** Efectivo sin validar (paso 1): cada revisión de un pedido solo en efectivo, en gris (solo informa: no es una señal). */
const GRAY_SX = { bgcolor: "action.hover", color: "text.secondary", "& .MuiAlert-icon": { color: "text.disabled" } };

/** El detalle de la revisión de cada comprobante, con el motivo, y lo que Fran puede hacer. */
export const ReceiptChecksPanel: React.FC<PanelProps> = ({ orderId, receiptIds, checks, block, mode, onChanged, cashOnly = false }) => {
    const role = useUserStore((s) => s.user.role?.description ?? "");
    const canApprove = useCanApprove();
    const isBoss = ["Admin", "Gerente", "Master"].includes(role);
    const [approving, setApproving] = useState<ReceiptCheckView | null>(null);
    const [busy, setBusy] = useState(false);

    if (checks.length === 0) return null;
    // .234: con la revisión apagada no hay revisiones que mostrar, pero el freno de la tasa rara sí puede estar
    if (mode === "off") {
        return block ? <Alert severity="error" sx={{ mt: 1, mb: 1.5, borderRadius: 2 }}>{block}</Alert> : null;
    }

    const post = async (url: string, body?: object) => {
        setBusy(true);
        try {
            const { status, response } = await request(url, "POST", body ?? {});
            const data = await response.json().catch(() => null);
            if (status === 200) {
                toast.success(data?.message ?? "Listo");
                onChanged();
                return true;
            }
            toast.error(data?.message ?? "No se pudo guardar");
        } catch {
            toast.error("Error de conexión");
        } finally {
            setBusy(false);
        }
        return false;
    };

    const ordered = receiptIds
        .map((id, i) => ({ index: i + 1, check: checks.find((c) => c.payment_receipt_id === id) }))
        .filter((x): x is { index: number; check: ReceiptCheckView } => !!x.check);

    return (
        <Box sx={{ mt: 1, mb: 1 }} aria-live="polite">
            {block && (
                <Alert severity="error" sx={{ mb: 1.5, borderRadius: 2 }}>
                    {block}
                </Alert>
            )}
            {cashOnly ? (
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                    {cashOnlyLine(role, mode === "enforce")}
                </Typography>
            ) : mode === "observe" && isBoss && !block && (
                // revisión de la .234 (15/12/2026): con el nombre de la pantalla del modo, y no debajo del freno de la tasa rara (que frena igual)
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                    La revisión automática está en «Solo avisa»: marca los comprobantes, pero no frena la entrega.
                </Typography>
            )}
            <Stack spacing={1}>
                {ordered.map(({ index, check }) => {
                    const meta = statusMeta(check);
                    const severity = check.approved ? "success" : meta.color === "default" ? "info" : meta.color;
                    const summary = fmtSummary(check.summary ?? {});
                    const stuck = check.status === "pending" && !!check.stuck;
                    // Efectivo sin validar (paso 1): en un pedido solo en efectivo no se aprueba nada (el servidor tampoco lo deja), menos
                    // la foto de otra moneda (28/12/2026)
                    const gray = cashOnly && !check.wrong_currency;
                    const canApproveHere = !gray && approvable(check) && canApprove(check);
                    return (
                        <Alert
                            key={check.id}
                            severity={severity}
                            icon={check.approved ? <CheckCircleRounded /> : ICON[check.status]}
                            // en gris, solo informa: no se anuncia como una alerta
                            role={gray ? "note" : undefined}
                            sx={{ borderRadius: 2, "& .MuiAlert-message": { width: "100%" }, ...(gray ? GRAY_SX : {}) }}
                        >
                            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
                                <Typography variant="body2" fontWeight={700} sx={{ flex: 1, minWidth: 180 }}>
                                    Comprobante {index}
                                    {check.kind_label && check.status !== "pending" ? ` · ${check.kind_label}` : ""}
                                    {" · "}
                                    {check.approved ? "Aprobado a mano" : meta.label}
                                </Typography>
                                {canApproveHere && (
                                    <Button size="small" color="inherit" variant="outlined" disabled={busy} onClick={() => setApproving(check)} sx={{ textTransform: "none" }}>
                                        Aprobar
                                    </Button>
                                )}
                                {(check.status === "error" || stuck) && (
                                    <Button
                                        size="small"
                                        color="inherit"
                                        startIcon={<RefreshRounded />}
                                        disabled={busy}
                                        onClick={() => post(`/orders/${orderId}/receipt-checks/${check.id}/retry`)}
                                        sx={{ textTransform: "none" }}
                                    >
                                        Revisar otra vez
                                    </Button>
                                )}
                            </Box>
                            {stuck && <Typography variant="body2">Lleva más de 5 minutos revisándose.</Typography>}
                            {check.error && <Typography variant="body2">{check.error}</Typography>}
                            {check.issues.length > 0 && (
                                <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                                    {check.issues.map((issue, i) => (
                                        <Typography component="li" variant="body2" key={i} fontWeight={issue.level === "fail" ? 600 : 400}>
                                            {issue.text}
                                        </Typography>
                                    ))}
                                </Box>
                            )}
                            {!gray && isBoss && approvable(check) && !canApprove(check) && check.admin_only_approve && (
                                <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                                    {check.admin_only_approve}
                                </Typography>
                            )}
                            {summary && !["pending", "unreadable"].includes(check.status) && (
                                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                                    Leído: {summary}
                                </Typography>
                            )}
                            {check.approved && (
                                <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                                    Aprobado por {check.approved_by ?? "administración"}
                                    {check.approved_at ? ` el ${moment(check.approved_at).format("DD/MM hh:mm A")}` : ""}
                                    {check.review_note ? `: ${check.review_note}` : ""}
                                </Typography>
                            )}
                        </Alert>
                    );
                })}
            </Stack>

            <ApproveReceiptDialog orderId={orderId} check={approving} onClose={() => setApproving(null)} onApproved={onChanged} />
        </Box>
    );
};
