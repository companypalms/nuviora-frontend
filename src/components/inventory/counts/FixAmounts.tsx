// src/components/inventory/counts/FixAmounts.tsx
// «Sí, corregir» del último paso para recibir órdenes (dueño, 26/12/2026: «¿ha cambiado el inventario o la cantidad de algún producto?… no
// vaya a ser que ellos hayan contado mal»). La agencia ve lo que tiene anotado y escribe solo lo que cambió; lo demás queda igual. El
// servidor corrige el stock y le avisa al dueño (ReadyToStart::answer).
import { useCallback, useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, InputAdornment, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { SearchRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { countsApi, type AmountProduct } from "./countsApi";

const cell = (productId: number, variantId: number | null) => `${productId}|${variantId ?? 0}`;

export const FixAmountsDialog = ({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> | void }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [products, setProducts] = useState<AmountProduct[] | null>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    const [query, setQuery] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setError(null);
        const res = await countsApi.readyAmounts();
        if (res.ok && res.data) setProducts(res.data);
        else setError(res.ok ? "Esta pregunta ya está contestada, o todavía te falta un paso." : "No se pudo abrir tu lista. Revisa tu conexión e inténtalo otra vez.");
    }, []);
    useEffect(() => { load(); }, [load]);

    const changes = (products ?? []).flatMap((p) => p.sizes.filter((s) => {
        const v = values[cell(p.product_id, s.variant_id)] ?? "";
        return v !== "" && Number(v) !== s.have;
    }).map((s) => ({ name: `${p.product}${s.size ? ` ${s.size}` : ""}`, have: s.have, product_id: p.product_id, variant_id: s.variant_id, quantity: Number(values[cell(p.product_id, s.variant_id)]) })));
    const q = query.trim().toLowerCase();
    const shown = (products ?? []).filter((p) => p.product.toLowerCase().includes(q));

    const save = async () => {
        if (changes.length === 0) {
            setError("Escribe cuántas hay en el producto que cambió. Si todo sigue igual, toca «Volver».");
            return;
        }
        setError(null);
        setSaving(true);
        const res = await countsApi.readyAnswer(changes.map(({ product_id, variant_id, quantity }) => ({ product_id, variant_id, quantity })));
        if (!res.ok) {
            setSaving(false);
            setError(res.message ?? "No se pudo guardar. Inténtalo otra vez.");
            return;
        }
        toast.success(res.message);
        await onSaved();
        onClose();
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="fix-title" aria-describedby="fix-help"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px", color: t.ink, maxHeight: phone ? "100%" : "92vh" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, pb: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
                <Box>
                    <Typography id="fix-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>¿Qué cantidad cambió?</Typography>
                    <Typography id="fix-help" sx={{ fontSize: 15, color: t.muted, mt: 0.5 }}>
                        Busca el producto, cuéntalo y escribe cuántas hay ahora en tu bodega, también las dañadas. Lo que no toques queda igual.
                    </Typography>
                </Box>
                {products && products.length > 5 && (
                    <TextField size="small" placeholder="Buscar un producto" value={query} onChange={(e) => setQuery(e.target.value)} inputProps={{ "aria-label": "Buscar un producto" }}
                        InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 18, color: t.muted }} /></InputAdornment> }} />
                )}
            </Box>
            <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 2, sm: 3 }, pb: 2, display: "flex", flexDirection: "column", gap: 1.25 }}>
                {!products && !error && <Box sx={{ py: 4, textAlign: "center" }}><CircularProgress size={28} aria-label="Abriendo tu lista" sx={{ color: t.ink }} /></Box>}
                {!products && error && <Button onClick={load} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none", alignSelf: "flex-start" }}>Intentar otra vez</Button>}
                {shown.map((p) => (
                    <Box key={p.product_id} component="fieldset" sx={{ ...cardSx(t), p: 1.5, m: 0, minWidth: 0 }}>
                        <Typography component="legend" sx={{ fontSize: 15, fontWeight: 600, px: 0.5, overflowWrap: "anywhere" }}>{p.product}</Typography>
                        {p.sizes.map((s) => {
                            const k = cell(p.product_id, s.variant_id);
                            const changed = (values[k] ?? "") !== "" && Number(values[k]) !== s.have;
                            return (
                                <Stack key={k} direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" sx={{ py: 0.5 }}>
                                    <Box sx={{ minWidth: 0 }}>
                                        {s.size && <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{s.size}</Typography>}
                                        <Typography sx={{ fontSize: 14, color: t.muted }}>{s.have === null ? "Por contar: no sumes lo que viene en camino" : `Anotadas: ${s.have}`}</Typography>
                                    </Box>
                                    <TextField label="Hay ahora" size="small" value={values[k] ?? ""} sx={{ width: 120, flexShrink: 0, "& fieldset": changed ? { borderColor: t.ink, borderWidth: 2 } : {} }}
                                        onChange={(e) => { setError(null); setValues({ ...values, [k]: e.target.value.replace(/\D/g, "").slice(0, 5) }); }}
                                        inputProps={{ inputMode: "numeric", pattern: "[0-9]*", "aria-label": `${p.product}${s.size ? `, talla ${s.size}` : ""}: cuántas hay ahora` }} />
                                </Stack>
                            );
                        })}
                    </Box>
                ))}
                {products && shown.length === 0 && <Typography sx={{ fontSize: 14, color: t.muted }}>Ningún producto con ese nombre en tu bodega. Escríbele al dueño por el chat interno.</Typography>}
            </Box>
            <Box sx={{ borderTop: `1px solid ${t.line}`, px: { xs: 2, sm: 3 }, pt: 1.5, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 2 }}>
                {changes.length > 0 && (
                    <Box role="status" sx={{ mb: 1, maxHeight: 96, overflowY: "auto" }}>
                        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Vas a corregir {plural(changes.length, "cantidad", "cantidades")}:</Typography>
                        {changes.map((c) => <Typography key={cell(c.product_id, c.variant_id)} sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{c.name}: {c.have === null ? c.quantity : `de ${c.have} a ${c.quantity}`}</Typography>)}
                    </Box>
                )}
                {error && <Typography role="alert" sx={{ fontSize: 14, color: t.red, mb: 1 }}>{error}</Typography>}
                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end">
                    <Button onClick={onClose} disabled={saving} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                    <Button onClick={save} disabled={saving || !products} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>{saving ? "Guardando…" : "Guardar y terminar"}</Button>
                </Stack>
            </Box>
        </Dialog>
    );
};
