// src/pages/admin/AgencyCounts.tsx
// .205 «Conteos de las agencias» (dueño, 05/12/2026: "que cuenten todos los sábados al finalizar la jornada"; "tomar el
// inventario actual como casi cierto, hasta que yo lo valide 100% y coloque que es cierto el stock de cada producto"): el
// marcador (productos ciertos, conteos por revisar, faltantes del mes), lo que te toca revisar, cada agencia con su próximo
// conteo y sus productos ciertos o provisionales, y el historial. Desde aquí se pide un conteo, se anota el que te pasó la
// agencia y se marca «Es cierto».
// S10 «La agencia firma lo que recibe y cuenta a ciegas» (dueño, 15/12/2026: «vamos a hacerlo ya»; la recomendada: por agencia,
// empezando por PYP): en cada agencia, su interruptor «Recepción a ciegas». Nace apagado en todas.
import { Fragment, useCallback, useEffect, useState } from "react";
import { Box, Button, Checkbox, Collapse, Dialog, FormControlLabel, LinearProgress, Skeleton, Stack, Switch, TextField, Typography } from "@mui/material";
import { ReportProblemRounded } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../components/ui/design";
import { Dot, Scoreboard, Section, TextAction } from "../../components/ui/designParts";
import { fmt } from "../../components/meta-ads/metaAds";
import { countsApi, type AgencyProduct, type AgencyReady, type AgencyRow, type CountSummary, type CountsOverview, type Radiography, type ReadyPiece, type SurpriseProposal, type WatchAlert, type WatchData } from "../../components/inventory/counts/countsApi";
import { custodyApi } from "../../components/orders/custody/custodyApi";
import { StockCountDialog } from "../../components/inventory/counts/StockCountDialog";
import { TheftAlarmsCard } from "../../components/inventory/alarms/TheftAlarmsCard";

export const AgencyCounts = () => {
    const t = useTokens();
    const { loadingSession } = useValidateSession();
    const [data, setData] = useState<CountsOverview | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        const res = await countsApi.overview();
        if (res.ok && res.data) {
            setData(res.data);
            setError(null);
        } else {
            setError(res.message ?? "Sin respuesta");
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    return (
        <Layout>
            <Box sx={{ ...geist, color: t.ink, maxWidth: 760, mx: "auto", px: { xs: 0, sm: 1 }, py: 2, pb: 6 }}>
                <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>Conteos de las agencias</Typography>
                {data?.weekly_on === false ? (
                    // .249 (inventario-8): sin el punto cero el conteo del sábado no sale; se cuenta cuando el dueño lo pide
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                        El conteo de cada sábado está apagado: esperaba el punto cero. Hoy se cuenta cuando tú lo pides («Pedir un conteo») o anotas
                        el que te pasó la agencia. El stock de cada producto es provisional hasta que es cierto: cuando aceptas un conteo o cuando tú
                        lo dices. Ya cierto, lo que falte después es un faltante.
                    </Typography>
                ) : (
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                        Cada sábado, al cierre, cada agencia cuenta todo lo de su bodega y lo firma. El stock de cada producto es provisional hasta que es
                        cierto: cuando aceptas un conteo, cuando queda en 0 o cuando tú lo dices. Ya cierto, lo que falte después es un faltante.
                    </Typography>
                )}

                {error && !data ? (
                    <Box role="alert" sx={{ ...cardSx(t), p: 3, mt: 2.5 }}>
                        <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir</Typography></Stack>
                        <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={load}>Reintentar</Button>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
                    </Box>
                ) : loadingSession || !data ? (
                    <Box aria-busy="true" aria-label="Cargando">
                        <Skeleton variant="rounded" height={64} sx={{ mt: 2 }} />
                        {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={90} sx={{ mt: 1 }} />)}
                    </Box>
                ) : (
                    <>
                        <Scoreboard tiles={[
                            { label: "Productos ciertos", value: `${data.scoreboard.verified} de ${data.scoreboard.products}`,
                                color: data.scoreboard.products > 0 && data.scoreboard.verified === data.scoreboard.products ? t.green : undefined,
                                help: "Productos de las agencias cuyo stock ya validaste (con un conteo, porque quedaron en 0 o porque lo dijiste tú). La meta: todos." },
                            { label: "Por revisar", value: data.scoreboard.review, color: data.scoreboard.review ? t.red : undefined,
                                help: "Conteos firmados que no cuadraron: acéptalos o pide que cuenten otra vez." },
                            { label: "Faltantes del mes", value: data.scoreboard.short_value > 0 ? fmt.money(data.scoreboard.short_value) : plural(data.scoreboard.short_pieces, "pieza", "piezas"),
                                color: data.scoreboard.short_pieces ? t.red : undefined,
                                help: "Lo que faltó este mes en los conteos de productos que ya eran ciertos. Se decide en «Piezas en la calle»." },
                        ]} />

                        <WatchSection />

                        <Section dot={data.review.length ? t.red : undefined} name="Por revisar" hint={data.review.length ? plural(data.review.length, "conteo", "conteos") : undefined}>
                            {data.review.length === 0
                                ? <Typography sx={{ fontSize: 14, color: t.muted }}>Nada por revisar: lo que cuadra se acepta solo.</Typography>
                                : data.review.map((c) => <ReviewCard key={c.id} count={c} onChanged={load} />)}
                        </Section>

                        <Section name="Agencias">
                            {data.agencies.map((a) => <AgencyCard key={a.warehouse_id} row={a} onChanged={load} />)}
                        </Section>

                        <Section name="Historial" hint="60 días">
                            {data.history.length === 0
                                ? <Typography sx={{ fontSize: 14, color: t.muted }}>Todavía no hay conteos aceptados.</Typography>
                                : data.history.map((c) => (
                                    <Stack key={c.id} direction="row" spacing={1.5} alignItems="baseline" sx={{ py: 1, borderTop: `1px solid ${t.line}`, fontSize: 14 }}>
                                        <Box sx={{ fontWeight: 600, minWidth: 90 }}>{c.agency}</Box>
                                        <Box sx={{ flex: 1, minWidth: 0, color: t.muted, fontSize: 13 }}>{c.kind_label} · {c.signed}{c.note ? ` · ${c.note}` : ""}</Box>
                                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, flex: "none" }}>
                                            <Dot color={c.kind === "fix" ? t.gray : c.accuracy === 100 ? t.green : c.short > 0 ? t.red : t.amber} size={8} />
                                            <span>{c.kind === "fix" ? `Corrigió ${c.diffs === 1 ? "1 cantidad" : `${c.diffs} cantidades`}` : c.accuracy === 100 ? "Cuadró" : `${c.accuracy ?? 0} % cuadró`}{c.short > 0 ? ` · faltaron ${c.short}` : ""}</span>
                                        </Stack>
                                    </Stack>
                                ))}
                        </Section>
                    </>
                )}
            </Box>
        </Layout>
    );
};

/**
 * .207 El vigilante (dueño, 05/12/2026: "necesito que el agente de ia vea cualquier cosa sospechosa y me haga un reporte en mi
 * calendario"): el reporte de esta mañana y las alertas con su prueba, para marcarlas «Es real» o «Falsa alarma».
 */
const WatchSection = () => {
    const t = useTokens();
    const [w, setW] = useState<WatchData | null>(null);
    const [showDecided, setShowDecided] = useState(false);
    const load = useCallback(async () => {
        const r = await countsApi.watch();
        if (r.ok && r.data) setW(r.data);
    }, []);
    useEffect(() => { load(); }, [load]);
    if (!w) return null;
    const verdictColor = w.report?.verdict === "grave" ? t.red : w.report?.verdict === "atencion" ? t.amber : t.green;
    const verdictText = w.report?.verdict === "grave" ? "Grave" : w.report?.verdict === "atencion" ? "Para revisar" : "Todo en orden";

    const toggle = async (on: boolean) => {
        const r = await countsApi.toggleWatch(on);
        if (!r.ok) return toast.error(r.message);
        toast.success(r.message);
        load();
    };

    return (
        <Section dot={w.open.length ? t.red : undefined} name="Vigilante" hint={w.open.length ? plural(w.open.length, "alerta", "alertas") : undefined}>
            {/* S8: las alarmas de robo, con su propio interruptor (no necesitan el punto cero) */}
            {w.alarms && <Box sx={{ mb: 1.5 }}><TheftAlarmsCard state={w.alarms} onChanged={load} mt={0} /></Box>}
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                <Typography sx={{ fontSize: 13, color: t.muted }}>
                    {w.punto_cero === false
                        // S8 (revisión): los textos de inventario-8 (trabajo/plan-graves-medianas/plan-238.md). Cierre de la S8: desde la .227 las
                        // recepciones se cuentan con «Recepción a ciegas» de cada agencia, sin el punto cero; lo que sigue esperándolo es esto
                        ? "El reporte de cada mañana y el conteo del sábado esperaban el punto cero, que decidiste no hacer (09/12/2026). Las alarmas de robo y la recepción a ciegas van sin él."
                        : "Cada noche revisa el libro, lo que vuelve de la calle, los conteos, las recepciones y los mensajes de los clientes de lo que volvió. Nunca mueve stock ni cobra."}
                </Typography>
                {w.punto_cero === false ? (
                    // S8: sin el punto cero el vigilante completo no corre, aunque su interruptor diga «Encendido» (inventario-8)
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ ml: 1, flexShrink: 0 }}>
                        <Dot color={t.gray} size={8} />
                        <Typography sx={{ fontSize: 13, textAlign: "right" }}>Apagado: esperaba el punto cero</Typography>
                    </Stack>
                ) : (
                    <FormControlLabel sx={{ ml: 1, flexShrink: 0 }} control={<Switch size="small" checked={w.enabled} onChange={(e) => toggle(e.target.checked)} />}
                        label={<Typography sx={{ fontSize: 13 }}>{w.enabled ? "Encendido" : "Apagado"}</Typography>} />
                )}
            </Stack>
            {/* S8 (revisión, inventario-8): sin el punto cero no hay reporte de la mañana: sin la tarjeta «Todavía no hay reporte de hoy…» */}
            {(w.punto_cero !== false || w.report) && <Box sx={{ ...cardSx(t), p: 2, mb: 1.5 }}>
                {!w.report ? (
                    <Typography sx={{ fontSize: 14, color: t.muted }}>Todavía no hay reporte de hoy: sale cada mañana a las 4:30 a. m.</Typography>
                ) : (
                    <>
                        <Stack direction="row" spacing={1} alignItems="center">
                            <Dot color={verdictColor} size={10} />
                            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{verdictText}</Typography>
                            <Typography sx={{ fontSize: 12, color: t.muted }}>· reporte de hoy{w.report.source === "ai" ? " (escrito por la IA)" : ""}</Typography>
                        </Stack>
                        <Typography sx={{ fontSize: 14, mt: 0.75 }}>{w.report.summary}</Typography>
                        {w.report.findings.map((f, i) => (
                            <Box key={i} sx={{ borderTop: `1px solid ${t.line}`, mt: 1, pt: 1 }}>
                                <Stack direction="row" spacing={0.75} alignItems="center">
                                    <Dot color={f.gravedad === "alta" ? t.red : f.gravedad === "media" ? t.amber : t.gray} size={8} />
                                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{f.titulo}</Typography>
                                </Stack>
                                <Typography sx={{ fontSize: 13, color: t.muted }}>{f.prueba}</Typography>
                                <Typography sx={{ fontSize: 13 }}>Qué hacer: {f.que_hacer}</Typography>
                            </Box>
                        ))}
                    </>
                )}
            </Box>}
            {w.proposals.map((p) => <SurpriseCard key={p.id} proposal={p} onChanged={load} />)}
            {w.open.length === 0
                ? <Typography sx={{ fontSize: 14, color: t.muted }}>Sin alertas abiertas.</Typography>
                : w.open.map((a) => <AlertCard key={a.id} alert={a} onChanged={load} />)}
            {w.radiographies.length > 0 && <Radiographies items={w.radiographies} />}
            {w.decided.length > 0 && (
                <>
                    <TextAction sx={{ fontSize: 13, mt: 1 }} onClick={() => setShowDecided((s) => !s)}>{showDecided ? "Ocultar las decididas" : `Ver las decididas (${w.decided.length})`}</TextAction>
                    <Collapse in={showDecided} unmountOnExit>{w.decided.map((a) => <AlertCard key={a.id} alert={a} onChanged={load} />)}</Collapse>
                </>
            )}
        </Section>
    );
};

const AlertCard = ({ alert: a, onChanged }: { alert: WatchAlert; onChanged: () => void }) => {
    const t = useTokens();
    const [busy, setBusy] = useState(false);
    const decide = async (status: "real" | "false_alarm") => {
        setBusy(true);
        const r = await countsApi.decideAlert(a.id, status);
        setBusy(false);
        if (!r.ok) return toast.error(r.message);
        toast.success(r.message);
        onChanged();
    };
    const color = a.status === "real" ? t.red : a.status === "false_alarm" ? t.gray : a.score >= 80 ? t.red : t.amber;

    return (
        <Box sx={{ ...cardSx(t), p: 2, mb: 1 }}>
            <Stack direction="row" spacing={1} alignItems="baseline" justifyContent="space-between">
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                    <Dot color={color} size={8} />
                    <Typography sx={{ fontSize: 12, color: t.muted }} noWrap>{a.kind_label} · {a.when}</Typography>
                </Stack>
                {a.status !== "open" && <Typography sx={{ fontSize: 12, color: t.muted, flexShrink: 0 }}>{a.status === "real" ? "Es real" : "Falsa alarma"}{a.decided_by ? ` · ${a.decided_by}` : ""}</Typography>}
            </Stack>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 0.5 }}>{a.title}</Typography>
            {a.evidence.quote && <Typography sx={{ fontSize: 14, mt: 0.5, fontStyle: "italic" }}>«{a.evidence.quote}»</Typography>}
            {a.evidence.lines.map((l, i) => <Typography key={i} sx={{ fontSize: 13, color: t.muted }}>{l}</Typography>)}
            {a.learned && <Typography sx={{ fontSize: 12, mt: 0.5 }}>Lo que decidiste antes: {a.learned}</Typography>}
            {a.status === "open" && (
                <Stack direction="row" gap={1} sx={{ mt: 1.25 }}>
                    <Button size="small" variant="contained" disableElevation disabled={busy} sx={{ ...inkSx(t), textTransform: "none" }} onClick={() => decide("real")}>Es real</Button>
                    <Button size="small" variant="outlined" disabled={busy} sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => decide("false_alarm")}>Falsa alarma</Button>
                </Stack>
            )}
        </Box>
    );
};

/** .208: el conteo sorpresa del miércoles: los productos con más riesgo de una agencia; solo se cuenta si lo apruebas. */
const SurpriseCard = ({ proposal: p, onChanged }: { proposal: SurpriseProposal; onChanged: () => void }) => {
    const t = useTokens();
    const [busy, setBusy] = useState(false);
    const run = async (approve: boolean) => {
        setBusy(true);
        const r = approve ? await countsApi.approveSurprise(p.id) : await countsApi.dismissSurprise(p.id);
        setBusy(false);
        if (!r.ok) return toast.error(r.message);
        toast.success(r.message);
        onChanged();
    };

    return (
        <Box sx={{ ...cardSx(t), p: 2, mb: 1, borderColor: t.ink }}>
            <Typography sx={{ fontSize: 12, color: t.muted }}>Conteo sorpresa · {p.agency}</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 0.25 }}>Que {p.agency} cuente hoy {plural(p.products.length, "producto", "productos")} con más riesgo</Typography>
            {p.products.map((x) => (
                <Typography key={x.product_id} sx={{ fontSize: 13, mt: 0.5 }}>
                    <b>{x.product}</b> <Box component="span" sx={{ color: t.muted }}>· {x.why}</Box>
                </Typography>
            ))}
            <Stack direction="row" gap={1} sx={{ mt: 1.25 }}>
                <Button size="small" variant="contained" disableElevation disabled={busy} sx={{ ...inkSx(t), textTransform: "none" }} onClick={() => run(true)}>Aprobar el conteo</Button>
                <Button size="small" variant="outlined" disabled={busy} sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => run(false)}>Esta semana no</Button>
            </Stack>
        </Box>
    );
};

/** .208: la radiografía de cada agencia (los lunes). */
const Radiographies = ({ items }: { items: Radiography[] }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);

    return (
        <Box sx={{ mt: 1.5 }}>
            <TextAction sx={{ fontSize: 13 }} onClick={() => setOpen((o) => !o)}>{open ? "Ocultar la radiografía de las agencias" : `Ver la radiografía de las agencias (lunes ${items[0].week})`}</TextAction>
            <Collapse in={open} unmountOnExit>
                {items.map((r) => (
                    <Box key={r.agency} sx={{ ...cardSx(t), p: 2, mt: 1 }}>
                        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{r.agency}{r.source === "ai" ? <Box component="span" sx={{ fontSize: 12, color: t.muted, fontWeight: 400 }}> · escrita por la IA</Box> : null}</Typography>
                        <Typography sx={{ fontSize: 14, mt: 0.5 }}>{r.content.que_pasa}</Typography>
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>Se repite: {r.content.se_repite}</Typography>
                        {r.content.que_hacer.map((q, i) => <Typography key={i} sx={{ fontSize: 13, mt: 0.25 }}>• {q}</Typography>)}
                        {r.content.propuestas.length > 0 && (
                            <Box sx={{ mt: 1, borderTop: `1px solid ${t.line}`, pt: 1 }}>
                                <Typography sx={{ fontSize: 12, color: t.muted }}>Propuestas (no cambian nada solas: tú decides)</Typography>
                                {r.content.propuestas.map((q, i) => <Typography key={i} sx={{ fontSize: 13 }}>• {q}</Typography>)}
                            </Box>
                        )}
                    </Box>
                ))}
            </Collapse>
        </Box>
    );
};

/** Un conteo con diferencias: cada línea y qué pasa al aceptarlo. */
const ReviewCard = ({ count: c, onChanged }: { count: CountSummary; onChanged: () => void }) => {
    const t = useTokens();
    const [busy, setBusy] = useState(false);

    // .249 (inventario-8): las líneas cuyo «debería haber» puede estar inflado por pedidos ya cerrados que siguen apartando
    const inflated = (c.lines ?? []).filter((l) => l.inflated);
    const run = async (what: "accept" | "reopen") => {
        if (what === "reopen" && !window.confirm(`¿Pedirle a ${c.agency} que cuente otra vez?`)) return;
        if (what === "accept" && inflated.length > 0 && !window.confirm(`Ojo: en ${plural(inflated.length, "línea", "líneas")} del conteo el «debería haber» puede estar inflado por piezas apartadas de pedidos ya cerrados. Si la pieza no está, no es un faltante de la agencia. ¿Aceptar igual?`)) return;
        setBusy(true);
        const res = what === "accept" ? await countsApi.accept(c.id) : await countsApi.reopen(c.id);
        setBusy(false);
        if (!res.ok) return toast.error(res.message);
        toast.success(res.message);
        onChanged();
    };

    return (
        <Box sx={{ ...cardSx(t), p: 2, mb: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{c.agency} · {c.kind_label}</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted }}>{plural(c.diffs, "diferencia", "diferencias")} de {c.lines_total}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 12, color: t.muted }}>Firmado {c.signed}{c.note ? ` · ${c.note}` : ""}</Typography>
            <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", mt: 1.25, fontSize: 13, fontFeatureSettings: '"tnum"' }}>
                <Box component="thead">
                    <Box component="tr" sx={{ color: t.muted, textAlign: "left", "& th": { fontWeight: 500, pb: 0.5 } }}>
                        <th>Producto</th><Box component="th" sx={{ textAlign: "right" }}>Debería</Box><Box component="th" sx={{ textAlign: "right" }}>Contó</Box>
                        <Box component="th" sx={{ pl: 1.5 }}>Al aceptar</Box>
                    </Box>
                </Box>
                <Box component="tbody">
                    {(c.lines ?? []).map((l, i) => (
                        <Fragment key={i}>
                        <Box component="tr" sx={{ borderTop: `1px solid ${t.line}`, "& td": { py: 0.75 } }}>
                            <td>{l.product}{l.size ? ` · ${l.size}` : ""}</td>
                            <Box component="td" sx={{ textAlign: "right" }}>{l.expected}</Box>
                            <Box component="td" sx={{ textAlign: "right", fontWeight: 600 }}>
                                {l.final}{l.recount !== null && l.counted !== l.recount ? <Box component="span" sx={{ color: t.muted, fontWeight: 400 }}> (antes {l.counted})</Box> : null}
                            </Box>
                            <Box component="td" sx={{ pl: 1.5 }}>
                                <Stack direction="row" spacing={0.75} alignItems="center">
                                    <Dot color={l.verified && l.diff < 0 ? t.red : t.gray} size={7} />
                                    <span>{l.diff > 0 ? `+${l.diff}` : l.diff} · {l.effect}</span>
                                </Stack>
                            </Box>
                        </Box>
                        {l.inflated && (
                            <Box component="tr" sx={{ "& td": { pb: 0.75 } }}>
                                <Box component="td" colSpan={4}>
                                    <Stack direction="row" spacing={0.75} alignItems="flex-start">
                                        <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={7} /></Box>
                                        <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>
                                            Este número puede estar inflado: {plural(l.inflated.pieces, "apartada", "apartadas")} por pedidos ya cerrados ({l.inflated.orders.join(", ")})
                                        </Typography>
                                    </Stack>
                                </Box>
                            </Box>
                        )}
                        </Fragment>
                    ))}
                </Box>
            </Box>
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.5 }}>
                <Button size="small" variant="contained" disableElevation disabled={busy} sx={{ ...inkSx(t), textTransform: "none" }} onClick={() => run("accept")}>Aceptar el conteo</Button>
                <Button size="small" variant="outlined" disabled={busy} sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => run("reopen")}>Que cuente otra vez</Button>
            </Stack>
        </Box>
    );
};

/**
 * Si la agencia recibe órdenes después de su inventario completo (dueño, 25/12/2026): si no, lo que le falta de las tres cosas y «Dejar que
 * reciba órdenes», con su motivo (queda en la Auditoría).
 */
const ReadyRow = ({ agency, agencyId, ready, onChanged }: { agency: string; agencyId: number; ready: AgencyReady; onChanged: () => void }) => {
    const t = useTokens();
    const navigate = useNavigate();
    const [asking, setAsking] = useState(false);
    const [why, setWhy] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!ready.waits) {
        return (
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 1 }}>
                <Dot color={t.green} size={8} />
                <Typography sx={{ fontSize: 13 }}>
                    {ready.how === "owner" ? `Recibe órdenes: la dejaste tú (${ready.at})${ready.why ? `. Motivo: ${ready.why}` : ""}` : `Todo en orden: recibe órdenes (${ready.at})`}
                    {ready.fixed == null ? "" : ready.fixed === 0 ? ". Dijo que sus cantidades siguen igual" : `. Al terminar corrigió ${ready.fixed === 1 ? "1 cantidad" : `${ready.fixed} cantidades`}`}
                </Typography>
            </Stack>
        );
    }
    const questions = ready.questions ?? [];
    const pieces = (list: ReadyPiece[]) => list.map((p) => `${p.order} · ${p.piece}${p.quantity > 1 ? ` ×${p.quantity}` : ""} · ${p.rider}`);
    const missing = [
        { name: "Pedidos en la calle", items: ready.orders.map((o) => `${o.order} · ${o.status} · ${o.rider}`) },
        { name: "Falta que diga si se entregaron", items: questions.map((q) => `${q.order} · ${q.rider}${q.with_rider ? " · dice que la tiene el motorizado" : q.payment_first ? " · la vendedora corrige el pago" : ""}`) },
        { name: "Piezas sin volver", items: pieces(ready.pieces) },
        { name: "Piezas que decides tú", items: pieces(ready.owner) },
    ].filter((m) => m.items.length > 0);
    const allow = async () => {
        setBusy(true);
        const res = await countsApi.allowStart(agencyId, why.trim());
        setBusy(false);
        if (!res.ok) return setError(res.message ?? "No se pudo guardar.");
        toast.success(res.message);
        setAsking(false);
        onChanged();
    };

    return (
        <Box sx={{ mt: 1.25, p: 1.5, borderRadius: "8px", border: `1px solid ${t.amber}` }}>
            <Stack direction="row" spacing={0.75} alignItems="center">
                <Dot color={t.amber} size={8} />
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>No recibe órdenes hasta dejar todo en orden</Typography>
            </Stack>
            {!ready.signed && <Typography sx={{ fontSize: 13, mt: 0.5 }}>Falta firmar el inventario{ready.recount ? " (va por la segunda vuelta)" : ""}.</Typography>}
            {ready.signed && ready.checked === false && ready.orders.length + questions.length + ready.pieces.length === 0 && <Typography sx={{ fontSize: 13, mt: 0.5 }}>Falta que diga si cambió la cantidad de algún producto.</Typography>}
            {missing.map((m) => (
                <Box key={m.name} sx={{ mt: 0.75 }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{m.name}: {m.items.length}</Typography>
                    {m.items.map((x, i) => <Typography key={i} sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{x}</Typography>)}
                </Box>
            ))}
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.25 }}>
                {ready.owner.length > 0 && <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }} onClick={() => navigate("/piezas-en-la-calle")}>Decidir las piezas</Button>}
                <Button variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }} onClick={() => { setAsking(true); setError(null); }}>Dejar que reciba órdenes</Button>
            </Stack>
            <Dialog open={asking} onClose={busy ? undefined : () => setAsking(false)} fullWidth maxWidth="xs" aria-labelledby={`allow-${agencyId}`} PaperProps={{ sx: { ...geist, borderRadius: "12px", p: { xs: 2, sm: 3 } } }}>
                <Typography id={`allow-${agencyId}`} component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>¿Dejar que {agency} reciba órdenes?</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Empieza a recibir aunque le falte algo, hasta el próximo inventario completo. Lo que le falta no se borra.</Typography>
                <TextField autoFocus fullWidth multiline minRows={2} label="¿Por qué?" value={why} onChange={(e) => setWhy(e.target.value)} error={!!error} helperText={error ?? "Queda en la Auditoría."} sx={{ mt: 2 }} inputProps={{ maxLength: 500 }} />
                <Stack direction="row" gap={1} justifyContent="flex-end" sx={{ mt: 2 }}>
                    <Button variant="outlined" disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }} onClick={() => setAsking(false)}>Cancelar</Button>
                    <Button variant="contained" disableElevation disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }} onClick={allow}>{busy ? "Guardando…" : "Sí, que reciba"}</Button>
                </Stack>
            </Dialog>
        </Box>
    );
};

/** Una agencia: cuántos productos ya son ciertos, su próximo conteo y lo que se puede hacer. */
const AgencyCard = ({ row: a, onChanged }: { row: AgencyRow; onChanged: () => void }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const [products, setProducts] = useState<AgencyProduct[] | null>(null);
    const [asking, setAsking] = useState<null | "spot" | "entry">(null);
    const pct = a.products ? Math.round((100 * a.verified) / a.products) : 100;

    const loadProducts = useCallback(async () => {
        const res = await countsApi.products(a.warehouse_id);
        setProducts(res.ok && res.data ? res.data : []);
    }, [a.warehouse_id]);

    const openWith = async (what: "spot" | "entry" | "list") => {
        if (!products) await loadProducts();
        if (what === "list") setOpen((o) => !o);
        else setAsking(what);
    };

    const verify = async (ids: number[], label: string) => {
        if (!window.confirm(`¿${label}? Desde ahora, lo que falte de ${ids.length === 1 ? "ese producto" : "esos productos"} en ${a.agency} será un faltante.`)) return;
        const res = await countsApi.verify(a.warehouse_id, ids);
        if (!res.ok) return toast.error(res.message);
        toast.success(res.message);
        await loadProducts();
        onChanged();
    };

    const provisional = (products ?? []).filter((p) => !p.verified && p.quantity !== 0);

    return (
        <Box sx={{ ...cardSx(t), p: 2, mb: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{a.agency}</Typography>
                    {a.risk && (
                        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ fontSize: 12 }} title={a.risk.parts.join(" · ")}>
                            <Dot color={a.risk.level === "alto" ? t.red : a.risk.level === "medio" ? t.amber : t.green} size={7} />
                            <span>Riesgo {a.risk.level}</span>
                        </Stack>
                    )}
                </Stack>
                <Typography sx={{ fontSize: 13 }}>{a.verified} de {plural(a.products, "producto cierto", "productos ciertos")}</Typography>
            </Stack>
            {a.risk && a.risk.parts.length > 0 && a.risk.level !== "bajo" && (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>Por qué: {a.risk.parts.join(" · ")}</Typography>
            )}
            <LinearProgress variant="determinate" value={pct} aria-label={`${pct} % de los productos ciertos`}
                sx={{ mt: 1, height: 6, borderRadius: 3, bgcolor: t.soft, "& .MuiLinearProgress-bar": { bgcolor: pct === 100 ? t.green : t.ink } }} />
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                {a.open
                    ? <><Dot color={a.open.overdue ? t.red : t.amber} size={7} /> {a.open.status === "recount" ? "Recontando" : "Contando"} · {a.open.overdue ? "vencido" : `hasta ${a.open.due}`}</>
                    : a.next ? `Próximo conteo: sábado ${a.next}` : "Conteo del sábado: Apagado: esperaba el punto cero"}
                {a.last ? ` · último aceptado ${a.last.when} (${a.last.accuracy === 100 ? "cuadró" : `${a.last.accuracy ?? 0} % cuadró`})` : ""}
            </Typography>
            {a.ready && <ReadyRow agency={a.agency} agencyId={a.agency_id} ready={a.ready} onChanged={onChanged} />}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" }, gap: 1, mt: 1.25 }}>
                {[
                    { label: "Cuadra en sus conteos", value: a.board.accuracy === null ? "—" : `${a.board.accuracy} %`, color: a.board.accuracy === null ? t.gray : a.board.accuracy === 100 ? t.green : a.board.accuracy >= 90 ? t.amber : t.red },
                    { label: "Devoluciones a tiempo", value: a.board.returns_on_time === null ? "—" : `${a.board.returns_on_time} %`, color: a.board.returns_on_time === null ? t.gray : a.board.returns_on_time >= 95 ? t.green : a.board.returns_on_time >= 80 ? t.amber : t.red },
                    { label: "Faltantes del mes", value: a.board.short_pieces ? `${fmt.money(a.board.short_value)} · ${a.board.short_pieces}` : "0", color: a.board.short_pieces ? t.red : t.green },
                    { label: "Por descontar", value: a.board.to_charge ? fmt.money(a.board.to_charge) : "—", color: a.board.to_charge ? t.amber : t.gray },
                ].map((m) => (
                    <Box key={m.label} sx={{ border: `1px solid ${t.line}`, borderRadius: "8px", px: 1.25, py: 0.75 }}>
                        <Typography sx={{ fontSize: 11, color: t.muted }}>{m.label}</Typography>
                        <Stack direction="row" spacing={0.75} alignItems="center"><Dot color={m.color} size={7} /><Typography sx={{ fontSize: 14, fontWeight: 600 }}>{m.value}</Typography></Stack>
                    </Box>
                ))}
            </Box>
            {a.board.receipt_issues > 0 && (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>Este mes: {plural(a.board.receipt_issues, "recepción con diferencias", "recepciones con diferencias")}.</Typography>
            )}
            {/* Revisión de la S1 (M4 de la trampa): «Nunca salió» no cuenta como «a tiempo» y nadie lo comprueba: se ve aparte */}
            {(a.board.never_left ?? 0) > 0 && (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>Este mes tocó «Nunca salió» {plural(a.board.never_left ?? 0, "vez", "veces")} (no cuenta en «Devoluciones a tiempo»).</Typography>
            )}
            {a.receipts && <ReceiptsSwitchRow row={a} onChanged={onChanged} />}
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.25 }}>
                <Button size="small" variant="outlined" sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => openWith("entry")}>Anotar el conteo por la agencia</Button>
                <Button size="small" variant="outlined" sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => openWith("spot")}>Pedir un conteo</Button>
                <TextAction onClick={() => openWith("list")} sx={{ fontSize: 13, alignSelf: "center" }} aria-expanded={open}>{open ? "Ocultar productos" : "Ver productos"}</TextAction>
            </Stack>

            <Collapse in={open} unmountOnExit>
                <Box sx={{ mt: 1.5, borderTop: `1px solid ${t.line}`, pt: 1 }}>
                    {products === null ? <Skeleton height={40} /> : (
                        <>
                            {provisional.length > 1 && (
                                <TextAction sx={{ fontSize: 13, mb: 1 }} onClick={() => verify(provisional.map((p) => p.product_id), `Marcar los ${provisional.length} productos provisionales como ciertos`)}>
                                    Todos son ciertos
                                </TextAction>
                            )}
                            {products.filter((p) => p.quantity !== 0 || p.verified).map((p) => (
                                <Stack key={p.product_id} direction="row" spacing={1.5} alignItems="center" sx={{ py: 0.75, borderTop: `1px solid ${t.line}`, fontSize: 14 }}>
                                    <Box sx={{ flex: 1, minWidth: 0 }}>{p.product}</Box>
                                    <Box sx={{ color: t.muted, fontSize: 13, fontFeatureSettings: '"tnum"' }}>{p.quantity}</Box>
                                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, minWidth: 150 }}>
                                        <Dot color={p.verified ? t.green : t.gray} size={7} />
                                        <span>{p.verified ? `Cierto · ${p.verified_how}` : "Provisional"}</span>
                                    </Stack>
                                    {!p.verified && <TextAction sx={{ fontSize: 13 }} onClick={() => verify([p.product_id], `Marcar ${p.product} como cierto`)}>Es cierto</TextAction>}
                                </Stack>
                            ))}
                        </>
                    )}
                </Box>
            </Collapse>

            {asking === "entry" && products && (
                <StockCountDialog mode="owner" title={`Anotar el conteo de ${a.agency}`}
                    intro="Escribe lo que la agencia te dijo que contó, solo de los productos que te pasó (talla por talla). Después revisas las diferencias y lo aceptas: esos productos quedan ciertos."
                    products={products}
                    onSubmit={async (entries, note) => {
                        const res = await countsApi.ownerEntry(a.warehouse_id, entries, note);
                        if (!res.ok) { toast.error(res.message); return false; }
                        toast.success(res.message);
                        onChanged();
                        return true;
                    }}
                    onClose={() => setAsking(null)} />
            )}
            {asking === "spot" && products && (
                <SpotDialog agency={a.agency} products={products} onClose={() => setAsking(null)}
                    onSend={async (ids) => {
                        const res = await countsApi.spot(a.warehouse_id, ids);
                        if (!res.ok) { toast.error(res.message); return; }
                        toast.success(res.message);
                        setAsking(null);
                        onChanged();
                    }} />
            )}
        </Box>
    );
};

/**
 * S10: el interruptor de la recepción a ciegas de una agencia. Encendida: lo nuevo que le llega (traslados y compras) entra a la
 * venta cuando ella lo cuenta y lo firma, sin ver cuántas piezas vienen, y a veces le sale la pregunta de un número. Apagada: lo
 * recibes tú con «Recibido», como antes.
 * Revisión de la S10 (regresiones 3): lo que ya salió hacia ella no cambia; un traslado que sale después y una compra por
 * recibir que se recibe después, los cuenta ella. (Regresiones 8) Al apagarla, la pregunta sin responder se quita.
 */
const ReceiptsSwitchRow = ({ row: a, onChanged }: { row: AgencyRow; onChanged: () => void }) => {
    const t = useTokens();
    const [busy, setBusy] = useState(false);
    const r = a.receipts!;
    const toggle = async (on: boolean) => {
        const ask = on
            ? `¿Encender la recepción a ciegas en ${a.agency}?\n\nDesde ahora, los traslados que salgan hacia ${a.agency} y las compras por recibir que le lleguen entran a la venta cuando ${a.agency} los cuente pieza por pieza y los firme, sin ver cuántas piezas vienen. Lo que ya salió hacia ella se recibe como siempre: enciéndela antes de tocar «Salió».\n\nLe llega un aviso en la campanita; avísale también por WhatsApp.`
            : `¿Apagar la recepción a ciegas en ${a.agency}?\n\nLo nuevo que le llegue lo recibes tú con «Recibido», como antes. Lo que ya espera su conteo sigue esperándolo (o lo recibes tú por ella, con un motivo). La pregunta de un número que no haya respondido se quita.`;
        if (!window.confirm(ask)) return;
        setBusy(true);
        const res = await custodyApi.receiptsSwitch(a.agency_id, on);
        setBusy(false);
        if (!res.ok) return toast.error(res.message);
        toast.success(res.message);
        onChanged();
    };
    const lines = [
        r.on ? `Encendida${r.since ? ` desde el ${r.since}` : ""}: lo que le llega lo cuenta y lo firma ${a.agency}, sin ver cuántas piezas vienen.`
            : "Apagada: lo que le llega entra cuando tocas «Recibido», como antes.",
        r.waiting > 0 ? `Esperan su conteo: ${plural(r.waiting, "envío", "envíos")}.` : "",
        r.checks.asked > 0
            ? `Pregunta de un número este mes: ${r.checks.asked}, ${r.checks.matched === r.checks.asked ? "todas cuadraron" : `cuadraron ${r.checks.matched}`}`
                + `${(r.checks.unsure ?? 0) > 0 ? `, sin poder saberlo ${r.checks.unsure}` : ""}.`
            : "",
        // Revisión de la S10: por qué no se pudo saber (las piezas que podían andar en la calle o una caja sin firmar)
        ...(r.unsure_notes ?? []),
    ].filter(Boolean);

    return (
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5} sx={{ mt: 1.25, pt: 1.25, borderTop: `1px solid ${t.line}` }}>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Recepción a ciegas</Typography>
                {lines.map((l, i) => <Typography key={`${i}-${l}`} sx={{ fontSize: 12, color: t.muted }}>{l}</Typography>)}
            </Box>
            <FormControlLabel sx={{ ml: 1, mr: 0, flexShrink: 0 }}
                control={<Switch size="small" checked={r.on} disabled={busy || (r.on && !r.switch)} onChange={(e) => toggle(e.target.checked)}
                    inputProps={{ "aria-label": `Recepción a ciegas en ${a.agency}` }} />}
                label={<Typography sx={{ fontSize: 13 }}>{r.on ? "Encendida" : "Apagada"}</Typography>} />
        </Stack>
    );
};

/** «Pedir un conteo»: los productos que la agencia tiene que contar ahora. */
const SpotDialog = ({ agency, products, onClose, onSend }: { agency: string; products: AgencyProduct[]; onClose: () => void; onSend: (ids: number[]) => void }) => {
    const t = useTokens();
    const [chosen, setChosen] = useState<number[]>([]);
    const [query, setQuery] = useState("");
    const shown = products.filter((p) => p.product.toLowerCase().includes(query.trim().toLowerCase()));

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" PaperProps={{ sx: { ...geist, borderRadius: "12px", p: 2.5 } }}>
            <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>Pedir un conteo a {agency}</Typography>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Elige qué productos tiene que contar. Le llega el aviso y tiene 24 horas.</Typography>
            {products.length > 6 && <TextField size="small" fullWidth placeholder="Buscar un producto" value={query} onChange={(e) => setQuery(e.target.value)} sx={{ mt: 1.5 }} />}
            <Box sx={{ maxHeight: 320, overflowY: "auto", mt: 1 }}>
                {shown.map((p) => (
                    <FormControlLabel key={p.product_id} sx={{ display: "flex", m: 0 }}
                        control={<Checkbox size="small" checked={chosen.includes(p.product_id)} sx={{ color: t.faint, "&.Mui-checked": { color: t.ink } }}
                            onChange={(e) => setChosen((c) => (e.target.checked ? [...c, p.product_id] : c.filter((x) => x !== p.product_id)))} />}
                        label={<Typography sx={{ fontSize: 14 }}>{p.product} <Box component="span" sx={{ color: t.muted }}>· {p.quantity}</Box></Typography>} />
                ))}
            </Box>
            <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
                <Button onClick={onClose} variant="outlined" sx={{ ...lineSx(t), textTransform: "none" }}>Volver</Button>
                <Button onClick={() => onSend(chosen)} disabled={chosen.length === 0} variant="contained" disableElevation sx={{ ...inkSx(t), textTransform: "none" }}>
                    Pedir {chosen.length ? plural(chosen.length, "producto", "productos") : ""}
                </Button>
            </Stack>
        </Dialog>
    );
};
