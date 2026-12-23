// src/components/orders/OrderCostsCard.tsx
// Lo que cuesta y lo que deja un pedido (dueño, 22/12/2026; FICHA-COSTOS-ENCOMIENDAS, paso 1), en la pestaña de pagos:
// - «Envío por MRW» (o Zoom), para el Admin y el Gerente: cuánto cobró y de dónde sale el número («Leído de la guía», «Corregido por
//   el Admin» o «Estimado»), por qué quedó «Por revisar» y «Corregir», con su motivo y su historial.
// - «Lo que te deja este pedido», solo para el Admin. El servidor no le manda la ganancia a nadie más: aquí no se esconde, no llega.
import React, { useCallback, useEffect, useState } from "react";
import {
    Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, Paper, Radio, RadioGroup, Skeleton, Stack, TextField, Typography,
    useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { toast } from "react-toastify";
import { shareText } from "../../common/courierRun";
import { request } from "../../common/request";
import { money } from "../finance/finance";
import { inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";

type CourierCost = {
    company: string | null; usd: number; source: "guide" | "corrected" | "estimated" | "review"; label: string;
    /** No hay ningún número: ni la guía leída ni el promedio puesto */
    missing: boolean;
    /** «yes» (entregado), «later» (no ha terminado) o «no» (no se entregó: suma solo lo que cobraron de verdad, nunca el promedio) */
    counts: "yes" | "later" | "no";
    /** Si se subió la foto de la guía */
    has_guide: boolean;
    reading: boolean; note: string | null; reasons: string[];
    amount: number | null; currency: "USD" | "VES" | null; rate: number | null; amount_usd: number | null; guide_number: string | null; rate_for_day: number | null;
    corrected: { by: string | null; at: string | null; reason: string | null } | null;
    photo_changed: boolean;
    /** Corregido, pero con el mismo número de guía que ese otro pedido */
    repeated_in: string | null;
    /** before_usd null: antes no se sabía cuánto cobraron */
    history: { at: string | null; user: string | null; before_usd: number | null; after_usd: number; reason: string | null }[];
};

type Profit = {
    outcome: "delivered" | "not_delivered" | "open"; sale: number; refunded: number; product: number; product_missing: boolean; product_provisional: boolean;
    trips: number; trips_count: number; trips_missing: number; trips_missing_usd: number; courier: number; courier_source: string | null; commissions: number; result: number;
    /** Las carreras de encomiendas en las que va: el precio del viaje y entre cuántos pedidos. Un servidor sin actualizar no lo manda */
    trip_shares?: { total: number; orders: number }[];
};

type Costs = { courier: CourierCost | null; profit?: Profit | null };

const POLL_MS = 5000;
const NO_ANSWER = "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.";
const number = (v: number, max = 2) => new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: max }).format(v);
/** Lo que se resta, con su signo; en cero, sin él. */
const less = (v: number) => money(v ? -v : 0);
const when = (at: string | null) => (at ? new Date(at.replace(" ", "T")).toLocaleString("es-VE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
const inBs = (c: CourierCost) => (c.currency === "VES" && c.amount !== null && c.rate !== null ? `Bs ${number(c.amount)} a la Binance de ese día (${number(c.rate, 4)})` : null);

const Row: React.FC<{ label: string; value: string; note?: string | null; strong?: boolean; bad?: boolean }> = ({ label, value, note, strong, bad }) => {
    const t = useTokens();
    return (
        <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={2} sx={{ py: 0.5 }}>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 14, fontWeight: strong ? 700 : 400, color: t.ink }}>{label}</Typography>
                {note && <Typography sx={{ fontSize: 13, color: t.muted }}>{note}</Typography>}
            </Box>
            <Typography sx={{ fontSize: strong ? 18 : 14, fontWeight: strong ? 700 : 500, whiteSpace: "nowrap", color: bad ? t.red : t.ink, fontFeatureSettings: '"tnum"' }}>{value}</Typography>
        </Stack>
    );
};

const Signal: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.75 }}>
        <Box sx={{ pt: "5px" }}><Dot color={color} size={8} /></Box>
        <span>{children}</span>
    </Stack>
);

/** Lo que cobraron de verdad: leído de la guía o corregido. */
const isReal = (source: string | null) => source === "guide" || source === "corrected";

/** Cuándo suma lo del envío, en un pedido que no está entregado. */
const countsText = (c: CourierCost) => {
    if (c.counts === "later") return isReal(c.source) ? "Se suma cuando el pedido termine, se entregue o no." : "Se suma cuando el pedido se entregue.";
    if (isReal(c.source) && c.usd === 0) return "No suma nada: quedó en $0.";
    if (isReal(c.source)) return "Se suma aunque el pedido no se entregó: ya lo cobraron.";
    return c.has_guide ? "Por ahora no se suma nada." : "No se suma nada. Si llegó a salir por la oficina, escribe cuánto cobraron con «Corregir».";
};

const CorrectDialog: React.FC<{ open: boolean; orderId: number; courier: CourierCost; onClose: () => void; onSaved: (c: Costs) => void }> = ({ open, orderId, courier, onClose, onSaved }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const [amount, setAmount] = useState("");
    const [currency, setCurrency] = useState<"USD" | "VES">("USD");
    const [reason, setReason] = useState("");
    const [tried, setTried] = useState(false);
    const [busy, setBusy] = useState(false);
    const company = courier.company ?? "MRW o Zoom";

    useEffect(() => {
        if (!open) return;
        setAmount(courier.amount !== null ? String(courier.amount) : "");
        setCurrency(courier.currency ?? "USD");
        setReason("");
        setTried(false);
        // solo al abrir: una lectura que llega mientras escribe no le cambia lo escrito
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const value = Number(amount);
    const badAmount = amount.trim() === "" || !Number.isFinite(value) || value < 0;
    const badReason = reason.trim().length < 3;
    const rate = courier.rate_for_day;

    const save = async () => {
        setTried(true);
        if (badAmount || badReason) return;
        setBusy(true);
        try {
            const { status, response } = await request(`/orders/${orderId}/courier-cost`, "PUT", { amount: value, currency, reason: reason.trim() });
            const data = await response.json().catch(() => null);
            if (status === 200 && data?.data) {
                toast.success(data.message);
                onSaved(data.data);
                onClose();
            } else {
                const first = data?.errors ? (Object.values(data.errors)[0] as string[])[0] : null;
                toast.error(first ?? data?.message ?? "No se pudo guardar.");
            }
        } catch {
            toast.error("No se logró conectar con el servidor.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" fullScreen={phone}>
            <DialogTitle>¿Cuánto cobró {company}?</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ pt: 1 }}>
                    <RadioGroup row aria-label="Moneda" value={currency} onChange={(e) => setCurrency(e.target.value as "USD" | "VES")}>
                        <FormControlLabel value="USD" control={<Radio />} label="Dólares" sx={tapSx} />
                        <FormControlLabel value="VES" control={<Radio />} label="Bolívares" sx={tapSx} />
                    </RadioGroup>
                    <TextField autoFocus fullWidth type="number" label={currency === "VES" ? "Monto en bolívares" : "Monto en dólares"} value={amount} onChange={(e) => setAmount(e.target.value)}
                        error={tried && badAmount} slotProps={{ htmlInput: { min: 0, step: 0.01, inputMode: "decimal" } }}
                        helperText={tried && badAmount ? "Escribe el monto." : currency !== "VES" ? "El total que se le pagó a la oficina."
                            : rate === null ? "Falta la tasa Binance de ese día: escríbelo en dólares."
                            : `${badAmount ? "" : `Son ${money(Math.round((value / rate) * 100) / 100)}. `}A la Binance del día de la guía: ${number(rate, 4)}.`} />
                    <TextField fullWidth multiline minRows={2} label="Por qué lo corriges" value={reason} onChange={(e) => setReason(e.target.value)} error={tried && badReason}
                        helperText={tried && badReason ? "Escribe el motivo." : "Queda en el historial del pedido."} slotProps={{ htmlInput: { maxLength: 255 } }} />
                </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
                <Button variant="outlined" onClick={onClose} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>{busy ? "Guardando…" : "Guardar"}</Button>
            </DialogActions>
        </Dialog>
    );
};

const CourierSection: React.FC<{ orderId: number; c: CourierCost; onSaved: (c: Costs) => void }> = ({ orderId, c, onSaved }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const [history, setHistory] = useState(false);
    const real = isReal(c.source);
    // No se entregó y no se sabe cuánto cobraron: no suma nada, y el promedio ni se enseña
    const unknown = c.counts === "no" && !real;
    const write = c.missing || unknown ? "Escribe cuánto fue con «Corregir»." : null;
    const read = !real && c.amount !== null ? (c.currency === "VES" ? `Bs ${number(c.amount)}` : c.currency === "USD" ? money(c.amount) : number(c.amount)) : null;

    return (
        <div>
            <Row label={`Envío por ${c.company ?? "MRW o Zoom"}`} value={unknown ? (c.has_guide ? "Falta" : "Sin dato") : c.missing ? "Falta" : money(c.usd)} strong
                note={unknown ? (c.has_guide ? "Falta saber cuánto cobraron" : "No tiene foto de la guía") : c.missing ? "Sin la guía leída y sin el promedio puesto" : [c.label, inBs(real ? c : { ...c, amount: null })].filter(Boolean).join(" · ")} />
            {c.reading && <Typography role="status" sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>Leyendo la guía…{unknown ? "" : " Mientras tanto cuenta el promedio."}</Typography>}
            {c.source === "review" && (
                <Signal color={t.amber}>
                    <b>Por revisar.</b> {c.reasons.join(" ")}{read ? ` En la guía se leyó ${read}.` : ""} {write ?? "Mientras tanto cuenta el promedio."}
                </Signal>
            )}
            {c.note && <Signal color={t.gray}>{c.note} {write ?? "Cuenta el promedio."}</Signal>}
            {c.corrected && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{[c.corrected.by, when(c.corrected.at)].filter(Boolean).join(", ")}: {c.corrected.reason}</Typography>}
            {c.repeated_in && <Signal color={t.amber}>Ese número de guía también está en el pedido {c.repeated_in}. Revisa que no se cuente dos veces.</Signal>}
            {c.counts !== "yes" && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{countsText(c)}</Typography>}
            {c.photo_changed && <Signal color={t.amber}>Cambiaron la foto de la guía después de esta corrección. Mírala por si el monto es otro.</Signal>}
            <Stack direction="row" gap={2} alignItems="center" flexWrap="wrap" sx={{ mt: 1.25 }}>
                <Button variant="outlined" onClick={() => setOpen(true)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Corregir</Button>
                {c.history.length > 0 && <TextAction onClick={() => setHistory(!history)} aria-expanded={history}>{history ? "Ocultar el historial" : "Ver el historial"}</TextAction>}
            </Stack>
            {history && (
                <Stack spacing={0.75} sx={{ mt: 1 }}>
                    {c.history.map((h, i) => (
                        <Typography key={i} sx={{ fontSize: 13, color: t.muted }}>{[when(h.at), h.user].filter(Boolean).join(" · ")}: {h.before_usd === null ? `antes no se sabía; quedó en ${money(h.after_usd)}` : `de ${money(h.before_usd)} a ${money(h.after_usd)}`}. {h.reason}</Typography>
                    ))}
                </Stack>
            )}
            <CorrectDialog open={open} orderId={orderId} courier={c} onClose={() => setOpen(false)} onSaved={onSaved} />
        </div>
    );
};

const ProfitSection: React.FC<{ p: Profit; courier: CourierCost | null }> = ({ p, courier }) => {
    const t = useTokens();
    if (p.outcome === "open") {
        return (
            <div>
                <Typography variant="h6" fontWeight="bold">Lo que te deja este pedido</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted }}>Se calcula cuando el pedido termine.</Typography>
            </div>
        );
    }
    return (
        <div>
            <Typography variant="h6" fontWeight="bold" sx={{ mb: 0.5 }}>Lo que te deja este pedido</Typography>
            <Row label="Venta" value={money(p.sale)} note={p.outcome === "not_delivered" ? "No se entregó" : p.refunded > 0 ? `Ya sin ${money(p.refunded)} que se devolvieron` : null} />
            <Row label="Producto" value={less(p.product)} note={p.product_missing ? "Falta el costo: registra su compra en Inventario" : p.product_provisional ? "Con el costo de la última compra" : null} />
            <Row label={p.trips_count > 1 ? `Carreras (${p.trips_count})` : "Carrera"} value={less(p.trips)}
                note={[shareText(p.trip_shares), p.trips_missing > 0 ? `${p.trips_missing === 1 ? "Una carrera no tiene" : `${p.trips_missing} carreras no tienen`} costo todavía: en promedio serían ${money(p.trips_missing_usd)} más` : null].filter(Boolean).join(" · ")} />
            {courier && <Row label={`Envío por ${courier.company ?? "MRW o Zoom"}`} value={less(p.courier)} note={p.courier_source === null ? (isReal(courier.source) ? "Se suma en el recálculo de la madrugada" : courier.has_guide ? "Falta saber cuánto cobraron" : "Sin foto de la guía: no se suma nada") : courier.missing ? "Falta" : courier.label} />}
            <Row label="Comisiones" value={less(p.commissions)} />
            <Divider sx={{ my: 0.5, borderColor: t.line }} />
            <Row label="Te queda, antes de publicidad" value={money(p.result)} strong bad={p.result < 0}
                note={p.product_missing || p.trips_missing > 0 || (courier && (p.courier_source === null ? courier.has_guide || isReal(courier.source) : courier.missing)) ? "Faltan costos por sumar (arriba): va a ser menos" : null} />
        </div>
    );
};

export const OrderCostsCard: React.FC<{ orderId: number; /** cambia cuando cambia algo del pedido que mueve estos números */ stamp: string }> = ({ orderId, stamp }) => {
    const [data, setData] = useState<Costs | null>(null);
    const [failed, setFailed] = useState<string | null>(null);
    const [retrying, setRetrying] = useState(false);

    const load = useCallback(async () => {
        let why = NO_ANSWER;
        try {
            const { status, response } = await request(`/orders/${orderId}/costs`, "GET");
            if (status !== 200) {
                why = status === 403 ? "Tu cuenta no tiene permiso para verlo." : "El servidor no pudo contestar. Vuelve a intentar en un momento.";
                throw new Error();
            }
            setData((await response.json()).data);
            setFailed(null);
        } catch {
            setFailed(why);
        }
    }, [orderId]);

    const retry = async () => {
        setRetrying(true);
        await load();
        setRetrying(false);
    };
    const again = <TextAction onClick={retry} disabled={retrying}>{retrying ? "Reintentando…" : "Reintentar"}</TextAction>;

    useEffect(() => { load(); }, [load, stamp]);
    const reading = !!data?.courier?.reading;
    useEffect(() => {
        if (!reading) return;
        const id = setInterval(load, POLL_MS);
        return () => clearInterval(id);
    }, [reading, load]);

    // Al Gerente, un pedido que no es una encomienda no le dice nada
    if (data && !data.courier && !data.profit) return null;

    return (
        <Paper elevation={0} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 4, bgcolor: "background.paper", mb: 3, boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}>
            {!data ? (failed ? (
                <Stack spacing={1} alignItems="flex-start">
                    <Typography role="alert" sx={{ fontSize: 14 }}>No se pudo cargar lo que cuesta este pedido. {failed}</Typography>
                    {again}
                </Stack>
            ) : (
                <Stack spacing={1} aria-busy="true"><Skeleton width="50%" /><Skeleton /><Skeleton /></Stack>
            )) : (
                <Stack spacing={2} divider={<Divider flexItem />}>
                    {failed && (
                        <Stack direction="row" gap={2} alignItems="center" flexWrap="wrap">
                            <Typography role="alert" sx={{ fontSize: 13 }}>No se pudo actualizar. Lo que ves puede no estar al día.</Typography>
                            {again}
                        </Stack>
                    )}
                    {data.courier && <CourierSection orderId={orderId} c={data.courier} onSaved={setData} />}
                    {data.profit && <ProfitSection p={data.profit} courier={data.courier} />}
                </Stack>
            )}
        </Paper>
    );
};
