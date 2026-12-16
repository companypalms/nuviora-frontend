// src/components/orders/ExchangeDialog.tsx
// Plan «.238» (inventario-3 y negocio-6; dueño, 14/12/2026; secciones/pedidos-y-reparto › regla 66): «Generar orden de cambio»,
// con el diseño nuevo (tinta y grises, Geist, pantalla completa en el celular). Se elige por qué cambia el cliente (Talla,
// Defecto, No era lo que esperaba u Otro), qué productos se cambian y, de cada uno con tallas, la que devuelve y la que se
// lleva (con lo que hay de cada una en su agencia). El servidor revisa el stock: si no alcanza, lo dice aquí adentro con lo que
// está en revisión, y solo al Admin le ofrece «Crear igual (queda en negativo)». La abren «Acciones» › «Generar Cambio» de la
// orden y «Cambio» de la vista simple (solo Admin, Gerente y vendedora, como el servidor).
import React, { useEffect, useId, useState } from "react";
import { Box, Button, Checkbox, Dialog, DialogActions, DialogContent, FormControlLabel, MenuItem, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { ReturnReasonPicker } from "./ReturnReasonPicker";
import type { ReturnReason } from "../../common/returnReasons";
import { orderNo } from "../../lib/functions";

type Variant = { id: number; title: string; is_active?: boolean; available?: number | null };
export type ExchangeProduct = {
    id: number;
    product_id: number;
    title?: string | null;
    showable_name?: string | null;
    quantity: number;
    variant_id?: number | null;
    variant_title?: string | null;
    variants?: Variant[];
};
type Line = { on: boolean; returned: number | ""; takes: number | ""; qty: number };

type Props = {
    open: boolean;
    onClose: () => void;
    order: { id: number; name: string; products?: ExchangeProduct[] };
    onCreated: () => void;
};

/**
 * Cómo empieza cada producto: con su misma talla y todas las piezas de la orden. Si la orden tiene un solo producto, ya marcado;
 * con varios, sin marcar: se marca solo lo que el cliente devuelve (si no, la agencia lleva de más).
 */
const startLine = (p: ExchangeProduct, many: boolean): Line => ({ on: !many, returned: p.variant_id ?? "", takes: p.variant_id ?? "", qty: Math.max(1, Number(p.quantity) || 1) });

const NOTE = {
    talla: "La pieza que devuelve vuelve a la venta en su talla.",
    other: "La pieza que devuelve queda en revisión en la agencia hasta que la revises.",
};

export const ExchangeDialog: React.FC<Props> = ({ open, onClose, order, onCreated }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const titleId = useId();
    // Una línea en 0 se quitó de la orden: el cliente no se la llevó y no se puede cambiar (el servidor tampoco la acepta)
    const products = (order.products ?? []).filter((p) => Number(p.quantity) > 0);
    const many = products.length > 1;
    const [reason, setReason] = useState<ReturnReason | "">("");
    const [note, setNote] = useState("");
    const [lines, setLines] = useState<Record<number, Line>>({});
    const [problem, setProblem] = useState<{ text: string; canForce: boolean } | null>(null);
    const [tried, setTried] = useState(false);
    const [saving, setSaving] = useState(false);

    // Al abrir, todo de nuevo. Lo elegido se guarda por línea; si la orden se recarga mientras está abierta, no se pierde
    useEffect(() => {
        if (!open) return;
        setReason("");
        setNote("");
        setProblem(null);
        setTried(false);
        setLines({});
    }, [open]);
    const lineOf = (p: ExchangeProduct): Line => lines[p.id] ?? startLine(p, many);

    const sizesOf = (p: ExchangeProduct) => (p.variants ?? []).filter((v) => v.is_active !== false || v.id === p.variant_id);
    const hasSizes = (p: ExchangeProduct) => (p.variants ?? []).some((v) => v.is_active !== false);
    const chosen = products.filter((p) => lineOf(p).on);
    // Por talla, cada producto marcado cambia de talla: la que devuelve vuelve a la venta sin revisarse (como el servidor)
    const changesSize = (p: ExchangeProduct) => lineOf(p).returned !== "" && lineOf(p).takes !== "" && lineOf(p).returned !== lineOf(p).takes;

    // Lo que falta, en palabras (el servidor dice lo mismo; aquí se ve antes de mandar)
    const missing: string | null = !reason ? "Elige por qué cambia el cliente."
        : reason === "otro" && note.trim() === "" ? "Escribe el motivo del cambio."
            : chosen.length === 0 ? "Elige al menos un producto que se cambia."
                : chosen.some((p) => hasSizes(p) && (lineOf(p).returned === "" || lineOf(p).takes === "")) ? "Elige la talla que devuelve y la que se lleva."
                    : reason === "talla" && !chosen.some(changesSize) ? "Si el cambio es por talla, elige la talla nueva que se lleva."
                        : reason === "talla" && !chosen.every(changesSize) ? "En un cambio por talla, cada producto que se cambia tiene que cambiar de talla: desmarca los demás."
                            : null;

    const set = (p: ExchangeProduct, patch: Partial<Line>) => {
        setProblem(null);
        setLines((s) => ({ ...s, [p.id]: { ...(s[p.id] ?? startLine(p, many)), ...patch } }));
    };

    const create = async (force = false) => {
        setTried(true);
        if (missing) return;
        setSaving(true);
        setProblem(null);
        try {
            const { response } = await request(`/orders/${order.id}/create-return`, "POST", {
                type: "cambio", reason, reason_note: reason === "otro" ? note.trim() : null, force,
                lines: chosen.map((p) => ({ order_product_id: p.id, returned_variant_id: lineOf(p).returned || null, variant_id: lineOf(p).takes || null, quantity: lineOf(p).qty })),
            });
            const data = await response.json().catch(() => ({}));
            if (response.ok && data.status) {
                toast.success(`Orden de cambio creada: ${orderNo(data.order?.name ?? "")}`);
                onCreated();
                onClose();
                return;
            }
            setProblem({ text: data.message || "No se pudo crear el cambio.", canForce: Boolean(data.stock_problem && data.can_force) });
        } catch {
            setProblem({ text: "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.", canForce: false });
        } finally {
            setSaving(false);
        }
    };

    const showMissing = tried && missing;

    return (
        <Dialog open={open} onClose={saving ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby={titleId}
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            <DialogContent sx={{ pt: 2.5 }}>
                <Typography sx={{ fontSize: 13, color: t.muted }}>Orden {orderNo(order.name)}</Typography>
                <Typography id={titleId} component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>Generar orden de cambio</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 2 }}>
                    El cliente no paga y la agencia que entregó lleva lo nuevo y retira lo que devuelve. Es una sola carrera.
                </Typography>

                <ReturnReasonPicker label="¿Por qué cambia?" value={reason} onChange={(r) => { setReason(r); setProblem(null); }}
                    error={Boolean(showMissing && !reason)} disabled={saving} />
                {reason === "otro" && (
                    <TextField label="Escribe el motivo" value={note} onChange={(e) => setNote(e.target.value)} fullWidth multiline minRows={2}
                        inputProps={{ maxLength: 300 }} sx={{ mt: 1.5 }} error={Boolean(showMissing && note.trim() === "")} disabled={saving} />
                )}

                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, mt: 3, mb: many ? 0.25 : 1 }}>¿Qué se cambia?</Typography>
                {many && <Typography sx={{ fontSize: 13, color: t.muted, mb: 1 }}>Marca solo lo que el cliente devuelve.</Typography>}
                <Box component="ul" sx={{ m: 0, p: 0 }}>
                    {products.map((p) => {
                        const line = lineOf(p);
                        const sizes = sizesOf(p);
                        const name = p.showable_name || p.title || "Producto";
                        return (
                            <Box key={p.id} component="li" sx={{ ...cardSx(t), listStyle: "none", p: 1.5, mb: 1, opacity: line.on ? 1 : 0.7 }}>
                                <FormControlLabel sx={{ m: 0, minHeight: { xs: 48, sm: 40 }, alignItems: "center" }}
                                    control={<Checkbox checked={line.on} onChange={(e) => set(p, { on: e.target.checked })} disabled={saving}
                                        sx={{ color: t.faint, "&.Mui-checked": { color: t.ink } }} />}
                                    label={<Box>
                                        <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{name}</Typography>
                                        <Typography sx={{ fontSize: 12, color: t.muted }}>{line.on ? "Se cambia" : "No se cambia"}{Number(p.quantity) > 1 ? ` · la orden lleva ${p.quantity}` : ""}</Typography>
                                    </Box>} />
                                {line.on && (sizes.length > 0 || Number(p.quantity) > 1) && (
                                    <Stack direction={{ xs: "column", sm: "row" }} gap={1} sx={{ mt: 1 }}>
                                        {sizes.length > 0 && (
                                            <TextField select size="small" label="Devuelve" value={line.returned} onChange={(e) => set(p, { returned: Number(e.target.value) })}
                                                sx={{ flex: 1 }} disabled={saving} error={Boolean(showMissing && line.returned === "")}>
                                                {sizes.map((v) => <MenuItem key={v.id} value={v.id}>{v.title}</MenuItem>)}
                                            </TextField>
                                        )}
                                        {sizes.length > 0 && (
                                            <TextField select size="small" label="Se lleva" value={line.takes} onChange={(e) => set(p, { takes: Number(e.target.value) })}
                                                sx={{ flex: 1 }} disabled={saving} error={Boolean(showMissing && (line.takes === "" || (reason === "talla" && !changesSize(p))))}>
                                                {sizes.map((v) => <MenuItem key={v.id} value={v.id}>{v.title}{v.available != null ? ` · hay ${v.available}` : ""}</MenuItem>)}
                                            </TextField>
                                        )}
                                        {Number(p.quantity) > 1 && (
                                            <TextField select size="small" label="Cuántas" value={line.qty} onChange={(e) => set(p, { qty: Number(e.target.value) })}
                                                sx={{ width: { xs: "100%", sm: 110 } }} disabled={saving}>
                                                {Array.from({ length: Number(p.quantity) }, (_, i) => i + 1).map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}
                                            </TextField>
                                        )}
                                    </Stack>
                                )}
                            </Box>
                        );
                    })}
                </Box>

                {reason && (
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>{reason === "talla" ? NOTE.talla : NOTE.other}</Typography>
                )}

                {(problem || showMissing) && (
                    <Stack direction="row" spacing={0.75} alignItems="flex-start" role="alert" sx={{ mt: 2 }}>
                        <Box sx={{ pt: "6px" }}><Dot color={t.red} size={8} /></Box>
                        <Typography sx={{ fontSize: 14, color: t.red, overflowWrap: "anywhere" }}>
                            {problem ? `No se creó: ${problem.text}` : missing}
                        </Typography>
                    </Stack>
                )}
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <Button variant="outlined" onClick={onClose} disabled={saving} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>Volver</Button>
                {problem?.canForce && (
                    <Button variant="outlined" onClick={() => create(true)} disabled={saving} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: { xs: "1 1 100%", sm: "none" } }}>
                        Crear igual (queda en negativo)
                    </Button>
                )}
                <Button variant="contained" disableElevation onClick={() => create(false)} disabled={saving}
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>
                    {saving ? "Creando…" : "Crear cambio"}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
