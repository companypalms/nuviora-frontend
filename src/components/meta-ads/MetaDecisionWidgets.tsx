// src/components/meta-ads/MetaDecisionWidgets.tsx
// Etapa 5, paso 2a (2026-10-30): lo que dicen las reglas del dueño. El veredicto de cada anuncio, batch y creativo (el
// dato, la lectura y la propuesta), lo de cada creativo por ciudad, el embudo y el diagnóstico del video, y los números
// de las reglas, que se cambian en Meta Ads › Reglas. Nada de esto toca Meta: solo recomienda.
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Chip, FormControlLabel, InputAdornment, Paper, Stack, Switch, TextField, Tooltip, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { ExamplesToggle } from "./exampleForm";
import { PieceAlertSettings } from "./pieceAlertSettings";
import { api, fmt } from "./metaAds";

export type Verdict = {
    key: "no_target" | "no_data" | "evaluation" | "promising" | "proven" | "intermediate" | "loser" | "failing";
    label: string; tone: "default" | "info" | "success" | "warning" | "error";
    data: string; reading: string; proposal: string | null;
    causes?: { key: string; label: string; evidence: string }[];
};
export type DecisionNote = { key: string; label: string; text: string };
export type Funnel = { key: "top" | "middle" | "bottom"; label: string; frequency: number | null };
type Grade = "good" | "ok" | "weak" | null;
export type CreativeDecision = {
    id: number; label: string; active: boolean; verdict: Verdict;
    cross: { key: string; label: string; detail: string } | null;
    cities: (Verdict & { campaign_meta_id: string; city: string | null })[];
    funnel: Funnel | null;
    video: {
        window: string; grades: Partial<Record<"hook" | "hold" | "middle" | "close" | "ctr" | "visit" | "conversion" | "watch", Grade>>;
        leaves: "after_hook" | "opening" | "body" | "end" | null; watch_pct: number | null; diagnosis: string[];
        iterate: string | null;
    } | null;
};

const GRADE: Record<string, { label: string; color: "success" | "default" | "error" }> = {
    good: { label: "bueno", color: "success" }, ok: { label: "regular", color: "default" }, weak: { label: "flojo", color: "error" },
};
const ITERATE: Record<string, string> = {
    hook: "el hook (los primeros 3 segundos)", after_hook: "lo que viene justo después del hook", middle: "el medio del video (ritmo y duración)",
    close: "el cierre (CTA)", click: "la oferta y el llamado a la acción", landing: "la landing, sin cambiar el creativo", format: "el formato (probar en imagen)",
    duration: "la duración o el ritmo", cta: "el cierre (CTA)",
};

/** El veredicto en una etiqueta; al pasar el mouse, el dato, la lectura y la propuesta. */
export const VerdictChip: React.FC<{ v?: Verdict | null; prefix?: string }> = ({ v, prefix }) => {
    if (!v) return null;
    return (
        <Tooltip title={
            <Box sx={{ p: 0.5 }}>
                <Typography variant="caption" component="div">{v.data}</Typography>
                <Typography variant="caption" component="div" fontWeight={700} sx={{ mt: 0.5 }}>{v.reading}</Typography>
                {v.proposal && <Typography variant="caption" component="div" sx={{ mt: 0.5 }}>→ {v.proposal}</Typography>}
            </Box>
        }>
            <Chip size="small" color={v.tone} variant={v.key === "loser" || v.key === "proven" ? "filled" : "outlined"}
                label={`${prefix ?? ""}${v.label}`} sx={{ mt: 0.5, mr: 0.5, maxWidth: "100%" }} />
        </Tooltip>
    );
};

/** Lo que se ve de una campaña (saturación, CTR bajo en toda la ciudad). */
export const DecisionNotes: React.FC<{ notes?: DecisionNote[] }> = ({ notes }) => (
    !notes?.length ? null : (
        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {notes.map((n) => <Tooltip key={n.key} title={n.text}><Chip size="small" color="warning" variant="outlined" label={n.label} sx={{ mt: 0.5 }} /></Tooltip>)}
        </Stack>
    )
);

/** La página del creativo: lo que dicen las reglas, por ciudad, entre ciudades, el embudo y el video. */
export const CreativeDecisionBox: React.FC<{ d: CreativeDecision | null | undefined }> = ({ d }) => {
    if (!d) return null;
    const v = d.verdict;
    return (
        <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid", borderColor: "divider", p: 2, mt: 2 }}>
            <Typography variant="subtitle1" fontWeight="bold">Qué dicen tus reglas</Typography>
            <Typography variant="caption" color="text.secondary">Con los 3 días cerrados, los 3 anteriores y toda la vida del creativo, sin importar el rango elegido arriba.</Typography>
            <Stack spacing={1} sx={{ mt: 1 }}>
                <Box>
                    <VerdictChip v={v} />
                    {d.funnel && <Chip size="small" variant="outlined" label={`${d.funnel.label} (frecuencia ${fmt.freq(d.funnel.frequency)})`} sx={{ mt: 0.5 }} />}
                    <Typography variant="body2" sx={{ mt: 0.5 }}>{v.reading}</Typography>
                    {v.proposal && <Typography variant="body2" fontWeight={700}>→ {v.proposal}</Typography>}
                </Box>
                {d.cities.length > 0 && (
                    <Box>
                        <Typography variant="caption" color="text.secondary">Por ciudad</Typography>
                        {d.cities.map((c) => (
                            <Box key={c.campaign_meta_id} sx={{ display: "flex", gap: 1, alignItems: "baseline", flexWrap: "wrap" }}>
                                <Typography variant="body2" fontWeight={700} sx={{ minWidth: 90 }}>{c.city ?? "—"}</Typography>
                                <VerdictChip v={c} />
                                <Typography variant="caption" color="text.secondary">{c.data}</Typography>
                            </Box>
                        ))}
                    </Box>
                )}
                {d.video && (
                    <Box>
                        <Typography variant="caption" color="text.secondary">{d.video.grades.hook !== null ? "Video" : "Anuncio"} ({d.video.window})</Typography>
                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                            {(["hook", "hold", "middle", "close", "ctr", "visit", "conversion", "watch"] as const).filter((k) => d.video!.grades[k]).map((k) => (
                                <Chip key={k} size="small" variant="outlined" color={GRADE[d.video!.grades[k]!].color}
                                    label={`${{ hook: "Hook", hold: "Después del hook", middle: "Medio", close: "Cierre", ctr: "CTR único", visit: "Visita", conversion: "Compra", watch: "Tiempo visto" }[k]}: ${GRADE[d.video!.grades[k]!].label}`} />
                            ))}
                            {d.video.watch_pct !== null && <Chip size="small" variant="outlined" label={`Ven en promedio el ${fmt.pct(d.video.watch_pct)} del video`} />}
                        </Stack>
                        {d.video.diagnosis.map((t, i) => <Typography key={i} variant="body2" sx={{ mt: 0.5 }}>• {t}</Typography>)}
                        {d.video.iterate && <Typography variant="body2" fontWeight={700} sx={{ mt: 0.5 }}>Qué iterar primero: {ITERATE[d.video.iterate]}.</Typography>}
                        {d.video.diagnosis.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Nada flojo contra tus valores ni contra tus ganadores.</Typography>}
                    </Box>
                )}
            </Stack>
        </Paper>
    );
};

// ---------------------------------------------------------------- paso 2b: qué hacer con cada campaña y cada producto

export type CampaignAction = {
    key: "no_target" | "wait" | "none" | "scale" | "hold" | "hold_prune" | "intervene" | "decrease" | "step_down" | "undo_raise" | "pause_city" | "relaunch" | "left_city";
    label: string; tone: "default" | "info" | "success" | "warning" | "error";
    data: string; reading: string; proposal: string | null; from: number | null; to: number | null; campaign?: string;
};
export type PriceOption = { text: string; price: number; to: number; min: number };
export type ProductPlan = {
    urgency: { level: 1 | 2 | 3 | 4 | 5; label: string; batches: string; reasons: string[]; needed?: string; bank?: string[] };
    next_work: string[]; price: string[]; price_watch: string | null; alarms: string[]; money_at_risk: number;
};

const URGENCY_COLOR: Record<number, "error" | "warning" | "success" | "default"> = { 1: "error", 2: "warning", 3: "success", 4: "default", 5: "default" };

/** Qué hacer con una campaña, con el monto; al pasar el mouse, el dato, la lectura, la propuesta y lo demás. */
export const ActionChip: React.FC<{ a?: CampaignAction | null; extra?: (string | null | undefined)[] }> = ({ a, extra = [] }) => {
    if (!a) return null;
    const more = extra.filter(Boolean) as string[];
    return (
        <Tooltip title={
            <Box sx={{ p: 0.5 }}>
                {a.campaign && <Typography variant="caption" component="div" sx={{ opacity: 0.8 }}>{a.campaign}</Typography>}
                {a.data && <Typography variant="caption" component="div">{a.data}</Typography>}
                <Typography variant="caption" component="div" fontWeight={700} sx={{ mt: 0.5 }}>{a.reading}</Typography>
                {a.proposal && <Typography variant="caption" component="div" sx={{ mt: 0.5 }}>→ {a.proposal}</Typography>}
                {more.map((t, i) => <Typography key={i} variant="caption" component="div" sx={{ mt: 0.5 }}>• {t}</Typography>)}
            </Box>
        }>
            <Chip size="small" color={a.tone} variant={["scale", "decrease", "step_down", "undo_raise", "pause_city", "drop"].includes(a.key) ? "filled" : "outlined"}
                label={a.label} sx={{ mt: 0.5, mr: 0.5, maxWidth: "100%" }} />
        </Tooltip>
    );
};

/** Lo del producto: urgencia, cuántos batches pedir, qué producir, el precio y las alarmas. */
export const PlanBox: React.FC<{ plan?: ProductPlan | null }> = ({ plan }) => {
    if (!plan) return null;
    const u = plan.urgency;
    return (
        <Box sx={{ mt: 0.75 }}>
            <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
                <Tooltip title={u.reasons.length ? u.reasons.join(" · ") : "Sin problemas en los 3 días cerrados."}>
                    <Chip size="small" color={URGENCY_COLOR[u.level]} label={u.label} />
                </Tooltip>
                <Typography variant="caption" color="text.secondary">
                    Batches a pedir: <b>{u.batches}</b>{u.bank && u.bank.length > 0 ? ` · en banca: ${u.bank.join(", ")}` : ""}
                </Typography>
            </Stack>
            {plan.next_work.map((t, i) => <Typography key={i} variant="body2" sx={{ mt: 0.25 }}>• {t}</Typography>)}
            {[...plan.price, ...(plan.price_watch ? [plan.price_watch] : [])].map((t, i) => (
                <Typography key={`p${i}`} variant="caption" color="text.secondary" component="div" sx={{ mt: 0.25 }}>💲 {t}</Typography>
            ))}
            {plan.alarms.map((t, i) => <Alert key={`a${i}`} severity="warning" sx={{ mt: 0.5, py: 0 }}>{t}</Alert>)}
        </Box>
    );
};

// ---------------------------------------------------------------- los números (Meta Ads › Reglas)

type Settings = Record<string, number | boolean>;
type SettingsData = { values: Settings; defaults: Settings; limits?: Record<string, [number, number, number]> };

const GROUPS: { title: string; help?: string; fields: [string, string, string?][] }[] = [
    {
        title: "Estados de anuncios y batches", help: "Con el gasto y las compras de toda su vida. ×C = veces el CPA objetivo de esa ciudad. Con pocas compras, uno apenas encima del break-even no se apaga: puede ser mala suerte. Vigila: con la campaña sana (su CPA de 3 días hasta el % de abajo encima de C), no se apaga el creativo que en su semana vende hasta el % de abajo encima del break-even. Los que no venden, o venden más caro, se apagan igual; y cuando la campaña deja de estar sana, también los que están en el break-even, para bajarle el CPA.", fields: [
            ["no_data_cpa", "Sin datos: gastó menos de", "×C"], ["loser_spend_cpa", "Perdedor: gastó, con 0 o 1 compra", "×C"],
            ["evaluation_cap_cpa", "Con 2+ compras en el break-even: tope de evaluación (y gasto con el que se apaga un ganador que pierde)", "×C"],
            ["patience_cpa", "Paciencia: con 1 compra y buenas señales (2 buenas y ninguna floja, de hook, hold y CTR), se apaga recién a", "×C"],
            ["loser_be_margin_pct", "Perdedor por el break-even: CPA encima por lo menos", "%"], ["loser_be_margin_purchases", "…y sin margen desde", "compras"],
            ["healthy_above_c_pct", "Vigila: la campaña está sana hasta", "% encima de C"],
            ["watch_above_be_pct", "Vigila: con la campaña sana no se apaga el que vende hasta", "% encima del BE"],
            ["be_estimate_mult", "Campaña sin break-even: se estima en", "×C"],
            ["recovered_purchases", "Perdedor que se recuperó: compras en 3 días con CPA ≤ C", "compras"],
            ["promising_purchases", "Prometedor: compras con CPA ≤ C", "compras"], ["proven_purchases", "PROVEN: compras con CPA ≤ C", "compras"],
            ["new_ad_hours", "Un anuncio nuevo no se apaga antes de", "horas"],
        ],
    },
    {
        title: "Embudo y frecuencia", help: "Con la frecuencia de los 3 días cerrados. La frecuencia alta es solo un aviso: no frena la subida del presupuesto.", fields: [
            ["funnel_middle_from", "Medio del embudo desde"], ["funnel_bottom_above", "Abajo del embudo: más de"], ["saturation_from", "Avisar frecuencia alta desde"],
        ],
    },
    {
        title: "Qué cambió", help: "Los 3 días cerrados contra los 3 anteriores.", fields: [
            ["freq_rise_pct", "Fatiga: la frecuencia sube", "%"], ["ctr_drop_pct", "Fatiga: el CTR único o el hook bajan", "%"],
            ["cpm_rise_pct", "Subasta: el CPM de la ciudad sube", "%"], ["conv_drop_pct", "Landing u oferta: la compra baja", "%"],
            ["tracking_low_pct", "Tracking: Meta ve menos de", "% de los pedidos"], ["tracking_high_pct", "…o más de", "% de los pedidos"],
        ],
    },
    {
        title: "Video y anuncio", help: "El video se lee por tramos (hook, justo después del hook, medio, cierre y clic), cada uno sobre la gente que llega a él. Bueno desde / flojo debajo de; además, flojo si está muy debajo de la mediana de tus ganadores del mismo producto. Al editor le llega solo el primer tramo flojo.", fields: [
            ["hook_good", "Hook bueno desde", "%"], ["hook_weak", "Hook flojo debajo de", "%"],
            ["hold_good", "Justo después del hook (hold rate) bueno desde", "%"], ["hold_weak", "Justo después del hook (hold rate) flojo debajo de", "%"],
            ["ctr_good", "CTR único bueno desde", "%"], ["ctr_weak", "CTR único flojo debajo de", "%"], ["visit_ok", "Visita normal desde", "%"], ["visit_leak", "Visita: fuga debajo de", "%"],
            ["retention_body", "El medio está flojo si del 25 % al 75 % sigue menos del", "%"],
            ["retention_end", "El cierre está flojo si del 75 % al final sigue menos del", "%"], ["watch_good", "Tiempo visto bueno desde", "% del video"],
            ["watch_weak", "Tiempo visto flojo debajo de", "% del video"], ["winners_gap_pct", "Flojo si está debajo de tus ganadores por", "%"],
        ],
    },
    {
        title: "Escalar, bajar y pausar", help: "Qué hacer con cada campaña, con los 3 días cerrados. Después de un cambio grande (subir o bajar el presupuesto, un batch nuevo o volver a prenderla), ningún otro en esa campaña hasta que pasen las horas de abajo; apagar los que pierden sí. «Aprobar» espera lo mismo: no cambia el presupuesto si en esas horas el sistema hizo un cambio grande o la campaña se volvió a prender (quitar un gasto mínimo o apagar anuncios no cuentan). La subida depende de qué tan debajo de C está el CPA de 3 días (y la semana también tiene que estar en C o debajo), y nunca pasa del 20 % en 24 horas. Una subida a la vez: después de subir (o bajar) se esperan los días cerrados de abajo; ahí se revisa lo que deja por día contra los 7 días antes de subir, y si cayó más del margen, se devuelve la subida. Además se mira toda la escalera, cuando ya subiste el % de abajo: si desde la primera subida de los últimos días de abajo la campaña deja menos por día, por lo menos el margen de arriba (7 días cerrados contra los 7 antes de subir), se devuelve la última subida, y así; cada bajada es como mucho de 20 % y una subida devuelta queda de techo hasta que entre un batch nuevo y el CPA de 3 días quede bien debajo de C. Si la campaña ya pasó ese techo, no frena más. El poco stock solo avisa; con pedidos esperando stock en la ciudad, no se sube ahí. Entre C y el BE va un cambio a la vez: primero se apagan los que pierden y entra un batch nuevo; si en los días cerrados de abajo no vuelve a C, se devuelve la última subida. Y así, un cambio cada vez. En el BE o encima (3 días sin dejar dinero, por poco que sea), una escalera de un cambio a la vez: primero un batch nuevo de la banca, con sus días cerrados; si no se recupera, se baja el presupuesto al mínimo de abajo de una vez (la única bajada de más de 20 %), con sus días cerrados; si tampoco, se pausa. Sin batch en la banca se pasa directo al mínimo y el batch se pide urgente al líder (también si el producto está en testeo, sin stock o sin ficha); nunca se pausa sin haberle dado su batch: en el mínimo se esperan los días de abajo, contados desde que el pedido está en la cola del líder; cuando llega, se lanza y se le dan sus días (si no llega, se pausa; si no se pudo pedir, no se pausa por eso y la misión dice por qué, salvo el tope de abajo: si lleva esos días sin poder pedirse y en esos días no dejó dinero, se pausa; con 0, nunca. La ficha que falta no cuenta para ese tope: te sale como tarea, «Completa la ficha de …», en «Tu día»). Lo que ya hiciste a mano cuenta, pero una bajada cuenta como el paso del mínimo solo si dejó el presupuesto en el número de abajo o menos. Con pocos anuncios corriendo (sin contar los que se apagan hoy) no se pausa mientras haya batches: se lanzan los de abajo. Un producto en testeo no recibe «decide si lo sueltas». Una ciudad con pocos creativos prendidos pide un batch cuando se mantiene sin otro cambio grande. En liquidación, cada ciudad según sus unidades: con unidades de sobra, las reglas de siempre (y sus encargos, uno a la vez); con pocas, se acepta vender en el BE, sin creativos nuevos, y se pausa si pierde más del % de abajo.", fields: [
            ["change_wait_hours", "Después de un cambio grande, esperar", "horas"],
            ["scale_min_purchases", "Escalar con al menos", "compras en 3 días"],
            ["raise_wait_days", "Una subida a la vez: después de subir, revisar a los", "días cerrados"],
            ["raise_drop_pct", "Devolver la subida si lo que deja por día cayó", "% o más"],
            ["climb_days", "Mirar toda la escalera de subidas de los últimos", "días (0 = no)"],
            ["climb_min_pct", "La escalera se juzga cuando ya subiste", "% o más"],
            ["ceiling_below_pct", "Una subida devuelta se vuelve a intentar con un batch nuevo y el CPA debajo de C por", "% o más"],
            ["scale_small_pct", "Subir si el CPA está apenas debajo de C", "%"],
            ["scale_mid_below_pct", "Subida media si está debajo de C desde", "%"], ["scale_mid_pct", "Subida media", "%"],
            ["scale_big_below_pct", "Subida grande si está debajo de C desde", "%"], ["scale_big_pct", "Subida grande (tope 20 %)", "%"],
            ["band_wait_days", "Entre C y BE: después de un batch o de devolver una subida, esperar", "días cerrados"],
            ["band_undo_days", "Entre C y BE: se devuelve una subida de los últimos", "días"],
            ["decrease_pct", "Producto Malo: bajar de a", "%"],
            ["ladder_min_cpa", "3 días sin dejar dinero: con al menos este gasto en esos 3 días", "×C"],
            ["chronic_batch_days", "La escalera: al batch nuevo se le dan", "días cerrados"],
            ["floor_budget", "La escalera: después, bajar el presupuesto a", "$ por día"],
            ["floor_days", "La escalera: con ese presupuesto se le dan", "días cerrados"],
            ["floor_tested_max", "La escalera: solo cuenta como el paso del mínimo una bajada que dejó el presupuesto en", "$ por día o menos"],
            ["few_running_ads", "Con estos anuncios corriendo o menos, no se pausa", "anuncios"],
            ["few_launch", "…y se lanzan estos batches de la banca", "batches"],
            ["batch_wait_days", "En el mínimo y sin batch en la banca: esperar el batch urgente", "días cerrados"],
            ["batch_blocked_max_days", "Si el batch urgente no se pudo pedir (la ficha que falta no cuenta): pausar la ciudad si lleva así y sin dejar dinero", "días cerrados (0 = nunca)"],
            ["chronic_days", "En liquidación y para soltar un producto: se miran los últimos", "días"],
            ["chronic_min_cpa", "En liquidación y para soltar un producto: con al menos este gasto en esos días", "×C"],
            ["drop_days", "Decidir si se suelta un producto: se miran los últimos", "días"],
            ["drop_min_batches", "Decidir si se suelta un producto: con al menos", "batches nuevos en esos días"],
            ["relaunch_batches", "Una campaña apagada se prende con estos batches nunca publicados ahí", "batches"],
            ["min_live_creatives", "Pedir un batch si a la ciudad le quedan menos de", "creativos prendidos"],
            ["liquidation_low_days", "En liquidación: con unidades para menos de estos días de ventas, se acepta vender en el BE", "días"],
            ["liquidation_be_margin_pct", "En liquidación con pocas unidades: pausar si en los días sin dejar dinero está encima del BE más de", "%"],
            ["stock_warn_days", "Avisar poco stock con menos de", "días de ventas"],
            ["stock_waiting_min", "Pedidos esperando stock (últimos 14 días) para avisar y no subir", "pedidos"],
            ["sync_stale_hours", "Avisar si los datos de Meta tienen más de", "horas"],
        ],
    },
    {
        title: "Presupuesto y precio", help: "Los mínimos de gasto de los ad sets (CBO) y cuándo bajar el precio. El gasto mínimo de un batch va solo mientras se prueba: cuando ya tiene veredicto en esa ciudad, o pasan los días de abajo, sale la misión de quitarlo. Bajar el precio: solo a un producto Bueno con su CPA real muy debajo del C; después el Historial de cambios dice si con el precio nuevo ganas más dólares por día.", fields: [
            ["startup_min_mult", "Arranque: C × batches nuevos × desde", "veces"], ["startup_max_mult", "…hasta", "veces"],
            ["mins_ok_pct", "Mínimos bien hasta", "% del presupuesto"],
            ["mins_review_pct", "Revisar hasta (más, no)", "% del presupuesto"],
            ["min_spend_days", "Gasto mínimo: un batch sin veredicto ya se probó a los", "días prendido"],
            ["price_room_pct", "Bajar el precio con el CPA real de 14 días debajo del C al menos", "%"],
            ["price_step_max_pct", "Bajar como mucho por vez", "% del precio"],
            ["price_cushion", "El C nuevo, encima del CPA real al menos", "veces"],
            ["price_min_purchases", "Con al menos estas compras de Meta en 14 días", "compras"],
            ["price_watch_days", "Medir el precio nuevo: días antes y días después", "días"],
        ],
    },
    // .139: la etiqueta de cada producto por su efectividad (Pausar o activar productos) y lo que cambia en los encargos
    {
        title: "Producto bueno, regular o malo", help: "Solo por su efectividad, con los pedidos que ya tuvieron tiempo de entregarse y sin los que esperaron stock. Un Malo no recibe encargos nuevos hasta que decidas (misión en Frenar pérdidas); un Regular va después de los Buenos en las listas de los editores.", fields: [
            ["worth_good_pct", "Bueno desde", "% de efectividad"], ["worth_bad_pct", "Malo debajo de", "% de efectividad"],
            ["worth_early_orders", "Primera lectura con", "pedidos"], ["worth_early_bad_pct", "En la primera lectura, Malo solo debajo de", "%"],
            ["worth_full_orders", "Lectura completa con", "pedidos"], ["worth_min_days", "Productos grandes: al menos los últimos", "días"],
            ["worth_max_days", "Pedidos de como mucho", "días"], ["worth_rescue_gain", "Un Malo queda Regular si dejó en 4 semanas", "$"],
        ],
    },
    // .166: revivir un ganador que se apagó, con una copia, después de descansar
    {
        title: "Revivir ganadores", help: "Un ganador apagado en una ciudad descansa y después se revive con una copia (misión en Crecer), uno a la vez por ciudad y sin otro cambio grande ese día. Solo si su CPA de toda su vida ahí quedó debajo de la mitad entre tu C y tu BE. Se juzga como un creativo nuevo; si vuelve a perder, ahí no se revive más.", fields: [
            ["revive_rest_days", "Días que descansa antes de revivirlo", "días"], ["revive_min_purchases", "Con al menos estas compras en su vida en esa ciudad", "compras"],
            ["revive_measure", "Decidir si conviene con estos revividos juzgados", "revividos"],
        ],
    },
    { title: "Estados automáticos de los creativos", help: "Se ponen cada día a las 06:45. Los que pones a mano no se tocan.", fields: [["archive_days", "Archived: sin anuncios activos ni gasto en", "días"]] },
    {
        title: "Cola y banca", help: "Un batch a la vez por producto: con uno en la banca o haciéndose no se pide otro; cuando se lanza, se pide el siguiente.", fields: [
            ["bank_min", "Reserva por producto (0 o 1)", "batch"], ["batch_pieces", "Piezas por batch", "piezas"],
            ["video_editors", "Editores de video", "personas"], ["batches_per_editor", "Meta mínima por editor por día (también el líder)", "batches"],
            ["corrections_pct", "Tiempo de correcciones", "%"], ["due_days", "Plazo de un encargo al aprobarlo", "días"],
            ["reserve_due_days", "La reserva y los productos nuevos, para dentro de", "días"],
            ["corrections_days", "Correcciones del líder después de la entrega", "días"],
            ["new_products_month", "Productos nuevos al mes (pronóstico)", "productos"], ["start_batches", "Batches de inicio de un producto nuevo", "batches"],
            ["batch_life_days", "Un batch bueno dura (si Meta no tiene historia)", "días"],
            ["angle_rest_batches", "Un ángulo descansa con estos batches perdidos seguidos", "batches"], ["angle_rest_days", "Días que descansa", "días"],
        ],
    },
    {
        title: "Landings", help: "Con menos no se opina. Lenta y \"compra menos\" usan la visita y el \"debajo de tus ganadores\" de arriba.", fields: [
            ["landing_min_clicks", "Opinar de la visita con al menos", "clics"], ["landing_min_visits", "Opinar de la compra con al menos", "visitas"],
        ],
    },
    {
        title: "Encargos y tests de landing", help: "El test compara los mismos anuncios antes y después de publicar.", fields: [
            ["landing_due_days", "Plazo de un encargo al aprobarlo", "días"], ["landing_test_before_days", "Antes: los días anteriores a publicar", "días"],
            ["landing_test_min_days", "Después: al menos", "días"], ["landing_test_max_days", "Después: como mucho", "días"],
            ["landing_test_min_purchases", "Muestra de cada lado: compras", "compras"], ["landing_test_min_visits", "Muestra de cada lado: visitas", "visitas"],
            ["landing_test_win_pct", "Gana o pierde si la compra cambia", "%"], ["landing_proposals_max", "Encargos que proponen las reglas por día", "encargos"],
        ],
    },
    {
        title: "Cómo aprenden los editores", help: "Cuando el mismo punto se repite, ve un ejemplo antes de su próximo encargo y al líder le sale con quién hablar. Con varias piezas limpias seguidas, su lista es más corta.", fields: [
            ["piece_repeat", "Se le repite: el mismo punto en", "piezas"], ["piece_repeat_window", "De sus últimas", "piezas"], ["piece_short_after", "Lista corta: limpias seguidas", "piezas"],
        ],
    },
    {
        title: "Avisos de cada creativo", help: "El sistema mira cada archivo recién subido y avisa lo que ve. Empiezan en prueba: solo los ven el líder y tú, no frenan nada, y ustedes dicen si acertaron.", fields: [
            ["piece_shot_max", "La misma toma dura como mucho", "segundos"], ["piece_gap_max", "Espacio sin voz, como mucho", "segundos"], ["piece_wait_min", "El editor espera los avisos como mucho", "minutos"],
            ["piece_alerts_max", "Avisos por pieza, como mucho", "avisos"], ["piece_ai_month_usd", "Lo más que gasta la IA en un mes", "$"],
        ],
    },
    {
        title: "Cuándo una referencia es un ganador", help: "Con los días ya es un «Ganador»; si además tiene las copias, un «Súper ganador». Con las vistas, «Vale la pena probarlo». Sin nada de eso, el editor cuenta por qué la usa.", fields: [
            ["ref_days", "Días activa, al menos", "días"], ["ref_copies", "Súper ganador: anuncios que la usan, al menos", "copias"], ["ref_views", "Vale la pena probarlo: vistas, al menos", "vistas"],
        ],
    },
];

// Revisión en pantalla (16/12/2026): un número fuera de rango se dice en español con su rango y el campo vuelve a lo guardado (antes
// salía el aviso del servidor en inglés y el campo se quedaba con el número que no se guardó). La unidad larga va debajo: al lado
// dejaba el número sin espacio («días cerrados (0 = nunca)»)
const numText = (n: number) => String(n).replace(".", ",");
const NumberField: React.FC<{ k: string; label: string; unit?: string; value: number; initial: number; limits?: [number, number, number]; onSave: (k: string, v: number) => Promise<boolean> }> = ({ k, label, unit, value, initial, limits, onSave }) => {
    const [text, setText] = useState(String(value));
    useEffect(() => { setText(String(value)); }, [value]);
    const commit = async () => {
        const n = Number(text.replace(",", "."));
        if (text.trim() === "" || Number.isNaN(n)) { setText(String(value)); return; }
        if (limits && (n < limits[1] || n > limits[2])) {
            toast.error(`Aquí va un número entre ${numText(limits[1])} y ${numText(limits[2])}. Sigue en ${numText(value)}.`);
            setText(String(value));
            return;
        }
        if (n !== value && !(await onSave(k, n))) setText(String(value));
    };
    const longUnit = !!unit && unit.length > 12;
    return (
        <Box sx={{ width: { xs: "100%", sm: 250 } }}>
            <Typography variant="body2" sx={{ mb: 0.5, minHeight: { sm: 40 } }}>{label}</Typography>
            <TextField size="small" value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} fullWidth
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                helperText={longUnit ? `${unit} · inicial ${initial}` : `inicial ${initial}`} inputProps={{ inputMode: "decimal", "aria-label": label }}
                InputProps={{ endAdornment: unit && !longUnit ? <InputAdornment position="end">{unit}</InputAdornment> : undefined }} />
        </Box>
    );
};

export const MetaDecisionSettings: React.FC = () => {
    const [data, setData] = useState<SettingsData | null>(null);
    const load = useCallback(() => { api<SettingsData>("/meta/decisions/settings").then(setData).catch((e) => toast.error(e.message)); }, []);
    useEffect(() => { load(); }, [load]);
    const save = async (k: string, v: number | boolean): Promise<boolean> => {
        try {
            const r = await api<{ values: Settings }>("/meta/decisions/settings", "PUT", { [k]: v });
            setData((d) => d ? { ...d, values: r.values } : d);
            toast.success("Guardado");
            return true;
        } catch (e) { toast.error((e as Error).message); load(); return false; }
    };
    if (!data) return <Typography sx={{ p: 2 }}>Cargando…</Typography>;
    const box = { borderRadius: 3, border: "1px solid", borderColor: "divider", p: 2 } as const;
    return (
        <Stack spacing={2}>
            <Alert severity="info">
                <b>Tus números para decidir.</b> Con estos números el sistema dice si cada anuncio, batch y creativo está sin datos, en evaluación,
                prometedor, PROVEN, intermedio o perdedor, qué cambió cuando un ganador empieza a fallar y qué hacer con cada campaña (con montos).
                Solo recomienda: nunca toca Meta.
            </Alert>
            {GROUPS.map((g) => (
                <Paper key={g.title} elevation={0} sx={box}>
                    <Typography fontWeight="bold">{g.title}</Typography>
                    {g.help && <Typography variant="body2" color="text.secondary">{g.help}</Typography>}
                    {g.title.startsWith("Estados automáticos") && (
                        <FormControlLabel sx={{ mt: 1 }} control={<Switch checked={!!data.values.auto_statuses} onChange={(e) => save("auto_statuses", e.target.checked)} />}
                            label={data.values.auto_statuses ? "Encendidos" : "Apagados: los estados quedan como están"} />
                    )}
                    {/* .219: cada batch que llega a la banca queda en «Revisa los batches nuevos» de Tu día */}
                    {g.title === "Cola y banca" && (
                        <FormControlLabel sx={{ mt: 1, display: "flex" }} control={<Switch checked={data.values.owner_review !== false} onChange={(e) => save("owner_review", e.target.checked)} />}
                            label={data.values.owner_review !== false ? "Revisa los batches nuevos: encendido (cada batch que llega a la banca te sale en Tu día; no frena nada)" : "Revisa los batches nuevos: apagado"} />
                    )}
                    {g.title === "Cola y banca" && (
                        <FormControlLabel sx={{ mt: 1, display: "flex" }} control={<Switch checked={data.values.piece_checklist !== false} onChange={(e) => save("piece_checklist", e.target.checked)} />}
                            label={data.values.piece_checklist !== false ? "La lista antes de entregar: encendida (el editor revisa cada pieza punto por punto; lo que avisa te sale al revisar)" : "La lista antes de entregar: apagada (se entrega sin ella)"} />
                    )}
                    {g.title === "Cómo aprenden los editores" && <ExamplesToggle />}
                    {g.title === "Avisos de cada creativo" && <PieceAlertSettings values={data.values} onSave={save} />}
                    <Stack direction="row" flexWrap="wrap" useFlexGap gap={1.5} sx={{ mt: 1.5 }}>
                        {g.fields.map(([k, label, unit]) => (
                            <NumberField key={k} k={k} label={label} unit={unit} value={Number(data.values[k])} initial={Number(data.defaults[k])} limits={data.limits?.[k]} onSave={save} />
                        ))}
                    </Stack>
                </Paper>
            ))}
        </Stack>
    );
};
