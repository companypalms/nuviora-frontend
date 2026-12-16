// src/pages/admin/AutoAttentionPage.tsx
// La IA como primera línea, etapa B («Confirmar con el botón», sin IA; dueño, 15/12/2026: «apruebo todo»). «Atención automática»
// (/atencion-automatica, solo el dueño) responde: «¿Cuántos pedidos se confirman solos con el botón, y cuáles pasan a una
// vendedora?». Arriba, lo que falta para que funcione (crear la plantilla en Meta, elegir los productos, encender); el marcador
// de hoy; los productos; las plantillas; y lo que pasó con cada toque de hoy. Nace apagado: lo enciende el dueño. Las reglas,
// en el servidor (app/Services/Attention/ConfirmByButton.php).
import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Checkbox, Dialog, FormControlLabel, Skeleton, Stack, Typography } from "@mui/material";
import { ContentCopyRounded, ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { appear, cardSx, geist, inkSx, lineSx, plural, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { Dot, NumberedSteps, Scoreboard, Section, TextAction } from "../../components/ui/designParts";
import { attentionApi, AttentionRow, AttentionState, AttentionTemplate } from "../../components/attention/attentionApi";

const since = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)} a las ${s.slice(11, 16)}` : null);

/** El color de cada estado (siempre con su palabra al lado). */
const rowColor = (t: Tokens, s: AttentionRow["status"]) => ({
    done: t.green, seller: t.amber, skipped: t.gray, waiting_pay: t.ink, waiting_location: t.ink, ready: t.ink,
}[s]);

/** La plantilla, con su texto para crearla en Meta (la nueva) y cómo está. */
const TemplateCard: React.FC<{ tpl: AttentionTemplate; t: Tokens; first: boolean }> = ({ tpl, t, first }) => {
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(tpl.text);
            toast.success("Texto copiado.");
        } catch {
            toast.error("No se pudo copiar: selecciona el texto y cópialo a mano.");
        }
    };
    return (
        <Box sx={{ px: 2, py: 1.75, borderTop: first ? "none" : `1px solid ${t.line}` }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                <Dot color={tpl.active ? t.green : t.amber} />
                <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{tpl.name}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                {tpl.active ? "«Activa» en Meta." : tpl.status}
                {tpl.is_new ? " Es nueva: la creas tú en Meta (WhatsApp Manager › Plantillas), categoría Utilidad, idioma Español." : " Ya existe: es la que le pide la ubicación al que pagó por adelantado."}
            </Typography>
            {tpl.is_new && !tpl.active && (
                <Box sx={{ mt: 1.25, p: 1.5, bgcolor: t.soft, borderRadius: "8px" }}>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>Cuerpo del mensaje (tal cual):</Typography>
                    <Typography component="pre" sx={{ m: 0, mt: 0.5, fontSize: 14, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "inherit" }}>{tpl.text}</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 1 }}>
                        Botones de respuesta rápida, en este orden: {tpl.buttons.map((b) => `«${b}»`).join(", ")}.
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                        Ejemplos que pide Meta: {tpl.examples.map((e, i) => `{{${i + 1}}} = ${e}`).join(" · ")}.
                    </Typography>
                    <TextAction onClick={copy} sx={{ mt: 1, fontSize: 13, display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                        <ContentCopyRounded sx={{ fontSize: 15 }} /> Copiar el texto
                    </TextAction>
                </Box>
            )}
        </Box>
    );
};

/** La misión de ahora: lo único que falta (o el interruptor, si ya está todo). */
const Mission: React.FC<{ data: AttentionState; t: Tokens; onToggle: (on: boolean) => void; onRecheck: () => void; busy: boolean }> = ({ data, t, onToggle, onRecheck, busy }) => {
    const missingTpl = data.templates.filter((x) => !x.active);
    const chosen = data.products.filter((p) => p.on).length;
    let title: string;
    let why: string;
    let action: React.ReactNode;
    if (missingTpl.length > 0) {
        title = missingTpl.some((x) => x.is_new) ? "Crea la plantilla nueva en Meta" : `Activa «${missingTpl[0].name}» en Meta`;
        why = "Sin la plantilla «Activa» en Meta, el sistema no confirma nada solo: todo lo atiende la vendedora, como hoy. Cuando Meta la apruebe, toca «Revisar en Meta».";
        action = <Button variant="contained" disableElevation disabled={busy} onClick={onRecheck} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>Revisar en Meta</Button>;
    } else if (chosen === 0) {
        title = "Elige los productos";
        why = "Solo se confirman solos los pedidos cuyos productos estén marcados abajo, en «Productos». Empieza con uno.";
        action = null;
    } else if (!data.on) {
        title = "Enciende «Confirmar con el botón»";
        why = `Está todo listo para ${plural(chosen, "producto", "productos")}. Apagado, todo lo atiende la vendedora, como hoy.`;
        action = <Button variant="contained" disableElevation disabled={busy} onClick={() => onToggle(true)} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>Encender</Button>;
    } else {
        title = "«Confirmar con el botón» está encendido";
        why = `Desde el ${since(data.since) ?? "hoy"}, en ${plural(chosen, "producto", "productos")}. Si algo no te gusta, apágalo: todo vuelve a la vendedora.`;
        action = <Button variant="outlined" disabled={busy} onClick={() => onToggle(false)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Apagar</Button>;
    }
    return (
        <Box sx={{ ...cardSx(t), p: 2, mt: 2.5, ...appear }}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Dot color={data.ready ? t.green : data.on ? t.amber : t.gray} />
                <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>{title}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75 }}>{why}</Typography>
            {data.on && !data.ready && missingTpl.length === 0 && chosen === 0 && (
                <Typography sx={{ fontSize: 13, color: t.ink, mt: 0.75 }}>Encendido, pero sin productos: no confirma nada todavía.</Typography>
            )}
            {action && <Box sx={{ mt: 1.5 }}>{action}</Box>}
            {data.on && missingTpl.length > 0 && (
                <Box sx={{ mt: 1.25 }}>
                    <TextAction onClick={() => onToggle(false)} disabled={busy} sx={{ fontSize: 13, color: t.muted }}>Apagar</TextAction>
                </Box>
            )}
        </Box>
    );
};

const ABOUT_ON = [
    "Cuando el cliente toca «Sí, confirmar pedido» en la confirmación de WhatsApp, el sistema le pregunta cómo va a pagar («Pago móvil», «Efectivo» u «Otra forma de pago»).",
    "Anota el pago por el total, como lo haría la vendedora, le pide la ubicación si falta y lo pasa a «Asignar a agencia».",
    "Solo pedidos a domicilio que pagan al recibir, en horario (nunca domingos ni feriados), con agencia y stock en su ciudad, que la vendedora todavía no trabajó y sin otro pedido en marcha del mismo cliente (puede ser un repetido).",
    "Si el cliente escribe cualquier cosa, cambia cómo paga o no contesta en 1 hora de trabajo, el pedido vuelve a su vendedora, con el motivo. También si después tiene una novedad, se cancela o lo rechaza.",
    "Esos pedidos quedan de la cuenta «Atención automática»: sin comisión. Nunca se le dice al cliente que es automático.",
];

export const AutoAttentionPage = () => {
    const t = useTokens();
    const { loadingSession } = useValidateSession();
    const [data, setData] = useState<AttentionState | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState<boolean | null>(null);

    const load = useCallback(async () => {
        const res = await attentionApi.state();
        if (res.ok && res.data) {
            setData(res.data);
            setError(null);
        } else {
            setError(res.message ?? "Sin respuesta");
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    const toggle = async (on: boolean) => {
        setBusy(true);
        const res = await attentionApi.toggle(on);
        setBusy(false);
        setConfirm(null);
        if (res.ok && res.data) {
            setData(res.data);
            toast.success(res.message ?? "Listo.");
        } else {
            toast.error(`No se guardó: ${res.message ?? "inténtalo otra vez."}`);
        }
    };

    const recheck = async () => {
        setBusy(true);
        const res = await attentionApi.recheck();
        setBusy(false);
        if (res.ok && res.data) {
            setData(res.data);
            const pending = res.data.templates.filter((x) => !x.active).length;
            toast[pending ? "info" : "success"](pending ? "Meta todavía no la tiene «Activa»." : "Las plantillas están «Activa» en Meta.");
        } else {
            toast.error(`No se pudo revisar: ${res.message ?? "inténtalo otra vez."}`);
        }
    };

    // Respuesta inmediata: la casilla cambia al tocarla; si el servidor falla, vuelve como estaba
    const toggleProduct = async (id: number) => {
        if (!data) return;
        const before = data;
        const products = data.products.map((p) => (p.id === id ? { ...p, on: !p.on } : p));
        setData({ ...data, products });
        const res = await attentionApi.products(products.filter((p) => p.on).map((p) => p.id));
        if (res.ok && res.data) {
            setData(res.data);
        } else {
            setData(before);
            toast.error(`No se guardó: ${res.message ?? "inténtalo otra vez."}`);
        }
    };

    const delivered = data?.score.delivered;

    return (
        <Layout>
            <Box sx={{ ...geist, color: t.ink, maxWidth: 640, mx: "auto", px: { xs: 0, sm: 1 }, py: 2, pb: 6 }}>
                <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>Atención automática</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                    ¿Cuántos pedidos se confirman solos con el botón, y cuáles pasan a una vendedora? Cuando el cliente toca «Sí, confirmar pedido», el
                    sistema lo lleva hasta «Asignar a agencia»; lo demás lo atiende su vendedora, como hoy.
                </Typography>

                {error && !data ? (
                    <Box role="alert" sx={{ ...cardSx(t), p: 3, mt: 2.5 }}>
                        <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir «Atención automática»</Typography></Stack>
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.</Typography>
                        <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2, textTransform: "none" }} onClick={load}>Reintentar</Button>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
                    </Box>
                ) : loadingSession || !data ? (
                    <Box aria-busy="true" aria-label="Cargando">
                        <Skeleton variant="rounded" height={120} sx={{ mt: 2.5 }} />
                        <Skeleton variant="rounded" height={64} sx={{ mt: 2 }} />
                        {[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={80} sx={{ mt: 1 }} />)}
                    </Box>
                ) : (
                    <>
                        <Mission data={data} t={t} busy={busy} onRecheck={recheck} onToggle={(on) => (on ? setConfirm(true) : setConfirm(false))} />

                        <Scoreboard tiles={[
                            { label: "Cerró solo hoy", value: data.score.closed_today, color: data.score.closed_today > 0 ? t.green : undefined,
                                help: "Los pedidos que hoy pasaron solos a «Asignar a agencia» porque el cliente tocó «Sí, confirmar pedido», eligió cómo paga y mandó su ubicación." },
                            { label: "Pasó a vendedoras hoy", value: data.score.to_sellers_today,
                                help: "Los toques de hoy que terminaron con la vendedora: no cumplían (por ejemplo, fuera de horario o sin stock), el cliente escribió algo o no contestó en 1 hora de trabajo. Abajo, el motivo de cada uno." },
                            { label: "Entregados (7 días)", value: delivered && delivered.closed > 0 ? `${delivered.delivered} de ${delivered.closed}` : "—",
                                help: "De los pedidos que cerró solo en los últimos 7 días, cuántos ya están «Entregado». Sirve para comparar con lo que entregan las vendedoras." },
                        ]} />

                        <Section name="Productos" hint="Donde vale «Confirmar con el botón»">
                            <Box sx={{ ...cardSx(t), px: 2, py: 1 }}>
                                {data.products.length === 0 ? (
                                    <Typography sx={{ fontSize: 14, color: t.muted, py: 1 }}>No hay productos con pedidos en los últimos 30 días.</Typography>
                                ) : data.products.map((p) => (
                                    <FormControlLabel key={p.id} sx={{ display: "flex", m: 0, minHeight: { xs: 48, sm: 40 } }}
                                        control={<Checkbox checked={p.on} onChange={() => toggleProduct(p.id)} sx={{ color: t.faint, "&.Mui-checked": { color: t.ink } }} />}
                                        label={<Typography sx={{ fontSize: 14 }}>{p.name}<Box component="span" sx={{ color: t.muted, fontSize: 12 }}>{p.orders_30d ? ` · ${plural(p.orders_30d, "pedido", "pedidos")} en 30 días` : ""}</Box></Typography>} />
                                ))}
                                <Typography sx={{ fontSize: 12, color: t.muted, pb: 0.75 }}>Un pedido se confirma solo si todos sus productos están marcados. Quitar uno devuelve a la vendedora lo que estaba en marcha.</Typography>
                            </Box>
                        </Section>

                        <Section name="Hoy" hint={data.today.length ? plural(data.today.length, "toque", "toques") : undefined}>
                            {data.today.length === 0 ? (
                                <Box sx={{ ...cardSx(t), p: 2 }}>
                                    <Typography sx={{ fontSize: 14, color: t.muted }}>
                                        {data.on ? "Nadie tocó «Sí, confirmar pedido» hoy en tus productos." : "Apagado: hoy todo lo atiende la vendedora."}
                                    </Typography>
                                </Box>
                            ) : (
                                <Box sx={{ ...cardSx(t) }}>
                                    {data.today.map((r, i) => (
                                        <Box key={r.id} sx={{ px: 2, py: 1.25, borderTop: i === 0 ? "none" : `1px solid ${t.line}` }}>
                                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{r.order}</Typography>
                                                <Stack direction="row" spacing={0.75} alignItems="center"><Dot color={rowColor(t, r.status)} size={8} />
                                                    <Typography sx={{ fontSize: 13 }}>{r.label}</Typography></Stack>
                                                <Typography sx={{ fontSize: 12, color: t.muted, ml: "auto !important" }}>{r.at}</Typography>
                                            </Stack>
                                            {(r.reason || r.pay || r.seller) && (
                                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>
                                                    {[r.reason, r.pay ? `Paga con «${r.pay}»` : null, r.seller ? `Vendedora: ${r.seller}` : null].filter(Boolean).join(" · ")}
                                                </Typography>
                                            )}
                                        </Box>
                                    ))}
                                </Box>
                            )}
                        </Section>

                        <Section name="Las plantillas de Meta" hint="Sin «Activa», no confirma nada solo">
                            <Box sx={{ ...cardSx(t) }}>
                                {data.templates.map((tpl, i) => <TemplateCard key={tpl.name} tpl={tpl} t={t} first={i === 0} />)}
                            </Box>
                        </Section>

                        <Section name="Cómo funciona">
                            <NumberedSteps steps={ABOUT_ON} size={14} label="Cómo funciona" />
                        </Section>
                    </>
                )}

                <Dialog open={confirm !== null} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { p: 2.5, borderRadius: "14px", ...geist } }}>
                    <Typography sx={{ fontSize: 18, fontWeight: 600 }}>{confirm ? "¿Encender «Confirmar con el botón»?" : "¿Apagar «Confirmar con el botón»?"}</Typography>
                    {confirm ? (
                        <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, fontSize: 14, color: t.ink, "& li": { mt: 0.5 } }}>
                            {ABOUT_ON.map((line) => <li key={line}>{line}</li>)}
                        </Box>
                    ) : (
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>
                            Lo que el sistema estaba confirmando vuelve a su vendedora, con el motivo. Lo que ya pasó a la agencia sigue igual.
                        </Typography>
                    )}
                    <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
                        <Button onClick={() => setConfirm(null)} disabled={busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                        <Button onClick={() => toggle(!!confirm)} disabled={busy} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                            {busy ? "Guardando…" : confirm ? "Encender" : "Apagar"}
                        </Button>
                    </Stack>
                </Dialog>
            </Box>
        </Layout>
    );
};
