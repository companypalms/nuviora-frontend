// src/components/inventory/counts/StockCountDialog.tsx
// .205 El conteo firmado: la lista de los productos y tallas con los campos vacíos (no dice cuánto debería haber), con un
// buscador y cuántas casillas faltan. La agencia la firma («Conté yo estas piezas»); al reconteo solo salen las líneas que no
// cuadraron. El dueño la usa para «Anotar el conteo por la agencia» (con una nota de dónde sale; solo los productos que
// llene).
import { useMemo, useState } from "react";
import { Box, Button, Checkbox, Dialog, FormControlLabel, InputAdornment, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { SearchRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import type { CountEntry, CountProduct } from "./countsApi";

const key = (productId: number, variantId: number | null) => `${productId}|${variantId ?? 0}`;

type Props = {
    title: string;
    intro: string;
    products: CountProduct[];
    street?: string[];
    mode: "agency" | "owner";
    onSubmit: (counts: CountEntry[], note: string) => Promise<boolean>;
    onClose: () => void;
};

export const StockCountDialog = ({ title, intro, products, street = [], mode, onSubmit, onClose }: Props) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [values, setValues] = useState<Record<string, string>>({});
    const [query, setQuery] = useState("");
    const [signed, setSigned] = useState(false);
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);

    const fields = useMemo(() => products.flatMap((p) => p.sizes.map((s) => ({ p, s, k: key(p.product_id, s.variant_id) }))), [products]);
    const filled = (k: string) => (values[k] ?? "").trim() !== "";
    const shown = query.trim() ? products.filter((p) => p.product.toLowerCase().includes(query.trim().toLowerCase())) : products;
    const done = fields.filter((f) => filled(f.k)).length;

    const save = async () => {
        let chosen = fields;
        if (mode === "owner") {
            const touched = new Set(fields.filter((f) => filled(f.k)).map((f) => f.p.product_id));
            chosen = fields.filter((f) => touched.has(f.p.product_id));
            if (chosen.length === 0) return toast.info("Escribe lo que contó la agencia de al menos un producto.");
            if (note.trim().length < 3) return toast.info("Escribe de dónde sale este conteo (por ejemplo: «me lo pasó la agencia por WhatsApp»).");
        } else if (!signed) {
            return toast.info("Marca «Conté yo estas piezas» para firmar.");
        }
        const missing = chosen.filter((f) => !filled(f.k));
        if (missing.length > 0) {
            return toast.info(`Faltan ${plural(missing.length, "casilla", "casillas")}: escribe 0 si no hay ninguna (${missing[0].p.product}${missing[0].s.size ? ` ${missing[0].s.size}` : ""}).`);
        }
        setSaving(true);
        const ok = await onSubmit(chosen.map((f) => ({ product_id: f.p.product_id, variant_id: f.s.variant_id, quantity: Number(values[f.k]) })), note.trim());
        setSaving(false);
        if (ok) onClose();
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="md" aria-labelledby="stock-count-title"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px", maxHeight: phone ? "100%" : "90vh" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", gap: 2, minHeight: 0, height: "100%" }}>
                <Box>
                    <Typography id="stock-count-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>{title}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{intro}</Typography>
                    {street.length > 0 && (
                        <Typography sx={{ fontSize: 13, mt: 1 }}>
                            No cuentes lo que está en la calle con los motorizados: {street.join(", ")}.
                        </Typography>
                    )}
                </Box>

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
                    {products.length > 5 && (
                        <TextField size="small" placeholder="Buscar un producto" value={query} onChange={(e) => setQuery(e.target.value)} sx={{ flex: 1 }}
                            inputProps={{ "aria-label": "Buscar un producto" }}
                            InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 18, color: t.muted }} /></InputAdornment> }} />
                    )}
                    <Typography sx={{ fontSize: 13, color: t.muted, flexShrink: 0 }} role="status">
                        {done} de {plural(fields.length, "casilla", "casillas")}
                    </Typography>
                </Stack>

                <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 1.5, pr: 0.5 }}>
                    {shown.map((p) => (
                        <Box key={p.product_id} component="fieldset" sx={{ border: `1px solid ${t.line}`, borderRadius: "10px", p: 1.5, m: 0 }}>
                            <Typography component="legend" sx={{ fontSize: 14, fontWeight: 600, px: 0.5 }}>{p.product}</Typography>
                            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(3, 1fr)", sm: "repeat(6, 1fr)" }, gap: 1.25, mt: 0.5 }}>
                                {p.sizes.map((s) => {
                                    const k = key(p.product_id, s.variant_id);
                                    return (
                                        <TextField key={k} label={s.size ?? "Piezas"} size="small" value={values[k] ?? ""}
                                            onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value.replace(/\D/g, "").slice(0, 5) }))}
                                            inputProps={{ inputMode: "numeric", pattern: "[0-9]*", "aria-label": `${p.product}${s.size ? `, talla ${s.size}` : ""}: piezas contadas` }} />
                                    );
                                })}
                            </Box>
                        </Box>
                    ))}
                    {shown.length === 0 && <Typography sx={{ fontSize: 13, color: t.muted }}>Ningún producto con ese nombre.</Typography>}
                </Box>

                {mode === "agency" ? (
                    <Box>
                        <FormControlLabel
                            control={<Checkbox checked={signed} onChange={(e) => setSigned(e.target.checked)} sx={{ color: t.faint, "&.Mui-checked": { color: t.ink } }} />}
                            label={<Typography sx={{ fontSize: 14 }}>Conté yo estas piezas, una por una</Typography>} />
                        <Typography sx={{ fontSize: 12, color: t.muted }}>Queda firmado con tu nombre, la fecha y la hora. Escribe 0 donde no haya ninguna.</Typography>
                    </Box>
                ) : (
                    <TextField size="small" label="¿De dónde sale este conteo?" placeholder="Me lo pasó la agencia por WhatsApp" value={note}
                        onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 500 }} />
                )}

                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end">
                    <Button onClick={onClose} disabled={saving} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>
                        {mode === "agency" ? "Seguir después" : "Volver"}
                    </Button>
                    <Button onClick={save} disabled={saving} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                        {saving ? "Guardando…" : mode === "agency" ? "Firmar el conteo" : "Anotar el conteo"}
                    </Button>
                </Stack>
            </Box>
        </Dialog>
    );
};
