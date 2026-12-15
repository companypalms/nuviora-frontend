// src/components/finance/ChangesWithoutAccount.tsx
// Plan «.237» (dinero-9, dueño 14/12/2026): «Vueltos sin cuenta» en Finanzas › «Caja». Los vueltos de la empresa que no salen
// de ninguna cuenta: los de «Dólares efectivo», los de pago móvil cuando sus cuentas van a cuentas de la caja distintas y los
// que no dicen por dónde se dieron (como los de la app del repartidor). Cada uno dice si ya se le devolvió al cliente. Con
// «Poner cuenta» el Admin dice de qué cuenta salió (nunca euros; en bolívares, los Bs que salieron, o el vuelto a su tasa BCV
// euro) y desde ahí sale de la caja. Mientras quede alguno, «Tu día» lo recuerda.
// Con el diseño nuevo (pieza nueva en una pantalla de antes): una tarjeta, color solo para la señal, botones de 48 px en el
// celular y la ventana a pantalla completa por debajo de 600 px. AccountPickDialog y MissingList los usa también
// RiderPayoutsWithoutAccount.
import React, { FC, ReactNode, useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { ChangeWithoutAccount, FinanceOptions, api, dayMonth, errorMessage, money } from "./finance";

/** Cuántas filas se ven antes de «Ver todos». */
const VISIBLE = 5;
/** Las monedas de las que puede salir (nunca euros: el servidor también lo frena). */
const OUT_CURRENCIES = ["VES", "USD", "USDT"];

/** La tarjeta de una lista de cosas sin cuenta: un punto ámbar, el título con cuántas son, qué pasa y las filas (5 y «Ver todos»). */
export const MissingList: FC<{ title: string; hint: string; count: number; children: ReactNode[] }> = ({ title, hint, count, children }) => {
    const t = useTokens();
    const [all, setAll] = useState(false);
    if (count === 0) return null;
    const rows = all ? children : children.slice(0, VISIBLE);
    return (
        <Box component="section" aria-label={title} sx={{ ...geist, ...cardSx(t), color: t.ink, p: { xs: "12px 12px", sm: "14px 16px" } }}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Dot color={t.amber} size={9} />
                <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>{title} · {count}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{hint}</Typography>
            <Box component="ul" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                {rows.map((row, i) => (
                    <Box component="li" key={i} sx={{ py: 1, borderTop: `1px solid ${t.line}` }}>{row}</Box>
                ))}
            </Box>
            {children.length > VISIBLE && (
                <TextAction onClick={() => setAll(!all)} sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{all ? "Ver menos" : `Ver todos (${children.length})`}</TextAction>
            )}
        </Box>
    );
};

/** Una fila: lo que es, a la derecha su estado en gris, y «Poner cuenta» (a lo ancho en el celular). */
export const MissingRow: FC<{ text: string; status?: string; onPick: () => void; label: string }> = ({ text, status, onPick, label }) => {
    const t = useTokens();
    return (
        <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} gap={1}>
            <Typography sx={{ fontSize: 14, flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                {text}{status && <Box component="span" sx={{ color: t.muted }}> · {status}</Box>}
            </Typography>
            <Button variant="outlined" onClick={onPick} aria-label={label} sx={{ ...lineSx(t), ...tapSx, flex: "none" }}>Poner cuenta</Button>
        </Stack>
    );
};

/**
 * La ventana «¿De qué cuenta…?»: la cuenta (VES, USD o USDT) y, en bolívares, «Bolívares que salieron (opcional)». Guarda con
 * PUT {url} {financial_account_id, amount?}. Los errores se ven dentro de la ventana.
 */
export const AccountPickDialog: FC<{
    title: string; intro: ReactNode; bsHelp: string; footnote?: string; url: string; options: FinanceOptions; onClose: () => void; onSaved: () => void;
}> = ({ title, intro, bsHelp, footnote, url, options, onClose, onSaved }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const [account, setAccount] = useState("");
    const [bolivares, setBolivares] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const accounts = options.financial_accounts.filter((a) => OUT_CURRENCIES.includes(a.currency));
    const chosen = accounts.find((a) => String(a.id) === account);

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            toast.success((await api<{ message: string }>(url, "PUT", {
                financial_account_id: Number(account),
                ...(chosen?.currency === "VES" && bolivares.trim() ? { amount: bolivares.replace(",", ".") } : {}),
            })).message);
            onSaved();
        } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
    };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" fullScreen={phone} PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>{title}</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <Typography component="div" sx={{ fontSize: 14, color: t.muted }}>{intro}</Typography>
                    <TextField select label="Cuenta" value={account} onChange={(e) => setAccount(e.target.value)} required fullWidth
                        helperText={accounts.length === 0 ? "No hay cuentas de la caja en dólares, USDT o bolívares." : " "}>
                        {accounts.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name} ({a.currency})</MenuItem>)}
                    </TextField>
                    {chosen?.currency === "VES" && (
                        <TextField label="Bolívares que salieron (opcional)" value={bolivares} onChange={(e) => setBolivares(e.target.value)} fullWidth
                            inputProps={{ inputMode: "decimal" }} helperText={bsHelp} />
                    )}
                    {footnote && <Typography sx={{ fontSize: 13, color: t.muted }}>{footnote}</Typography>}
                    {error && <Alert severity="error" role="alert">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || !chosen} sx={{ ...inkSx(t), ...tapSx }}>Guardar</Button>
            </DialogActions>
        </Dialog>
    );
};

export const ChangesWithoutAccount: FC<{ changes: ChangeWithoutAccount[]; options: FinanceOptions; onSaved: () => void }> = ({ changes, options, onSaved }) => {
    const [editing, setEditing] = useState<ChangeWithoutAccount | null>(null);
    const name = (c: ChangeWithoutAccount) => c.order ?? `la orden ${c.order_id}`;

    return (
        <>
            <MissingList title="Vueltos sin cuenta" count={changes.length} hint="No salen de la caja hasta que digas de qué cuenta salió el dinero.">
                {changes.map((c) => (
                    <MissingRow key={c.order_id} text={`${name(c)} · ${money(c.amount_usd)} en ${c.method} · entregado el ${dayMonth(c.delivered_on)}`}
                        status={c.paid ? "ya pagado" : "todavía por pagar"} onPick={() => setEditing(c)} label={`Poner cuenta al vuelto de ${name(c)}`} />
                ))}
            </MissingList>
            {editing && (
                <AccountPickDialog
                    title="¿De qué cuenta sale el vuelto?"
                    intro={<>
                        Vuelto de {money(editing.amount_usd)} de {name(editing)} ({editing.method}), entregado el {dayMonth(editing.delivered_on)}.
                        {!editing.paid && " Todavía está en «Vueltos por pagar». Igual sale de la caja con la fecha de la entrega, como los demás vueltos."}
                    </>}
                    bsHelp="Si lo dejas vacío, se usa la tasa BCV euro del vuelto y queda fija."
                    url={`/finance/changes/${editing.order_id}/account`}
                    options={options}
                    onClose={() => setEditing(null)}
                    onSaved={() => { setEditing(null); onSaved(); }}
                />
            )}
        </>
    );
};
