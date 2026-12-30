// src/components/shipping-fund/TopUpDialog.tsx
// «Cargar fondo»: el dueño ya hizo el pago móvil; aquí sube la captura, el monto y la referencia. La agencia, la cuenta y la fecha ya vienen
// puestas (las de la última vez y hoy). Con «Cargar», el dinero sale de esa cuenta en la caja y la agencia lo ve al momento.
import { useEffect, useRef, useState, type FC } from "react";
import { Alert, Box, Button, Dialog, MenuItem, Stack, TextField, Typography } from "@mui/material";
import PhotoCameraOutlined from "@mui/icons-material/PhotoCameraOutlined";
import { toast } from "react-toastify";
import { upload } from "../agency-closures/closures";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { bs, date, parseBs, usePhone, type OwnerFunds } from "./shippingFund";

type Props = { data: OwnerFunds; limit: number; onClose: () => void; onDone: (data: OwnerFunds) => void };

export const TopUpDialog: FC<Props> = ({ data, limit, onClose, onDone }) => {
    const t = useTokens();
    const phone = usePhone();
    const input = useRef<HTMLInputElement>(null);
    const known = (list: { id: number }[], id: number | null) => (list.some((x) => x.id === id) ? String(id) : list.length === 1 ? String(list[0].id) : "");
    const [agency, setAgency] = useState(known(data.agencies, data.last_agency));
    const [account, setAccount] = useState(known(data.accounts, data.last_account));
    const [photo, setPhoto] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [amount, setAmount] = useState("");
    const [reference, setReference] = useState("");
    const [paidOn, setPaidOn] = useState(data.today);
    const [otherDay, setOtherDay] = useState(false);
    const [tried, setTried] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!photo) { setPreview(null); return; }
        const url = URL.createObjectURL(photo);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [photo]);

    const fund = data.funds.find((f) => f.on && data.agencies.find((a) => String(a.id) === agency)?.name === f.agency);
    const value = parseBs(amount);
    const badDay = paidOn === "" || paidOn > data.today || paidOn < data.oldest;
    const missing = { photo: !photo, amount: value === null, reference: !/[a-z0-9]/i.test(reference), agency: !agency, account: !account, day: badDay };
    const ok = !Object.values(missing).some(Boolean);

    const save = async () => {
        setTried(true);
        if (!ok || !photo || value === null || saving) return;
        setSaving(true);
        setError(null);
        try {
            const r = await upload<OwnerFunds & { message: string }>(`/finance/shipping-funds/topups?limit=${limit}`, {
                agency_id: agency, financial_account_id: account, amount: String(value), paid_on: paidOn, reference, photo,
            });
            toast.success(r.message);
            onDone(r);
        } catch (e) {
            setError(e instanceof Error ? e.message : "No se pudo cargar.");
            setSaving(false);
        }
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" fullScreen={phone} aria-labelledby="fund-topup-title"
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, overflowY: "auto", flex: 1 }}>
                <Typography id="fund-topup-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>Cargar fondo</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>Haz primero el pago móvil en tu banco. Después sube aquí la captura.</Typography>
                <Stack spacing={2} sx={{ mt: 2.5 }}>
                    <Box>
                        <input ref={input} type="file" accept="image/*" hidden aria-label="Captura del pago móvil"
                            onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto(f); e.target.value = ""; }} />
                        {preview ? (
                            <Stack direction="row" gap={1.5} alignItems="center">
                                <Box component="img" src={preview} alt="La captura elegida" sx={{ width: 64, height: 96, objectFit: "cover", borderRadius: "8px", border: `1px solid ${t.line}` }} />
                                <TextAction onClick={() => input.current?.click()} disabled={saving} sx={{ ...tapSx, fontSize: 14 }}>Cambiar la captura</TextAction>
                            </Stack>
                        ) : (
                            <Button variant="outlined" fullWidth onClick={() => input.current?.click()} startIcon={<PhotoCameraOutlined />}
                                sx={{ ...lineSx(t), minHeight: 72, textTransform: "none", fontSize: 14, fontWeight: 600, borderStyle: "dashed", ...(tried && missing.photo && { borderColor: t.red }) }}>
                                Subir la captura
                            </Button>
                        )}
                        {tried && missing.photo && <Typography role="alert" sx={{ fontSize: 12, color: t.red, mt: 0.5 }}>Falta la captura del pago móvil.</Typography>}
                    </Box>
                    <TextField label="¿Cuánto mandaste? (Bs)" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={saving} required fullWidth
                        inputProps={{ inputMode: "decimal", autoComplete: "off" }} error={tried && missing.amount}
                        helperText={value !== null ? <b>{bs(value)}</b> : tried ? "Escribe el monto en bolívares, por ejemplo 20.000."
                            : fund?.suggested ? `Para unos 10 días de envíos: ${bs(fund.suggested)}` : "Por ejemplo, 20.000"} />
                    <TextField label="Referencia" value={reference} onChange={(e) => setReference(e.target.value)} disabled={saving} required fullWidth
                        inputProps={{ inputMode: "numeric", autoComplete: "off", maxLength: 60 }} error={tried && missing.reference} helperText="El número que sale en la captura." />
                    <TextField select label="¿A qué agencia?" value={agency} onChange={(e) => setAgency(e.target.value)} disabled={saving} required fullWidth error={tried && missing.agency}
                        helperText={tried && missing.agency ? "Elige la agencia." : undefined}>
                        {data.agencies.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name}</MenuItem>)}
                    </TextField>
                    <TextField select label="¿De qué cuenta salió?" value={account} onChange={(e) => setAccount(e.target.value)} disabled={saving} required fullWidth error={tried && missing.account}
                        helperText={data.accounts.length === 0 ? "No hay cuentas de la caja en bolívares." : tried && missing.account ? "Elige la cuenta." : undefined}>
                        {data.accounts.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name}</MenuItem>)}
                    </TextField>
                    {otherDay ? (
                        <TextField type="date" label="Fecha del pago" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} InputLabelProps={{ shrink: true }} disabled={saving}
                            inputProps={{ min: data.oldest, max: data.today }} fullWidth error={badDay} helperText={badDay ? "Solo de los últimos 7 días." : undefined} />
                    ) : (
                        <Stack direction="row" columnGap={1} alignItems="center" sx={{ fontSize: 14 }}>
                            <span>Fecha del pago: hoy, {date(paidOn)}</span><span aria-hidden>·</span>
                            <TextAction onClick={() => setOtherDay(true)} aria-label="Cambiar la fecha del pago" sx={{ ...tapSx, fontSize: 14 }}>Cambiar</TextAction>
                        </Stack>
                    )}
                    {error && <Alert severity="error" role="alert">{error}</Alert>}
                </Stack>
            </Box>
            <Stack direction={{ xs: "column-reverse", sm: "row" }} justifyContent="flex-end" gap={1} sx={{ flex: "none", p: 2, borderTop: `1px solid ${t.line}` }}>
                <Button variant="outlined" onClick={onClose} disabled={saving} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                    {saving ? "Cargando…" : value !== null ? `Cargar ${bs(value)}` : "Cargar"}
                </Button>
            </Stack>
        </Dialog>
    );
};
