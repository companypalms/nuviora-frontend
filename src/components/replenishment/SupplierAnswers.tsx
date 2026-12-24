// src/components/replenishment/SupplierAnswers.tsx
// El día del pedido (dueño, 24/12/2026: «es necesario que le escribamos el día anterior… y si no la tienen, tenemos que buscar otros
// proveedores con urgencia»), en Reabastecimiento › Pedidos. Dos preguntas:
// - AnswerRow: «¿Qué te contestó?» de cada producto. Cuatro respuestas; si tiene menos, se escribe cuántas y lo que falta pasa a «Búscalo con otro».
// - ShortageCard: lo que falta, con quién más lo vende y a cuánto. Elegir uno crea su compra; si pasa del precio aprobado, pregunta antes.
import React, { useState } from "react";
import { Box, Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { api, errorMessage, money } from "../finance/finance";
import { appear, cardSx, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { type Answer, type BatchItem, dayMonth, type Shortage, type Size } from "./orders";

const LABEL: Record<Answer, string> = { all: "Tiene todo", less: "Tiene menos", none: "No tiene", silent: "No contesta" };
/** "15:30" → "3:30 p. m." */
const clock = (h: string) => `${Number(h.slice(0, 2)) % 12 || 12}:${h.slice(3, 5)} ${Number(h.slice(0, 2)) < 12 ? "a. m." : "p. m."}`;
const sizeName = (s: Size, many: boolean) => s.title ?? (many ? "Sin talla" : "¿Cuántas tiene?");

/** El servidor recibe las tallas, o solo la cantidad si es de una sola clase. */
const amounts = (sizes: Size[], got: Record<number, string>) => {
    const list = Object.fromEntries(sizes.map((s) => [s.variant_id, Number(got[s.variant_id] || 0)]));
    return sizes.length === 1 ? { quantity: list[sizes[0].variant_id] } : { sizes: list };
};

const Amounts: React.FC<{ sizes: Size[]; got: Record<number, string>; set: (v: Record<number, string>) => void; ask: string }> = ({ sizes, got, set, ask }) => (
    <Box role="group" aria-label={ask}>
        {sizes.length > 1 && <Typography sx={{ fontSize: 13, color: "text.secondary", mb: 1 }}>{ask} Escríbelo por talla.</Typography>}
        <Stack direction="row" gap={1} flexWrap="wrap">
        {sizes.map((s) => (
            <TextField key={s.variant_id} size="small" type="number" label={sizes.length === 1 ? (s.title ? `${ask} (${s.title})` : ask) : sizeName(s, true)} value={got[s.variant_id] ?? ""}
                onChange={(e) => set({ ...got, [s.variant_id]: e.target.value })} helperText={`de ${s.quantity}`} slotProps={{ htmlInput: { min: 0, max: s.quantity, inputMode: "numeric" } }}
                sx={{ width: sizes.length === 1 ? 190 : 104 }} />
        ))}
        </Stack>
    </Box>
);

/** Cuándo llega: el día y la hora que dijo. */
const When: React.FC<{ day: string; hour: string; today: string; setDay: (v: string) => void; setHour: (v: string) => void }> = ({ day, hour, today, setDay, setHour }) => (
    <Stack direction="row" columnGap={1} rowGap={1.75} flexWrap="wrap">
        <TextField size="small" type="date" label="¿Qué día llega?" value={day} onChange={(e) => setDay(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today } }} sx={{ width: 170 }} />
        <TextField size="small" type="time" label="¿A qué hora? (opcional)" value={hour} onChange={(e) => setHour(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 190 }} />
    </Stack>
);

export const AnswerRow: React.FC<{ item: BatchItem; asked: boolean; today: string; tripDate: string | null; onSaved: () => void }> = ({ item, asked, today, tripDate, onSaved }) => {
    const t = useTokens();
    const [picked, setPicked] = useState<Answer | null>(null);
    const [editing, setEditing] = useState(false);
    const [got, setGot] = useState<Record<number, string>>({});
    const [day, setDay] = useState(item.expected_at && item.expected_at > today ? item.expected_at : today);
    const [hour, setHour] = useState(item.hour ?? "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const cancelled = item.status === "cancelled";
    const late = !!item.answer && !!tripDate && !!item.expected_at && item.expected_at >= tripDate && !cancelled;
    const pick = (a: Answer) => { setPicked(a); setError(null); if (a === "less") setGot({}); };
    const save = async () => {
        if (!picked) return;
        setBusy(true);
        setError(null);
        const has = picked === "all" || picked === "less";
        try {
            const r = await api<{ message: string }>(`/finance/replenishment/purchases/${item.purchase_id}/answer`, "POST",
                JSON.stringify({ answer: picked, ...(has ? { expected_at: day || null, hour: hour || null } : {}), ...(picked === "less" ? amounts(item.by_size, got) : {}) }));
            toast.success(r.message);
            setPicked(null);
            setEditing(false);
            onSaved();
        } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
    };

    return (
        <Box component="li" sx={{ borderTop: `1px solid ${t.line}`, py: 1.25 }}>
            <Typography sx={{ fontSize: 14, ...(cancelled ? { color: t.faint, textDecoration: "line-through" } : {}) }}>
                <b>{item.product}</b>: {item.sizes ? `${item.sizes} (${item.quantity})` : item.quantity}
                {item.warehouse && <Box component="span" sx={{ color: t.muted }}> · llega a {item.warehouse}</Box>}
            </Typography>
            {item.answer && !editing && (
                <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap" sx={{ mt: 0.25 }}>
                    <Dot size={8} color={cancelled || late ? t.red : item.answer === "less" ? t.amber : t.green} />
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        {LABEL[item.answer]}{!cancelled && item.expected_at ? ` · llega ${item.expected_at === today ? "hoy" : `el ${dayMonth(item.expected_at)}`}${item.hour ? ` a las ${clock(item.hour)}` : ""}` : ""}
                        {late && " · no llega a tiempo para el viaje"}
                    </Typography>
                    {item.can_answer && <TextAction onClick={() => setEditing(true)} sx={{ fontSize: 13 }}>Cambiar</TextAction>}
                </Stack>
            )}
            {item.can_answer && asked && (!item.answer || editing) && (
                <Box sx={{ mt: 1 }}>
                    <Box role="group" aria-label={`¿Qué te contestó de ${item.product}?`} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, auto)" }, justifyContent: { sm: "start" }, gap: 1 }}>
                        {(Object.keys(LABEL) as Answer[]).map((a) => (
                            <Button key={a} variant="outlined" aria-pressed={picked === a} disabled={busy} onClick={() => pick(a)}
                                sx={{ ...lineSx(t), ...tapSx, textTransform: "none", px: 1.5, ...(picked === a ? { borderColor: t.ink, borderWidth: 2, fontWeight: 600, "&:hover": { borderColor: t.ink, borderWidth: 2 } } : {}) }}>
                                {LABEL[a]}
                            </Button>
                        ))}
                    </Box>
                    {picked && (
                        <Stack gap={1.5} sx={{ mt: 1.5, ...appear }}>
                            {picked === "less" && <Amounts sizes={item.by_size} got={got} set={setGot} ask="¿Cuántas tiene?" />}
                            {picked === "all" || picked === "less" ? <When day={day} hour={hour} today={today} setDay={setDay} setHour={setHour} />
                                : <Typography sx={{ fontSize: 13, color: t.muted }}>Se quita de este pedido y pasa a «Búscalo con otro».</Typography>}
                            {error && <Typography role="alert" sx={{ fontSize: 13, color: t.red }}>{error}</Typography>}
                            <Button variant="contained" disableElevation disabled={busy} onClick={save} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", alignSelf: { sm: "flex-start" } }}>
                                {busy ? "Guardando…" : "Guardar respuesta"}
                            </Button>
                        </Stack>
                    )}
                    {editing && !busy && <TextAction onClick={() => { setEditing(false); setPicked(null); }} sx={{ fontSize: 13, mt: 1 }}>Dejarla como estaba</TextAction>}
                </Box>
            )}
        </Box>
    );
};

export const ShortageCard: React.FC<{ s: Shortage; suppliers: { id: number; name: string }[]; today: string; onSaved: () => void }> = ({ s, suppliers, today, onSaved }) => {
    const t = useTokens();
    const [supplier, setSupplier] = useState<number | null>(null);
    const [open, setOpen] = useState(false);
    const [got, setGot] = useState<Record<number, string>>({});
    const [cost, setCost] = useState("");
    const [day, setDay] = useState(today);
    const [hour, setHour] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [over, setOver] = useState<string | null>(null);

    const start = (id: number | null, last: number | null) => {
        setSupplier(id);
        setCost(last === null ? "" : String(last).replace(".", ","));
        setGot(Object.fromEntries(s.sizes.map((x) => [x.variant_id, String(x.quantity)])));
        setError(null);
        setOver(null);
        setOpen(true);
    };
    const buy = async (overMax = false) => {
        if (!supplier) { setError("Elige el proveedor."); return; }
        const price = Number(cost.trim().replace(",", "."));
        if (!(price > 0)) { setError("Escribe cuánto cuesta cada pieza."); return; }
        setBusy(true);
        setError(null);
        try {
            const r = await api<{ message: string }>(`/finance/replenishment/shortages/${s.id}/cover`, "POST",
                JSON.stringify({ supplier_id: supplier, unit_cost_usd: price, expected_at: day || null, hour: hour || null, over_max: overMax, ...amounts(s.sizes, got) }));
            toast.success(r.message);
            setOpen(false);
            onSaved();
        } catch (e) {
            const extra = (e as { errors?: Record<string, string[]> }).errors?.over_max?.[0];
            if (extra) setOver(extra); else setError(errorMessage(e));
        } finally { setBusy(false); }
    };
    const drop = async () => {
        if (!window.confirm(`¿Dejar ${s.product} para otro viaje? Lo que falta no sale en este. El próximo plan lo vuelve a calcular.`)) return;
        setBusy(true);
        try {
            toast.success((await api<{ message: string }>(`/finance/replenishment/shortages/${s.id}/drop`, "POST")).message);
            onSaved();
        } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
    };

    return (
        <Box sx={{ ...cardSx(t), p: 2 }}>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>
                {s.quantity === 1 ? "Falta" : "Faltan"} {plural(s.quantity, "pieza", "piezas")} de {s.product}
            </Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                {s.sizes_text && `${s.sizes_text} · `}{s.supplier}: {LABEL[s.reason].toLowerCase()} · lo aprobado: hasta {money(s.max_unit_usd)} por pieza
            </Typography>
            {!open && (
                <>
                    {s.others.length === 0 && <Typography sx={{ fontSize: 14, mt: 1 }}>Nadie más nos ha vendido este producto. Si encuentras a alguien, tócalo aquí abajo.</Typography>}
                    {s.others.map((o, i) => (
                        <Stack key={o.supplier_id} direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }} sx={{ borderTop: `1px solid ${t.line}`, mt: 1.25, pt: 1.25 }}>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{o.supplier}</Typography>
                                <Stack direction="row" alignItems="baseline" gap={0.75}>
                                    {(o.said_no || o.over_max) && <Dot size={8} color={t.amber} />}
                                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                                        {o.last_cost === null ? "Sin precio anterior" : `Último precio: ${money(o.last_cost)}`}{o.over_max && " · más caro que lo aprobado"}{o.said_no && " · ya dijo que no"}
                                    </Typography>
                                </Stack>
                            </Box>
                            <Stack direction="row" gap={1}>
                                {o.whatsapp_url && <Button component="a" href={o.whatsapp_url} target="_blank" rel="noopener noreferrer" variant="outlined"
                                    sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>Preguntarle</Button>}
                                <Button variant={i ? "outlined" : "contained"} disableElevation disabled={busy} onClick={() => start(o.supplier_id, o.last_cost)}
                                    sx={{ ...(i ? lineSx(t) : inkSx(t)), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>Sí tiene</Button>
                            </Stack>
                        </Stack>
                    ))}
                    <Stack direction="row" gap={2} flexWrap="wrap" sx={{ mt: 1.5 }}>
                        <TextAction disabled={busy} onClick={() => start(null, null)} sx={{ fontSize: 14, py: 0.5 }}>Elegir otro proveedor</TextAction>
                        <TextAction disabled={busy} onClick={drop} sx={{ fontSize: 14, py: 0.5 }}>Déjalo para otro viaje</TextAction>
                    </Stack>
                </>
            )}
            {open && (
                <Stack gap={1.5} sx={{ mt: 1.5, ...appear }}>
                    <TextField select size="small" label="¿Quién lo tiene?" value={supplier ?? ""} onChange={(e) => { setSupplier(Number(e.target.value)); setOver(null); }} sx={{ maxWidth: 380 }}
                        helperText={suppliers.length ? undefined : "Todavía no hay proveedores: créalo en Finanzas › Proveedores."}>
                        {suppliers.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}
                    </TextField>
                    <Amounts sizes={s.sizes} got={got} set={setGot} ask="¿Cuántas le compras?" />
                    <TextField size="small" label="¿Cuánto cuesta cada una?" value={cost} onChange={(e) => { setCost(e.target.value); setOver(null); }} sx={{ width: 220 }}
                        slotProps={{ htmlInput: { inputMode: "decimal" }, input: { startAdornment: <Box component="span" sx={{ mr: 0.5 }}>$</Box> } }} />
                    <When day={day} hour={hour} today={today} setDay={setDay} setHour={setHour} />
                    {error && <Typography role="alert" sx={{ fontSize: 13, color: t.red }}>{error}</Typography>}
                    {over && (
                        <Stack role="alert" direction="row" alignItems="center" gap={0.75}>
                            <Dot color={t.amber} /><Typography sx={{ fontSize: 14 }}><b>Más caro:</b> {over} ¿Lo compras igual?</Typography>
                        </Stack>
                    )}
                    <Stack direction={{ xs: "column-reverse", sm: "row" }} gap={1}>
                        <Button variant="outlined" disabled={busy} onClick={() => setOpen(false)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                        <Button variant="contained" disableElevation disabled={busy} onClick={() => buy(!!over)} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                            {busy ? "Guardando…" : over ? "Sí, comprarlo igual" : "Pedírselo"}
                        </Button>
                    </Stack>
                </Stack>
            )}
        </Box>
    );
};
