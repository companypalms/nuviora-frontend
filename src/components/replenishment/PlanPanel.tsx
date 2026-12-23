// src/components/replenishment/PlanPanel.tsx
// Reabastecimiento › Plan (Módulo 5 de Fran, entrega 3). El Admin elige la cobertura y pulsa "Generar plan" (§4). Se
// muestra en el orden operativo (§55): COMPRAR, TRANSFERIR y EXCESOS/ALERTAS, más el capital (§84–§87) y el balance
// final (§121). Ninguna cifra es una caja negra: cada compra trae su "por qué" (§88) y el detalle por línea (§79).
// Cada plan queda guardado (§96). Entrega 4: "Aprobar plan" (§89–§92) y, ya aprobado, "Descargar PDF de ruta" para el
// chofer (§112); cada compra y traslado muestra lo aprobado junto a lo recomendado (§89).
// .213: el plan vigente se decide en «¿Qué compro y qué muevo hoy?» (PlanDecide: tres pasos y un solo «Aprobar plan»); las
// alertas, el balance y el detalle quedan en «Ver todo el detalle», con los números de lo que el dueño va cambiando.
import React, { useCallback, useEffect, useState } from "react";
import {
    Alert, Box, Button, Chip, Collapse, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { Panel, PanelHeader } from "../ui/surface/Panel";
import { api, errorMessage, money, num } from "../finance/finance";
import { request } from "../../common/request";
import { ReplConfig, accuracyText } from "./replenishment";
import { PlanDecide } from "./PlanDecide";

export type Purchase = {
    product_id: number; variant_id: number | null; product: string; variant: string | null; ideal: number; recommended: number; reason: string | null;
    unit_cost_usd: number | null; cost_usd: number | null; supplier: string | null; receiving_warehouse: string | null; lead_time_days: number | null;
    score: number; priority: string; buy_today: boolean; explanation: string[];
    id: number; supplier_id: number | null; receiving_warehouse_id: number | null; approved_qty: number | null; inventory_purchase_id: number | null;
    pack_note?: string | null; extra?: number; min_fill?: number; // .212
    pack_step?: number; days_after?: number | null; fixed?: boolean;   // .213
    // .214: cuánto acierta (4 semanas), el rango probable de ventas en 7 días y si el stock es cierto
    accuracy?: number | null; accuracy_days?: number; range7?: [number, number] | null; stock_note?: string | null;
    // Lo agotado: cuánta gente la quiso en el formulario de la tienda y no pudo (30 días; solo informa)
    wanted?: number; wanted_text?: string | null; wanted_product_text?: string | null;
};
/** Lo agotado: lo que la gente quiso en el formulario de la tienda y no tiene compra en este plan */
export type Wanted = { product_id: number; variant_id: number | null; product: string; variant: string | null; total: number; text: string };
/** .212: lo de cada proveedor y su mínimo */
type SupplierSum = {
    supplier_id: number; supplier: string; units: number; usd: number; min_units: number | null; min_usd: number | null; reached: boolean;
    missing_units: number; missing_usd: number; filled: number;
};
export type Transfer = {
    from_warehouse_id: number; from: string; to_warehouse_id: number; to: string; product: string; variant: string | null; quantity: number; depends_on_purchase: boolean; reason: string;
    product_id: number; variant_id: number | null; fixed?: boolean; // .213
    id: number; approved_qty: number | null; approved_from_warehouse_id: number | null; approved_to_warehouse_id: number | null; inventory_transfer_id: number | null;
};
type AlertRow = { level: "red" | "orange" | "blue" | "black" | "gray"; title: string; text: string };
type Line = {
    warehouse: string; product: string; variant: string | null; physical: number; reserved: number; available: number; in_transit: number; incoming: number;
    forecast_daily: number; base_daily: number; trend: string; trend_pct: number | null; coverage_days: number | null; target_days: number; coverage_after: number | null;
    light: string; score: number; priority: string; confidence: string; cpa: { health: string; meta_cpa: number | null; target: number | null; break_even: number | null };
    need_units: number; reasons: string[];
    accuracy?: number | null; accuracy_days?: number; range7?: [number, number] | null; stock_confirmed?: string | null; // .214
};
export type Plan = {
    id: number; generated_at: string; generated_by: string | null; version: string; coverage_days: number; safety_days: number; operative_days: number;
    purchases: Purchase[]; transfers: Transfer[]; alerts: AlertRow[]; lines: Line[]; pending_settings: string[]; suppliers?: SupplierSum[];
    approved_at: string | null; approved_by: string | null;
    state?: "live" | "approved" | "superseded" | "expired"; state_text?: string; // .209: solo vale el último, un día
    // .210: las compras con más de 7 días de atraso no se cuentan como si fueran a llegar
    overdue_purchases?: { purchase_id: number; product: string; quantity: number; expected_at: string }[];
    capital: { required_usd: number; cash_usd: number | null; additional_usd: number | null; units_without_cost: number };
    balance: { warehouse: string; stock_now: number; stock_after: number; coverage_now: number | null; coverage_after: number | null }[];
    // .213: el tope de dinero, lo libre de cada origen (al recalcular), si se puede cambiar y la versión del dueño
    budget?: { total: number | null; cut: number; days_full: number | null; days_with_cap: number | null } | null;
    free?: Record<string, number>; editable?: boolean; parent_id?: number | null;
    supplier_recalc?: boolean; // .235 (revisión del 15/12/2026): si elegir otro proveedor rehace las cuentas (los de antes, no)
    to_get_transfers?: boolean; // ajuste del dueño 1 (15/12/2026): los traslados de una compra sin proveedor se crean solos al registrarla
    wanted?: Wanted[]; // lo agotado: lo que la gente quiso y no tiene compra en el plan (un plan de antes no lo trae)
    // nunca «Agotado» (dueño, 22/12/2026): el título de esa lista con el interruptor del formulario prendido (sin él, el de antes)
    wanted_title?: string;
};
type Summary = { id: number; generated_at: string; generated_by: string | null; coverage_days: number; capital_required_usd: number; state_text?: string; parent_id?: number | null };

const LIGHT: Record<string, string> = { red: "🔴", orange: "🟠", green: "🟢", blue: "🔵", black: "⚫", gray: "⚪" };
const CONF: Record<string, string> = { high: "Alta", medium: "Media", low: "Baja" };
const days = (v: number | null) => (v === null ? "—" : `${String(v).replace(".", ",")} d`);

/** §112: baja el PDF de ruta del chofer */
const downloadRoutePdf = async (planId: number) => {
    try {
        const { status, response } = await request(`/finance/replenishment/plans/${planId}/route-pdf`, "GET");
        if (status !== 200) {
            const json = await response.json().catch(() => ({}));
            toast.error(json?.message || "No se pudo bajar el PDF");
            return;
        }
        const href = URL.createObjectURL(await response.blob());
        const a = document.createElement("a");
        a.href = href;
        a.download = `ruta-plan-${planId}.pdf`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(href), 60_000);
    } catch {
        toast.error("Error de conexión");
    }
};

export const PlanPanel: React.FC<{ config: ReplConfig }> = ({ config }) => {
    const [coverage, setCoverage] = useState(String(config.settings.coverage_days));
    const [draft, setDraft] = useState<Plan | null>(null); // .213: el plan con los cambios del dueño (sin guardar)
    const [showDetail, setShowDetail] = useState(false);
    const [plan, setPlan] = useState<Plan | null>(null);
    const [history, setHistory] = useState<Summary[]>([]);
    const [busy, setBusy] = useState(false);
    const [groupBy, setGroupBy] = useState<"product" | "supplier">("product");
    const [open, setOpen] = useState<string | null>(null);
    const [showLines, setShowLines] = useState(false);

    const loadHistory = useCallback(() => {
        api<{ plans: Summary[] }>("/finance/replenishment/plans").then((r) => {
            setHistory(r.plans);
            if (!plan && r.plans[0]) api<{ plan: Plan }>(`/finance/replenishment/plans/${r.plans[0].id}`).then((p) => setPlan(p.plan)).catch(() => undefined);
        }).catch((e) => toast.error(errorMessage(e)));
    }, [plan]);
    useEffect(() => { loadHistory(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const generate = async () => {
        setBusy(true);
        try {
            const r = await api<{ message: string; plan: Plan }>("/finance/replenishment/plans", "POST", { coverage_days: num(coverage) });
            setPlan(r.plan);
            setDraft(null);
            toast.success(r.message);
            loadHistory();
        } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
    };
    const openPlan = async (id: number) => {
        try { setPlan((await api<{ plan: Plan }>(`/finance/replenishment/plans/${id}`)).plan); setDraft(null); } catch (e) { toast.error(errorMessage(e)); }
    };

    const groups = plan ? plan.purchases.reduce<Record<string, Purchase[]>>((acc, p) => {
        const k = groupBy === "supplier" ? (p.supplier ?? "Sin proveedor configurado") : p.product;
        (acc[k] ??= []).push(p);
        return acc;
    }, {}) : {};
    const whName = (id: number | null) => config.warehouses.find((w) => w.id === id)?.name ?? "?";
    // .213: el plan vigente se decide en PlanDecide; el detalle muestra los números con los cambios del dueño
    const live = !!plan && !plan.approved_at && (plan.state ?? "live") === "live";
    const view = draft ?? plan!;
    /** .212: el total de un proveedor y si llega a su mínimo */
    const supplierText = (name: string, rows: Purchase[]) => {
        const s = plan?.suppliers?.find((x) => x.supplier === name);
        const units = rows.reduce((a, r) => a + r.recommended, 0);
        if (!s) return `${name} · total ${units} unidades`;
        const min = s.min_units || s.min_usd
            ? s.reached ? ` · llega a su mínimo${s.filled ? ` (+${s.filled} para llegar)` : ""}`
                : ` · no llega a su mínimo: faltan ${[s.missing_units ? `${s.missing_units} piezas` : "", s.missing_usd ? money(s.missing_usd) : ""].filter(Boolean).join(" y ")}`
            : "";
        return `${name} · total ${s.units} unidades · ${money(s.usd)}${min}`;
    };
    /** §89: lo aprobado junto a lo recomendado */
    const approvedText = (t: Transfer) => {
        if (t.approved_qty === null) return "";
        if (t.approved_qty === 0) return " · no aprobado";
        const moved = t.approved_from_warehouse_id !== t.from_warehouse_id || t.approved_to_warehouse_id !== t.to_warehouse_id;
        if (t.approved_qty === t.quantity && !moved) return " · aprobado";
        return ` · aprobado ${t.approved_qty}${moved ? ` (${whName(t.approved_from_warehouse_id)} → ${whName(t.approved_to_warehouse_id)})` : ""}`;
    };
    const transferGroups = plan ? plan.transfers.reduce<Record<string, Transfer[]>>((acc, t) => {
        (acc[`${t.from} → ${t.to}`] ??= []).push(t);
        return acc;
    }, {}) : {};

    return (
        <Stack spacing={2}>
            <Panel>
                <PanelHeader title="Generar plan de inventario" subtitle="Elige cuántos días de cobertura quieres y el sistema calcula qué comprar, qué trasladar y qué vigilar." />
                <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} alignItems={{ sm: "center" }} sx={{ p: 2, pt: 0 }}>
                    <TextField size="small" label="Cobertura objetivo (días)" value={coverage} onChange={(e) => setCoverage(e.target.value)} sx={{ width: 200 }}
                        inputProps={{ inputMode: "decimal" }} />
                    <Button variant="contained" size="large" disabled={busy || !(num(coverage) >= 1)} onClick={generate}>{busy ? "Calculando…" : "Generar plan"}</Button>
                    {history.length > 0 && (
                        <TextField select size="small" label="Planes anteriores" value={plan?.id ?? ""} onChange={(e) => openPlan(Number(e.target.value))} sx={{ minWidth: 260, ml: { sm: "auto" } }}>
                            {history.map((h) => <MenuItem key={h.id} value={h.id}>#{h.id}{h.parent_id ? ` (tu versión de #${h.parent_id})` : ""} · {h.generated_at} · {h.coverage_days} días · {money(h.capital_required_usd)}{h.state_text ? ` · ${h.state_text.split(":")[0]}` : ""}</MenuItem>)}
                        </TextField>
                    )}
                </Stack>
            </Panel>

            {!plan ? <Typography color="text.secondary">Todavía no hay planes. Pulsa "Generar plan".</Typography> : (
                <>
                    <Stack direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }}>
                        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                            Plan #{plan.id} del {plan.generated_at}{plan.generated_by ? ` (${plan.generated_by})` : " (automático)"} · cobertura operativa {plan.coverage_days} + {plan.safety_days} = <b>{plan.operative_days} días</b> · versión {plan.version}
                        </Typography>
                        {plan.approved_at ? (
                            <>
                                <Chip color="success" label={`Aprobado el ${plan.approved_at}${plan.approved_by ? ` por ${plan.approved_by}` : ""}`} />
                                {/* .298: el viaje con chofer (él firma cada paso en su teléfono) se arma en «En camino», con los traslados de este plan */}
                                <Button variant="contained" component={Link} to="/inventory/in-transit?armar=1">Armar el viaje</Button>
                                <Button variant="outlined" onClick={() => downloadRoutePdf(plan.id)}>Descargar PDF de ruta</Button>
                            </>
                        ) : plan.state && plan.state !== "live" ? (
                            <>
                                <Chip color="warning" label={plan.state_text} />
                                <Button variant="contained" disabled={busy || !(num(coverage) >= 1)} onClick={generate}>Generar uno nuevo</Button>
                            </>
                        ) : null}
                    </Stack>
                    {plan.approved_at && (
                        <Alert severity="success">
                            Las compras aprobadas están "por recibir" y los traslados "pendientes de salir" en Inventario › En camino. El PDF de ruta lleva exactamente lo aprobado, sin costos.
                        </Alert>
                    )}
                    {(plan.overdue_purchases?.length ?? 0) > 0 && (
                        <Alert severity="warning">
                            Compras atrasadas más de 7 días: el plan no las cuenta como si fueran a llegar.{" "}
                            {plan.overdue_purchases!.map((o) => `#${o.purchase_id} ${o.product} (${o.quantity}, debía llegar el ${o.expected_at.slice(8, 10)}/${o.expected_at.slice(5, 7)})`).join(" · ")}.
                            Recíbelas o cancélalas en Inventario › En camino.
                        </Alert>
                    )}
                    {plan.pending_settings.length > 0 && (
                        <Alert severity="warning">Este plan usa valores propuestos que Fran todavía no confirmó (semáforo, stock muerto, Pausado o tendencia). Se cambian en Configuración.</Alert>
                    )}

                    {live && (
                        <PlanDecide key={plan.id} plan={plan} config={config} onDraft={setDraft}
                            onApproved={(p) => { setPlan(p); setDraft(null); loadHistory(); }} />
                    )}
                    {!live && <>
                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                        <Typography variant="overline">Capital</Typography>
                        <Stack direction={{ xs: "column", sm: "row" }} gap={3}>
                            <Box><Typography variant="caption" color="text.secondary">Capital requerido para el plan</Typography><Typography variant="h6">{money(plan.capital.required_usd)}</Typography></Box>
                            <Box><Typography variant="caption" color="text.secondary">Caja disponible para inventario</Typography><Typography variant="h6">{plan.capital.cash_usd === null ? "—" : money(plan.capital.cash_usd)}</Typography></Box>
                            <Box><Typography variant="caption" color="text.secondary">Capital adicional requerido</Typography>
                                <Typography variant="h6" color={plan.capital.additional_usd ? "warning.main" : undefined}>{plan.capital.additional_usd === null ? "—" : money(plan.capital.additional_usd)}</Typography></Box>
                        </Stack>
                        {plan.capital.units_without_cost > 0 && <Typography variant="caption" color="warning.main">{plan.capital.units_without_cost} unidades sin costo conocido no suman al capital.</Typography>}
                    </Paper>

                    <Panel>
                        <PanelHeader title="1. Comprar" subtitle="La cifra para hablar con el proveedor. No se le pide nada automáticamente."
                            action={<ToggleButtonGroup size="small" exclusive value={groupBy} onChange={(_, v) => v && setGroupBy(v)}>
                                <ToggleButton value="product">Por producto</ToggleButton><ToggleButton value="supplier">Por proveedor</ToggleButton>
                            </ToggleButtonGroup>} />
                        {plan.purchases.length === 0 ? <Alert severity="success" sx={{ m: 2 }}>No hace falta comprar nada para esta cobertura.</Alert> : (
                            <TableContainer sx={{ p: 1 }}>
                                <Table size="small">
                                    <TableHead><TableRow>
                                        <TableCell>Producto</TableCell><TableCell>Variante</TableCell><TableCell align="right">Comprar</TableCell><TableCell align="right">Costo</TableCell>
                                        <TableCell>Proveedor · llega a</TableCell><TableCell>Urgencia</TableCell><TableCell />
                                    </TableRow></TableHead>
                                    <TableBody>
                                        {Object.entries(groups).map(([g, rows]) => (
                                            <React.Fragment key={g}>
                                                {groupBy === "supplier" && <TableRow><TableCell colSpan={7} sx={{ fontWeight: 700, bgcolor: "action.hover" }}>{supplierText(g, rows)}</TableCell></TableRow>}
                                                {rows.map((p, i) => {
                                                    const key = `${p.product_id}-${p.variant_id}`;
                                                    // .212: la nota del bulto, una vez por producto
                                                    const firstOfProduct = p.pack_note && rows.findIndex((r) => r.product_id === p.product_id) === i;
                                                    return (
                                                        <React.Fragment key={key}>
                                                            {firstOfProduct && (
                                                                <TableRow><TableCell colSpan={7} sx={{ py: 0.5, borderBottom: 0 }}>
                                                                    <Typography variant="caption" color="text.secondary">{p.product}: {p.pack_note}</Typography>
                                                                </TableCell></TableRow>
                                                            )}
                                                            <TableRow>
                                                                <TableCell>{p.product}</TableCell>
                                                                <TableCell>{p.variant ?? "—"}</TableCell>
                                                                <TableCell align="right">
                                                                    <b>{p.recommended}</b>
                                                                    {p.ideal !== p.recommended && <Typography variant="caption" color="text.secondary" display="block">ideal {p.ideal}</Typography>}
                                                                    {(p.min_fill ?? 0) > 0 && <Typography variant="caption" color="text.secondary" display="block">+{p.min_fill} para el mínimo</Typography>}
                                                                    {p.approved_qty !== null && (
                                                                        <Typography variant="caption" display="block" color={p.approved_qty === p.recommended ? "success.main" : "warning.main"}>
                                                                            {p.approved_qty === 0 ? "no aprobada" : `aprobadas ${p.approved_qty}`}
                                                                        </Typography>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell align="right">{p.cost_usd === null ? "—" : money(p.cost_usd)}</TableCell>
                                                                <TableCell>{p.supplier ?? "Sin proveedor"}{p.receiving_warehouse ? ` · ${p.receiving_warehouse}` : ""}{p.lead_time_days !== null ? ` · ${p.lead_time_days} d` : ""}</TableCell>
                                                                <TableCell>
                                                                    <Chip size="small" label={`${p.priority} · ${p.score}`} color={p.score >= 90 ? "error" : p.score >= 70 ? "warning" : "default"} />
                                                                    {p.buy_today && <Chip size="small" color="error" variant="outlined" label="Comprar hoy" sx={{ ml: 0.5 }} />}
                                                                </TableCell>
                                                                <TableCell><Button size="small" onClick={() => setOpen(open === key ? null : key)}>¿Por qué?</Button></TableCell>
                                                            </TableRow>
                                                            <TableRow><TableCell colSpan={7} sx={{ py: 0, border: open === key ? undefined : 0 }}>
                                                                <Collapse in={open === key}>
                                                                    <Box sx={{ py: 1 }}>
                                                                        {p.explanation.map((x, i) => <Typography key={i} variant="body2">{x}</Typography>)}
                                                                        {p.reason && <Typography variant="body2" color="warning.main" sx={{ mt: 0.5 }}>Compra ideal {p.ideal}, recomendada {p.recommended}. Motivo: {p.reason}</Typography>}
                                                                    </Box>
                                                                </Collapse>
                                                            </TableCell></TableRow>
                                                        </React.Fragment>
                                                    );
                                                })}
                                            </React.Fragment>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </Panel>

                    <Panel>
                        <PanelHeader title="2. Transferir" subtitle="Qué sacar de cada almacén y hacia dónde llevarlo, por talla." />
                        {plan.transfers.length === 0 ? <Alert severity="success" sx={{ m: 2 }}>No hace falta trasladar nada.</Alert> : (
                            <Stack spacing={1.5} sx={{ p: 2 }}>
                                {Object.entries(transferGroups).map(([g, rows]) => (
                                    <Box key={g} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.5 }}>
                                        <Typography variant="subtitle2">{g}</Typography>
                                        <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mt: 0.5 }}>
                                            {rows.map((t, i) => (
                                                <Chip key={i} size="small" color={t.depends_on_purchase ? "warning" : "default"} variant={t.depends_on_purchase ? "outlined" : "filled"}
                                                    sx={t.approved_qty === 0 ? { textDecoration: "line-through" } : undefined}
                                                    label={`${t.product}${t.variant ? ` ${t.variant}` : ""}: ${t.quantity}${t.depends_on_purchase ? " · después de la recepción del proveedor" : ""}${approvedText(t)}`} />
                                            ))}
                                        </Box>
                                    </Box>
                                ))}
                            </Stack>
                        )}
                    </Panel>

                    </>}
                    {live && (
                        <Button variant="outlined" onClick={() => setShowDetail(!showDetail)} sx={{ alignSelf: "flex-start", textTransform: "none" }}>
                            {showDetail ? "Ocultar el detalle" : "Ver todo el detalle"}
                        </Button>
                    )}
                    <Collapse in={!live || showDetail} unmountOnExit>
                    <Stack spacing={2}>
                    <Panel>
                        <PanelHeader title={live ? "Excesos y alertas" : "3. Excesos y alertas"} subtitle="Quiebres, excesos, baja rotación, problemas de CPA y productos a liquidar." />
                        {view.alerts.length === 0 ? <Alert severity="success" sx={{ m: 2 }}>Sin alertas.</Alert> : (
                            <Stack spacing={0.75} sx={{ p: 2 }}>
                                {view.alerts.map((a, i) => (
                                    <Typography key={i} variant="body2">{LIGHT[a.level]} <b>{a.title}</b> — {a.text}</Typography>
                                ))}
                            </Stack>
                        )}
                    </Panel>

                    <Panel>
                        <PanelHeader title="Balance final" subtitle="Cuántos días de cobertura tendrá cada almacén después de ejecutar el plan." />
                        <TableContainer sx={{ p: 1 }}>
                            <Table size="small">
                                <TableHead><TableRow><TableCell>Almacén</TableCell><TableCell align="right">Stock hoy</TableCell><TableCell align="right">Cobertura hoy</TableCell>
                                    <TableCell align="right">Stock después</TableCell><TableCell align="right">Cobertura después</TableCell></TableRow></TableHead>
                                <TableBody>
                                    {view.balance.map((b) => (
                                        <TableRow key={b.warehouse}><TableCell>{b.warehouse}</TableCell><TableCell align="right">{b.stock_now}</TableCell><TableCell align="right">{days(b.coverage_now)}</TableCell>
                                            <TableCell align="right">{b.stock_after}</TableCell><TableCell align="right"><b>{days(b.coverage_after)}</b></TableCell></TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Panel>

                    <Panel>
                        <PanelHeader title="Detalle por producto, talla y almacén" subtitle="Todos los datos con los que se calculó cada cifra."
                            action={<Button size="small" onClick={() => setShowLines(!showLines)}>{showLines ? "Ocultar" : "Ver"}</Button>} />
                        <Collapse in={showLines}>
                            <TableContainer sx={{ p: 1, maxHeight: 600 }}>
                                <Table size="small" stickyHeader>
                                    <TableHead><TableRow>
                                        <TableCell /><TableCell>Producto</TableCell><TableCell>Almacén</TableCell><TableCell align="right">Físico</TableCell><TableCell align="right">Reservado</TableCell>
                                        <TableCell align="right">Disponible</TableCell><TableCell align="right">En camino</TableCell><TableCell align="right">Demanda/día</TableCell><TableCell>Tendencia</TableCell>
                                        <TableCell align="right">Cobertura</TableCell><TableCell align="right">Objetivo</TableCell><TableCell>CPA</TableCell><TableCell align="right">Prioridad</TableCell><TableCell>Confianza</TableCell>
                                        <TableCell align="right">Acierta</TableCell><TableCell>En 7 días</TableCell><TableCell>Stock</TableCell>
                                    </TableRow></TableHead>
                                    <TableBody>
                                        {view.lines.map((l, i) => (
                                            <TableRow key={i}>
                                                <TableCell>{LIGHT[l.light]}</TableCell>
                                                <TableCell>{l.product}{l.variant ? ` ${l.variant}` : ""}{l.reasons.length > 0 && <Typography variant="caption" color="text.secondary" display="block">{l.reasons.join(" · ")}</Typography>}</TableCell>
                                                <TableCell>{l.warehouse}</TableCell>
                                                <TableCell align="right">{l.physical}</TableCell><TableCell align="right">{l.reserved}</TableCell><TableCell align="right">{l.available}</TableCell>
                                                <TableCell align="right">{l.in_transit + l.incoming}</TableCell>
                                                <TableCell align="right">{String(l.forecast_daily).replace(".", ",")}</TableCell>
                                                <TableCell>{l.trend}{l.trend_pct !== null ? ` (${l.trend_pct > 0 ? "+" : ""}${String(l.trend_pct).replace(".", ",")} %)` : ""}</TableCell>
                                                <TableCell align="right">{days(l.coverage_days)}</TableCell><TableCell align="right">{days(l.target_days)}</TableCell>
                                                <TableCell>{l.cpa.meta_cpa === null ? "—" : `${money(l.cpa.meta_cpa)} (T ${l.cpa.target === null ? "—" : money(l.cpa.target)} · BE ${l.cpa.break_even === null ? "—" : money(l.cpa.break_even)})`}</TableCell>
                                                <TableCell align="right">{l.score}</TableCell><TableCell>{CONF[l.confidence] ?? l.confidence}</TableCell>
                                                <TableCell align="right">{accuracyText(l)}</TableCell>
                                                <TableCell>{l.range7 ? `${l.range7[0]} a ${l.range7[1]}` : "—"}</TableCell>
                                                <TableCell>{l.stock_confirmed ? `Contado el ${l.stock_confirmed.slice(8, 10)}/${l.stock_confirmed.slice(5, 7)}` : "Sin conteo"}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Collapse>
                    </Panel>
                    </Stack>
                    </Collapse>
                </>
            )}
        </Stack>
    );
};
