// src/components/orders/custody/ReceiptCountDialog.tsx
// .204 (dueño, 05/12/2026): lo que llega a una agencia se cuenta y se firma. La lista de lo que vino, producto por producto y
// talla por talla, con los campos vacíos (no dice cuánto mandaron). La agencia escribe lo que contó, marca «Conté yo estas
// piezas» y firma: si cuadra, entra a la venta; lo que no cuadra lo revisa el dueño.
// S10 (dueño, 14/12/2026: «no hay compromiso de parte de la agencia de que ellos digan que sí recibieron X mercancía»; 15/12/2026:
// «vamos a hacerlo ya»): antes de firmar, la agencia lee el compromiso y lo acepta con el botón «Acepto y firmo». Sigue sin
// decir cuántas vienen: se cuenta a ciegas.
import { useState } from "react";
import { Box, Button, Checkbox, Dialog, FormControlLabel, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../../ui/design";
import { custodyApi, type Receipt } from "./custodyApi";

const key = (productId: number, variantId: number | null) => `${productId}|${variantId ?? 0}`;

/** S10: el compromiso, si el servidor todavía no lo manda (el mismo texto de Receipts::PLEDGE). */
const PLEDGE = "Recibí y conté estas piezas. Desde ahora respondo por ellas: lo que falte o no vuelva se descuenta al precio de venta.";

export const ReceiptCountDialog = ({ receipt, onClose, onDone }: { receipt: Receipt; onClose: () => void; onDone: () => void }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [values, setValues] = useState<Record<string, string>>({});
    const [signed, setSigned] = useState(false);
    const [saving, setSaving] = useState(false);
    // .298: lo trae el chofer y no dio igual: se cuenta otra vez, juntos, y vale la segunda (no dice cuántas vienen)
    const [again, setAgain] = useState<string | null>(null);

    const fields = receipt.products.flatMap((p) => p.sizes.map((s) => ({ product: p, size: s, k: key(p.product_id, s.variant_id) })));
    const missing = fields.filter((f) => (values[f.k] ?? "").trim() === "").length;
    const total = fields.reduce((n, f) => n + (Number(values[f.k]) || 0), 0);

    const save = async () => {
        if (missing > 0) {
            toast.info("Escribe cuántas contaste en cada talla (0 si no llegó ninguna).");
            return;
        }
        if (!signed) {
            toast.info("Marca «Conté yo estas piezas» para firmar.");
            return;
        }
        setSaving(true);
        const res = await custodyApi.count(receipt.type, receipt.id,
            fields.map((f) => ({ product_id: f.product.product_id, variant_id: f.size.variant_id, quantity: Number(values[f.k]) })));
        setSaving(false);
        if (!res.ok && res.data?.recount) {
            setValues({});
            setSigned(false);
            setAgain(res.message ?? "Cuéntenlas juntos otra vez y firma de nuevo.");
            return;
        }
        if (!res.ok) {
            toast.error(res.message);
            return;
        }
        toast.success(res.message);
        onDone();
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="receipt-count-title"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", gap: 2, height: phone ? "100%" : "auto" }}>
                <Box>
                    <Typography id="receipt-count-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>Contar {receipt.label}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                        {/* Revisión en pantalla (16/12/2026): «1:37 p. m.» ya trae su punto */}
                        {/* .266: sin de dónde sale (ni la otra agencia ni el proveedor), igual para traslados y compras */}
                        Te lo mandamos nosotros · salió {receipt.since}{String(receipt.since ?? "").endsWith(".") ? "" : "."} Cuenta pieza por pieza y escribe cuántas hay de cada talla. Entra a la venta cuando firmes.
                    </Typography>
                </Box>

                {again && (
                    <Box role="alert" sx={{ px: 1.5, py: 1.25, borderRadius: "10px", border: `1px solid ${t.line}`, borderLeft: `4px solid ${t.amber}`, bgcolor: t.soft, fontSize: 14, fontWeight: 500 }}>{again}</Box>
                )}

                <Box sx={{ flex: phone ? 1 : "none", overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
                    {receipt.products.map((p) => (
                        <Box key={p.product_id} component="fieldset" sx={{ border: `1px solid ${t.line}`, borderRadius: "10px", p: 1.5, m: 0 }}>
                            <Typography component="legend" sx={{ fontSize: 14, fontWeight: 600, px: 0.5 }}>{p.product}</Typography>
                            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" }, gap: 1.25, mt: 0.5 }}>
                                {p.sizes.map((s) => {
                                    const k = key(p.product_id, s.variant_id);
                                    return (
                                        <TextField
                                            key={k}
                                            label={s.size ?? "Piezas"}
                                            value={values[k] ?? ""}
                                            onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value.replace(/\D/g, "").slice(0, 5) }))}
                                            inputProps={{ inputMode: "numeric", pattern: "[0-9]*", "aria-label": `${p.product}${s.size ? `, talla ${s.size}` : ""}: piezas contadas` }}
                                            size="small"
                                        />
                                    );
                                })}
                            </Box>
                        </Box>
                    ))}
                </Box>

                <Box>
                    <FormControlLabel
                        control={<Checkbox checked={signed} onChange={(e) => setSigned(e.target.checked)} sx={{ color: t.faint, "&.Mui-checked": { color: t.ink } }} />}
                        label={<Typography sx={{ fontSize: 14 }}>Conté yo estas piezas, una por una</Typography>}
                    />
                    <Typography sx={{ fontSize: 12, color: t.muted }}>
                        Queda firmado con tu nombre, la fecha y la hora. {missing > 0 ? `${missing === 1 ? "Falta 1 casilla" : `Faltan ${missing} casillas`} (0 si no llegó ninguna).` : `Contaste ${total} ${total === 1 ? "pieza" : "piezas"}.`}
                    </Typography>
                </Box>

                {/* S10: el compromiso que acepta al firmar */}
                <Box component="figure" aria-label="El compromiso que aceptas al firmar"
                    sx={{ m: 0, px: 1.5, py: 1.25, borderRadius: "10px", border: `1px solid ${t.line}`, borderLeft: `4px solid ${t.ink}`, bgcolor: t.soft }}>
                    <Typography component="figcaption" sx={{ fontSize: 12, color: t.muted }}>Al firmar aceptas:</Typography>
                    <Typography component="blockquote" sx={{ m: 0, mt: 0.25, fontSize: 14, fontWeight: 500 }}>«{receipt.pledge ?? PLEDGE}»</Typography>
                </Box>

                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end">
                    <Button onClick={onClose} disabled={saving} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Todavía no</Button>
                    <Button onClick={save} disabled={saving} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                        {saving ? "Guardando…" : "Acepto y firmo"}
                    </Button>
                </Stack>
            </Box>
        </Dialog>
    );
};
