// src/components/shipping-fund/OwnerFundCard.tsx
// «Fondo de envíos» en Finanzas › «Caja» (dueño, 30/12/2026). La pregunta que responde: «¿Cuánto le queda a la agencia para los envíos?».
// Un solo botón principal: «Cargar fondo». Debajo, cada carga y cada guía con lo que quedó después: lo mismo que ve la agencia. Aquí se
// anula una carga, se pone el monto con el que avisa y se baja el Excel. Una guía se corrige en su pedido, como siempre. Solo el Admin.
import { useState, type FC } from "react";
import { Alert, Box, Button, Dialog, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { useOrdersStore } from "../../store/orders/OrdersStore";
import { api, download, errorMessage } from "../finance/finance";
import { OrderDialog } from "../orders/OrderDialog";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { LoadError } from "../ui/LoadError";
import { FundBalance, FundEntries, ReceiptDialog, Signal } from "./FundParts";
import { TopUpDialog } from "./TopUpDialog";
import { bs, parseBs, useFund, usePhone, type FundTopup, type OwnerFund, type OwnerFunds, type OwnerFundsResponse } from "./shippingFund";

const TITLE = "Fondo de envíos";
const small = { ...tapSx, fontSize: 13 } as const;

type Props = {
    /** Cambia cuando la caja se mueve */
    refreshKey: number;
    onChanged: () => void;
};

export const OwnerFundCard: FC<Props> = ({ refreshKey, onChanged }) => {
    const t = useTokens();
    const [limit, setLimit] = useState(5);
    const { data: json, off, error, loading, load, replace } = useFund<OwnerFundsResponse>(`/finance/shipping-funds?limit=${limit}`, (j) => !j.ready,
        (j) => j.ready && j.funds.some((f) => f.waiting.reading > 0), refreshKey);
    const data = json?.ready ? json : null;
    const [loadingFund, setLoadingFund] = useState(false);
    const [voiding, setVoiding] = useState<FundTopup | null>(null);
    const [minimum, setMinimum] = useState<OwnerFund | null>(null);
    const [photo, setPhoto] = useState<Pick<FundTopup, "id" | "amount" | "reference" | "movement_id"> | null>(null);
    const [orderId, setOrderId] = useState<number | null>(null);
    const shownId = useOrdersStore((s) => s.selectedOrder?.id ?? null);
    const opening = orderId !== shownId ? orderId : null;

    if (off) return null;

    const saved = (next: OwnerFunds) => { replace(next); onChanged(); };
    const none = data?.funds.length === 0;

    return (
        <Box component="section" aria-label={TITLE} sx={{ ...geist, ...cardSx(t), color: t.ink, p: { xs: "12px 12px", sm: "14px 16px" } }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "flex-start" }} gap={1.5}>
                <Box sx={{ minWidth: 0 }}>
                    <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>{TITLE}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                        {none ? "Haz el pago móvil a la agencia y sube aquí la captura. Desde ahí, cada guía se descuenta sola." : "La agencia ve esto mismo. Cada guía que sube se descuenta sola. Las horas son de Venezuela."}
                    </Typography>
                </Box>
                {data && <Button variant="contained" disableElevation onClick={() => setLoadingFund(true)} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, flex: "none" }}>Cargar fondo</Button>}
            </Stack>

            {!data && loading && <Box role="status" aria-label="Cargando el fondo" sx={{ mt: 1.5 }}><Skeleton variant="rounded" height={72} /></Box>}
            {error && (data || !loading) && (
                <LoadError compact title={data ? "Puede no estar al día." : "No se pudo cargar el fondo."} detail={error} onRetry={load} retrying={loading} />
            )}

            {data?.funds.map((f) => (
                <Box key={f.id} component="section" aria-label={f.agency ?? "Agencia"} sx={{ mt: 2 }}>
                    <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600, mb: 0.5 }}>{f.agency}{f.on ? "" : " · apagado"}</Typography>
                    <FundBalance fund={f} owner lowText={f.suggested ? `Conviene cargar ${bs(f.suggested)}.` : "Conviene cargarlo hoy."} />
                    <Stack direction="row" flexWrap="wrap" columnGap={2} sx={{ mt: 0.5 }}>
                        <TextAction onClick={() => download(`/finance/shipping-funds/${f.id}/excel`, `fondo-de-envios-${data.today}.xlsx`)} sx={small}>Descargar Excel</TextAction>
                        {f.on && <TextAction onClick={() => setMinimum(f)} sx={small}>{f.min_ves === null ? "Cuándo avisarme" : `Avisarme con menos de ${bs(f.min_ves)}`}</TextAction>}
                    </Stack>
                    <FundEntries fund={f} loading={loading} onMore={() => setLimit(limit + 20)} onPhoto={setPhoto}
                        topupActions={(e) => e.voided ? null : <>
                            {e.answer === "missing" ? <Signal color={t.red}>Dice que no le llegó</Signal>
                                : <Typography component="span" sx={{ fontSize: 13, color: t.muted }}>{e.answer === "received" ? "Confirmó que le llegó" : "Todavía no confirma si le llegó"}</Typography>}
                            <TextAction onClick={() => setVoiding(e)} aria-label={`Anular la carga de ${bs(e.amount)}`} sx={small}>Anular</TextAction>
                        </>}
                        guideActions={(e) => e.voided || (e.state !== "review" && e.state !== "charged" && e.state !== "collect") ? null : (
                            <TextAction onClick={() => { if (opening === null) setOrderId(e.order_id); }} aria-busy={opening === e.order_id || undefined} aria-label={`Abrir el pedido ${e.order}`} sx={small}>
                                {opening === e.order_id ? "Abriendo…" : "Abrir el pedido"}
                            </TextAction>
                        )} />
                </Box>
            ))}

            {loadingFund && data && <TopUpDialog data={data} limit={limit} onClose={() => setLoadingFund(false)} onDone={(next) => { setLoadingFund(false); saved(next); }} />}
            {voiding && <VoidDialog topup={voiding} limit={limit} onClose={() => setVoiding(null)} onDone={(next) => { setVoiding(null); saved(next); }} />}
            {minimum && <MinimumDialog fund={minimum} limit={limit} onClose={() => setMinimum(null)} onDone={(next) => { setMinimum(null); replace(next); }} />}
            {photo && <ReceiptDialog url={`/finance/cash/movements/${photo.movement_id}/receipt`} title={`${bs(photo.amount)} · referencia ${photo.reference}`} onClose={() => setPhoto(null)} />}
            {/* El pedido, encima de todo: ahí se corrige el monto de la guía. Al cerrarlo, el fondo se pone al día */}
            {orderId !== null && <OrderDialog id={orderId} open setOpen={(open) => { if (!open) { setOrderId(null); onChanged(); } }} />}
        </Box>
    );
};

/** Una ventana corta con un campo y dos botones. */
const AskDialog: FC<{
    title: string; text: string; label: string; value: string; onChange: (v: string) => void; helper?: string; ok: boolean; action: string; error: string | null; saving: boolean;
    numeric?: boolean; onClose: () => void; onSave: () => void;
}> = ({ title, text, label, value, onChange, helper, ok, action, error, saving, numeric, onClose, onSave }) => {
    const t = useTokens();
    const phone = usePhone();
    return (
        <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" fullScreen={phone} aria-labelledby="fund-ask-title"
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px", p: { xs: 2, sm: 3 } } }}>
            <Typography id="fund-ask-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>{title}</Typography>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 1, mb: 2.5 }}>{text}</Typography>
            <TextField label={label} value={value} onChange={(e) => onChange(e.target.value)} helperText={helper} autoFocus fullWidth disabled={saving}
                inputProps={{ maxLength: 300, autoComplete: "off", ...(numeric && { inputMode: "decimal" as const }) }} />
            {error && <Alert severity="error" role="alert" sx={{ mt: 2 }}>{error}</Alert>}
            <Stack direction={{ xs: "column-reverse", sm: "row" }} justifyContent="flex-end" gap={1} sx={{ mt: 2.5 }}>
                <Button variant="outlined" onClick={onClose} disabled={saving} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                <Button variant="contained" disableElevation onClick={onSave} disabled={saving || !ok} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>{saving ? "Guardando…" : action}</Button>
            </Stack>
        </Dialog>
    );
};

type Asked = { limit: number; onClose: () => void; onDone: (data: OwnerFunds) => void };

const useSave = (onDone: (data: OwnerFunds) => void) => {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const save = async (url: string, method: "POST" | "PUT", body: Record<string, unknown>) => {
        setSaving(true);
        setError(null);
        try {
            const r = await api<OwnerFunds & { message: string }>(url, method, body);
            toast.success(r.message);
            onDone(r);
        } catch (e) {
            setError(errorMessage(e));
            setSaving(false);
        }
    };
    return { saving, error, save };
};

const VoidDialog: FC<Asked & { topup: FundTopup }> = ({ topup, limit, onClose, onDone }) => {
    const [reason, setReason] = useState("");
    const { saving, error, save } = useSave(onDone);
    return (
        <AskDialog title={`¿Anular la carga de ${bs(topup.amount)}?`} text="El dinero vuelve a su cuenta en la caja y se resta del fondo de la agencia. La carga queda a la vista como anulada."
            label="¿Por qué la anulas?" value={reason} onChange={setReason} ok={reason.trim() !== ""} action="Anular la carga" error={error} saving={saving} onClose={onClose}
            onSave={() => save(`/finance/shipping-funds/topups/${topup.id}/void?limit=${limit}`, "POST", { reason })} />
    );
};

const MinimumDialog: FC<Asked & { fund: OwnerFund }> = ({ fund, limit, onClose, onDone }) => {
    const [amount, setAmount] = useState(fund.min_ves === null ? "" : String(fund.min_ves).replace(".", ","));
    const { saving, error, save } = useSave(onDone);
    const value = parseBs(amount);
    const empty = amount.trim() === "";
    return (
        <AskDialog title="¿Cuándo te aviso?" text="Te aviso solo cuando queda para menos de 2 días de envíos. Si quieres que sea antes, pon un monto." label="Avisarme con menos de (Bs)" value={amount} onChange={setAmount}
            helper={empty ? "Vacío: lo calculo yo." : value === null ? "Escribe solo el monto, por ejemplo 10.000." : bs(value)} numeric ok={empty || value !== null} action="Guardar" error={error} saving={saving}
            onClose={onClose} onSave={() => save(`/finance/shipping-funds/${fund.id}?limit=${limit}`, "PUT", { min_ves: empty ? null : value })} />
    );
};
