// src/pages/admin/BusinessReportsPage.tsx
// .48b (2026-10-31): los reportes del negocio del asistente. Diario (los últimos 3 días), semanal (la semana pasada) y
// mensual (el mes pasado), en los días de las revisiones del calendario. Los números son los del Panel del dueño, ya
// revisados ("números comprobados"); la IA solo los explica. "Volver a generar" crea otra versión.
// .48b-2: las revisiones del calendario abren /reportes-negocio?tipo=…&desde=…&hasta=… (el reporte de esas fechas).
// panel-y-reportes-6 (dueño, 14/12/2026): el DIARIO pone en gris la tabla de productos y los «Bajó» (sus días todavía se están
// entregando) y trae «Ya cerrados», los días que ya terminaron de entregarse, con color. El semanal y el mensual, como antes.
import React, { useCallback, useEffect, useState } from "react";
import {
    Alert, Box, Button, Chip, CircularProgress, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { CheckCircleRounded, InsightsRounded, RefreshRounded, WarningAmberRounded } from "@mui/icons-material";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { Loading } from "../../components/ui/content/Loading";
import { DescripcionDeVista } from "../../components/ui/content/DescripcionDeVista";
import { useValidateSession } from "../../hooks/useValidateSession";
import { api, dateTime } from "../../components/meta-ads/metaAds";
import { MetricCard } from "../../components/owner-panel/MetricCard";
import { MetricCardData, MetricFormat, formatValue, money, pct } from "../../components/owner-panel/ownerPanel";
import { cardSx, geist, useTokens } from "../../components/ui/design";

type ReportType = "daily" | "weekly" | "monthly";
type Product = { name: string; revenue: number; ads: number; profit: number; delivered: number; margin_pct: number | null };
type Person = { name: string; value: number; previous: number | null };
type TeamBlock = { label: string; metric: string; format: MetricFormat; best: Person[]; dropped: Person[] } | null;
type Problem = { key: string; severity: "grave" | "aviso"; text: string; count: number; amount: number | null; examples: string[] };
type Facts = {
    type: ReportType; type_label: string; period: { from: string; to: string; label: string }; compare_label: string; maturing: boolean;
    cards: { sales?: MetricCardData[]; money?: MetricCardData[]; losses?: MetricCardData[] };
    waterfall: { key: string; label: string; amount: number }[];
    products: { all?: Product[]; best: Product[]; losing: Product[] }; // "all" no está en reportes guardados antes del .62
    reasons: { label: string; count: number; pct: number }[];
    team: { sellers: TeamBlock; agencies: TeamBlock };
    goals: { label: string; status: string | null; progress: number | null; text: string }[];
    alerts: { level: "red" | "yellow" | "pending"; title: string; items: string[] }[];
    check: { ok: boolean; text: string; problems: Problem[] };
    // panel-y-reportes-6: no están en los reportes guardados antes (sin "gray" = con color, como siempre)
    gray?: boolean;
    settled?: { period: { from: string; to: string; label: string }; compare_label: string; note: string; cards: MetricCardData[] };
};
type AiText = { resumen: string; ventas: string; dinero: string; perdidas: string; equipo: string; que_mirar: string[] };
type Report = {
    id: number; type: ReportType; from: string; to: string; version: number; status: "ok" | "example" | "no_ai" | "error"; created_at: string;
    requested_by: string | null; model: string | null; error: string | null; warnings: string[]; facts: Facts; text: AiText | null;
};
type HistoryRow = { id: number; from: string; to: string; version: number; auto: boolean; created_at: string };
type Data = {
    type: ReportType; report: Report | null; missing: { from: string; to: string } | null; history: HistoryRow[];
    counts: Partial<Record<ReportType, number>>; runs_left: number;
};

const TYPES: { key: ReportType; label: string; when: string }[] = [
    { key: "daily", label: "Diario", when: "Sale solo de lunes a sábado a las 12:45 a. m. (hora de Venezuela), con los últimos 3 días (hoy no cuenta)." },
    { key: "weekly", label: "Semanal", when: "Sale solo el día de tu revisión semanal (jueves) a las 12:45 a. m., con la semana pasada de lunes a domingo." },
    { key: "monthly", label: "Mensual", when: "Sale solo el día 8 a las 12:45 a. m., con el mes pasado completo." },
];
const card = { borderRadius: 3, border: "1px solid", borderColor: "divider", p: 2 } as const;
const grid = { display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: "repeat(5, minmax(0, 1fr))" }, gap: { xs: 1, sm: 1.5 } } as const;
const ALERT_COLOR = { red: "error", yellow: "warning", pending: "default" } as const;

const Section: React.FC<{ title: string; text?: string; children?: React.ReactNode }> = ({ title, text, children }) => (
    <Paper elevation={0} sx={card}>
        <Typography variant="subtitle1" fontWeight="bold">{title}</Typography>
        {text && <Typography variant="body2" sx={{ mt: 0.5, mb: children ? 1.5 : 0 }}>{text}</Typography>}
        {children}
    </Paper>
);

// .62: cada producto activo del período, uno por uno, del que más dejó al que más perdió — para ver rápido cuál da
// dinero y cuál no (verde/rojo según la ganancia). panel-y-reportes-6: en el diario (gray), sin verde ni rojo y con su aviso.
const ProductsTable: React.FC<{ rows: Product[]; gray?: boolean; settled?: boolean }> = ({ rows, gray = false, settled = false }) => (
    <Box sx={{ mt: 1.5, overflowX: "auto" }}>
        <Typography variant="subtitle2" sx={{ mb: 0.5 }}>Producto por producto (después de su publicidad)</Typography>
        {gray && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                Estos días todavía se están entregando: la ganancia de cada producto puede subir.{settled ? " Para decidir, mira «Ya cerrados»." : ""}
            </Typography>
        )}
        <Table size="small" sx={{ "& td, & th": { px: 1 } }}>
            <TableHead>
                <TableRow>
                    <TableCell>Producto</TableCell>
                    <TableCell align="right">Ganancia</TableCell>
                    <TableCell align="right">Vendido</TableCell>
                    <TableCell align="right">Publicidad</TableCell>
                    <TableCell align="right">Entregados</TableCell>
                    <TableCell align="right">Margen</TableCell>
                </TableRow>
            </TableHead>
            <TableBody>
                {rows.map((p, i) => (
                    <TableRow key={i} sx={gray ? undefined : { bgcolor: (t) => alpha(p.profit < 0 ? t.palette.error.main : t.palette.success.main, 0.06) }}>
                        <TableCell sx={{ fontWeight: 600 }}>{p.name}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, color: gray ? "text.primary" : p.profit < 0 ? "error.main" : "success.main" }}>{money(p.profit)}</TableCell>
                        <TableCell align="right">{money(p.revenue)}</TableCell>
                        <TableCell align="right">{money(p.ads)}</TableCell>
                        <TableCell align="right">{p.delivered}</TableCell>
                        <TableCell align="right">{p.margin_pct === null ? "—" : pct(p.margin_pct)}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    </Box>
);

const TeamList: React.FC<{ block: TeamBlock; gray?: boolean }> = ({ block, gray = false }) => {
    if (!block || (block.best.length === 0 && block.dropped.length === 0)) return null;
    const line = (p: Person) => `${p.name}: ${formatValue(p.value, block.format)}${p.previous !== null ? ` (antes ${formatValue(p.previous, block.format)})` : ""}`;
    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2">{block.label} · por {block.metric}</Typography>
            {block.best.map((p, i) => <Typography key={`b${i}`} variant="body2">🏆 {line(p)}</Typography>)}
            {/* panel-y-reportes-6: en el diario, los «Bajó» en gris: sus días todavía se están entregando */}
            {block.dropped.map((p, i) => (
                <Typography key={`d${i}`} variant="body2" color={gray ? "text.secondary" : "error.main"}>↓ {line(p)}{gray ? " · puede subir" : ""}</Typography>
            ))}
        </Box>
    );
};

/**
 * panel-y-reportes-6: «Ya cerrados», los pedidos creados hace 5 a 11 días (con los ajustes de fábrica), que ya terminaron de
 * entregarse: sus números ya no cambian y van con color. Responde «¿Mi negocio va mejor o peor?». Pieza nueva dentro de una
 * pantalla de antes: va con el diseño nuevo (tarjeta con borde de 1 px, título en tinta, Geist).
 */
const SettledBlock: React.FC<{ s: NonNullable<Facts["settled"]> }> = ({ s }) => {
    const t = useTokens();
    return (
        <Box component="section" aria-label={`Ya cerrados, ${s.period.label}`} sx={{ ...cardSx(t), ...geist, p: 2 }}>
            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, color: t.ink }}>Ya cerrados · {s.period.label}</Typography>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 1.5 }}>{s.note}</Typography>
            <Box sx={grid}>{s.cards.map((c) => <MetricCard key={c.key} card={c} compareLabel={`Antes (${s.compare_label})`} />)}</Box>
        </Box>
    );
};

const ReportView: React.FC<{ r: Report }> = ({ r }) => {
    const f = r.facts;
    const t = r.text;
    const compare = `Antes (${f.compare_label})`;
    const panelLink = `/panel-dueno?desde=${f.period.from}&hasta=${f.period.to}`;
    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between" alignItems={{ sm: "center" }}>
                <Box>
                    <Typography variant="h6" fontWeight="bold">{f.period.label}</Typography>
                    <Typography variant="caption" color="text.secondary">
                        Comparado con {f.compare_label} · hecho {dateTime(r.created_at)}{r.requested_by ? ` por ${r.requested_by}` : " (automático)"}{r.model ? ` · ${r.model}` : ""}
                    </Typography>
                </Box>
                <Button size="small" startIcon={<InsightsRounded />} component={RouterLink} to={panelLink}>Abrir estas fechas en el Panel</Button>
            </Stack>

            {f.check.ok ? (
                <Alert icon={<CheckCircleRounded />} severity="success"><b>Números comprobados.</b> {f.check.text}</Alert>
            ) : (
                <Alert icon={<WarningAmberRounded />} severity="warning">
                    <b>Ojo con estos números.</b> {f.check.text}
                    {f.check.problems.map((p) => (
                        <Typography key={p.key} variant="body2" sx={{ mt: 0.5 }}>
                            {p.severity === "grave" ? "✗" : "!"} {p.count}{p.amount !== null ? ` (${money(p.amount)})` : ""} · {p.text}{p.examples.length ? ` Ej.: ${p.examples.slice(0, 3).join("; ")}.` : ""}
                        </Typography>
                    ))}
                </Alert>
            )}
            {f.maturing && <Alert severity="info">Los pedidos de los últimos días todavía se están entregando: entregados, efectividad y ganancia pueden subir. Por eso esas comparaciones salen en gris.</Alert>}
            {r.status === "example" && <Alert severity="warning">Ejemplo: en esta PC no hay IA. Los números son los del Panel; el texto lo armó el sistema.</Alert>}
            {(r.status === "no_ai" || r.status === "error") && r.error && <Alert severity="warning">{r.error}</Alert>}
            {r.warnings.length > 0 && (
                <Alert severity="error">La IA escribió números que no están en los datos: <b>{r.warnings.join(", ")}</b>. Fíate de las tarjetas, no de esos números.</Alert>
            )}

            {t && (
                <Section title="Resumen" text={t.resumen}>
                    {t.que_mirar.length > 0 && (
                        <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
                            <Typography variant="subtitle2">Qué mirar primero</Typography>
                            {t.que_mirar.map((x, i) => <Typography key={i} variant="body2">{i + 1}. {x}</Typography>)}
                        </Box>
                    )}
                </Section>
            )}

            {f.settled && <SettledBlock s={f.settled} />}

            <Section title="Ventas" text={t?.ventas}>
                <Box sx={grid}>{(f.cards.sales ?? []).map((c) => <MetricCard key={c.key} card={c} compareLabel={compare} />)}</Box>
            </Section>

            <Section title="Dinero" text={t?.dinero}>
                <Box sx={grid}>{(f.cards.money ?? []).map((c) => <MetricCard key={c.key} card={c} compareLabel={compare} />)}</Box>
                {f.waterfall.length > 0 && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                        A dónde se fue el dinero: {f.waterfall.map((w) => `${w.label} ${money(w.amount)}`).join(" · ")}
                    </Typography>
                )}
                {/* Reportes guardados antes de esto no tienen "all" (su versión vieja de los datos): no se les añade */}
                {f.products.all && f.products.all.length > 0 && <ProductsTable rows={f.products.all} gray={!!f.gray} settled={!!f.settled} />}
            </Section>

            <Section title="Dónde se pierden pedidos" text={t?.perdidas}>
                <Box sx={grid}>{(f.cards.losses ?? []).map((c) => <MetricCard key={c.key} card={c} compareLabel={compare} />)}</Box>
                {f.reasons.length > 0 && (
                    <Typography variant="body2" sx={{ mt: 1.5 }}>
                        Motivos de cancelación más comunes: {f.reasons.map((x) => `${x.label} (${x.count}, ${formatValue(x.pct, "percent")})`).join(" · ")}
                    </Typography>
                )}
            </Section>

            {(f.team.sellers || f.team.agencies) && (
                <Section title="Equipo" text={t?.equipo || undefined}>
                    <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                        <TeamList block={f.team.sellers} gray={!!f.gray} />
                        <TeamList block={f.team.agencies} gray={!!f.gray} />
                    </Stack>
                </Section>
            )}

            {f.goals.length > 0 && (
                <Section title="Metas">
                    {f.goals.map((g, i) => <Typography key={i} variant="body2"><b>{g.label}:</b> {g.text}</Typography>)}
                </Section>
            )}

            {f.alerts.length > 0 && (
                <Section title="Alertas (tus límites)">
                    <Stack spacing={1}>
                        {f.alerts.map((a, i) => (
                            <Box key={i}>
                                <Chip size="small" color={ALERT_COLOR[a.level]} label={a.title} sx={{ mb: 0.5 }} />
                                {a.items.map((x, j) => <Typography key={j} variant="body2">{x}</Typography>)}
                            </Box>
                        ))}
                    </Stack>
                </Section>
            )}
        </Stack>
    );
};

export const BusinessReportsPage: React.FC = () => {
    const { loadingSession, isValid } = useValidateSession();
    const [params] = useSearchParams();
    const asked = params.get("tipo");
    const [type, setType] = useState<ReportType>(TYPES.some((x) => x.key === asked) ? (asked as ReportType) : "daily");
    const [id, setId] = useState<number | "">("");
    // Las fechas que pidió el calendario, solo hasta que el dueño elige otra pestaña u otro reporte
    const [range, setRange] = useState<{ from: string; to: string } | null>(params.get("desde") && params.get("hasta") ? { from: params.get("desde")!, to: params.get("hasta")! } : null);
    const [data, setData] = useState<Data | null>(null);
    const [running, setRunning] = useState(false);

    const load = useCallback(() => {
        const q = new URLSearchParams({ type });
        if (id !== "") q.set("id", String(id));
        else if (range) { q.set("from", range.from); q.set("to", range.to); }
        api<Data>(`/business-reports?${q}`).then(setData).catch((e) => toast.error(e.message));
    }, [type, id, range]);
    useEffect(() => { if (isValid) load(); }, [isValid, load]);

    const run = async () => {
        setRunning(true);
        try {
            const r = await api<{ report: Report; runs_left: number }>("/business-reports/run", "POST", { type });
            setId("");
            setRange(null);
            setData((d) => d ? { ...d, report: r.report, missing: null, runs_left: r.runs_left } : d);
            load();
            toast.success("Reporte actualizado");
        } catch (e) { toast.error((e as Error).message); } finally { setRunning(false); }
    };

    if (loadingSession || !isValid || !data) return <Loading />;
    const r = data.type === type ? data.report : null;
    const info = TYPES.find((x) => x.key === type)!;

    return (
        <Layout>
            <Box sx={{ p: { xs: 1, sm: 2 }, maxWidth: 1100, mx: "auto" }}>
                <DescripcionDeVista title="Reportes del negocio"
                    description="Cómo va tu negocio, explicado en simple. Los números son los de tu Panel, revisados por un segundo cálculo; la IA solo los explica y no puede inventar ninguno." />
                <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid", borderColor: "divider", mb: 2 }}>
                    <Tabs value={type} onChange={(_, v) => { setType(v); setId(""); setRange(null); }} variant="scrollable" allowScrollButtonsMobile>
                        {TYPES.map((x) => <Tab key={x.key} value={x.key} label={`${x.label}${data.counts[x.key] ? ` (${data.counts[x.key]})` : ""}`} />)}
                    </Tabs>
                </Paper>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between" sx={{ mb: 2 }}>
                    <TextField select size="small" label="Reporte" value={r?.id ?? ""} onChange={(e) => { setId(Number(e.target.value)); setRange(null); }} sx={{ minWidth: { sm: 320 } }} disabled={data.history.length === 0}>
                        {data.history.map((h) => (
                            <MenuItem key={h.id} value={h.id}>{h.from === h.to ? h.from : `${h.from} al ${h.to}`} · v{h.version}{h.auto ? " (automático)" : ""}</MenuItem>
                        ))}
                    </TextField>
                    <Button size="small" variant="outlined" startIcon={running ? <CircularProgress size={14} /> : <RefreshRounded />} disabled={running || data.runs_left <= 0} onClick={run}>
                        {running ? "Generando…" : `Volver a generar (${data.runs_left})`}
                    </Button>
                </Stack>
                {data.missing && data.type === type && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                        Todavía no está el reporte {info.label.toLowerCase()} del {data.missing.from} al {data.missing.to}{r ? "; te muestro el último que hay" : ""}. Toca "Volver a generar" para hacerlo ahora.
                    </Alert>
                )}
                {!r ? (
                    <Alert severity="info">Todavía no hay reporte {info.label.toLowerCase()}. {info.when} También puedes tocar "Volver a generar".</Alert>
                ) : (
                    <ReportView r={r} />
                )}
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 2 }}>{info.when}</Typography>
            </Box>
        </Layout>
    );
};
