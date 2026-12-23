// src/components/orders/UndeliveredRefundDialog.tsx
// La pregunta: «¿Cuánto le devuelvo, por dónde, y de verdad llegó ese dinero?». El cliente pagó y el pedido terminó «Cancelado» o
// «Rechazado» (dueño, 23/12/2026: «Sí, apruebo la ficha»). La anotan el Admin y el Gerente. Si nadie comprobó que el pago llegó, primero
// se aprueba su comprobante, aquí mismo. Los bolívares vienen puestos con los mismos que pagó. No mueve stock ni comisión.
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Box, Button, Checkbox, Dialog, DialogActions, DialogContent, FormControlLabel, MenuItem, Skeleton, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { REFUND_METHODS } from "../../common/refunds";
import { orderNo } from "../../lib/functions";
import { payerPhoneText } from "../../lib/payerPhone";
import { todayCaracas } from "../delivery-tariffs/deliveryTariffs";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { notifyReceiptChecksChanged } from "./receipt-checks/receiptChecks";
import { PAID_STATE, amountInput, bolivaresHelp, dollars, missingRefund, paidLineText, parseAmount, sameBolivares, type PaidLine, type UndeliveredInfo } from "./undeliveredRefund";

type Accounts = { options: { id: number; name: string; currency: string }[]; by_method: Record<string, number | null> };
type Props = { open: boolean; onClose: () => void; order: { id: number; name: string }; onSaved: () => void };

const NO_ANSWER = "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.";
const firstError = (data: { errors?: Record<string, string[]>; message?: string } | null, fallback: string) =>
    (data?.errors ? Object.values(data.errors)[0]?.[0] : null) || data?.message || fallback;

export const UndeliveredRefundDialog: React.FC<Props> = ({ open, onClose, order, onSaved }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const titleId = useId();
    const [info, setInfo] = useState<UndeliveredInfo | null>(null);
    const [accounts, setAccounts] = useState<Accounts | null>(null);
    const [vesMethods, setVesMethods] = useState<string[]>(["Pago móvil", "Transferencia"]);
    const [loadError, setLoadError] = useState(false);
    const [usd, setUsd] = useState("");
    const [usdTouched, setUsdTouched] = useState(false);
    const [bs, setBs] = useState("");
    const [bsTouched, setBsTouched] = useState(false);
    const [method, setMethod] = useState("");
    const [account, setAccount] = useState("");
    const [date, setDate] = useState("");
    const [notes, setNotes] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [accepted, setAccepted] = useState(false);
    const [tried, setTried] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const key = useRef("");
    const photo = useRef<HTMLInputElement>(null); // un botón de verdad: también se abre con el teclado

    const load = useCallback(async (): Promise<UndeliveredInfo | null> => {
        setLoadError(false);
        const { ok, response } = await request(`/orders/${order.id}/refunds`, "GET");
        const data = ok ? await response.json().catch(() => null) : null;
        if (!data?.data?.undelivered) {
            setLoadError(true);
            return null;
        }
        const next: UndeliveredInfo = data.data.undelivered;
        setInfo(next);
        setAccounts(data.data.accounts ?? null);
        if (data.data.ves_methods?.length) setVesMethods(data.data.ves_methods);
        return next;
    }, [order.id]);
    const start = useCallback(async () => {
        const next = await load();
        if (next) setUsd(next.remaining_usd > 0 ? amountInput(next.remaining_usd) : "");
    }, [load]);

    useEffect(() => {
        if (!open) return;
        key.current = `${Date.now()}-${Math.random().toString(36).slice(2)}`; // si se manda dos veces, el servidor anota una
        setInfo(null); setMethod(""); setAccount(""); setDate(todayCaracas()); setNotes(""); setFile(null);
        setUsd(""); setUsdTouched(false); setBs(""); setBsTouched(false); setAccepted(false); setTried(false); setProblem(null);
        start();
    }, [open, start]);

    const needsBs = vesMethods.includes(method);
    const showBs = needsBs || method === "Efectivo" || method === "Otro";
    const usdValue = parseAmount(usd);
    const bsValue = parseAmount(bs);
    const missing = info ? missingRefund({ usd: usdValue, remaining: info.remaining_usd, method, needsBs, bs: bsValue, date, today: todayCaracas(),
        hasPhoto: !!file, mustAccept: info.admin_only, accepted }) : null;
    const badBs = showBs && !needsBs && bs.trim() !== "" && !bsValue ? "Los bolívares no se entienden: escribe solo el número." : null;

    const changeUsd = (value: string) => {
        setUsd(value);
        setUsdTouched(true);
        if (!bsTouched && info && needsBs) setBs(sameBolivares(parseAmount(value), info));
    };
    const changeMethod = (value: string) => {
        setMethod(value);
        setAccount("");
        // en efectivo no se supone que fueron bolívares: el campo empieza vacío
        setBs(vesMethods.includes(value) && info ? sameBolivares(usdValue, info) : "");
        setBsTouched(false);
    };

    const approve = async (line: PaidLine) => {
        setBusy(true);
        setProblem(null);
        try {
            const { ok, response } = await request(`/orders/${order.id}/receipt-checks/${line.check_id}/approve`, "POST", { note: "Aprobado al anotar la devolución" });
            const data = await response.json().catch(() => null);
            if (!ok) {
                setProblem(firstError(data, "No se pudo aprobar el comprobante."));
                return;
            }
            toast.success(data?.message ?? "Comprobante aprobado.");
            notifyReceiptChecksChanged();
            const next = await load();
            // lo que la persona ya escribió no se toca; los bolívares, solo si el método elegido es en bolívares
            if (next && !usdTouched) {
                setUsd(next.remaining_usd > 0 ? amountInput(next.remaining_usd) : "");
                if (needsBs && !bsTouched) setBs(sameBolivares(next.remaining_usd, next));
            }
            onSaved();
        } catch {
            setProblem(NO_ANSWER);
        } finally {
            setBusy(false);
        }
    };

    const save = async () => {
        setTried(true);
        if (missing || badBs || !info) return;
        setBusy(true);
        setProblem(null);
        const body = new FormData();
        body.append("amount_usd", String(usdValue));
        body.append("method", method);
        if (showBs && bsValue) body.append("amount_bs", String(bsValue));
        body.append("refunded_at", date);
        if (notes.trim()) body.append("notes", notes.trim());
        if (file) body.append("receipt", file);
        if (account) body.append("financial_account_id", account);
        if (accepted) body.append("accept_not_in_cash", "1");
        body.append("request_key", key.current);
        try {
            const { ok, response } = await request(`/orders/${order.id}/refunds`, "POST", body, true);
            const data = await response.json().catch(() => null);
            if (!ok) {
                setProblem(firstError(data, "No se pudo anotar la devolución."));
                return;
            }
            toast.success("Devolución anotada. Avísale al cliente.");
            onSaved();
            onClose();
        } catch {
            setProblem(NO_ANSWER);
        } finally {
            setBusy(false);
        }
    };

    const own = accounts?.by_method?.[method];
    const ownName = accounts?.options.find((a) => a.id === own)?.name;
    const shownProblem = problem ?? (tried ? missing ?? badBs : null);
    const field = { fullWidth: true, disabled: busy } as const;

    return (
        <Dialog open={open} onClose={busy ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby={titleId}
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            <DialogContent sx={{ pt: 2.5 }}>
                <Typography sx={{ fontSize: 13, color: t.muted }}>Orden {orderNo(order.name)}</Typography>
                <Typography id={titleId} component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>Devolver el dinero</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 2 }}>
                    El cliente pagó y el pedido no se entregó. Mándale su dinero y anótalo aquí: así la caja cuadra y nadie se lo devuelve dos veces.
                </Typography>

                {!info && !loadError && <Stack gap={1} aria-label="Cargando"><Skeleton variant="rounded" height={72} /><Skeleton variant="rounded" height={48} /><Skeleton variant="rounded" height={48} /></Stack>}
                {loadError && (
                    <Box role="alert">
                        <Typography sx={{ fontSize: 14, mb: 1.5 }}>No se pudo cargar lo que pagó el cliente. Revisa tu conexión y vuelve a intentar.</Typography>
                        <Button variant="outlined" onClick={start} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Reintentar</Button>
                    </Box>
                )}

                {info && (
                    <>
                        <Box sx={{ ...cardSx(t), p: 1.5 }}>
                            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, mb: 0.5 }}>Lo que pagó</Typography>
                            {info.lines.length === 0 && <Typography sx={{ fontSize: 14 }}>No hay ningún pago del cliente en este pedido.</Typography>}
                            {info.lines.map((line, i) => (
                                <Box key={i} sx={{ mt: i ? 1.5 : 0 }}>
                                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{paidLineText(line)}</Typography>
                                    <Stack direction="row" gap={0.75} alignItems="flex-start">
                                        <Box sx={{ display: "flex", pt: "6px" }}><Dot color={t[PAID_STATE[line.state].tone]} size={8} /></Box>
                                        <Typography sx={{ fontSize: 13, color: t.muted }}>{PAID_STATE[line.state].text}</Typography>
                                    </Stack>
                                    {line.state === "unchecked" && line.check_id && (line.approve_problem
                                        ? <Typography sx={{ fontSize: 13, mt: 0.5 }}>{line.approve_problem}</Typography>
                                        : <Box sx={{ mt: 1 }}>
                                            <Typography sx={{ fontSize: 13, mb: 1 }}>Mira su foto en los pagos del pedido y busca el pago en el banco. Si el dinero llegó, apruébalo.</Typography>
                                            <Button variant="contained" disableElevation disabled={busy} onClick={() => approve(line)} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                                Sí llegó: aprobar el comprobante
                                            </Button>
                                        </Box>)}
                                </Box>
                            ))}
                            {info.refunded_usd > 0 && (
                                <Typography sx={{ fontSize: 14, mt: 1.5 }}>
                                    Ya se le devolvieron {dollars(info.refunded_usd)}. {info.remaining_usd > 0 ? `Quedan ${dollars(info.remaining_usd)}.` : "No queda nada por devolver."}
                                </Typography>
                            )}
                            {info.payer_phone && info.can_register && <Typography sx={{ fontSize: 14, mt: 1.5 }}>Pagó desde el teléfono <b>{payerPhoneText(info.payer_phone)}</b>.</Typography>}
                            {info.later && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>Su pago entra a la caja mañana a las 6:00 a. m. (hora de Venezuela). Puedes anotar la devolución ya.</Typography>}
                        </Box>

                        {info.blocked && info.state !== "unchecked" && <Typography role="status" sx={{ fontSize: 14, mt: 2 }}>{info.blocked}</Typography>}
                        {!info.blocked && info.admin_only && !info.can_register && info.remaining_usd > 0 && (
                            <Typography role="status" sx={{ fontSize: 14, mt: 2 }}>Este pago no está en la caja: esta devolución solo la puede anotar el Admin.</Typography>
                        )}

                        {info.can_register && (
                            <Stack gap={2} sx={{ mt: 2.5 }}>
                                <TextField {...field} select label="¿Por dónde se le devolvió?" value={method} onChange={(e) => changeMethod(e.target.value)} error={tried && !method}>
                                    {REFUND_METHODS.map((m) => <MenuItem key={m} value={m} sx={{ minHeight: { xs: 48, sm: 36 } }}>{m}</MenuItem>)}
                                </TextField>
                                <TextField {...field} label="Cuánto se le devolvió ($)" value={usd} onChange={(e) => changeUsd(e.target.value)} inputProps={{ inputMode: "decimal" }}
                                    error={tried && (!usdValue || usdValue > info.remaining_usd + 0.001)} helperText={`Queda por devolver: ${dollars(info.remaining_usd)}`} />
                                {showBs && (
                                    <TextField {...field} label={needsBs ? "Bolívares que se le mandaron" : "Bolívares que se le dieron (si fue en bolívares)"} value={bs}
                                        onChange={(e) => { setBs(e.target.value); setBsTouched(true); }} inputProps={{ inputMode: "decimal" }} error={tried && ((needsBs && !bsValue) || !!badBs)}
                                        helperText={needsBs ? bolivaresHelp(usdValue, info) : undefined} />
                                )}
                                {accounts && method && (
                                    <TextField {...field} select label="¿De qué cuenta salió?" value={account} onChange={(e) => setAccount(e.target.value)} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}
                                        helperText={ownName ? undefined : "Si no la eliges, queda en Finanzas › «Caja» para ponérsela después."}>
                                        <MenuItem value="">{ownName ? `${ownName} (la de siempre)` : "Todavía no sé"}</MenuItem>
                                        {accounts.options.filter((a) => a.id !== own).map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name} ({a.currency === "VES" ? "Bs" : a.currency})</MenuItem>)}
                                    </TextField>
                                )}
                                <TextField {...field} type="date" label="Fecha de la devolución" value={date} onChange={(e) => setDate(e.target.value)} inputProps={{ max: todayCaracas() }} InputLabelProps={{ shrink: true }} />
                                <Box>
                                    <Button variant="outlined" disabled={busy} onClick={() => photo.current?.click()} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", ...(tried && !file && method !== "Efectivo" ? { borderColor: t.red } : {}) }}>
                                        {file ? "Cambiar la foto" : "Subir la foto de la transferencia"}
                                    </Button>
                                    <input ref={photo} hidden type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>{file ? file.name : method === "Efectivo" ? "En efectivo no hace falta." : "Obligatoria: es la prueba de que le devolviste."}</Typography>
                                </Box>
                                <TextField {...field} label="Nota (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} multiline minRows={2} inputProps={{ maxLength: 1000 }} />
                                {info.admin_only && (
                                    <FormControlLabel sx={{ alignItems: "flex-start", m: 0 }} control={<Checkbox checked={accepted} onChange={(e) => setAccepted(e.target.checked)} disabled={busy} sx={{ mt: -1, "&.Mui-checked": { color: t.ink } }} />}
                                        label={<Typography sx={{ fontSize: 14 }}>Este pago no está en la caja: al anotar la devolución, la caja va a quedar con ese dinero de menos. La anoto igual.</Typography>} />
                                )}
                                <Typography sx={{ fontSize: 13, color: t.muted }}>Después de anotarla, el pedido no se puede reabrir: si el cliente lo quiere, se le hace uno nuevo.</Typography>
                            </Stack>
                        )}
                    </>
                )}

                {shownProblem && (
                    <Stack direction="row" gap={0.75} alignItems="flex-start" role="alert" sx={{ mt: 2 }}>
                        <Box sx={{ display: "flex", pt: "7px" }}><Dot color={t.red} size={8} /></Box>
                        <Typography sx={{ fontSize: 14, color: t.red, overflowWrap: "anywhere" }}>{shownProblem}</Typography>
                    </Stack>
                )}
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1 }}>
                <Button variant="outlined" onClick={onClose} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: { xs: info?.can_register ? "none" : 1, sm: "none" } }}>Volver</Button>
                {info?.can_register && (
                    <Button variant="contained" disableElevation onClick={save} disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" }, "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                        {busy ? "Anotando…" : "Anotar la devolución"}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
};

/** «Anular»: solo el Admin, con el motivo. */
export const VoidRefundDialog: React.FC<{ refund: { id: number; amount_usd: number } | null; orderId: number; onClose: () => void; onDone: () => void }> = ({ refund, orderId, onClose, onDone }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const titleId = useId();
    const [reason, setReason] = useState("");
    const [problem, setProblem] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    useEffect(() => { setReason(""); setProblem(null); }, [refund?.id]);

    const send = async () => {
        if (!refund) return;
        if (reason.trim().length < 5) {
            setProblem("Escribe por qué la anulas (mínimo 5 letras).");
            return;
        }
        setBusy(true);
        setProblem(null);
        try {
            const { ok, response } = await request(`/orders/${orderId}/refunds/${refund.id}/void`, "POST", { reason: reason.trim() });
            const data = await response.json().catch(() => null);
            if (!ok) {
                setProblem(firstError(data, "No se pudo anular."));
                return;
            }
            toast.success("Devolución anulada: la caja se corrigió.");
            onDone();
            onClose();
        } catch {
            setProblem(NO_ANSWER);
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open={!!refund} onClose={busy ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="xs" aria-labelledby={titleId}
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            <DialogContent sx={{ pt: 2.5 }}>
                <Typography id={titleId} component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>¿Anular la devolución de {dollars(refund?.amount_usd ?? 0)}?</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 2 }}>Úsalo si se anotó por error. El dinero vuelve a contar en la caja y queda escrito quién la anuló y por qué.</Typography>
                <TextField autoFocus fullWidth multiline minRows={2} label="¿Por qué la anulas?" value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 500 }} disabled={busy} error={!!problem} />
                {problem && <Typography role="alert" sx={{ fontSize: 14, color: t.red, mt: 1.5 }}>{problem}</Typography>}
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1 }}>
                <Button variant="outlined" onClick={onClose} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>Volver</Button>
                <Button variant="contained" disableElevation onClick={send} disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>{busy ? "Anulando…" : "Anular la devolución"}</Button>
            </DialogActions>
        </Dialog>
    );
};
