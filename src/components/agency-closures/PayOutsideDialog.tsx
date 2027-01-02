// src/components/agency-closures/PayOutsideDialog.tsx
// «Ya lo pagué por fuera» (dueño, 31/12/2026: «muchas veces la agencia me pasa las cosas por fuera y pues yo le pago por fuera»): marca
// pagadas varias semanas sin archivo, cada una con su monto y su fecha. El dinero sale de la cuenta elegida; si ya se había restado de la
// caja de otra forma, no sale nada. Antes de guardar dice cuánto sale y de dónde. Se deshace desde el cierre.
import React, { useState } from "react";
import {
    Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, TextField, Typography, useMediaQuery,
} from "@mui/material";
import { AttachFileRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, errorMessage, todayCaracas } from "../finance/finance";
import { money } from "./closures";
import { readAmount as num } from "./amount";

export type OutsideWeek = { id: number; week: string; amount: number; due: string; trips: number };
type Props = { agency: string; weeks: OutsideWeek[]; accounts: { id: number; name: string; currency: string }[]; onClose: () => void; onSaved: () => void };

const bs = (v: number) => `Bs ${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`;
const plain = (v: number) => v.toFixed(2).replace(".", ",");

export const PayOutsideDialog: React.FC<Props> = ({ agency, weeks, accounts, onClose, onSaved }) => {
    const today = todayCaracas();
    const phone = useMediaQuery("(max-width:599.95px)");
    const single = weeks.length === 1;
    const [rows, setRows] = useState(() => weeks.map((w) => ({ ...w, on: single, usd: w.amount > 0 ? plain(w.amount) : "", date: w.due < today ? w.due : today, ves: "" })));
    const [alreadyOut, setAlreadyOut] = useState(false);
    const [accountId, setAccountId] = useState("");
    const [reference, setReference] = useState("");
    const [receipt, setReceipt] = useState<File | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const buttonSx = { minHeight: { xs: 48, sm: 40 } };

    const usable = accounts.filter((a) => ["USD", "USDT", "VES"].includes(a.currency));
    const account = alreadyOut ? null : usable.find((a) => String(a.id) === accountId) ?? null;
    const inVes = account?.currency === "VES";
    const chosen = rows.filter((r) => r.on);
    const one = chosen.length === 1;
    const good = (text: string) => { const n = num(text); return Number.isFinite(n) && n > 0; };
    const total = chosen.reduce((s, r) => s + (good(r.usd) ? num(r.usd) : 0), 0);
    const totalVes = chosen.reduce((s, r) => s + (good(r.ves) ? num(r.ves) : 0), 0);
    const ok = chosen.length > 0 && (alreadyOut || account !== null) && chosen.every((r) => good(r.usd) && r.date !== "" && r.date <= today && (!inVes || good(r.ves)));
    const change = (id: number, patch: Partial<(typeof rows)[number]>) => setRows((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            const body = new FormData();
            chosen.forEach((r, i) => {
                body.append(`weeks[${i}][closure_id]`, String(r.id));
                body.append(`weeks[${i}][amount]`, String(num(r.usd)));
                body.append(`weeks[${i}][date]`, r.date);
                if (inVes) body.append(`weeks[${i}][amount_ves]`, String(num(r.ves)));
            });
            body.append("already_out", alreadyOut ? "1" : "0");
            if (account) body.append("financial_account_id", String(account.id));
            if (reference.trim()) body.append("reference", reference.trim());
            if (receipt) body.append("receipt", receipt);
            toast.success((await api<{ message: string }>("/delivery/closures/pay-outside", "POST", body)).message);
            onSaved();
        } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="md" fullScreen={phone}>
            <DialogTitle>Ya lo pagué por fuera: {agency}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ pt: 0.5 }}>
                    <Typography variant="body2" color="text.secondary">
                        {single ? "Revisa" : "Marca las semanas que ya le pagaste y revisa"} cuánto pagaste y qué día. El monto que sale es el que calcula el sistema: cámbialo si pagaste otro.
                    </Typography>
                    {!single && (
                        <FormControlLabel label={chosen.length === rows.length ? "Todas las semanas" : `${chosen.length} de ${rows.length} semanas`}
                            control={<Checkbox checked={chosen.length === rows.length} indeterminate={chosen.length > 0 && chosen.length < rows.length}
                                onChange={(_, on) => setRows((list) => list.map((r) => ({ ...r, on })))} />} />
                    )}
                    <FormControlLabel control={<Checkbox checked={alreadyOut} onChange={(_, v) => setAlreadyOut(v)} />}
                        label="Ese dinero ya lo desconté de la caja de otra forma (un gasto, un retiro o un ajuste)" />
                    {!alreadyOut && (
                        <TextField select required label="Cuenta de donde salió" value={accountId} onChange={(e) => setAccountId(e.target.value)} sx={{ maxWidth: 420 }}
                            helperText="Si pagaste unas semanas desde otra cuenta, guárdalas aparte.">
                            {usable.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name} ({a.currency})</MenuItem>)}
                        </TextField>
                    )}
                    <Box>
                        {rows.map((r) => (
                            <Box key={r.id} sx={{ py: 1.5, borderTop: 1, borderColor: "divider", display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1.5, alignItems: { sm: "flex-start" } }}>
                                <Box sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 0.5 }}>
                                    {!single && <Checkbox checked={r.on} onChange={(_, on) => change(r.id, { on })} inputProps={{ "aria-label": `Semana ${r.week}` }} />}
                                    <Box>
                                        <Typography variant="body2" fontWeight={600}>{r.week}</Typography>
                                        <Typography variant="caption" color="text.secondary">{r.trips === 1 ? "1 salida" : `${r.trips} salidas`} · el sistema calcula {money(r.amount)}</Typography>
                                    </Box>
                                </Box>
                                {r.on && (
                                    <Stack direction="row" gap={1} flexWrap={{ xs: "wrap", sm: "nowrap" }}>
                                        <TextField size="small" label="Pagaste ($)" value={r.usd} onChange={(e) => change(r.id, { usd: e.target.value })} error={!good(r.usd)}
                                            inputProps={{ inputMode: "decimal", "aria-label": `Pagaste en dólares, semana ${r.week}` }} sx={{ width: 130 }} />
                                        {inVes && <TextField size="small" label="Bolívares" value={r.ves} onChange={(e) => change(r.id, { ves: e.target.value })} required
                                            inputProps={{ inputMode: "decimal", "aria-label": `Bolívares, semana ${r.week}` }} sx={{ width: 160 }} error={r.ves !== "" && !good(r.ves)}
                                            helperText={good(r.ves) && good(r.usd) ? `a ${plain(num(r.ves) / num(r.usd))} por $` : undefined} />}
                                        <TextField size="small" type="date" label="Qué día" value={r.date} onChange={(e) => change(r.id, { date: e.target.value })} error={r.date === "" || r.date > today}
                                            InputLabelProps={{ shrink: true }} inputProps={{ max: today, "aria-label": `Qué día, semana ${r.week}` }} sx={{ width: 165 }} />
                                    </Stack>
                                )}
                            </Box>
                        ))}
                    </Box>
                    <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} alignItems={{ sm: "center" }}>
                        <TextField size="small" label="Referencia (opcional)" value={reference} onChange={(e) => setReference(e.target.value)} inputProps={{ maxLength: 120 }} />
                        <Button component="label" variant="outlined" sx={buttonSx} startIcon={<AttachFileRounded />}>
                            {receipt ? receipt.name : "Comprobante (opcional)"}
                            <input hidden type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} />
                        </Button>
                    </Stack>
                    {chosen.length > 0 && (alreadyOut || account) && (
                        <Alert severity={alreadyOut ? "info" : "warning"}>
                            {alreadyOut ? <>{one ? "Queda pagada" : "Quedan pagadas"} por <b>{money(total)}</b> y no sale nada de ninguna cuenta.</>
                                : <>Salen <b>{inVes ? bs(totalVes) : money(total)}</b> de <b>{account?.name}</b>{inVes ? ` (${money(total)})` : ""}{one ? "" : ", cada pago con su fecha"}.</>}
                            {" "}La agencia {one ? "la" : "las"} verá como «Pagado» y ya no podrá subir el archivo de {one ? "esa semana" : "esas semanas"}.
                        </Alert>
                    )}
                    {error && <Alert severity="error">No se guardó ninguna. {error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button color="inherit" sx={buttonSx} onClick={onClose} disabled={saving}>Cancelar</Button>
                <Button variant="contained" sx={buttonSx} onClick={save} disabled={saving || !ok}>{saving ? "Guardando…" : chosen.length > 1 ? `Marcar ${chosen.length} semanas pagadas` : "Marcar pagada"}</Button>
            </DialogActions>
        </Dialog>
    );
};
