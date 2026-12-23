// src/components/replenishment/PlanDecide.tsx
// .213 (dueño, 05/12/2026, «apruebo»): «¿Qué compro y qué muevo hoy?». El plan vigente en tres pasos: compras por proveedor,
// traslados por ruta y aprobar. Cada cambio del dueño (la cantidad de una compra, un tope de dinero, fijar o quitar un
// traslado, el proveedor, el costo o el almacén de un producto) recalcula el plan completo al momento sin guardar nada
// (simulate); «Aprobar plan» guarda su versión y la aprueba de una vez (approve-version). Un traslado quitado vale solo
// para este plan. Como juego: el marcador dice lo que cuesta, para cuántos días alcanza y lo que falta completar.
// .214: cada compra dice cuánto acierta su pronóstico, cuánto se venderá probablemente en 7 días y si su stock está contado;
// al llegar a «Aprobar», la revisión (los avisos con números y la IA) sale sola, sin tope. Solo avisa: no cambia nada.
// .216 (dueño, 07/12/2026, «apruebo»): la cantidad de una compra o de un traslado también se escribe.
// .217: una compra sin proveedor no frena el plan: al aprobar queda en «Pedidos» › «Por conseguir».
// .235 (inventario-11; dueño, 14/12/2026: «cambiar el proveedor rehace el plan con bulto, mínimo y plazo del nuevo;
// respeta «Llega a» sin proveedor»): el proveedor elegido rehace las cuentas (el producto pasa a su tarjeta y el costo muestra
// el suyo si no escribiste uno). Con «Llega a» en un producto sin proveedor, sus traslados se ven, pero «Lo arma el plan cuando
// llegue la compra» y no cuentan en «Aprobar» (al aprobar no se crean, como la .217).
// Revisión del 15/12/2026:
// (1) esos traslados los arma un plan cuando la compra ya llegó, no al registrarla: un almacén solo presta lo que tiene hoy
//     (.211), y mientras la compra esté por recibir el plan vuelve a pedir lo de los otros almacenes; ya no promete «cuando
//     registres la compra».
// (2) en un plan de antes (sin supplier_recalc), elegir otro proveedor no rehace las cuentas: lo dice en vez de prometerlo. Y
//     el proveedor elegido trae su costo; si nunca le compraste, queda sin costo para que lo escribas.
// (3) «No hay nada raro.» no sale si la IA escribió números que no están en los datos, y si la IA no contesta, la frase ya
//     no dice «estos» de unos avisos que están arriba.
// .235 (ia-6; dueño, 14/12/2026: «el texto de la IA del plan pasa por el control de números; sus avisos marcados como
// «de la IA»»): en «Revisión antes de aprobar», arriba los avisos con números; lo de la IA va aparte, al final, bajo «De la
// IA», con cada aviso marcado y, si escribe un monto o un porcentaje que no está en los datos, el aviso rojo de los reportes.
// Ajuste del dueño 1 (15/12/2026: «a o b, porque depende si el viaje a Valencia se va a hacer ese mismo día o al día
// siguiente»; se programa la (B)): con el interruptor de Reabastecimiento encendido (to_get_transfers), los traslados de una
// compra sin proveedor dicen «Se crea solo cuando registres la compra» y sí cuentan en «Aprobar»: al registrar la compra nacen
// «Pendiente», atados a ella, y salen cuando el dueño toca «Salió». Apagado, como antes («Lo arma el plan…»).
// Lo agotado (dueño, 14/12/2026: inventario-18): cada compra dice cuánta gente la quiso en el formulario de la tienda y no pudo
// (30 días), y lo que no tiene compra sale al final del paso 1, en «Lo quisieron y no pudieron». En tinta, sin color: no es una
// alarma, y solo informa (ninguna cantidad cambia). Nunca «Agotado» (dueño, 22/12/2026): con ese interruptor prendido esa gente sí
// pudo pedir, y el servidor manda el texto y el título (wanted_title: «Lo quisieron y no había en su ciudad»).
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, ButtonBase, InputBase, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { AddRounded, RemoveRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, errorMessage, money, num } from "../finance/finance";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, Scoreboard, Section, TextAction } from "../ui/designParts";
import { ReplConfig, accuracyText } from "./replenishment";
import type { Plan, Purchase, Transfer } from "./PlanPanel";

/** .214: la revisión antes de aprobar */
type Review = {
    checks: { level: "alto" | "medio" | "bajo"; product: string; text: string }[];
    ai: { resumen: string; avisos: { producto: string; texto: string; nivel: "alto" | "medio" | "bajo" }[]; porque: { producto: string; texto: string }[] } | null;
    source: "ai" | "example" | "error";
    unknown_numbers?: string[]; // .235 (ia-6): montos en $ o porcentajes que escribió la IA y no están en los datos
};

export type Constraints = {
    purchases?: Record<string, number>; budget?: number | null; product_budget?: Record<string, number>;
    fixed_transfers?: Record<string, number>; forbidden_transfers?: string[];
    supplier?: Record<string, number>; cost?: Record<string, number>; receiving?: Record<string, number>;
};
type ProductField = "supplier" | "cost" | "receiving";

const skuOf = (p: { product_id: number; variant_id: number | null }) => `${p.product_id}|${p.variant_id ?? 0}`;
const pairOf = (t: Transfer) => `${t.from_warehouse_id}|${t.to_warehouse_id}|${t.product_id}|${t.variant_id ?? 0}`;
/** quitar uno: el del stock ("de|a|p|v") o el que reparte la compra ("c|de|a|p|v"): van del mismo almacén, pero son dos cosas */
const removeKey = (t: Transfer) => (t.depends_on_purchase ? `c|${pairOf(t)}` : pairOf(t));
const omit = <T,>(o: Record<string, T> | undefined, k: string) => Object.fromEntries(Object.entries(o ?? {}).filter(([key]) => key !== k));
const changes = (c: Constraints) => Object.keys(c.purchases ?? {}).length + (c.budget ? 1 : 0) + Object.keys(c.product_budget ?? {}).length
    + Object.keys(c.fixed_transfers ?? {}).length + (c.forbidden_transfers ?? []).length
    + Object.keys(c.supplier ?? {}).length + Object.keys(c.cost ?? {}).length + Object.keys(c.receiving ?? {}).length;
const label = (x: { product: string; variant: string | null }) => `${x.product}${x.variant ? ` ${x.variant}` : ""}`;

/**
 * El − cantidad + de una compra o de un traslado (de a un bulto, si lo tiene). .216 (dueño, 07/12/2026): la cantidad también
 * se escribe; lo escrito vale tal cual (aunque no sea un bulto entero) y por debajo de `min` no se toma.
 */
const Stepper: React.FC<{ value: number; step: number; min: number; onStep: (delta: number) => void; onSet: (value: number) => void; disabled?: boolean; name: string }> = ({ value, step, min, onStep, onSet, disabled, name }) => {
    const t = useTokens();
    const [text, setText] = useState<string | null>(null); // mientras escribe; null = muestra lo del plan
    const btn = { width: 40, height: 40, borderRadius: "10px", border: `1px solid ${t.line}`, color: t.ink, "&.Mui-disabled": { color: t.faint } } as const;
    return (
        <Stack direction="row" alignItems="center" gap={1}>
            <ButtonBase aria-label={`Menos ${name}`} sx={btn} disabled={disabled || value <= 0} onClick={() => onStep(-step)}><RemoveRounded fontSize="small" /></ButtonBase>
            <InputBase value={text ?? String(value)} disabled={disabled}
                onFocus={(e) => { setText(String(value)); e.target.select(); }}
                onBlur={() => setText(null)}
                onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setText(v); if (v !== "" && Number(v) >= min) onSet(Number(v)); }}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                inputProps={{ inputMode: "numeric", "aria-label": `Cantidad de ${name}` }}
                sx={{ width: 64, height: 40, borderRadius: "10px", border: `1px solid ${t.line}`, fontSize: 18, fontWeight: 600, color: t.ink,
                    "& input": { textAlign: "center", p: 0 }, "&.Mui-focused": { borderColor: t.ink } }} />
            <ButtonBase aria-label={`Más ${name}`} sx={btn} disabled={disabled} onClick={() => onStep(step)}><AddRounded fontSize="small" /></ButtonBase>
        </Stack>
    );
};

export const PlanDecide: React.FC<{ plan: Plan; config: ReplConfig; onDraft: (p: Plan | null) => void; onApproved: (p: Plan) => void }> = ({ plan, config, onDraft, onApproved }) => {
    const t = useTokens();
    const [c, setC] = useState<Constraints>({});
    const [draft, setDraft] = useState<Plan | null>(null);
    const [step, setStep] = useState(0);
    const [busy, setBusy] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [removed, setRemoved] = useState<Record<string, string>>({}); // los traslados quitados: clave => qué era
    const [editing, setEditing] = useState<number | null>(null);        // el producto con «Proveedor, costo y almacén» abierto
    const [capFor, setCapFor] = useState<number | null>(null);          // el producto con su tope abierto
    const [budgetText, setBudgetText] = useState("");
    const [costText, setCostText] = useState<Record<number, string>>({}); // .235: lo que escribe en «Costo por unidad»
    const [review, setReview] = useState<Review | null>(null);
    const [reviewing, setReviewing] = useState(false);
    const editable = plan.editable !== false;
    const shown = draft ?? plan;

    // Cada cambio recalcula el plan completo (sin guardar); también al abrir, para saber lo libre de cada origen
    useEffect(() => {
        if (!editable) return;
        let alive = true;
        setBusy(true);
        const timer = setTimeout(() => {
            api<{ plan: Plan }>(`/finance/replenishment/plans/${plan.id}/simulate`, "POST", { constraints: c })
                .then((r) => { if (alive) { const merged = { ...plan, ...r.plan }; setDraft(merged); onDraft(changes(c) ? merged : null); setError(null); } })
                .catch((e) => { if (alive) setError(errorMessage(e)); })
                .finally(() => { if (alive) setBusy(false); });
        }, 350);
        return () => { alive = false; clearTimeout(timer); };
    }, [c, plan.id]); // eslint-disable-line react-hooks/exhaustive-deps

    // .214: al llegar a «Aprobar» (y con cada cambio estando ahí), la revisión sale sola
    useEffect(() => {
        if (step !== 2) return;
        let alive = true;
        setReviewing(true);
        const timer = setTimeout(() => {
            api<Review>(`/finance/replenishment/plans/${plan.id}/review`, "POST", { constraints: editable ? c : {} })
                .then((r) => { if (alive) setReview(r); })
                .catch(() => { if (alive) setReview(null); })
                .finally(() => { if (alive) setReviewing(false); });
        }, 400);
        return () => { alive = false; clearTimeout(timer); };
    }, [step, c, plan.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const set = (patch: (x: Constraints) => Constraints) => setC((x) => patch(x));
    // cada toque suma o resta sobre lo último que puso el dueño (aunque el plan todavía se esté recalculando)
    const stepPurchase = (p: Purchase, delta: number) => set((x) => ({ ...x, purchases: { ...(x.purchases ?? {}), [skuOf(p)]: Math.max(0, (x.purchases?.[skuOf(p)] ?? p.recommended) + delta) } }));
    const setPurchase = (p: Purchase, q: number) => set((x) => ({ ...x, purchases: { ...(x.purchases ?? {}), [skuOf(p)]: Math.max(0, q) } }));
    const resetPurchase = (p: Purchase) => set((x) => ({ ...x, purchases: omit(x.purchases, skuOf(p)) }));
    const setProduct = (field: ProductField, pid: number, value: number | null) =>
        set((x) => ({ ...x, [field]: value === null ? omit(x[field], String(pid)) : { ...(x[field] ?? {}), [pid]: value } }));
    const setCap = (pid: number, v: string) => set((x) => ({ ...x, product_budget: v.trim() && num(v) >= 1 ? { ...(x.product_budget ?? {}), [pid]: num(v) } : omit(x.product_budget, String(pid)) }));
    const fixTransfer = (tr: Transfer, q: number) => {
        if (q <= 0) { forbid(tr); return; }
        set((x) => ({ ...x, fixed_transfers: { ...(x.fixed_transfers ?? {}), [pairOf(tr)]: q } }));
    };
    const stepTransfer = (tr: Transfer, delta: number) => {
        const next = (c.fixed_transfers?.[pairOf(tr)] ?? tr.quantity) + delta;
        if (next <= 0) { forbid(tr); return; }
        set((x) => ({ ...x, fixed_transfers: { ...(x.fixed_transfers ?? {}), [pairOf(tr)]: Math.max(1, (x.fixed_transfers?.[pairOf(tr)] ?? tr.quantity) + delta) } }));
    };
    const unfix = (tr: Transfer) => set((x) => ({ ...x, fixed_transfers: omit(x.fixed_transfers, pairOf(tr)) }));
    const forbid = (tr: Transfer) => {
        const k = removeKey(tr);
        setRemoved((r) => ({ ...r, [k]: `${label(tr)}: ${tr.from} → ${tr.to}${tr.depends_on_purchase ? " (de la compra)" : ""}` }));
        set((x) => ({ ...x, fixed_transfers: omit(x.fixed_transfers, pairOf(tr)), forbidden_transfers: [...(x.forbidden_transfers ?? []).filter((f) => f !== k), k] }));
    };
    const unforbid = (k: string) => {
        setRemoved((r) => omit(r, k));
        set((x) => ({ ...x, forbidden_transfers: (x.forbidden_transfers ?? []).filter((f) => f !== k) }));
    };
    const resetAll = () => { setC({}); setRemoved({}); setBudgetText(""); setCostText({}); };

    const supplierOf = (p: Purchase) => c.supplier?.[p.product_id] ?? p.supplier_id;
    const costOf = (p: Purchase) => c.cost?.[p.product_id] ?? p.unit_cost_usd;
    const receivingOf = (p: Purchase) => c.receiving?.[p.product_id] ?? p.receiving_warehouse_id;
    const free = (tr: Transfer) => shown.free?.[`${tr.from_warehouse_id}|${tr.product_id}|${tr.variant_id ?? 0}`];
    // .235: la compra del plan como se generó (el recálculo ya trae el proveedor y el almacén que elegiste)
    const base = (p: Purchase) => plan.purchases.find((x) => skuOf(x) === skuOf(p)) ?? p;
    // .235: el traslado que reparte una compra sin proveedor no se crea al aprobar: lo arma el plan siguiente
    const waitsBuy = (tr: Transfer) => tr.depends_on_purchase && !(c.supplier?.[tr.product_id] ?? shown.purchases.find((p) => p.product_id === tr.product_id)?.supplier_id);
    // Ajuste del dueño 1 (15/12/2026, la (B)): con el interruptor, esos traslados se crean solos al registrar la compra y cuentan en «Aprobar»
    const autoBuild = shown.to_get_transfers ?? plan.to_get_transfers ?? false;
    const levelColor = (l: "alto" | "medio" | "bajo") => (l === "alto" ? t.red : l === "medio" ? t.amber : t.gray);

    const buying = shown.purchases.filter((p) => p.recommended > 0);
    // .217: sin proveedor no frena: al aprobar queda «Por conseguir»; con proveedor, le falta el costo o el almacén
    const toGet = buying.filter((p) => !supplierOf(p));
    const missing = buying.filter((p) => supplierOf(p) && (!costOf(p) || !receivingOf(p))).length
        + shown.transfers.filter((tr) => !tr.depends_on_purchase && free(tr) !== undefined && tr.quantity > (free(tr) ?? 0)).length;
    const daysAfter = useMemo(() => {
        const ls = shown.lines.filter((l) => l.forecast_daily > 0 && l.coverage_after !== null);
        const f = ls.reduce((a, l) => a + l.forecast_daily, 0);
        return f > 0 ? Math.round(ls.reduce((a, l) => a + (l.coverage_after ?? 0) * l.forecast_daily, 0) / f) : null;
    }, [shown.lines]);
    const bySupplier = shown.purchases.reduce<Record<string, Purchase[]>>((acc, p) => { (acc[p.supplier ?? "Sin proveedor"] ??= []).push(p); return acc; }, {});
    const byRoute = shown.transfers.reduce<Record<string, Transfer[]>>((acc, tr) => { (acc[`${tr.from} → ${tr.to}`] ??= []).push(tr); return acc; }, {});
    const supplierLine = (name: string) => {
        const s = shown.suppliers?.find((x) => x.supplier === name);
        if (!s) return null;
        const min = s.min_units || s.min_usd ? (s.reached ? " · llega a su mínimo" : ` · no llega a su mínimo: faltan ${[s.missing_units ? `${s.missing_units} piezas` : "", s.missing_usd ? money(s.missing_usd) : ""].filter(Boolean).join(" y ")}`) : "";
        return `${plural(s.units, "pieza", "piezas")} · ${money(s.usd)}${min}`;
    };
    const units = buying.reduce((a, p) => a + p.recommended, 0);
    const counted = shown.transfers.filter((tr) => autoBuild || !waitsBuy(tr)); // .235: los que arma el plan después no cuentan aquí (ajuste 1: los que se crean solos, sí)
    const later = shown.transfers.length - counted.length;
    // Revisión del ajuste 1 (15/12/2026): se cuentan los traslados como nacen (las tallas van juntas en uno por origen, destino y
    // compra), así «Aprobar», el mensaje al aprobar y el de la compra dicen el mismo número («2 traslados», no 3 por las tallas)
    const groupOf = (tr: Transfer) => `${tr.from_warehouse_id}|${tr.to_warehouse_id}|${tr.depends_on_purchase ? tr.product_id : 0}`;
    const countedGroups = new Set(counted.map(groupOf)).size;
    const onBuy = autoBuild ? new Set(shown.transfers.filter(waitsBuy).map(groupOf)).size : 0; // ajuste 1: los que nacen al registrar la compra
    const moved = counted.reduce((a, tr) => a + tr.quantity, 0);
    const orders = new Set(buying.filter((p) => supplierOf(p)).map((p) => supplierOf(p))).size;
    const n = changes(c);

    const approve = async () => {
        setSaving(true);
        setError(null);
        try {
            const r = await api<{ message: string; plan: Plan }>(`/finance/replenishment/plans/${plan.id}/approve-version`, "POST", { constraints: c });
            toast.success(r.message);
            onApproved(r.plan);
        } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
    };

    const STEPS = [`Compras (${buying.length})`, `Traslados (${shown.transfers.length})`, "Aprobar"];

    return (
        <Box sx={geist}>
            <Box sx={{ ...cardSx(t), p: { xs: 2, sm: 2.5 } }}>
                <Typography sx={{ fontSize: 13, color: t.muted }}>Tu misión</Typography>
                <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>¿Qué compro y qué muevo hoy?</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                    Cambia lo que quieras: el plan vuelve a hacer las cuentas al momento. Nada se compra ni se mueve hasta que apruebas.
                </Typography>
                <Scoreboard tiles={[
                    { label: "Lo que cuesta", value: money(shown.capital.required_usd), help: "Lo que suman las compras, al costo esperado." },
                    { label: "Alcanza para", value: daysAfter === null ? "—" : `unos ${daysAfter} días`, help: "Los días de venta que cubre el stock después del plan, contando lo que se compra." },
                    { label: "Por completar", value: missing ? missing : "Nada", help: "Compras con proveedor pero sin costo o almacén, y traslados con más piezas de las que tiene el origen. Lo que no tiene proveedor no frena: queda «Por conseguir».", color: missing ? t.amber : t.green },
                ]} />
                {busy && <Typography sx={{ fontSize: 12, color: t.faint, mt: 1 }}>Recalculando…</Typography>}
                {!editable && <Alert severity="info" sx={{ mt: 1.5 }}>Este plan es de antes de poder cambiarlo: puedes aprobarlo tal cual o generar uno nuevo.</Alert>}
            </Box>

            <Stack direction="row" gap={1} sx={{ mt: 2, overflowX: "auto" }} role="tablist" aria-label="Pasos">
                {STEPS.map((s, i) => (
                    <Button key={s} role="tab" aria-selected={step === i} onClick={() => setStep(i)} disableElevation variant={step === i ? "contained" : "outlined"}
                        sx={{ ...(step === i ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", whiteSpace: "nowrap", flex: { xs: "1 0 auto", sm: "0 0 auto" } }}>
                        {i + 1}. {s}
                    </Button>
                ))}
            </Stack>

            {step === 0 && (
                <Section name="Compras por proveedor" hint="escribe la cantidad o usa + y − (de a un bulto, si lo tiene)">
                    <TextField size="small" label="Tope de dinero para todo el plan (opcional)" value={budgetText} disabled={!editable} sx={{ mb: 1, width: { xs: "100%", sm: 320 } }}
                        onChange={(e) => { setBudgetText(e.target.value); set((x) => ({ ...x, budget: e.target.value.trim() && num(e.target.value) >= 1 ? num(e.target.value) : null })); }}
                        inputProps={{ inputMode: "decimal" }}
                        helperText={shown.budget?.cut ? `Con tu tope, lo que compras alcanza para unos ${shown.budget.days_with_cap} días (sin tope, unos ${shown.budget.days_full}): se recortaron ${shown.budget.cut} piezas, parejo.` : "Si lo pones, el plan recorta parejo: todos quedan con los mismos días."} />
                    {shown.purchases.length === 0 && <Typography sx={{ fontSize: 14, color: t.muted }}>No hace falta comprar nada.</Typography>}
                    <Stack spacing={1}>
                        {Object.entries(bySupplier).map(([name, rows]) => (
                            <Box key={name} sx={{ ...cardSx(t), p: 2 }}>
                                <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{name}</Typography>
                                {supplierLine(name) && <Typography sx={{ fontSize: 13, color: t.muted }}>{supplierLine(name)}</Typography>}
                                {rows.map((p, i) => {
                                    const first = rows.findIndex((r) => r.product_id === p.product_id) === i;
                                    return (
                                        <Box key={skuOf(p)} sx={{ borderTop: `1px solid ${t.line}`, mt: 1.25, pt: 1.25 }}>
                                            {first && p.pack_note && <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.75 }}>{p.pack_note}</Typography>}
                                            <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={1}>
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{label(p)}</Typography>
                                                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                                                        {[p.ideal !== p.recommended ? `ideal ${p.ideal}` : "", p.days_after !== null && p.days_after !== undefined ? `alcanza para ${String(p.days_after).replace(".", ",")} días` : "",
                                                            p.cost_usd !== null ? money(p.cost_usd) : "sin costo", p.min_fill ? `+${p.min_fill} para el mínimo` : ""].filter(Boolean).join(" · ")}
                                                    </Typography>
                                                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                                                        {[`acierta ${accuracyText(p)}`, p.range7 ? `en 7 días vende entre ${p.range7[0]} y ${p.range7[1]}` : "", p.stock_note ?? ""].filter(Boolean).join(" · ")}
                                                    </Typography>
                                                    {p.wanted_text && <Typography sx={{ fontSize: 13, color: t.ink }}>{p.wanted_text}</Typography>}
                                                    {first && p.wanted_product_text && <Typography sx={{ fontSize: 13, color: t.ink }}>{p.wanted_product_text}</Typography>}
                                                    {p.reason && <Typography sx={{ fontSize: 13, color: t.amber }}>{p.reason}</Typography>}
                                                    {!supplierOf(p) && (c.purchases?.[skuOf(p)] ?? p.recommended) > 0 && (
                                                        <Typography sx={{ fontSize: 13, color: t.amber }}>Sin proveedor: búscalo con el que elijas. No frena el plan: al aprobar queda en «Pedidos» › «Por conseguir».</Typography>
                                                    )}
                                                </Box>
                                                <Stack direction="row" alignItems="center" gap={1.5}>
                                                    {p.fixed && <TextAction onClick={() => resetPurchase(p)} sx={{ fontSize: 13 }}>Deshacer</TextAction>}
                                                    <Stepper value={c.purchases?.[skuOf(p)] ?? p.recommended} step={p.pack_step ?? 1} min={0} disabled={!editable} name={label(p)}
                                                        onStep={(d) => stepPurchase(p, d)} onSet={(q) => setPurchase(p, q)} />
                                                </Stack>
                                            </Stack>
                                            {first && editable && (
                                                <Stack direction="row" gap={2} sx={{ mt: 0.75 }} flexWrap="wrap">
                                                    <TextAction sx={{ fontSize: 13 }} onClick={() => setEditing(editing === p.product_id ? null : p.product_id)}>Proveedor, costo y almacén</TextAction>
                                                    <TextAction sx={{ fontSize: 13 }} onClick={() => setCapFor(capFor === p.product_id ? null : p.product_id)}>Tope para {p.product}</TextAction>
                                                </Stack>
                                            )}
                                            {first && capFor === p.product_id && (
                                                <TextField size="small" label={`Tope de dinero para ${p.product}`} defaultValue={c.product_budget?.[p.product_id] ?? ""} sx={{ mt: 1, width: { xs: "100%", sm: 280 } }}
                                                    onChange={(e) => setCap(p.product_id, e.target.value)} inputProps={{ inputMode: "decimal" }} />
                                            )}
                                            {first && editing === p.product_id && (
                                                <Box sx={{ mt: 1 }}>
                                                    <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
                                                        {/* .235: se compara con el del plan como se generó (el recálculo ya trae el elegido) */}
                                                        <TextField select size="small" label="Proveedor" value={supplierOf(p) ?? ""} sx={{ flex: 1 }}
                                                            onChange={(e) => setProduct("supplier", p.product_id, Number(e.target.value) === base(p).supplier_id ? null : Number(e.target.value))}>
                                                            {config.suppliers.filter((s) => s.is_active || s.id === supplierOf(p)).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                                                        </TextField>
                                                        {/* .235: sin un costo escrito muestra el del proveedor elegido; el que escribes manda */}
                                                        <TextField size="small" label="Costo por unidad (USD)" value={costText[p.product_id] ?? String(costOf(p) ?? "")} sx={{ flex: 1 }} inputProps={{ inputMode: "decimal" }}
                                                            onChange={(e) => {
                                                                const v = e.target.value;
                                                                setCostText((x) => ({ ...x, [p.product_id]: v }));
                                                                setProduct("cost", p.product_id, v.trim() && num(v) > 0 ? num(v) : null);
                                                            }} />
                                                        <TextField select size="small" label="Llega a" value={receivingOf(p) ?? ""} sx={{ flex: 1 }}
                                                            onChange={(e) => setProduct("receiving", p.product_id, Number(e.target.value) === base(p).receiving_warehouse_id && !c.supplier?.[p.product_id] ? null : Number(e.target.value))}>
                                                            {config.warehouses.map((w) => <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
                                                        </TextField>
                                                    </Stack>
                                                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>
                                                        {/* revisión del 15/12/2026: un plan de antes no guardó las opciones de cada proveedor */}
                                                        {shown.supplier_recalc
                                                            ? "Al cambiar el proveedor, el plan toma su bulto, su mínimo, lo que tarda y su costo (si nunca le compraste, escríbelo tú)."
                                                            : "Este plan es de antes: el proveedor que elijas se usa al aprobar, pero las cuentas no cambian. Genera un plan nuevo para que las rehaga."}
                                                    </Typography>
                                                </Box>
                                            )}
                                        </Box>
                                    );
                                })}
                            </Box>
                        ))}
                    </Stack>
                    {!!shown.wanted?.length && (
                        <Section name={shown.wanted_title ?? "Lo quisieron y no pudieron"} hint="en el formulario de la tienda, en 30 días; no tienen compra en este plan" mt={2.5}>
                            <Box sx={{ ...cardSx(t), p: 2 }}>
                                {shown.wanted.map((w, i) => (
                                    <Box key={`${w.product_id}|${w.variant_id ?? 0}`} sx={{ ...(i ? { borderTop: `1px solid ${t.line}`, mt: 1, pt: 1 } : {}) }}>
                                        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{w.variant ? `${w.product} ${w.variant}` : w.product}</Typography>
                                        <Typography sx={{ fontSize: 13, color: t.ink, overflowWrap: "anywhere" }}>{w.text}</Typography>
                                    </Box>
                                ))}
                            </Box>
                        </Section>
                    )}
                    <Button onClick={() => setStep(1)} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, textTransform: "none", mt: 2 }}>Siguiente: traslados</Button>
                </Section>
            )}

            {step === 1 && (
                <Section name="Traslados por ruta" hint="fija la cantidad o quítalo (solo en este plan)">
                    {shown.transfers.length === 0 && <Typography sx={{ fontSize: 14, color: t.muted }}>No hace falta trasladar nada.</Typography>}
                    <Stack spacing={1}>
                        {Object.entries(byRoute).map(([route, rows]) => (
                            <Box key={route} sx={{ ...cardSx(t), p: 2 }}>
                                <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{route}</Typography>
                                {rows.map((tr) => {
                                    const f = free(tr);
                                    const short = !tr.depends_on_purchase && f !== undefined && tr.quantity > f;
                                    const afterBuy = waitsBuy(tr); // .235: de una compra sin proveedor
                                    return (
                                        <Stack key={pairOf(tr) + String(tr.depends_on_purchase)} direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={1} sx={{ borderTop: `1px solid ${t.line}`, mt: 1.25, pt: 1.25 }}>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{label(tr)}</Typography>
                                                <Typography sx={{ fontSize: 13, color: short ? t.amber : t.muted }}>
                                                    {afterBuy ? (autoBuild ? "Se crea solo cuando registres la compra" : "Lo arma el plan cuando llegue la compra") : tr.depends_on_purchase ? "Sale cuando llegue la compra" : short ? `En ${tr.from} hay ${f} libres` : f !== undefined ? `En ${tr.from} hay ${f} libres` : ""}
                                                    {tr.fixed ? " · lo fijaste tú" : ""}
                                                </Typography>
                                            </Box>
                                            <Stack direction="row" alignItems="center" gap={1.5}>
                                                {short && <TextAction sx={{ fontSize: 13 }} onClick={() => fixTransfer(tr, f ?? 0)}>Ajustar</TextAction>}
                                                {tr.fixed && <TextAction sx={{ fontSize: 13 }} onClick={() => unfix(tr)}>Deshacer</TextAction>}
                                                {editable && <TextAction sx={{ fontSize: 13 }} onClick={() => forbid(tr)}>Quitar</TextAction>}
                                                {tr.depends_on_purchase
                                                    ? <Typography sx={{ minWidth: 44, textAlign: "center", fontSize: 18, fontWeight: 600, color: afterBuy && !autoBuild ? t.muted : undefined }}>{tr.quantity}</Typography>
                                                    : <Stepper value={c.fixed_transfers?.[pairOf(tr)] ?? tr.quantity} step={1} min={1} disabled={!editable} name={label(tr)}
                                                        onStep={(d) => stepTransfer(tr, d)} onSet={(q) => fixTransfer(tr, q)} />}
                                            </Stack>
                                        </Stack>
                                    );
                                })}
                            </Box>
                        ))}
                    </Stack>
                    {Object.keys(removed).length > 0 && (
                        <Box sx={{ mt: 2 }}>
                            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Quitados</Typography>
                            {Object.entries(removed).map(([k, text]) => (
                                <Stack key={k} direction="row" gap={1.5} alignItems="center" sx={{ mt: 0.5 }}>
                                    <Typography sx={{ fontSize: 14, color: t.muted }}>{text}</Typography>
                                    <TextAction sx={{ fontSize: 13 }} onClick={() => unforbid(k)}>Volver a poner</TextAction>
                                </Stack>
                            ))}
                        </Box>
                    )}
                    <Button onClick={() => setStep(2)} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, textTransform: "none", mt: 2 }}>Siguiente: aprobar</Button>
                </Section>
            )}

            {step === 2 && (
                <Section name="Aprobar" hint="un solo botón">
                    <Box sx={{ ...cardSx(t), p: 2 }}>
                        <Typography sx={{ fontSize: 15 }}><b>Compras:</b> {plural(units, "pieza", "piezas")} · {money(shown.capital.required_usd)} · {plural(orders, "pedido", "pedidos")} (uno por proveedor)
                            {toGet.length > 0 && ` · ${toGet.length} por conseguir (sin proveedor)`}</Typography>
                        <Typography sx={{ fontSize: 15, mt: 0.5 }}><b>Traslados:</b> {plural(countedGroups, "traslado", "traslados")} · {plural(moved, "pieza", "piezas")}
                            {later > 0 && ` · ${later} ${later === 1 ? "lo arma" : "los arma"} el plan cuando llegue la compra`}
                            {onBuy > 0 && ` · ${onBuy} ${onBuy === 1 ? "se crea solo" : "se crean solos"} cuando registres la compra`}</Typography>
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                            {n ? `Cambiaste ${plural(n, "cosa", "cosas")}: se guarda tu versión, con lo que recomendaba el sistema al lado.` : "Sin cambios: se aprueba lo que recomienda el sistema."}
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                            Las compras quedan «por recibir» y nace un pedido por proveedor (lo mandas tú desde «Pedidos»); los traslados quedan pendientes de salir.
                            {toGet.length > 0 && (autoBuild
                                ? " Lo que no tiene proveedor queda en «Pedidos» › «Por conseguir», y sus traslados se crean solos cuando registres la compra en el almacén donde llega (salen cuando toques «Salió»)."
                                : " Lo que no tiene proveedor queda en «Pedidos» › «Por conseguir», y sus traslados los arma el plan cuando llegue la compra (mientras esté por recibir, el plan puede volver a pedir lo de los otros almacenes).")}
                        </Typography>
                    </Box>
                    <Box sx={{ ...cardSx(t), p: 2, mt: 1.5 }} aria-live="polite">
                        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Revisión antes de aprobar</Typography>
                        {reviewing && !review && <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Revisando tu plan…</Typography>}
                        {review && (
                            <>
                                {/* .235 (ia-6; dueño, 14/12/2026: «sus avisos marcados como «de la IA»»): arriba, solo los avisos
                                    con números; lo de la IA va aparte, al final y en chico (diseno › regla 14) */}
                                {review.checks.map((x, i) => (
                                    <Stack key={i} direction="row" gap={1} alignItems="flex-start" sx={{ mt: 0.75 }}>
                                        <Box sx={{ pt: "6px" }}><Dot color={levelColor(x.level)} /></Box>
                                        <Typography sx={{ fontSize: 14 }}>{x.text}</Typography>
                                    </Stack>
                                ))}
                                {review.checks.length === 0 && (review.ai?.avisos ?? []).length === 0 && (review.unknown_numbers ?? []).length === 0 && <Typography sx={{ fontSize: 14, color: t.green, mt: 0.5 }}>No hay nada raro.</Typography>}
                                {(review.ai || review.source === "error") && (
                                    <Box sx={{ mt: 1.5, pt: 1.25, borderTop: `1px solid ${t.line}` }}>
                                        <Typography sx={{ fontSize: 13, color: t.muted }}>De la IA</Typography>
                                        {(review.unknown_numbers ?? []).length > 0 && (
                                            <Alert severity="error" sx={{ mt: 0.75 }}>La IA escribió números que no están en los datos: <b>{review.unknown_numbers!.join(", ")}</b>. Fíate de los avisos con números, no de esos números.</Alert>
                                        )}
                                        {review.ai?.resumen && <Typography sx={{ fontSize: 14, mt: 0.75 }}>{review.ai.resumen}</Typography>}
                                        {(review.ai?.avisos ?? []).map((x, i) => (
                                            <Stack key={i} direction="row" gap={1} alignItems="flex-start" sx={{ mt: 0.75 }}>
                                                <Box sx={{ pt: "6px" }}><Dot color={levelColor(x.nivel)} /></Box>
                                                <Typography sx={{ fontSize: 14, minWidth: 0, overflowWrap: "anywhere" }}>
                                                    <Box component="span" sx={{ fontSize: 12, color: t.muted }}>de la IA · </Box>{x.producto}: {x.texto}
                                                </Typography>
                                            </Stack>
                                        ))}
                                        {(review.ai?.porque ?? []).length > 0 && (
                                            <Box sx={{ mt: 1.25 }}>
                                                <Typography sx={{ fontSize: 13, color: t.muted }}>Por qué lo más grande:</Typography>
                                                {review.ai!.porque.map((x, i) => <Typography key={i} sx={{ fontSize: 14 }}><b>{x.producto}:</b> {x.texto}</Typography>)}
                                            </Box>
                                        )}
                                        {review.source === "error" && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{review.checks.length > 0 ? "La IA no contestó esta vez: quedan los avisos con números de arriba." : "La IA no contestó esta vez."}</Typography>}
                                    </Box>
                                )}
                                <Typography sx={{ fontSize: 12, color: t.faint, mt: 1 }}>Solo avisa: no cambia nada. Tú decides.</Typography>
                            </>
                        )}
                    </Box>
                    {missing > 0 && <Alert severity="warning" sx={{ mt: 1.5 }}>Te falta completar {plural(missing, "cosa", "cosas")}: el costo o el almacén de una compra, o un traslado con más piezas de las que hay.</Alert>}
                    {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
                    <Stack direction={{ xs: "column", sm: "row" }} gap={1} sx={{ mt: 2 }}>
                        <Button onClick={approve} disabled={saving || busy || units + moved === 0} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                            {saving ? "Aprobando…" : "Aprobar plan"}
                        </Button>
                        {n > 0 && <Button onClick={resetAll} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver a lo recomendado</Button>}
                    </Stack>
                </Section>
            )}
            {step !== 2 && error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
        </Box>
    );
};
