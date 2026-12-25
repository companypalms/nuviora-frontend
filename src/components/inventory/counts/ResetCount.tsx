// src/components/inventory/counts/ResetCount.tsx
// El inventario completo del reseteo (dueño, 23/12/2026: «quiero que el sistema se lo pida a la agencia automáticamente… que la misma
// agencia vea qué está pasando con el inventario. No me importa si le dices cuál es el monto correcto de piezas»).
// La ventana que sale sola al entrar está en ReadyGate.tsx (desde el 25/12/2026, con los tres pasos para recibir órdenes).
// ResetCountDialog: la primera vez cuenta sin ver el número del sistema; si algo no cuadra, ve lo que dice el sistema, lo que contó y
// las pistas (CountHints en el servidor), y pone el número final. Lo escrito se guarda en el equipo: se puede cerrar y seguir después.
import { useEffect, useMemo, useState } from "react";
import { Box, Button, Checkbox, Dialog, FormControlLabel, InputAdornment, LinearProgress, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { SearchRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { CUSTODY_EVENT } from "../../orders/custody/custodyApi";
import { countsApi, type AgencyCount, type CountProduct } from "./countsApi";

type Draft = { values: Record<string, string>; added: number[] };
const EMPTY: Draft = { values: {}, added: [] };
const cell = (productId: number, variantId: number | null) => `${productId}|${variantId ?? 0}`;
const draftKey = (c: AgencyCount) => `nx-inventario-${c.id}-${c.status}`;

const readDraft = (key: string): Draft => {
    try {
        return { ...EMPTY, ...(JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<Draft>) };
    } catch {
        return EMPTY;
    }
};

const difference = (n: number) => (n === 0 ? "ya cuadra" : n < 0 ? (n === -1 ? "falta 1" : `faltan ${-n}`) : n === 1 ? "sobra 1" : `sobran ${n}`);

export const ResetCountDialog = ({ count, onClose, onSaved }: { count: AgencyCount; onClose: () => void; onSaved: () => Promise<void> | void }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const again = count.status === "recount";
    const key = draftKey(count);
    const [draft, setDraft] = useState<Draft>(() => readDraft(key));
    const [query, setQuery] = useState("");
    const [extra, setExtra] = useState("");
    const [adding, setAdding] = useState(false);
    const [signed, setSigned] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Al pasar a la segunda vuelta (otra clave) empieza con lo guardado de esa vuelta
    useEffect(() => {
        setDraft(readDraft(key));
        setSigned(false);
        setQuery("");
        setError(null);
    }, [key]);

    const others = useMemo(() => count.others ?? [], [count.others]);
    const products = useMemo(() => [...count.products, ...others.filter((p) => draft.added.includes(p.product_id))], [count.products, others, draft.added]);
    const fields = products.flatMap((p) => p.sizes.map((s) => ({ p, s, k: cell(p.product_id, s.variant_id) })));
    const filled = (k: string) => (draft.values[k] ?? "").trim() !== "";
    const done = fields.filter((f) => filled(f.k)).length;
    const match = (p: CountProduct, q: string) => p.product.toLowerCase().includes(q.trim().toLowerCase());
    const shown = query.trim() ? products.filter((p) => match(p, query)) : products;
    const offered = others.filter((p) => !draft.added.includes(p.product_id) && match(p, extra)).slice(0, 8);

    const change = (next: Draft) => {
        setDraft(next);
        try {
            localStorage.setItem(key, JSON.stringify(next));
        } catch {
            // sin lugar en el equipo: se sigue sin guardar el borrador
        }
    };

    const save = async () => {
        const missing = fields.filter((f) => !filled(f.k));
        if (missing.length > 0) {
            const m = missing[0];
            setQuery("");
            setError(`Faltan ${plural(missing.length, "casilla", "casillas")}. Escribe 0 si no hay ninguna. La primera: ${m.p.product}${m.s.size ? ` ${m.s.size}` : ""}.`);
            return;
        }
        if (!signed) {
            setError("Marca «Conté yo estas piezas» para firmar.");
            return;
        }
        setError(null);
        setSaving(true);
        const res = await countsApi.submit(count.id, fields.map((f) => ({ product_id: f.p.product_id, variant_id: f.s.variant_id, quantity: Number(draft.values[f.k]) })));
        if (!res.ok) {
            setSaving(false);
            setError(res.message ?? "No se pudo guardar. Inténtalo otra vez.");
            window.dispatchEvent(new Event(CUSTODY_EVENT)); // si falta contestar una pieza, su ventana sale
            return;
        }
        localStorage.removeItem(key);
        await onSaved();
        setSaving(false);
        if (res.data?.status === "accepted") {
            toast.success("Listo: tu inventario quedó firmado. ¡Gracias!");
            onClose();
        } else {
            toast.info("Casi listo: mira lo que no cuadró.");
        }
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="reset-count-title" aria-describedby="reset-count-help"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px", maxHeight: phone ? "100%" : "92vh" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, pb: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
                <Box>
                    <Typography id="reset-count-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>
                        {again ? (count.products.length === 1 ? "1 producto no cuadra: búscalo y cuéntalo otra vez" : `${count.products.length} productos no cuadran: búscalos y cuéntalos otra vez`) : "Cuenta todo lo que tienes"}
                    </Typography>
                    <Typography id="reset-count-help" sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                        {again ? "Lee las pistas, busca las piezas y escribe cuántas hay de verdad. Ese número queda firmado."
                            : "Producto por producto y talla por talla, también lo dañado. Se guarda en este equipo: puedes cerrar y seguir después."}
                    </Typography>
                    {count.street.length > 0 && (
                        <Typography sx={{ fontSize: 13, mt: 1 }}>No cuentes lo que está en la calle con los motorizados: {count.street.join(", ")}.</Typography>
                    )}
                </Box>
                <Box>
                    <LinearProgress variant="determinate" value={fields.length ? (100 * done) / fields.length : 0} aria-label="Avance del conteo"
                        sx={{ height: 6, borderRadius: 3, bgcolor: t.soft, "& .MuiLinearProgress-bar": { bgcolor: t.ink, borderRadius: 3 } }} />
                    <Typography role="status" sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>{done} de {plural(fields.length, "casilla", "casillas")}</Typography>
                </Box>
                {!again && products.length > 5 && (
                    <TextField size="small" placeholder="Buscar un producto" value={query} onChange={(e) => setQuery(e.target.value)} inputProps={{ "aria-label": "Buscar un producto" }}
                        InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 18, color: t.muted }} /></InputAdornment> }} />
                )}
            </Box>

            <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 2, sm: 3 }, pb: 2, display: "flex", flexDirection: "column", gap: 1.5 }}>
                {shown.map((p) => (
                    <Box key={p.product_id} component="fieldset" sx={{ border: `1px solid ${t.line}`, borderRadius: "10px", p: 1.5, m: 0, minWidth: 0 }}>
                        <Typography component="legend" sx={{ fontSize: 15, fontWeight: 600, px: 0.5 }}>{p.product}</Typography>
                        {again && (p.hints ?? []).length > 0 && (
                            <Box sx={{ bgcolor: t.soft, borderRadius: "8px", p: 1.25, mb: 1.5 }}>
                                <Typography sx={{ fontSize: 12, fontWeight: 600 }}>Dónde buscar</Typography>
                                <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.25 }}>
                                    {p.hints?.map((h) => <Typography component="li" key={h} sx={{ fontSize: 13, lineHeight: 1.5, overflowWrap: "anywhere" }}>{h}</Typography>)}
                                </Box>
                            </Box>
                        )}
                        <Box sx={{ display: "grid", gridTemplateColumns: again ? "1fr" : { xs: "repeat(3, 1fr)", sm: "repeat(4, 1fr)" }, gap: 1.25, mt: 0.5 }}>
                            {p.sizes.map((s) => {
                                const k = cell(p.product_id, s.variant_id);
                                const typed = filled(k);
                                const gap = (typed ? Number(draft.values[k]) : s.counted ?? 0) - (s.expected ?? 0);
                                const field = (
                                    <TextField label={again ? "Hay" : s.size ?? "Piezas"} size="small" value={draft.values[k] ?? ""}
                                        onChange={(e) => change({ ...draft, values: { ...draft.values, [k]: e.target.value.replace(/\D/g, "").slice(0, 5) } })}
                                        inputProps={{ inputMode: "numeric", pattern: "[0-9]*", "aria-label": `${p.product}${s.size ? `, talla ${s.size}` : ""}: piezas contadas` }} />
                                );
                                return again ? (
                                    <Stack key={k} direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
                                        <Box sx={{ minWidth: 0 }}>
                                            {s.size && <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{s.size}</Typography>}
                                            <Typography sx={{ fontSize: 13, color: t.muted }}>El sistema dice {s.expected} · contaste {s.counted}</Typography>
                                            <Stack direction="row" alignItems="center" spacing={0.75}>
                                                <Dot color={gap === 0 ? t.green : t.amber} size={8} />
                                                <Typography sx={{ fontSize: 13 }}>{difference(gap)}</Typography>
                                            </Stack>
                                        </Box>
                                        <Box sx={{ width: 120, flexShrink: 0 }}>{field}</Box>
                                    </Stack>
                                ) : <Box key={k}>{field}</Box>;
                            })}
                        </Box>
                    </Box>
                ))}
                {shown.length === 0 && <Typography sx={{ fontSize: 13, color: t.muted }}>Ningún producto con ese nombre en tu lista.</Typography>}
                {!again && others.length > 0 && (adding ? (
                    <Box sx={{ border: `1px dashed ${t.line}`, borderRadius: "10px", p: 1.5 }}>
                        <TextField autoFocus fullWidth size="small" label="¿Qué producto tienes?" value={extra} onChange={(e) => setExtra(e.target.value)} />
                        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
                            {offered.map((p) => (
                                <Button key={p.product_id} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}
                                    onClick={() => { change({ ...draft, added: [...draft.added, p.product_id] }); setAdding(false); setExtra(""); setQuery(""); }}>{p.product}</Button>
                            ))}
                            {offered.length === 0 && <Typography sx={{ fontSize: 13, color: t.muted }}>No está en el sistema para tu bodega. Escríbele al dueño por el chat interno.</Typography>}
                        </Stack>
                    </Box>
                ) : (
                    <TextAction onClick={() => setAdding(true)} sx={{ fontSize: 13, alignSelf: "flex-start", minHeight: { xs: 48, sm: 40 } }}>Tengo algo que no está en la lista</TextAction>
                ))}
            </Box>

            <Box sx={{ borderTop: `1px solid ${t.line}`, px: { xs: 2, sm: 3 }, pt: 1, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 2 }}>
                <FormControlLabel control={<Checkbox checked={signed} onChange={(e) => setSigned(e.target.checked)} sx={{ color: t.faint, "&.Mui-checked": { color: t.ink } }} />}
                    label={<Typography sx={{ fontSize: 14 }}>Conté yo estas piezas, una por una</Typography>} />
                {error && <Typography role="alert" sx={{ fontSize: 13, color: t.red, mb: 1 }}>{error}</Typography>}
                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end">
                    <Button onClick={onClose} disabled={saving} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Seguir después</Button>
                    <Button onClick={save} disabled={saving} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                        {saving ? "Guardando…" : "Firmar mi inventario"}
                    </Button>
                </Stack>
            </Box>
        </Dialog>
    );
};
