// src/components/clients/UnreportedSalesSection.tsx
// CLIENTE · S5 «La venta no reportada se cobra» (estudio de la seguridad del inventario, pregunta 12 con las recomendadas): en
// «Piezas en la calle», arriba de lo demás, cada pedido cuyo cliente tocó «Sí, me lo entregaron», con sus pruebas y cuatro
// botones: «Cobrar la venta a la agencia» (con dos señales o tu nota), «Marcar entregado», «Falsa alarma» y «Esperar». Nada se
// cobra solo: decides tú. Mientras no decidas, su precio queda retenido en el cierre de la agencia («Soltar», en el cierre).
// Revisión: la ventana de cobro muestra el monto que de verdad se cobra, con su desglose; «Abrir el pedido» para pasarlo a
// «Entregado» después de «Marcar entregado»; y los cobros que todavía no se pagaron se pueden deshacer.
import { useCallback, useEffect, useState } from "react";
import { Box, Button, Collapse, Dialog, Stack, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { cardSx, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, Section, TextAction } from "../ui/designParts";
import { fmt } from "../meta-ads/metaAds";
import { AlarmChat, AlarmFacts, AlarmStory } from "./AlarmEvidence";
import { CLIENTS_EVENT, clientsApi, clientsChanged, type ChargedSale, type OwnerSales, type UnreportedSale } from "./clientsApi";
import { OrderDialog } from "../orders/OrderDialog";

const ChargeDialog = ({ sale, onClose, onDone }: { sale: UnreportedSale; onClose: () => void; onDone: () => void }) => {
    const t = useTokens();
    // Lo que se cobra si no lo cambias (el servidor lo calcula igual): venta + carreras ya aprobadas − lo ya cobrado por la pieza
    const suggested = sale.suggested ?? { sale: sale.sale_price, trips: 0, already: 0, total: sale.sale_price };
    const [amount, setAmount] = useState(String(suggested.total));
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const needsNote = !sale.can_charge;
    const save = async () => {
        const n = Number(amount.replace(",", "."));
        if (!Number.isFinite(n) || n < 0) {
            toast.error("Escribe un monto válido.");
            return;
        }
        setBusy(true);
        const res = await clientsApi.decide(sale.id, "charge", note.trim() || undefined, n === suggested.total ? null : n);
        setBusy(false);
        if (res.ok) {
            toast.success(res.message ?? "Listo.");
            onDone();
        } else {
            toast.error(res.message ?? "No se pudo guardar.");
        }
    };

    return (
        <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth PaperProps={{ sx: { p: 2.5, borderRadius: "14px" } }}>
            <Typography sx={{ fontSize: 18, fontWeight: 600 }}>¿Cobrarle {sale.order} a {sale.agency ?? "la agencia"}?</Typography>
            <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, fontSize: 14, color: t.ink, "& li": { mt: 0.5 } }}>
                <li>Se descuenta de su cierre semanal; si no alcanza, sigue en el siguiente.</li>
                <li>Las carreras de esa salida dejan de pagarse; si su semana ya se aprobó, su precio se suma al cobro.</li>
                <li>Si la pieza tampoco volvió, se cierra con este mismo cobro (un solo descuento).</li>
                <li>La venta cuenta como entregada en tus números y en las reglas de Meta.</li>
                <li>La agencia ve el pedido, la fecha y «Se comprobó la entrega», nunca de dónde salió la prueba.</li>
            </Box>
            <Box sx={{ mt: 2, fontSize: 14 }} aria-label="De dónde sale el monto">
                <Stack direction="row" justifyContent="space-between"><span>Precio de venta (sin el envío)</span><span>{fmt.money(suggested.sale)}</span></Stack>
                {suggested.trips > 0 && <Stack direction="row" justifyContent="space-between"><span>+ Carreras de una semana ya aprobada</span><span>{fmt.money(suggested.trips)}</span></Stack>}
                {suggested.already > 0 && <Stack direction="row" justifyContent="space-between"><span>− Ya se le cobró por la pieza</span><span>{fmt.money(suggested.already)}</span></Stack>}
                <Stack direction="row" justifyContent="space-between" sx={{ fontWeight: 600, borderTop: `1px solid ${t.line}`, mt: 0.5, pt: 0.5 }}><span>Se le cobra</span><span>{fmt.money(suggested.total)}</span></Stack>
            </Box>
            <TextField label="Monto a descontar (US$)" value={amount} onChange={(e) => setAmount(e.target.value)} size="small" sx={{ mt: 1.5 }} fullWidth
                helperText={suggested.already > 0 && Number(amount.replace(",", ".")) !== suggested.total
                    ? `Ojo: ya se le cobraron ${fmt.money(suggested.already)} por la pieza. Lo que escribas se cobra aparte de eso.`
                    : "Si lo cambias, se cobra exactamente lo que escribas."} inputProps={{ inputMode: "decimal" }} />
            <TextField label={needsNote ? "Tu nota: por qué cobras (obligatoria)" : "Nota (opcional)"} value={note} onChange={(e) => setNote(e.target.value)}
                size="small" sx={{ mt: 1.5 }} fullWidth multiline minRows={2} inputProps={{ maxLength: 500 }}
                helperText={needsNote ? "Solo está la respuesta del cliente: hace falta otra señal o tu nota (10 letras o más)." : undefined} />
            <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
                <Button onClick={onClose} disabled={busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                <Button onClick={save} disabled={busy || (needsNote && note.trim().length < 10)} variant="contained" disableElevation
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>{busy ? "Guardando…" : "Cobrar"}</Button>
            </Stack>
        </Dialog>
    );
};

const SaleCard = ({ sale, onChanged }: { sale: UnreportedSale; onChanged: () => void }) => {
    const t = useTokens();
    const [more, setMore] = useState(false);
    const [orderOpen, setOrderOpen] = useState(false);
    const [charging, setCharging] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const decide = async (decision: "delivered" | "false_alarm" | "wait") => {
        setBusy(decision);
        const res = await clientsApi.decide(sale.id, decision);
        setBusy(null);
        if (res.ok) {
            toast.success(res.message ?? "Listo.");
            clientsChanged();
            onChanged();
        } else {
            toast.error(res.message ?? "No se pudo guardar.");
        }
    };

    return (
        <Box sx={{ ...cardSx(t), p: 2, mt: 1, borderLeft: `4px solid ${t.red}` }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Dot color={t.red} />
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{sale.order}</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted }}>{[sale.products, sale.agency, sale.rider ? `lo llevaba ${sale.rider}` : null].filter(Boolean).join(" · ")}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 14, mt: 0.75 }}>
                El cliente tocó «Sí, me lo entregaron»{sale.answered_at ? ` el ${sale.answered_at}` : ""}, pero el pedido se {sale.trigger === "Rechazado" ? "rechazó" : "canceló"}.
                Precio de venta: <b>{fmt.money(sale.sale_price)}</b>.
            </Typography>

            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.25 }}>Las señales</Typography>
            <Stack spacing={0.25} sx={{ mt: 0.25 }}>
                {sale.signals.map((s) => (
                    <Stack key={s.key} direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13 }}>
                        <Dot color={t.ink} size={6} /><span>{s.label}</span>
                    </Stack>
                ))}
                {!sale.can_charge && (
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13 }}>
                        <Dot color={t.amber} size={8} /><span>Falta una segunda señal para cobrar (o tu nota con el porqué).</span>
                    </Stack>
                )}
            </Stack>
            <Typography sx={{ fontSize: 13, mt: 1 }}>
                <Box component="span" sx={{ color: t.muted }}>La líder: </Box>
                {sale.leader_finding_label ? `${sale.leader_finding_label}${sale.leader_note ? ` («${sale.leader_note}»)` : ""}` : "todavía no lo revisa."}
            </Typography>
            <Typography sx={{ fontSize: 13, mt: 0.5 }}>
                <Box component="span" sx={{ color: t.muted }}>Pagos a la empresa: </Box>
                {sale.payments.receipts > 0 ? `${plural(sale.payments.receipts, "comprobante", "comprobantes")} (${sale.payments.receipt_status.join(", ")})` : "ningún comprobante."}
            </Typography>

            <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                <TextAction onClick={() => setMore((v) => !v)} aria-expanded={more} sx={{ fontSize: 13 }}>{more ? "Ocultar el detalle" : "Ver qué pasó y lo que escribió el cliente"}</TextAction>
                {/* «Marcar entregado» no cambia el pedido: desde aquí lo abres y lo pasas a «Entregado» con su comprobante */}
                <TextAction onClick={() => setOrderOpen(true)} sx={{ fontSize: 13 }}>Abrir el pedido</TextAction>
            </Stack>
            {orderOpen && <OrderDialog id={sale.order_id} open={orderOpen} setOpen={setOrderOpen} />}
            <Collapse in={more} unmountOnExit>
                <Box sx={{ mt: 1.5 }}>
                    <AlarmStory a={sale} />
                    <Box sx={{ mt: 1.5 }}><AlarmFacts a={sale} /></Box>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.5, mb: 0.5 }}>Lo que escribió el cliente después (hora de Venezuela)</Typography>
                    <AlarmChat a={sale} />
                </Box>
            </Collapse>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.75 }} flexWrap="wrap" useFlexGap>
                <Button onClick={() => setCharging(true)} disabled={!!busy} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                    Cobrar la venta a la agencia
                </Button>
                <Button onClick={() => decide("delivered")} disabled={!!busy || !sale.can_deliver} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}
                    title={sale.can_deliver ? "Hay un pago a la empresa: la agencia no mintió. No se le cobra; después abre el pedido y pásalo a «Entregado»" : "No hay ningún comprobante de un pago a la empresa"}>
                    {busy === "delivered" ? "Guardando…" : "Marcar entregado"}
                </Button>
                <Button onClick={() => decide("false_alarm")} disabled={!!busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>
                    {busy === "false_alarm" ? "Guardando…" : "Falsa alarma"}
                </Button>
                <Button onClick={() => decide("wait")} disabled={!!busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>
                    {busy === "wait" ? "Guardando…" : "Esperar 2 días"}
                </Button>
            </Stack>
            {charging && <ChargeDialog sale={sale} onClose={() => setCharging(false)} onDone={() => { setCharging(false); clientsChanged(); onChanged(); }} />}
        </Box>
    );
};

/** Revisión: los cobros que todavía no se pagaron en el cierre de la agencia, con «Deshacer» (vuelven a «por decidir»). */
const ChargedList = ({ charged, onChanged }: { charged: ChargedSale[]; onChanged: () => void }) => {
    const t = useTokens();
    const [busy, setBusy] = useState<number | null>(null);
    const undo = async (c: ChargedSale) => {
        if (!window.confirm(`¿Deshacer el cobro de ${c.order}? Vuelve a «por decidir» y sus carreras se le pagan otra vez.`)) return;
        setBusy(c.charge_id);
        const res = await clientsApi.undoCharge(c.charge_id);
        setBusy(null);
        if (res.ok) {
            toast.success("Listo: el cobro se deshizo y vuelve a estar por decidir.");
            clientsChanged();
            onChanged();
        } else {
            toast.error(res.message ?? "No se pudo deshacer.");
        }
    };

    return (
        <Box sx={{ mt: 1.5 }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Cobradas, todavía sin pagar el cierre (se pueden deshacer)</Typography>
            {charged.map((c) => (
                <Stack key={c.charge_id} direction="row" spacing={1} alignItems="center" sx={{ fontSize: 13, mt: 0.5 }} flexWrap="wrap" useFlexGap>
                    <Dot color={t.ink} size={6} />
                    <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{c.order}{c.agency ? ` · ${c.agency}` : ""} · {fmt.money(c.amount)}</Box>
                    {c.can_undo ? (
                        <TextAction onClick={() => undo(c)} disabled={busy !== null} sx={{ fontSize: 13 }}>{busy === c.charge_id ? "Deshaciendo…" : "Deshacer"}</TextAction>
                    ) : (
                        <Box component="span" sx={{ color: t.muted }}>No se deshace: también cerró la pieza que no volvió</Box>
                    )}
                </Stack>
            ))}
        </Box>
    );
};

export const UnreportedSalesSection = () => {
    const t = useTokens();
    const [data, setData] = useState<OwnerSales | null>(null);
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
        const res = await clientsApi.owner();
        if (res.ok && res.data) {
            setData(res.data);
            setFailed(false);
        } else {
            setFailed(true);
        }
    }, []);
    useEffect(() => {
        load();
        const onChange = () => load();
        window.addEventListener(CLIENTS_EVENT, onChange);
        return () => window.removeEventListener(CLIENTS_EVENT, onChange);
    }, [load]);

    if (failed && !data) {
        return (
            <Section name="Posibles ventas no reportadas">
                <Typography sx={{ fontSize: 13, color: t.muted }}>No se pudieron leer. <TextAction onClick={load}>Reintentar</TextAction></Typography>
            </Section>
        );
    }
    const charged = data?.charged ?? [];
    if (!data || (data.items.length === 0 && data.waiting.length === 0 && data.charged_month === 0 && charged.length === 0)) return null;

    return (
        <Section dot={data.items.length ? t.red : undefined} name="Posibles ventas no reportadas"
            hint={data.items.length ? `${data.items.length} por decidir` : undefined}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                El cliente dice que sí recibió su pedido, pero se canceló. Mientras no decidas, su precio queda retenido en el cierre de la agencia.
                {data.charged_month > 0 && <> Recuperado este mes: <Box component="b" sx={{ color: t.ink }}>{fmt.money(data.recovered_month)}</Box> ({plural(data.charged_month, "cobro", "cobros")}).</>}
            </Typography>
            {data.items.length === 0 && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Nada por decidir ahora.</Typography>}
            {data.items.map((s) => <SaleCard key={s.id} sale={s} onChanged={load} />)}
            {data.waiting.length > 0 && (
                <Box sx={{ mt: 1.5 }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Esperando (te vuelven a salir solas)</Typography>
                    {data.waiting.map((s) => (
                        <Stack key={s.id} direction="row" spacing={1} alignItems="baseline" sx={{ fontSize: 13, mt: 0.5 }}>
                            <Dot color={t.amber} size={8} /><span>{s.order} · {s.agency} · hasta el {s.wait_until}</span>
                        </Stack>
                    ))}
                </Box>
            )}
            {charged.length > 0 && <ChargedList charged={charged} onChanged={load} />}
        </Section>
    );
};
