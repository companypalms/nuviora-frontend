// src/components/finance/CenterCashWithoutAccount.tsx
// Plan «.237», bloque 5 (dinero-13, la caja del centro; el dueño eligió «sí, en una versión chica aparte»): «Efectivo del
// centro sin cuenta» en Finanzas › «Caja». Lo que la caja del centro le entregó al Admin («Torre de control» › «Me lo
// entregaron») no entra a la caja hasta que el Admin dice a qué cuenta entró: los dólares a una en dólares o USDT y los
// bolívares a una en bolívares (pasados a dólares con la tasa Binance de hoy, que queda fija). Se puede decir una parte ahora y
// la otra después. Al decirlo, pasa de «Efectivo pendiente — repartidores propios» a esa cuenta: no es entrada ni salida del
// negocio. Una vez con cuenta no se quita: si fue un error, se corrige con una «Transferencia entre cuentas» de la cuenta
// elegida a la correcta, que es interna (un «Ajuste de saldo» saldría como entrada y salida del negocio). Cada entrega dice
// quién marcó «Me lo entregaron» (quien tiene el efectivo: también lo marca el Master). «Me lo entregaron» no cambia.
// Con el diseño nuevo, igual que «Vueltos sin cuenta» (usa su MissingList y su MissingRow): la ventana a pantalla completa
// por debajo de 600 px, botones de 48 px y el error dentro de la ventana.
import React, { FC, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { MissingList, MissingRow } from "./ChangesWithoutAccount";
import { CenterCashWithoutAccount as Entry, FinanceOptions, api, dayMonth, errorMessage, inCurrency, money } from "./finance";

/** "$50,00 y Bs 2.000,00" (solo lo que trae). */
const amounts = (e: Entry) => [e.usd > 0 ? money(e.usd) : null, e.ves > 0 ? inCurrency(e.ves, "VES") : null].filter(Boolean).join(" y ");

/** Solo cuando una parte ya entró a su cuenta y falta la otra. */
const partial = (e: Entry) =>
    e.usd_missing && e.ves > 0 && !e.ves_missing ? "falta la cuenta de los dólares"
        : e.ves_missing && e.usd > 0 && !e.usd_missing ? "falta la cuenta de los bolívares" : undefined;

const text = (e: Entry) => `Entregado por ${e.center ?? "la caja del centro"} · ${amounts(e)}${e.method ? ` · ${e.method}` : ""} · el ${dayMonth(e.delivered_on)}`
    + (e.received_by ? ` · lo recibió ${e.received_by}` : "");

/** «¿A qué cuenta entró?»: una cuenta para los dólares y otra para los bolívares (solo las partes que faltan). */
const WhereDialog: FC<{ entry: Entry; options: FinanceOptions; onClose: () => void; onSaved: () => void }> = ({ entry, options, onClose, onSaved }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const [usd, setUsd] = useState("");
    const [ves, setVes] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const dollars = options.financial_accounts.filter((a) => a.currency === "USD" || a.currency === "USDT");
    const bolivares = options.financial_accounts.filter((a) => a.currency === "VES");

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            toast.success((await api<{ message: string }>(`/finance/center-cash/${entry.id}/account`, "PUT", {
                ...(usd ? { usd_account_id: Number(usd) } : {}),
                ...(ves ? { ves_account_id: Number(ves) } : {}),
            })).message);
            onSaved();
        } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" fullScreen={phone} PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>¿A qué cuenta entró?</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <Typography sx={{ fontSize: 14, color: t.muted }}>
                        {text(entry)}. Sale de «Efectivo pendiente — repartidores propios» y entra a la cuenta que elijas: es el mismo dinero del negocio, no una entrada nueva.
                    </Typography>
                    {entry.note && <Typography sx={{ fontSize: 14, color: t.muted, overflowWrap: "anywhere" }}>Nota: {entry.note}</Typography>}
                    {entry.usd_missing && (
                        <TextField select label={`Cuenta para los dólares (${money(entry.usd)})`} value={usd} onChange={(e) => setUsd(e.target.value)} fullWidth
                            helperText={dollars.length === 0 ? "No hay cuentas de la caja en dólares o USDT." : " "}>
                            {dollars.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name} ({a.currency})</MenuItem>)}
                        </TextField>
                    )}
                    {entry.ves_missing && (
                        <TextField select label={`Cuenta para los bolívares (${inCurrency(entry.ves, "VES")})`} value={ves} onChange={(e) => setVes(e.target.value)} fullWidth
                            helperText={bolivares.length === 0 ? "No hay cuentas de la caja en bolívares." : "Se pasan a dólares con la tasa Binance de hoy, y queda fija."}>
                            {bolivares.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name} ({a.currency})</MenuItem>)}
                        </TextField>
                    )}
                    {entry.usd_missing && entry.ves_missing && (
                        <Typography sx={{ fontSize: 13, color: t.muted }}>Puedes elegir una ahora y la otra después.</Typography>
                    )}
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Si te equivocas de cuenta, se corrige con una «Transferencia entre cuentas» de esa cuenta a la correcta.</Typography>
                    {error && <Alert severity="error" role="alert">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || (!usd && !ves)} sx={{ ...inkSx(t), ...tapSx }}>Guardar</Button>
            </DialogActions>
        </Dialog>
    );
};

export const CenterCashWithoutAccount: FC<{ entries: Entry[]; options: FinanceOptions; onSaved: () => void }> = ({ entries, options, onSaved }) => {
    const [editing, setEditing] = useState<Entry | null>(null);

    return (
        <>
            <MissingList title="Efectivo del centro sin cuenta" count={entries.length}
                hint="Lo que te entregó la caja del centro («Me lo entregaron»). No entra a la caja hasta que digas a qué cuenta entró.">
                {entries.map((e) => (
                    <MissingRow key={e.id} text={text(e)} status={partial(e)} onPick={() => setEditing(e)}
                        label={`Poner cuenta a la entrega de ${e.center ?? "la caja del centro"} del ${dayMonth(e.delivered_on)}`} />
                ))}
            </MissingList>
            {editing && <WhereDialog entry={editing} options={options} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onSaved(); }} />}
        </>
    );
};
