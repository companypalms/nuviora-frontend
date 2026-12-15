// src/components/finance/TeamPayDialog.tsx
// Plan «.237» (dinero-13 = calendario-6, dueño 14/12/2026): «Registrar pago a {nombre}» desde «Tu día» («Pagar a las
// vendedoras» y «Pagar la comisión del líder de editores»): cuánto le pagaste, cuándo y de qué cuenta. Sale de la caja ese día
// como «Pago al equipo (comisiones)» y la ganancia no cambia. Cada persona tiene un solo pago por semana (o quincena): si fue un
// error, «Anular» (TeamVoidDialog, abajo) y se registra otra vez. Con el diseño nuevo: a pantalla completa en el celular.
import React, { FC, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { MoneyFields, MoneyValue } from "./MoneyFields";
import { FinanceOptions, accountsFor, errorMessage, money, todayCaracas } from "./finance";
import { TeamPaid, TeamPayTarget, registerTeamPayment, voidTeamPayment } from "../calendar/calendar";

const usePhone = () => useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
const paperSx = (phone: boolean) => ({ sx: { ...geist, borderRadius: phone ? 0 : "12px" } });

type Props = { target: TeamPayTarget; options: FinanceOptions; onClose: () => void; onSaved: () => void };

export const TeamPayDialog: FC<Props> = ({ target, options, onClose, onSaved }) => {
    const t = useTokens();
    const phone = usePhone();
    const [value, setValue] = useState<MoneyValue>({ amount: target.earned.toFixed(2), currency: "USD", rate: "" });
    const [paidAt, setPaidAt] = useState(todayCaracas());
    const [account, setAccount] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const accounts = accountsFor(options.financial_accounts, value.currency);
    const chosen = accounts.some((a) => String(a.id) === account) ? account : "";
    const needsAccount = paidAt > options.cash_start_date;
    const ok = value.amount.trim() !== "" && (value.currency !== "VES" || value.rate.trim() !== "") && paidAt !== "" && (!needsAccount || chosen !== "");

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            toast.success((await registerTeamPayment({
                kind: target.kind, user_id: target.user_id, period_start: target.start, period_end: target.end,
                amount: value.amount.replace(",", "."), currency: value.currency, ...(value.currency === "VES" ? { rate: value.rate.replace(",", ".") } : {}),
                paid_at: paidAt, financial_account_id: chosen ? Number(chosen) : null,
            })).message);
            onSaved();
        } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={phone} PaperProps={paperSx(phone)}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600, overflowWrap: "anywhere" }}>Registrar pago a {target.name}</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <Typography sx={{ fontSize: 14, color: t.muted }}>{target.period} · ganó {money(target.earned)}</Typography>
                    <MoneyFields value={value} onChange={setValue} currencies={options.currencies} label="Monto pagado" noun="pago" />
                    <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
                        <TextField type="date" label="Fecha del pago" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} InputLabelProps={{ shrink: true }}
                            inputProps={{ max: todayCaracas() }} sx={{ minWidth: 180 }} />
                        <TextField select label="Cuenta de donde salió" value={chosen} onChange={(e) => setAccount(e.target.value)} required={needsAccount} fullWidth
                            helperText={accounts.length === 0 ? "No hay cuentas de la caja en esa moneda." : " "}>
                            {accounts.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name} ({a.currency})</MenuItem>)}
                        </TextField>
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        {target.kind === "seller_week"
                            ? "Sale de la caja ese día. La ganancia no cambia: esta comisión ya se restó al entregar cada pedido."
                            : "Sale de la caja ese día. La ganancia de los reportes no cambia."}
                    </Typography>
                    {error && <Alert severity="error" role="alert">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || !ok} sx={{ ...inkSx(t), ...tapSx }}>Registrar pago</Button>
            </DialogActions>
        </Dialog>
    );
};

/** «Anular»: con el motivo. La persona vuelve a quedar por pagar y su salida de la caja queda anulada (a la vista en «Caja»). */
export const TeamVoidDialog: FC<{ paid: TeamPaid; name: string; onClose: () => void; onDone: () => void }> = ({ paid, name, onClose, onDone }) => {
    const t = useTokens();
    const phone = usePhone();
    const [reason, setReason] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            toast.success((await voidTeamPayment(paid.id, reason.trim())).message);
            onDone();
        } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" fullScreen={phone} PaperProps={paperSx(phone)}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600, overflowWrap: "anywhere" }}>Anular el pago a {name}</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <Typography sx={{ fontSize: 14, color: t.muted }}>
                        {paid.text}. Vuelve a quedar por pagar y su salida de la caja queda anulada (se sigue viendo en «Caja»).
                    </Typography>
                    <TextField label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} required autoFocus fullWidth inputProps={{ maxLength: 500 }} />
                    {error && <Alert severity="error" role="alert">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || reason.trim() === ""} sx={{ ...inkSx(t), ...tapSx }}>Anular el pago</Button>
            </DialogActions>
        </Dialog>
    );
};
