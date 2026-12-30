// src/pages/admin/StoreFormPage.tsx
// .164 (dueño, 2026-11-19: "vamos a utilizar solo nuestro nuevo formulario"; "necesito que estipulemos unos KPIs claros para
// saber si funciona o no"): "Formulario de la tienda" (/formulario-tienda). Responde "¿está funcionando nuestro formulario en
// la landing?": arriba los KPIs con la regla para decidir, y después todo para dejarlo listo: prenderlo, el producto y sus
// ofertas (como en Releasit), el diseño con vista previa, Meta (píxel y API de conversiones), el WhatsApp del final, el código
// para pegar en la landing y los pedidos que entraron por ahí. Si nuestro formulario falla, la landing muestra Releasit.
// .168 (dueño, 2026-11-21): el pago anticipado (pago móvil con la foto del comprobante), "hablar con una asesora", las
// encomiendas (MRW y Zoom, con su lista de oficinas), los mensajes al cliente que pagó, y las campañas de cada producto que
// mandan el Purchase al entregar, con el experimento lado a lado ("Purchase al pedir" contra "al entregar").
// .170 (dueño, 2026-11-21: "quiero probar que podamos enviar bien los eventos de meta de purchase… antes de prender
// campañas"): con el código de prueba guardado, "Probar el Purchase al entregar".
// .171 (dueño, 2026-11-21: "sin duplicar campañas"): "Purchase según cómo paga el cliente" se prende por producto, y
// "¿Funciona?" lo compara con el mismo producto antes.
// .223 (tienda-2): el código de prueba de Meta solo lo usa "Probar el Purchase al entregar" (los pedidos de verdad nunca lo
// llevan); mientras esté guardado, un aviso rojo arriba con "Ir a «Meta»".
// .223 (tienda-1, dueño 14/12: "si la tasa de la tienda se aleja >5 % de Binance → «Revisar pago»… ver ambas tasas en
// Formulario de la tienda"): «La tasa de hoy» (tu landing al lado de la Binance del sistema) y, en «Pedidos del formulario»,
// las dos tasas de cada pago por adelantado y si falta revisarlo.
// .223 (tienda-3, dueño 14/12: "los avisos a Meta por la cola normal que reintenta… el que no llegó se ve en «Pedidos del
// formulario»"): «Mandando la compra a Meta…» mientras sale por la cola; en rojo, la compra o el «pedido hecho» que
// todavía no salió a los 10 minutos, y el «pedido hecho» que Meta no recibió (con su motivo).
// Ofertas por ciudad (dueño, 15/12/2026, «apruebo todo»: manda la ciudad del cliente): en «Ajustes», el interruptor «Las
// ofertas siguen la ciudad del cliente» y, debajo de cada oferta, en qué ciudades sale hoy (verde, ámbar o rojo).
// La venta extra (dueño, 15/12/2026, «apruebo todo»): en «Ofertas de X», la venta extra de cada producto (otro producto con
// su descuento, sin tallas, que el cliente suma en una casilla antes del resumen), con lo que se gana por unidad, dónde sale hoy
// y «En 30 días: N de M pedidos la sumaron»; nace apagada. En «Pedidos del formulario», «+ venta extra» en los que la sumaron.
// El formulario sin terminar (5A, dueño 15/12/2026, sin casilla de permiso): en «Ajustes», «Guardar el formulario sin terminar»
// (apagado de entrada); debajo de «¿Funciona?», «Formularios sin terminar» (¿cuántos se van y cuántos vuelven?), y «↩ Recuperado»
// en los pedidos que volvieron por un mensaje.
// La 5B (n8n le escribe): en «Formularios sin terminar», «Mensajes de WhatsApp»: «Escribirle por WhatsApp (n8n)» (apagado de
// entrada; no se prende sin las 2 plantillas «Activa»), la línea de estado con el freno, el marcador, el veredicto del grupo sin
// mensajes, cada mensaje, el tope del día, lo que cobra Meta por mensaje y las 2 plantillas con su texto exacto para Meta.
// «Cada producto» (dueño, 21/12/2026: «lo más importante es que por producto se separe la estética»; ficha
// guias/trabajo/PLAN-FORMULARIO-DISENO-POR-PRODUCTO.md): en lugar de «Ofertas de X», «Cuándo sale el Purchase» y «Diseño de X»
// una tras otra, un bloque donde se elige el producto y se edita solo ese (Diseño, Textos, Ofertas y Purchase), con la vista
// previa en vivo de lo que se está editando (las piezas, en components/store-form/ProductEditor.tsx). Debajo, el rótulo «Igual
// para todos los productos» sobre las tarjetas generales. El servidor, la landing y la base no cambian.
// «Otra tienda» (dueño, 22/12/2026; ficha guias/trabajo/PLAN-FORMULARIO-POR-TIENDA.md): un producto que se vende en otra tienda de
// Shopify va con su tienda, su píxel, su clave y su código de prueba. Va después de «Meta»; sin ninguna, todo se ve como antes.
// Nunca «Agotado» (dueño, 22/12/2026; ficha guias/trabajo/PLAN-FORMULARIO-NUNCA-AGOTADO.md): en «Ajustes», el interruptor «Nunca
// decir «Agotado»»; debajo de «Las encomiendas salen de», qué ciudades pueden mandarlas; y en «Ofertas», «Hoy sale en» dice dónde
// va a domicilio, dónde por encomienda, dónde entra a «Sin Stock» y si el resto del país está fuera.
// «Permiso de Shopify» (dueño, 23/12/2026): en «Ajustes», la firma de cada dominio para que Shopify no frene al vigilante ni al chat
// (components/store-form/PermitCard.tsx).
// Contar bien el formulario (dueño, 28/12/2026; ficha guias/trabajo/FICHA-CUENTA-Y-RESPALDO-DEL-FORMULARIO.md): «¿Funciona?» va por
// producto, dice desde qué día cuenta (con «Corregir la fecha») y por qué salió Releasit.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
    Autocomplete, Box, Button, ButtonBase, Checkbox, Dialog, FormControlLabel, MenuItem, Skeleton, Stack, Switch, Tab, Tabs, TextField, Theme, ToggleButton, ToggleButtonGroup, Typography,
    useMediaQuery,
} from "@mui/material";
import { ContentCopyRounded, ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { api, dateTime } from "../../components/meta-ads/metaAds";
import { appear, cardSx, geist, inkSx, lineSx, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { Dot, NumberedSteps, Scoreboard, Section, TextAction } from "../../components/ui/designParts";
import {
    ABANDONED_META_STEPS, abandonedDetail, abandonedPayText, abandonedText, abandonedVerdictText, abandonedWaStatus, bsText, CourierOffice, designChanges, ExperimentArm, ExperimentNow, ExtraForm, extraSaved, extraStatsText, extraToday, fontOk, offerToday, offerUsd, pctText, rateText, snippet, stockLines, StoreFormData as Data, StoreFormDesign, StoreFormKpi, StoreFormOffer,
    StoreFormOrder, StoreFormProduct, StoreFormRateCheck, StoreFormSettings as Settings, StoreFormTemplate, usdText, WA_CODES,
    StoreFormAbandoned, StoreFormAbandonedWhatsapp, usdPrice,
    countBasis, countText, dm, StoreFormProductKpis,
    formOf, MAX_STORES, productNames, promotedStore, savedMeta, settingsChanged, settingsPayload, shopName, StoreFormForm, StoreFormStore, storeMetaMissing, storesProblem, toggleCourierCity, withOrigin, withShop,
} from "../../components/store-form/storeForm";
import { PermitCard } from "../../components/store-form/PermitCard";
import { DesignSaveBar, DesignTab, PreviewPane, ProductChip, TextsTab } from "../../components/store-form/ProductEditor";

const stateColor = (t: Tokens, s: StoreFormKpi["state"]) => ({ ok: t.green, bad: t.red, wait: t.gray, info: t.faint }[s]);
const stateText = { ok: "Bien", bad: "Por debajo", wait: "Midiendo", info: "" } as const;
const num = (v: number | null) => (v === null ? "—" : v.toLocaleString("es-VE", { maximumFractionDigits: 1 }));

/** Un KPI: su número, contra qué se compara, su meta y cómo va (con palabra, no solo color). */
const KpiRow: React.FC<{ k: StoreFormKpi; t: Tokens }> = ({ k, t }) => (
    <Box component="li" sx={{ ...cardSx(t), p: "12px 14px", mb: 1, listStyle: "none" }}>
        <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{k.label}</Typography>
            {k.state !== "info" && (
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, whiteSpace: "nowrap" }}>
                    <Dot color={stateColor(t, k.state)} size={8} /><span>{stateText[k.state]}</span>
                </Stack>
            )}
        </Stack>
        <Typography sx={{ fontSize: 14, mt: 0.25, fontVariantNumeric: "tabular-nums" }}>
            <Box component="span" sx={{ fontWeight: 600 }}>{num(k.value)}</Box> {k.unit}
            {k.base !== null && <Box component="span" sx={{ color: t.muted }}> · con Releasit: {num(k.base)}</Box>}
        </Typography>
        {!!k.rows?.length && (
            <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 0.75, mb: 0.75, fontSize: 13, fontVariantNumeric: "tabular-nums" }}>
                {k.rows.map((r) => (
                    <Box component="li" key={r.label} sx={{ display: "flex", justifyContent: "space-between", gap: 1.5, py: "3px", pl: r.sub ? 1.5 : 0, color: r.sub ? t.muted : t.ink }}>
                        <span>{r.label}</span>
                        <Box component="span" sx={{ textAlign: "right", fontWeight: r.sub ? 400 : 600 }}>{r.value}</Box>
                    </Box>
                ))}
            </Box>
        )}
        <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>Meta: {k.goal}{k.note ? ` · ${k.note}` : ""}</Typography>
    </Box>
);

/** Desde cuándo se cuenta un producto, y «Corregir la fecha». */
const CountLine: React.FC<{ p: StoreFormProductKpis; t: Tokens; onSaved: (k: Data["kpis"]) => void }> = ({ p, t, onSaved }) => {
    const [date, setDate] = useState<string | null>(null); // null = cerrado
    const [saving, setSaving] = useState(false);
    const save = async (value: string | null) => {
        setSaving(true);
        try {
            const res = await api<{ message: string; kpis: Data["kpis"] }>(`/store-form/products/${p.id}/count-from`, "PUT", { date: value });
            toast.success(res.message);
            setDate(null);
            onSaved(res.kpis);
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    return (
        <Box sx={{ mb: 1, fontSize: 13, color: t.muted }}>
            <Stack direction="row" columnGap={1.5} alignItems="center" flexWrap="wrap">
                <span>{countText(p)}</span>
                {date === null && <TextAction onClick={() => setDate(p.count.manual || p.count.status === "counting" ? p.count.from : "")} sx={{ fontSize: 13, minHeight: 44 }}>Corregir la fecha</TextAction>}
            </Stack>
            {date !== null && (
                <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
                    <TextField size="small" type="date" label="Contar desde" value={date} onChange={(e) => setDate(e.target.value)} InputLabelProps={{ shrink: true }}
                        disabled={saving} sx={{ width: 170 }} />
                    <Button variant="contained" disableElevation disabled={saving || !date} onClick={() => save(date)} sx={{ ...inkSx(t), ...tapSx }}>{saving ? "Guardando…" : "Guardar"}</Button>
                    {p.count.manual && <TextAction disabled={saving} onClick={() => save(null)} sx={{ fontSize: 13, minHeight: 44 }}>Volver a la automática{p.count.auto ? ` (${dm(p.count.auto)})` : ""}</TextAction>}
                    <TextAction disabled={saving} onClick={() => setDate(null)} sx={{ fontSize: 13, minHeight: 44 }}>Cancelar</TextAction>
                </Stack>
            )}
        </Box>
    );
};

/** Baja hasta una sección de la pantalla. */
const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

/** Lo general: prenderlo, la tienda, el producto, el express y los topes. */
const GeneralCard: React.FC<{ data: Data; form: Settings; set: (f: Settings) => void; t: Tokens }> = ({ data, form, set, t }) => {
    const chosen = data.products.filter((p) => form.product_ids.includes(p.id));
    const others = form.stores ?? [];
    const never = form.never_sold_out === true; // un servidor de antes no lo manda
    return (
        <Stack spacing={2}>
            <Box>
                <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Prendido en la landing</Typography>}
                    control={<Switch checked={form.enabled} onChange={(e) => set({ ...form, enabled: e.target.checked })} />} />
                <Typography sx={{ fontSize: 13, color: t.muted }}>Apagado, la landing muestra tu formulario de Releasit como siempre (déjalo prendido en ese producto: es el respaldo).</Typography>
            </Box>
            <Box>
                <TextField select size="small" fullWidth label={others.length ? "Tu tienda (la de todos los demás productos)" : "Tu tienda"} value={form.shop_id ?? ""}
                    onChange={(e) => set({ ...form, shop_id: e.target.value === "" ? null : Number(e.target.value) })}
                    helperText={`Los pedidos ${others.length ? "de los productos que no están en «Otra tienda» " : ""}entran a esta tienda: así les toca vendedora y entran en los cierres de la noche.`} sx={{ maxWidth: 360 }}>
                    <MenuItem value="">Sin elegir</MenuItem>
                    {data.shops.map((s) => {
                        const used = others.some((x) => x.shop_id === s.id);
                        return <MenuItem key={s.id} value={s.id} disabled={used}>{s.name}{used ? " (está en «Otra tienda»)" : ""}</MenuItem>;
                    })}
                </TextField>
                {form.stores && (
                    <Box><TextAction onClick={() => goTo("otra-tienda")} sx={{ fontSize: 13, minHeight: 44 }}>{others.length ? "Ver «Otra tienda»" : "¿Un producto se vende en otra tienda?"}</TextAction></Box>
                )}
            </Box>
            <Autocomplete id="nvf-en-que-producto" multiple size="small" options={data.products} value={chosen} getOptionLabel={(p) => p.name} isOptionEqualToValue={(a, b) => a.id === b.id}
                onChange={(_, v) => set({ ...form, product_ids: v.map((p) => p.id) })}
                renderInput={(params) => <TextField {...params} label="En qué producto" helperText="Empieza con el producto nuevo de prueba. Solo salen los que están unidos a Shopify." />} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField size="small" type="number" label="Delivery Express ($)" value={form.express_usd} onChange={(e) => set({ ...form, express_usd: Number(e.target.value) })}
                    helperText="0 = sin la opción. Hoy en Releasit: $2." slotProps={{ htmlInput: { min: 0, max: 50, step: 0.5 } }} />
                <TextField size="small" type="number" label="Pedidos por día (tope)" value={form.daily_max} onChange={(e) => set({ ...form, daily_max: Number(e.target.value) })}
                    helperText="Para que un ataque no te llene de pedidos falsos." slotProps={{ htmlInput: { min: 10, max: 5000 } }} />
            </Stack>
            {/* .242 (tienda-5): el tope por hora de una misma conexión, para subirlo si «Técnico» muestra frenados */}
            <TextField size="small" type="number" label="Pedidos por hora desde una misma conexión (tope)" value={form.ip_hour_max}
                onChange={(e) => set({ ...form, ip_hour_max: Number(e.target.value) })} sx={{ maxWidth: 360 }} slotProps={{ htmlInput: { min: 10, max: 200 } }}
                helperText="De 10 a 200. En Venezuela muchos teléfonos salen por la misma conexión. Si en «¿Funciona?» › «Técnico» ves frenados, súbelo." />
            {/* .242 (negocio-1): un producto en testeo sin stock se pide igual (NEGOCIO.md, principio 7) */}
            <Box>
                <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Productos en testeo sin stock: dejar pedir igual</Typography>}
                    control={<Switch checked={form.testing_no_stock} onChange={(e) => set({ ...form, testing_no_stock: e.target.checked })} />} />
                <Typography sx={{ fontSize: 13, color: t.muted }}>Se testea sin mercancía: el cliente pide pagando al recibir y el pedido entra a «Sin Stock», como con Releasit. Vale para los productos con la ficha «En testeo».</Typography>
            </Box>
            {/* Ofertas por ciudad: manda la ciudad del cliente */}
            <Box>
                <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Las ofertas siguen la ciudad del cliente</Typography>}
                    control={<Switch checked={form.offers_by_city} onChange={(e) => set({ ...form, offers_by_city: e.target.checked })} />} />
                <Typography sx={{ fontSize: 13, color: t.muted }}>Su ciudad sale si hay para la oferta más chica; al elegirla, solo quedan las ofertas y tallas que esa agencia despacha hoy (las otras, en gris). Apagado: la ciudad sale solo si alcanza para la oferta elegida, como antes.{never ? " Con «Nunca decir «Agotado»» prendido, en tus ciudades con delivery nada sale en gris: cambia cómo le llega." : ""}</Typography>
            </Box>
            {/* Nunca «Agotado» (dueño, 22/12/2026): el cliente siempre ve cómo sí le llega */}
            {form.never_sold_out !== undefined && (
                <Box>
                    <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Nunca decir «Agotado»</Typography>}
                        control={<Switch checked={never} onChange={(e) => set({ ...form, never_sold_out: e.target.checked })} slotProps={{ input: { "aria-describedby": "nvf-nunca-agotado" } }} />} />
                    <Typography id="nvf-nunca-agotado" sx={{ fontSize: 13, color: t.muted }}>Si hay en su ciudad, va a domicilio. Si no, va por encomienda, pagada antes, desde una ciudad que tenga. Si no hay en ninguna, pide igual y paga al recibir: el pedido entra a «Sin Stock». Apagado, vuelve a salir lo agotado, como antes.</Typography>
                </Box>
            )}
            {/* Lo agotado: quien toca una talla o una ciudad agotada se cuenta para el plan de compras */}
            <Box>
                <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Mostrar lo agotado y contar a quien lo quiso</Typography>} disabled={never}
                    control={<Switch checked={form.show_sold_out !== false} onChange={(e) => set({ ...form, show_sold_out: e.target.checked })} slotProps={{ input: { "aria-describedby": "nvf-lo-agotado" } }} />} />
                <Typography id="nvf-lo-agotado" sx={{ fontSize: 13, color: t.muted }}>{never ? "Ahora no se usa: con «Nunca decir «Agotado»» prendido, nada sale agotado, y a quien no le alcanzó en su ciudad lo contamos igual, sin decírselo, para tu plan de compras." : "Las tallas y las ciudades sin stock salen con «Agotada»; si alguien las toca, le decimos que se agotó y lo contamos para tu plan de compras. Apagado, no salen (como antes) y solo se cuenta a quien se le agotó al confirmar."}</Typography>
            </Box>
            {/* El formulario sin terminar (5A): sin casilla de permiso (decisión del dueño) */}
            <Box>
                <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Guardar el formulario sin terminar</Typography>}
                    control={<Switch checked={!!form.abandoned_on} onChange={(e) => set({ ...form, abandoned_on: e.target.checked })} />} />
                <Typography sx={{ fontSize: 13, color: t.muted }}>Si alguien escribe su nombre y su WhatsApp y se va sin tocar «Confirmar pedido», se guardan su nombre, su WhatsApp, su oferta, su talla y su ciudad (nunca la dirección, la cédula ni un pago) para contar cuántos se van y cuántos vuelven. Se borran a los 7 días. Todavía no se le escribe a nadie.</Typography>
            </Box>
            <TextField size="small" label="Direcciones de tu tienda" value={form.allowed_origins.join("\n")} multiline minRows={2}
                onChange={(e) => set({ ...form, allowed_origins: e.target.value.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean) })}
                helperText="Una por línea, como https://tutienda.com y https://tutienda.myshopify.com. El formulario solo funciona en estas." />
            <TextField size="small" label="Releasit en tu página (opcional)" value={form.releasit_selector} onChange={(e) => set({ ...form, releasit_selector: e.target.value })}
                helperText="Solo si en tu prueba se siguen viendo los dos formularios: te digo qué escribir aquí." />
        </Stack>
    );
};

/** Meta: el píxel y la API de conversiones (la clave solo se escribe: nunca se muestra). */
const MetaCard: React.FC<{ data: Data; form: StoreFormForm; set: (f: StoreFormForm) => void; t: Tokens }> = ({ data, form, set, t }) => (
    <Stack spacing={2}>
        {promotedStore(form, data.settings) ? (
            <Typography role="status" sx={{ fontSize: 13, color: t.muted }}>
                {shopName(data.shops, form.shop_id, "Esa tienda")} pasa a ser «Tu tienda»: al guardar, el píxel, la clave y el código de aquí se cambian por los que tenía en «Otra tienda». Si escribes otros aquí, valen los que escribas.
            </Typography>
        ) : !!form.stores?.length && (
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                El píxel, la clave y el código de prueba de aquí son los de {shopName(data.shops, form.shop_id, "«Tu tienda»")}. Los de {form.stores.map((x) => shopName(data.shops, x.shop_id, "la otra tienda")).join(" y ")} van
                en «Otra tienda», aquí abajo. Lo demás vale para todas.
            </Typography>
        )}
        <TextField size="small" label="Número de tu píxel" value={form.pixel_id} onChange={(e) => set({ ...form, pixel_id: e.target.value.replace(/\D/g, "") })}
            helperText="El mismo que tienes en Releasit (Configuraciones › Facebook Pixel)." sx={{ maxWidth: 360 }} slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 20 } }} />
        <Box>
            <TextField size="small" type="password" fullWidth label="Clave de la API de conversiones" value={form.capi_token ?? ""} autoComplete="off"
                onChange={(e) => set({ ...form, capi_token: e.target.value, capi_token_clear: false })}
                placeholder={form.capi_set ? "Ya está puesta (escribe otra solo para cambiarla)" : "Pégala aquí"}
                helperText="Cópiala de Releasit o de tu Administrador de eventos. Se guarda cifrada y nunca vuelve a mostrarse." />
            {form.capi_set && (
                <FormControlLabel sx={{ m: 0, mt: 0.5 }} control={<Checkbox checked={!!form.capi_token_clear} onChange={(e) => set({ ...form, capi_token_clear: e.target.checked, capi_token: "" })} />}
                    label={<Typography sx={{ fontSize: 14 }}>Quitar la clave puesta</Typography>} />
            )}
        </Box>
        <TextField size="small" label="Código de prueba de eventos (opcional)" value={form.capi_test_code} onChange={(e) => set({ ...form, capi_test_code: e.target.value })}
            helperText="Solo lo usa «Probar el Purchase al entregar» (en «Pedidos del formulario»): tus pedidos de verdad nunca lo llevan. Bórralo cuando termines de probar."
            sx={{ maxWidth: 360 }} />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField select size="small" label="Formato del Content ID" value={form.content_id_format} onChange={(e) => set({ ...form, content_id_format: e.target.value })} sx={{ minWidth: 240 }}>
                {Object.entries(data.formats).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
            </TextField>
            <TextField size="small" label="REGION" value={form.content_region} onChange={(e) => set({ ...form, content_region: e.target.value.toUpperCase().slice(0, 2) })}
                helperText="El de tu catálogo (VE)." sx={{ maxWidth: 120 }} />
        </Stack>
        <FormControlLabel sx={{ m: 0, gap: 1 }} control={<Switch checked={form.send_initiate} onChange={(e) => set({ ...form, send_initiate: e.target.checked })} />}
            label={<Typography sx={{ fontSize: 14 }}>Mandar «InitiateCheckout» al empezar a llenarlo (apágalo si en tu prueba sale doble)</Typography>} />
        <FormControlLabel sx={{ m: 0, gap: 1 }} control={<Switch checked={form.send_pageview} onChange={(e) => set({ ...form, send_pageview: e.target.checked })} />}
            label={<Typography sx={{ fontSize: 14 }}>Mandar «PageView» (solo si tu página no lo manda ya)</Typography>} />
        <Typography sx={{ fontSize: 13, color: t.muted }}>
            «Purchase» sale al confirmar (en la página y por la API, con el mismo número: Meta no lo cuenta doble), salvo en los productos con «Purchase según cómo paga»;
            «pedido hecho» (AddPaymentInfo) sale siempre al confirmar, y «Lead» al pasar a WhatsApp.
        </Typography>
    </Stack>
);

/**
 * «Otra tienda»: ¿qué producto se vende en otra tienda de Shopify, y con qué píxel? Cada una con su tienda, sus productos y su
 * Meta. Nunca se mezclan: sin píxel o sin clave no se manda nada (no se usa el de «Tu tienda»), y se avisa con palabras.
 */
const StoresCard: React.FC<{ data: Data; form: StoreFormForm; set: (s: StoreFormStore[]) => void; t: Tokens }> = ({ data, form, set, t }) => {
    const stores = form.stores ?? [];
    const saved = data.settings.stores ?? [];
    const mainName = shopName(data.shops, form.shop_id, "«Tu tienda»");
    const edit = (i: number, x: Partial<StoreFormStore>) => set(stores.map((s, j) => (j === i ? { ...s, ...x } : s)));
    // las que se pueden elegir: ni «Tu tienda» ni las que ya están en otra
    const free = data.shops.filter((s) => s.id !== form.shop_id && !stores.some((x) => x.shop_id === s.id));
    // las guardadas que ya no están (se quitaron o se cambió la tienda): se dice qué pasa al guardar. La que ahora es «Tu tienda»
    // no pierde lo suyo: lo pierde la que lo era, si no queda aquí
    const promoted = promotedStore(form, data.settings);
    const lost = [...saved, ...(promoted && data.settings.shop_id !== null ? [{ shop_id: data.settings.shop_id }] : [])]
        .filter((s) => s.shop_id !== form.shop_id && !stores.some((x) => x.shop_id === s.shop_id));
    const gone = lost.map((s) => shopName(data.shops, s.shop_id, "la otra tienda"));
    // un producto que ya no está unido a Shopify sale igual en su tienda, para poder quitarlo
    const names = productNames(data.products);
    const product = (id: number) => ({ id, name: names.get(id) ?? `Producto ${id} (ya no está unido a Shopify)` });
    const remove = (i: number) => {
        const x = stores[i];
        const name = shopName(data.shops, x.shop_id, "esta tienda");
        const isSaved = x.shop_id !== null && saved.some((s) => s.shop_id === x.shop_id);
        if (isSaved && !window.confirm(`¿Quitar ${name}?\n\nSus productos vuelven a «Tu tienda»: los pedidos nuevos entran a ${mainName}, con su píxel. `
            + `Las compras de los pedidos de ${name} que todavía no le llegaron a Meta ya no se le van a mandar, y su clave se borra. (Si después la eliges como «Tu tienda», antes de guardar, conserva su píxel y su clave.)\n\nSe aplica cuando toques «Guardar ajustes».`)) return;
        set(stores.filter((_, j) => j !== i));
    };
    const line = (color: string, text: string) => (
        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13 }}>
            <Box sx={{ pt: "5px" }}><Dot color={color} size={8} /></Box><span>{text}</span>
        </Stack>
    );
    return (
        <Stack spacing={2} sx={{ "& .MuiInputBase-root": { minHeight: 44 } }}>
            <Typography sx={{ fontSize: 14 }}>
                Si un producto se vende en otra tienda de Shopify, con otro píxel, ponlo aquí: sus pedidos entran a esa tienda y sus compras le llegan a su píxel. Los demás siguen en {mainName}.
            </Typography>
            {stores.map((x, i) => {
                const name = shopName(data.shops, x.shop_id, "esta tienda");
                const elsewhere = stores.flatMap((s, j) => (j === i ? [] : s.product_ids));
                const before = saved.find((s) => s.shop_id === x.shop_id)?.product_ids ?? [];
                const options = [...new Set([...form.product_ids, ...x.product_ids, ...before])].filter((id) => !elsewhere.includes(id)).map(product);
                const off = x.product_ids.filter((id) => !form.product_ids.includes(id)).map((id) => product(id).name);
                const missing = storeMetaMissing(x, name);
                return (
                    <Box key={i} role="group" aria-label={x.shop_id === null ? "Otra tienda, sin elegir" : name} sx={{ border: `1px solid ${t.line}`, borderRadius: "10px", p: 1.5 }}>
                        <Stack spacing={2}>
                            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>{x.shop_id === null ? "Otra tienda" : name}</Typography>
                            <TextField select size="small" label="Tienda" value={x.shop_id ?? ""} sx={{ maxWidth: 360 }} onChange={(e) => set(stores.map((s, j) => (j === i ? withShop(s, Number(e.target.value), savedMeta(data.settings)) : s)))}
                                helperText="Los pedidos de sus productos entran a esta tienda, con su horario y sus vendedoras.">
                                {data.shops.filter((s) => s.id === x.shop_id || free.includes(s)).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                            </TextField>
                            <Autocomplete multiple size="small" options={options} value={x.product_ids.map(product)} getOptionLabel={(p) => p.name} getOptionKey={(p) => p.id} isOptionEqualToValue={(a, b) => a.id === b.id}
                                onChange={(_, v) => edit(i, { product_ids: v.map((p) => p.id) })} noOptionsText="No queda ninguno: elígelo primero en «En qué producto», en «Ajustes»."
                                renderInput={(params) => <TextField {...params} label={`Productos que se venden en ${name}`} helperText="Salen los que elegiste en «En qué producto»." />} />
                            {off.length > 0 && line(t.gray, `${off.join(", ")}: no está en «En qué producto», así que el formulario no sale ahí. Si lo vuelves a elegir, sigue en ${name}.`)}
                            <TextField size="small" label={`Número del píxel de ${name}`} value={x.pixel_id} onChange={(e) => edit(i, { pixel_id: e.target.value.replace(/\D/g, "") })} sx={{ maxWidth: 360 }}
                                slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 20 } }} helperText="El de esa tienda, no el de «Meta» de aquí arriba." />
                            <Box>
                                <TextField size="small" type="password" fullWidth label={`Clave de la API de conversiones de ${name}`} value={x.capi_token ?? ""} autoComplete="off"
                                    onChange={(e) => edit(i, { capi_token: e.target.value, capi_token_clear: false })} slotProps={{ htmlInput: { maxLength: 600 }, inputLabel: { shrink: true } }}
                                    placeholder={x.capi_set ? "Ya está puesta (escribe otra solo para cambiarla)" : "Pégala aquí"}
                                    helperText={`${x.capi_set ? "Ya está puesta. " : ""}Es la del píxel de esa tienda. Se guarda cifrada y nunca vuelve a mostrarse.`} />
                                {x.capi_set && (
                                    <FormControlLabel sx={{ m: 0, mt: 0.5, minHeight: 44 }} control={<Checkbox checked={!!x.capi_token_clear} onChange={(e) => edit(i, { capi_token_clear: e.target.checked, capi_token: "" })} />}
                                        label={<Typography sx={{ fontSize: 14 }}>Quitar la clave puesta</Typography>} />
                                )}
                            </Box>
                            {missing && line(t.amber, missing)}
                            <TextField size="small" label="Código de prueba de eventos (opcional)" value={x.capi_test_code} onChange={(e) => edit(i, { capi_test_code: e.target.value })} sx={{ maxWidth: 360 }}
                                helperText={`Solo para «Probar el Purchase al entregar» en los pedidos de ${name}. Bórralo cuando termines de probar.`} />
                            <Typography sx={{ fontSize: 13, color: t.muted }}>
                                Recuerda: la dirección de {name} tiene que estar en «Direcciones de tu tienda», en «Ajustes». Si no está, el formulario no sale ahí.
                            </Typography>
                            <Box><Button variant="outlined" onClick={() => remove(i)} aria-label={`Quitar esta tienda: ${name}`} sx={{ ...lineSx(t), ...tapSx, minHeight: { xs: 48, sm: 44 } }}>Quitar esta tienda</Button></Box>
                        </Stack>
                    </Box>
                );
            })}
            {promoted && (
                <Box role="status">{line(t.gray, `${mainName} pasa a ser «Tu tienda»: al guardar, su píxel, su clave y su código pasan a «Meta».`)}</Box>
            )}
            {gone.length > 0 && (
                <Box role="status">{line(t.amber, `Al guardar se quita ${gone.join(" y ")}: las compras de sus pedidos que todavía no le llegaron a Meta ya no se le mandan, y su clave se borra. Si no es lo que quieres, ${promoted ? "agrégala aquí antes de guardar o " : ""}toca «Deshacer».`)}</Box>
            )}
            {stores.length < MAX_STORES && (free.length > 0 ? (
                <Box>
                    <Button variant="outlined" sx={{ ...lineSx(t), ...tapSx, minHeight: { xs: 48, sm: 44 } }}
                        onClick={() => set([...stores, { shop_id: null, product_ids: [], pixel_id: "", capi_set: false, capi_test_code: "", capi_token: "" }])}>Agregar otra tienda</Button>
                </Box>
            ) : (
                <Typography sx={{ fontSize: 13, color: t.muted }}>No queda otra tienda para agregar. Una tienda nueva se crea primero en «Tiendas».</Typography>
            ))}
        </Stack>
    );
};

/** El WhatsApp al que pasa el cliente después de pedir, con su mensaje. */
const WhatsappCard: React.FC<{ form: Settings; set: (f: Settings) => void; t: Tokens }> = ({ form, set, t }) => (
    <Stack spacing={2}>
        <TextField size="small" label="Tu WhatsApp" value={form.whatsapp_number} onChange={(e) => set({ ...form, whatsapp_number: e.target.value })}
            helperText="Con el código del país: +58…" sx={{ maxWidth: 280 }} slotProps={{ htmlInput: { inputMode: "tel", maxLength: 20 } }} />
        <TextField label="Mensaje que el cliente te envía" value={form.whatsapp_message} multiline minRows={3} onChange={(e) => set({ ...form, whatsapp_message: e.target.value })}
            slotProps={{ htmlInput: { maxLength: 1000 } }} />
        <Typography sx={{ fontSize: 13, color: t.muted }}>
            Códigos: {WA_CODES.map(([c, w], i) => <React.Fragment key={c}>{i ? " · " : ""}<Box component="code" sx={{ fontSize: 12 }}>{c}</Box> {w}</React.Fragment>)}
        </Typography>
    </Stack>
);

const Codes: React.FC<{ codes: [string, string][]; t: Tokens }> = ({ codes, t }) => (
    <Typography sx={{ fontSize: 13, color: t.muted }}>
        Códigos: {codes.map(([c, w], i) => <React.Fragment key={c}>{i ? " · " : ""}<Box component="code" sx={{ fontSize: 12 }}>{c}</Box> {w}</React.Fragment>)}
    </Typography>
);

/** .181: una plantilla de Meta de los casos nuevos: su nombre exacto, cuándo sale y su texto (para crearla igual en Meta). */
const TemplateRow: React.FC<{ tp: StoreFormTemplate; t: Tokens }> = ({ tp, t }) => (
    <Box sx={{ border: `1px solid ${t.line}`, borderRadius: "10px", p: 1.5 }}>
        <Box component="code" sx={{ fontSize: 13, fontWeight: 600, overflowWrap: "anywhere" }}>{tp.name}</Box>
        <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{tp.when}</Typography>
        <Typography sx={{ fontSize: 13, mt: 1, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{tp.text}</Typography>
    </Box>
);

/**
 * .168: el pago anticipado (pago móvil con la foto del comprobante), la asesora y las encomiendas (de qué ciudad salen y
 * dónde deja el paquete el motorizado), y los mensajes. Nada de lo que ve o recibe el cliente nombra a una IA.
 */
const PrepaidCard: React.FC<{ data: Data; form: Settings; set: (f: Settings) => void; t: Tokens }> = ({ data, form, set, t }) => {
    const onOff = (key: "prepaid_enabled" | "advisor_enabled" | "courier_enabled", label: string, help: string) => (
        <Box>
            <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>{label}</Typography>}
                control={<Switch checked={form[key]} onChange={(e) => set({ ...form, [key]: e.target.checked })} />} />
            <Typography sx={{ fontSize: 13, color: t.muted }}>{help}</Typography>
        </Box>
    );
    const message = (key: keyof Settings, label: string) => (
        <TextField label={label} value={String(form[key] ?? "")} multiline minRows={2} onChange={(e) => set({ ...form, [key]: e.target.value })}
            placeholder={data.messages[key as string]} helperText="Vacío = el de siempre." slotProps={{ htmlInput: { maxLength: 1000 } }} />
    );
    // Nunca «Agotado»: qué otras ciudades pueden mandar encomiendas (un servidor de antes no lo manda: no sale)
    const never = form.never_sold_out === true && !!form.courier_city_ids;
    const offCities = data.courier_cities_off ?? [];
    const courierCities = [...data.cod_cities, ...offCities.filter((c) => !data.cod_cities.some((x) => x.id === c.id))];
    const offices = (c: string) => data.offices.find((o) => o.company === c);
    return (
        <Stack spacing={2}>
            {onOff("prepaid_enabled", "Pago por adelantado en tus ciudades con delivery",
                "Además de pagar al recibir: ve la cuenta del día y el monto exacto en Bs, paga y sube la foto del comprobante. El pedido llega «✅ Ya pagó»: nadie le cobra al entregar. (Las encomiendas siempre se pagan por adelantado.)")}
            {onOff("advisor_enabled", "Encomiendas: «Pagar con ayuda de una asesora»",
                "En el resto del país, el cliente llena sus datos y la agencia, y hace el pago móvil con una asesora por WhatsApp (no paga en el formulario).")}
            {onOff("courier_enabled", "Encomiendas a todo el país (MRW y Zoom)",
                "El envío va incluido en el precio y se paga por adelantado. El cliente elige la empresa y la oficina donde retira.")}
            {form.courier_enabled && (
                <Stack spacing={1.5} sx={{ pl: { sm: 2 }, borderLeft: { sm: `2px solid ${t.line}` } }}>
                    <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
                        {data.couriers.map((c) => (
                            <FormControlLabel key={c} sx={{ m: 0 }} label={<Typography sx={{ fontSize: 14 }}>{c} ({offices(c)?.active ?? 0} oficinas)</Typography>}
                                control={<Checkbox checked={form.courier_companies.includes(c)}
                                    onChange={(e) => set({ ...form, courier_companies: e.target.checked ? [...form.courier_companies, c] : form.courier_companies.filter((x) => x !== c) })} />} />
                        ))}
                    </Stack>
                    <TextField select size="small" label="Las encomiendas salen de" value={form.courier_origin_city_id ?? ""} sx={{ maxWidth: 360 }}
                        onChange={(e) => set(withOrigin(form, e.target.value === "" ? null : Number(e.target.value)))}
                        helperText={never ? "La de siempre: si ahí alcanza, sale de aquí y su agencia recibe el pedido. Lo cambias cuando quieras." : "Su agencia recibe el pedido y su stock es el que se usa. Lo cambias cuando quieras."}>
                        <MenuItem value="">Sin elegir</MenuItem>
                        {data.cod_cities.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                    </TextField>
                    {never && form.courier_origin_city_id !== null && (
                        <Box role="group" aria-labelledby="nvf-pueden-mandar" aria-describedby="nvf-pueden-mandar-ayuda">
                            <Typography id="nvf-pueden-mandar" sx={{ fontSize: 14, fontWeight: 600 }}>Puede mandar encomiendas</Typography>
                            <Typography id="nvf-pueden-mandar-ayuda" sx={{ fontSize: 13, color: t.muted }}>
                                Si en la de siempre no alcanza, sale de la que tenga más entre las que marques, y la agencia de esa ciudad la lleva a MRW o Zoom.
                            </Typography>
                            <Stack sx={{ mt: 0.5 }}>
                                {courierCities.map((c) => {
                                    const always = c.id === form.courier_origin_city_id;
                                    const off = offCities.some((x) => x.id === c.id);
                                    return (
                                        <FormControlLabel key={c.id} sx={{ m: 0, minHeight: { xs: 48, sm: 40 } }} disabled={always}
                                            label={<Typography sx={{ fontSize: 14 }}>{c.name}{always ? " (la de siempre)" : off ? " (hoy no tiene agencia ni centro: no se usa)" : ""}</Typography>}
                                            control={<Checkbox checked={always || !!form.courier_city_ids?.includes(c.id)} onChange={(e) => set(toggleCourierCity(form, c.id, e.target.checked))} />} />
                                    );
                                })}
                            </Stack>
                        </Box>
                    )}
                    {/* .174: las encomiendas cuentan en «Resto de Venezuela» (o en la ciudad del cliente, si tiene delivery), con lo que cobra MRW o Zoom */}
                    <TextField size="small" type="number" label="Costo de cada envío (USD)" value={form.courier_fee_usd ?? ""}
                        sx={{ maxWidth: 360 }} onChange={(e) => set({ ...form, courier_fee_usd: e.target.value === "" ? null : Number(e.target.value) })}
                        slotProps={{ htmlInput: { min: 0, max: 100, step: 0.5, inputMode: "decimal" } }}
                        helperText="Lo que te cobra MRW o Zoom, en promedio. Se suma a cada encomienda entregada si no se sabe cuánto cobraron. En la que no se entregó nunca se usa: ahí solo cuenta lo que cobraron de verdad. Cuentan en la zona «Resto de Venezuela» (CPA objetivo, break-even y ganancia), menos las de un cliente con delivery en su ciudad: esas cuentan en la suya. Si la guía se lee bien, cuenta lo que dice la guía. Cambiarlo no toca lo ya entregado." />
                    {form.courier_fee_by_company && form.courier_companies.map((c) => (
                        <TextField key={`fee-${c}`} size="small" type="number" label={`Solo ${c} (USD, opcional)`} value={form.courier_fee_by_company?.[c] ?? ""}
                            sx={{ maxWidth: 360 }} onChange={(e) => set({ ...form, courier_fee_by_company: { ...form.courier_fee_by_company, [c]: e.target.value === "" ? null : Number(e.target.value) } })}
                            slotProps={{ htmlInput: { min: 0, max: 100, step: 0.5, inputMode: "decimal" } }} helperText={`Lo que cobra ${c}, si es distinto. Vacío = el de arriba.`} />
                    ))}
                    {/* 30/12/2026: los dos viajes al día, uno a MRW y otro a Zoom */}
                    {form.courier_trips_on !== undefined && (
                        <Box>
                            <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 14, fontWeight: 600 }}>Las encomiendas salen juntas: un viaje a MRW y otro a Zoom</Typography>}
                                control={<Switch checked={form.courier_trips_on} onChange={(e) => set({ ...form, courier_trips_on: e.target.checked })} />} />
                            <Typography sx={{ fontSize: 13, color: t.muted }}>
                                La agencia saca cada viaje con un toque y un motorizado. Lo que llega después de que se cierra la lista sale el próximo día de viaje. Apagado: cada encomienda sale por separado, como antes.
                            </Typography>
                            {form.courier_trips_on && (
                                <Stack spacing={1.5} sx={{ mt: 1.5 }}>
                                    <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap">
                                        <TextField size="small" type="time" label="La lista se cierra a las" value={form.courier_cutoff ?? ""} sx={{ width: 170 }}
                                            onChange={(e) => set({ ...form, courier_cutoff: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                                        <TextField size="small" type="time" label="Los viajes salen a las" value={form.courier_trip_time ?? ""} sx={{ width: 170 }}
                                            onChange={(e) => set({ ...form, courier_trip_time: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                                    </Stack>
                                    <Box role="group" aria-label="Días de viaje">
                                        <Typography sx={{ fontSize: 13, color: t.muted }}>Días de viaje (los feriados no salen). Hora de Venezuela.</Typography>
                                        <Stack direction="row" useFlexGap flexWrap="wrap" columnGap={1}>
                                            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((name, i) => (
                                                <FormControlLabel key={name} sx={{ m: 0, minHeight: { xs: 48, sm: 40 } }} label={<Typography sx={{ fontSize: 14 }}>{name}</Typography>}
                                                    control={<Checkbox checked={!!form.courier_trip_days?.includes(i + 1)} onChange={(e) => set({ ...form,
                                                        courier_trip_days: (e.target.checked ? [...(form.courier_trip_days ?? []), i + 1] : (form.courier_trip_days ?? []).filter((d) => d !== i + 1)).sort((a, b) => a - b) })} />} />
                                            ))}
                                        </Stack>
                                    </Box>
                                </Stack>
                            )}
                        </Box>
                    )}
                    {form.courier_trip_usd !== undefined && (
                        <TextField size="small" type="number" label={form.courier_trips_on ? "Precio de cada viaje de encomiendas (USD)" : "Precio de la carrera de encomiendas (USD)"} value={form.courier_trip_usd ?? ""}
                            sx={{ maxWidth: 360 }} onChange={(e) => set({ ...form, courier_trip_usd: e.target.value === "" ? null : Number(e.target.value) })}
                            slotProps={{ htmlInput: { min: 0.5, max: 100, step: 0.5, inputMode: "decimal" } }}
                            helperText={`${form.courier_trips_on ? "Lo que le pagas a la agencia por cada viaje: uno a MRW y otro a Zoom. Es un solo pago por viaje" : "Lo que le pagas a la agencia por llevar las encomiendas del día a la oficina. Es un solo pago"}, aunque lleve varias: se reparte en partes iguales entre los pedidos. Vacío = la tarifa normal de la agencia. Vale desde ahora: el viaje que ya salió hoy sigue con su precio.`} />
                    )}
                    {form.courier_fee_usd === null && (
                        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13 }}>
                            <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={8} /></Box>
                            <span>Falta el costo de la encomienda: sin él, los números salen sin lo que cobra MRW o Zoom{form.courier_companies.some((c) => (form.courier_fee_by_company?.[c] ?? null) !== null) ? " cuando el pedido no dice la empresa o la suya está vacía" : ""}.</span>
                        </Stack>
                    )}
                    {form.courier_companies.map((c) => (
                        <TextField key={c} size="small" label={`Dónde deja el paquete el motorizado (${c})`} value={form.courier_dropoff[c] ?? ""}
                            onChange={(e) => set({ ...form, courier_dropoff: { ...form.courier_dropoff, [c]: e.target.value } })}
                            helperText={`El link de Google Maps de la oficina de ${c} en ${never ? "la ciudad de siempre. Vacío, o si sale de otra ciudad" : "esa ciudad. Vacío"} = lo pone la vendedora en cada pedido.`} />
                    ))}
                    {data.offices.every((o) => o.total === 0) && (
                        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13 }}>
                            <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={8} /></Box>
                            <span>Todavía no está cargada la lista de oficinas: en el servidor corre «php artisan couriers:oficinas».</span>
                        </Stack>
                    )}
                </Stack>
            )}
            <Typography sx={{ fontSize: 14, fontWeight: 600, pt: 1 }}>Lo que le escribimos al cliente (plantillas de Meta)</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: "-8px !important" }}>
                Por WhatsApp, como si lo escribiera una persona, y siempre con su plantilla: le llega aunque no nos haya escrito. Créalas en WhatsApp Manager › Plantillas de mensajes
                con este nombre exacto (Utilidad, Español). Si una no sale (por ejemplo, Meta todavía no la aprobó) o el comprobante tiene un problema, lo atiende la vendedora.
            </Typography>
            {data.templates.map((tp) => <TemplateRow key={tp.name} tp={tp} t={t} />)}
            <Typography sx={{ fontSize: 14, fontWeight: 600, pt: 1 }}>Lo que el cliente te envía por WhatsApp</Typography>
            {message("whatsapp_message_prepaid", "Si pagó por adelantado")}
            {message("whatsapp_message_courier", "Si es encomienda")}
            {message("whatsapp_message_advisor", "Si quiere hablar con una asesora")}
            <Codes codes={[...WA_CODES, ["{courier}", "MRW o Zoom"]]} t={t} />
        </Stack>
    );
};

/** .168: la lista de oficinas de MRW y Zoom: buscar, apagar una o agregar otra. */
const OfficesCard: React.FC<{ data: Data; t: Tokens }> = ({ data, t }) => {
    const [company, setCompany] = useState(data.couriers[0] ?? "MRW");
    const [q, setQ] = useState("");
    const [list, setList] = useState<CourierOffice[] | null>(null);
    const [adding, setAdding] = useState({ state: "", city: "", name: "", address: "" });
    const [busy, setBusy] = useState(false);
    const search = useCallback(async (c: string, text: string) => {
        try { setList((await api<{ offices: CourierOffice[] }>(`/store-form/courier-offices?company=${encodeURIComponent(c)}&q=${encodeURIComponent(text)}`)).offices); }
        catch (e) { toast.error((e as Error).message); }
    }, []);
    useEffect(() => { search(company, ""); }, [company, search]);
    const toggle = async (o: CourierOffice) => {
        try {
            const r = await api<{ message: string; office: CourierOffice }>(`/store-form/courier-offices/${o.id}`, "PUT", { is_active: !o.is_active });
            toast.success(r.message);
            setList((l) => l?.map((x) => (x.id === o.id ? r.office : x)) ?? null);
        } catch (e) { toast.error((e as Error).message); }
    };
    const add = async () => {
        setBusy(true);
        try {
            const r = await api<{ message: string; office: CourierOffice }>("/store-form/courier-offices", "POST", { company, ...adding });
            toast.success(r.message);
            setAdding({ state: "", city: "", name: "", address: "" });
            search(company, q);
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    return (
        <Box>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
                <ToggleButtonGroup size="small" exclusive value={company} onChange={(_, v) => v && setCompany(v)} aria-label="Empresa">
                    {data.couriers.map((c) => <ToggleButton key={c} value={c}>{c}</ToggleButton>)}
                </ToggleButtonGroup>
                <TextField size="small" label="Buscar (estado, ciudad o nombre)" value={q} onChange={(e) => setQ(e.target.value)} sx={{ flex: 1 }}
                    onKeyDown={(e) => { if (e.key === "Enter") search(company, q); }} />
                <Button variant="outlined" onClick={() => search(company, q)} sx={{ ...lineSx(t), ...tapSx }}>Buscar</Button>
            </Stack>
            {list === null ? <Skeleton variant="rounded" height={120} sx={{ mt: 1 }} /> : (
                <Box component="ul" sx={{ p: 0, m: 0, mt: 1, maxHeight: 360, overflowY: "auto" }}>
                    {list.length === 0 && <Typography component="li" sx={{ fontSize: 14, color: t.muted, listStyle: "none" }}>No hay oficinas con esa búsqueda.</Typography>}
                    {list.map((o) => (
                        <Box component="li" key={o.id} sx={{ listStyle: "none", py: 0.75, borderBottom: `1px solid ${t.line}`, display: "flex", gap: 1, alignItems: "center", opacity: o.is_active ? 1 : 0.55 }}>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{o.name} <Box component="span" sx={{ color: t.muted, fontWeight: 400 }}>· {o.city ? `${o.city}, ` : ""}{o.state}</Box></Typography>
                                {o.address && <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{o.address}</Typography>}
                            </Box>
                            <Switch checked={o.is_active} onChange={() => toggle(o)} slotProps={{ input: { "aria-label": `${o.is_active ? "Apagar" : "Prender"} ${o.name}` } }} />
                        </Box>
                    ))}
                </Box>
            )}
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 2 }}>Agregar una oficina de {company}</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1, mt: 1 }}>
                <TextField size="small" label="Estado" value={adding.state} onChange={(e) => setAdding({ ...adding, state: e.target.value })} />
                <TextField size="small" label="Ciudad" value={adding.city} onChange={(e) => setAdding({ ...adding, city: e.target.value })} />
                <TextField size="small" label="Nombre de la oficina" value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} />
                <TextField size="small" label="Dirección" value={adding.address} onChange={(e) => setAdding({ ...adding, address: e.target.value })} />
            </Box>
            <Button variant="contained" disableElevation onClick={add} disabled={busy || !adding.state.trim() || !adding.name.trim()} sx={{ ...inkSx(t), ...tapSx, mt: 1 }}>
                {busy ? "Agregando…" : "Agregar oficina"}
            </Button>
        </Box>
    );
};

/**
 * .172: qué sale hoy en el formulario con el stock de cada ciudad (y de dónde salen las encomiendas). Nunca «Agotado» (dueño,
 * 22/12/2026): una línea por cada forma en que le llega al cliente, con su color y su palabra (stockLines).
 */
const StockToday: React.FC<{ p: StoreFormProduct; t: Tokens }> = ({ p, t }) => {
    const never = !!p.stock.never_sold_out;
    return (
        <Box sx={{ mt: never ? 1.5 : 0.75 }}>
            {never && <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600, mb: 0.5 }}>Hoy sale en</Typography>}
            <Stack component={never ? "ul" : "div"} spacing={0.5} sx={{ m: 0, p: 0, listStyle: "none" }}>
                {stockLines(p.stock).map((x) => (
                    <Stack key={x.text} component={never ? "li" : "div"} direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13 }}>
                        <Box sx={{ pt: "5px" }}><Dot color={t[x.tone]} size={8} /></Box>
                        <Box component="span" sx={{ minWidth: 0 }}>{x.text}</Box>
                    </Stack>
                ))}
            </Stack>
            {never && (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                    Con tu oferta más chica{p.stock.sizes ? " y la talla que más hay: otra talla puede ir de otra forma" : ""}. Entre paréntesis, lo que puede entregar una sola agencia.
                </Typography>
            )}
        </Box>
    );
};

/** .171: "Purchase según cómo paga el cliente" en todo el producto, con todas sus campañas (también las nuevas). */
const PurchaseByPaymentCard: React.FC<{ p: StoreFormProduct; t: Tokens; onSaved: (p: StoreFormProduct) => void }> = ({ p, t, onSaved }) => {
    const [saving, setSaving] = useState(false);
    const on = p.purchase_by_payment !== null;
    const toggle = async (value: boolean) => {
        setSaving(true);
        try {
            const res = await api<{ message: string; product: StoreFormProduct }>(`/store-form/products/${p.id}/purchase-mode`, "PUT", { on: value });
            toast.success(res.message);
            onSaved(res.product);
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    return (
        <Box>
            <FormControlLabel sx={{ m: 0, gap: 1, alignItems: "flex-start" }} disabled={saving}
                control={<Switch checked={on} onChange={(e) => toggle(e.target.checked)} />}
                label={<Box sx={{ pt: "7px" }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Purchase según cómo paga el cliente</Typography>
                    <Typography sx={{ fontSize: 13, color: on ? t.green : t.muted }}>
                        {on ? `Prendido desde el ${p.purchase_by_payment!.split("-").reverse().join("/")}, en todas sus campañas` : "Apagado: el Purchase sale al pedir, como siempre"}
                    </Typography>
                </Box>} />
            <Box component="ul" sx={{ fontSize: 14, m: 0, mt: 1.5, pl: 2.5, "& li": { mb: 0.5 } }}>
                <li><b>Paga ahora</b> (pago móvil o encomienda): el Purchase sale al pedir.</li>
                <li><b>Paga al recibir o con la asesora</b>: el Purchase sale cuando el pedido pasa a Entregado; si se cancela, nunca.</li>
            </Box>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                Vale para todas las campañas del producto, también las que crees después. El sistema las sigue midiendo por pedidos (el C, el BE y las reglas no
                cambian). En el Administrador de anuncios vas a ver menos compras: es normal. Cómo va, en «¿Funciona?».
            </Typography>
        </Box>
    );
};

/** .171: el producto ahora (con "Purchase según cómo paga") contra el mismo producto antes, con los días ya cerrados. */
const ExperimentCard: React.FC<{ before: ExperimentArm | null; after: ExperimentNow; t: Tokens }> = ({ before, after, t }) => {
    const money = (v: number | null) => (v === null ? "—" : usdText(v));
    const pct = (v: number | null) => (v === null ? "—" : `${num(v)} %`);
    const rows: [string, (a: ExperimentArm) => string, string?][] = [
        ["Publicidad ÷ lo vendido", (a) => pct(a.ad_share), "El que decide: de lo que se entregó, cuánto se fue en publicidad."],
        ["Efectividad", (a) => pct(a.effectiveness), "Entregados ÷ cerrados."],
        ["Costo por pedido entregado", (a) => money(a.cost_per_delivered), "Gasto ÷ entregados."],
        ["Ganancia por día", (a) => money(a.profit_per_day), "Lo que dejan los pedidos menos el gasto, sin los gastos fijos."],
        ["Gasto", (a) => money(a.spend)],
        ["Pedidos · entregados", (a) => `${a.orders} · ${a.delivered}`],
    ];
    const [sent, delivered] = after.purchase_on_delivery;
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, overflowX: "auto" }}>
            <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: 14, fontVariantNumeric: "tabular-nums", "& th, & td": { py: 0.75, borderBottom: `1px solid ${t.line}`, textAlign: "right", px: 1 }, "& th:first-of-type, & td:first-of-type": { textAlign: "left", pl: 0 } }}>
                <thead><tr><Box component="th" sx={{ fontWeight: 500, color: t.muted }} /><th>Antes</th><th>Ahora</th></tr></thead>
                <tbody>
                    {rows.map(([label, f, help]) => (
                        <tr key={label}>
                            <td><Box sx={{ fontWeight: 600 }}>{label}</Box>{help && <Box sx={{ fontSize: 12, color: t.muted }}>{help}</Box>}</td>
                            <td>{before ? f(before) : "—"}</td>
                            <td>{f(after)}</td>
                        </tr>
                    ))}
                </tbody>
            </Box>
            <Box component="ul" sx={{ fontSize: 13, color: t.muted, m: 0, mt: 1, pl: 2.5 }}>
                <li>Meta ve los pedidos: {pct(after.meta_sees)} (95 % o más; si no, los números del sistema fallan).</li>
                <li>Purchase que llegaron a Meta al entregar: {sent} de {delivered} entregados (meta: todos).</li>
                <li>Pagaron por adelantado: {after.prepaid}{after.courier ? ` (${after.courier} encomiendas)` : ""} · con asesora: {after.advisor}.</li>
            </Box>
        </Box>
    );
};

/**
 * .223: "2026-12-14 10:42:00" (hora de Venezuela, como la guarda el servidor) → "14/12 a las 10:42", sin pasarla por la hora
 * de la computadora (el dueño puede estar en Portugal).
 */
const caracasAt = (at: string) => {
    const [day = "", time = ""] = at.split(" ");
    const [, m, d] = day.split("-");
    return `${d}/${m} a las ${Number(time.slice(0, 2))}${time.slice(2, 5)}`;
};

/** .223: «La tasa de hoy»: la última tasa que mandó tu landing al lado de la Binance del sistema, cuánto se alejan y qué pasa. */
// «Otra tienda»: con varias, cada una lleva su nombre (shop), porque cada landing manda la suya.
const RateToday: React.FC<{ rc: StoreFormRateCheck; t: Tokens; shop?: string }> = ({ rc, t, shop }) => {
    const landing = shop ? `Tu landing de ${shop}` : "Tu landing";
    // sin la del sistema, en rojo mande lo que mande la landing (con 0, o sin abrirla todavía, el formulario no tiene ninguna)
    const [color, text] = rc.system <= 0 ? [t.red, "El sistema no tiene la tasa Binance: cada pago por adelantado queda en «Revisar». Ponla en «Tasa y pagos»."]
        : rc.page === null ? [t.gray, `Cuando alguien abra tu landing${shop ? ` de ${shop}` : ""}, aquí sale su tasa.`]
            : rc.page <= 0 ? [t.gray, `${landing} manda 0: el formulario usa la del sistema.`]
                : rc.off ? [t.red, `Se alejan ${pctText(rc.gap_pct ?? 0, false)} (más de ${rc.max_pct} %): cada pago por adelantado queda en «Revisar» y al cliente no le llega solo el «ya confirmamos». Pon la misma tasa en Shopify${shop ? ` de ${shop}` : ""} (binance_rate) y en «Tasa y pagos».`]
                    : [t.green, `Se parecen (${pctText(rc.gap_pct ?? 0)}): los pagos por adelantado se confirman solos.`];
    const tile = (label: string, value: string, note: string | null) => (
        <Box sx={{ bgcolor: t.soft, borderRadius: "8px", p: "10px 12px", minWidth: 0 }}>
            <Typography sx={{ fontSize: 12, color: t.muted }}>{label}</Typography>
            <Typography sx={{ fontSize: { xs: 15, sm: 18 }, fontWeight: 600, mt: 0.25, lineHeight: 1.3, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
            {note && <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>{note}</Typography>}
        </Box>
    );
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
                {tile(landing, rc.page === null ? "—" : rateText(rc.page), rc.page_at ? `la mandó el ${caracasAt(rc.page_at)} (hora de Venezuela)` : null)}
                {tile("Binance del sistema", rc.system > 0 ? rateText(rc.system) : "—", "la de «Tasa y pagos»")}
            </Box>
            <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 1.25 }}>
                <Box sx={{ pt: "5px" }}><Dot color={color} size={8} /></Box><span>{text}</span>
            </Stack>
        </Box>
    );
};

/**
 * .223: la tasa de un pago por adelantado en «Pedidos del formulario»: las dos tasas y, si se alejaron más de 5 %, si falta
 * revisarlo. .234 (dueño, 14/12/2026: «Que no se entregue sin mi aprobación»): el rojo sale en cualquier modo de la
 * revisión, dice que todavía no se entrega, y trae «Aprobar el pago» (esta pantalla es solo del Admin).
 * Revisión de la .234 (15/12/2026): mira el estado del pedido. Ya entregado (los de la .223, que no frenaba): ámbar, «ya se
 * entregó», y el «Aprobar el pago» no promete «ya se puede entregar». Cancelado o rechazado: sin aviso ni botón.
 */
const OrderRate: React.FC<{ o: StoreFormOrder; t: Tokens; onApproved: () => void }> = ({ o, t, onApproved }) => {
    const [busy, setBusy] = useState(false);
    // sin tasa del pedido solo cuando el sistema tampoco tenía (si no, el formulario usa la del sistema)
    if (o.payment !== "pago_movil" || o.system_rate === null || (o.rate === null && o.system_rate > 0)) return null;
    const gap = o.rate_gap_pct === null ? "no se pudo comparar la tasa" : `la tasa se alejó ${pctText(o.rate_gap_pct, false)}`;
    const delivered = o.status === "Entregado";
    const closed = o.status === "Cancelado" || o.status === "Rechazado";
    const approve = async () => {
        const then = delivered ? "Queda en el historial del pedido." : "Queda en el historial del pedido y ya se puede marcar «Entregado».";
        if (!window.confirm(`¿Aprobar el pago de ${o.name}? ${then}`)) return;
        setBusy(true);
        try {
            const res = await api<{ message: string }>(`/orders/${o.order_id}/prepaid-rate/approve`, "POST", {});
            toast.success(res.message);
            onApproved();
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    return (
        <>
            <span>Tasa: {o.rate !== null ? `${rateText(o.rate)} (tu landing)` : "tu landing no mandó"} · {o.system_rate > 0 ? `${rateText(o.system_rate)} (sistema)` : "el sistema no tenía tasa"}</span>
            {o.rate_review === "pending" && !closed && (
                <>
                    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, color: t.ink }}>
                        <Dot color={delivered ? t.amber : t.red} size={8} />Revisar pago: {gap}{delivered ? " (ya se entregó)" : "; todavía no se puede entregar"}
                    </Box>
                    <TextAction onClick={approve} disabled={busy} sx={{ fontSize: 13, color: t.ink }}>{busy ? "Aprobando…" : "Aprobar el pago"}</TextAction>
                </>
            )}
            {o.rate_review === "done" && <span>{gap.charAt(0).toUpperCase() + gap.slice(1)}: ya se revisó</span>}
        </>
    );
};

/** .223 (tienda-3): una falla con Meta en «Pedidos del formulario»: punto rojo y su palabra. */
const MetaFail: React.FC<{ t: Tokens; children: React.ReactNode }> = ({ t, children }) => (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, color: t.ink }}><Dot color={t.red} size={8} />{children}</Box>
);

const PAYMENT_TEXT = { cod: "Al recibir", pago_movil: "Pagó por pago móvil", asesora: "Con asesora" } as const;
const CONFIRM_TEXT: Record<string, string> = { sent: "Se le confirmó el pago por WhatsApp", seller: "La vendedora confirma el pago", skip: "Cancelado",
    advisor: "Se le escribió para pagar con la asesora" }; // .181

/** Ofertas por ciudad: en qué ciudades sale hoy esta oferta; cambia al momento si cambias sus unidades sin guardar. */
const OfferToday: React.FC<{ p: StoreFormProduct; units: number; t: Tokens }> = ({ p, units, t }) => {
    const x = offerToday(p.stock, units);
    return (
        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.5 }}>
            <Box sx={{ pt: "5px" }}><Dot color={t[x.tone]} size={8} /></Box>
            <span>{x.text}</span>
        </Stack>
    );
};

/** Las ofertas de un producto, como en Releasit: título, etiqueta, unidades y % de descuento. */
// «Cada producto» (21/12/2026): lo que se escribe vive en la página (list y setList), para que cambiar de producto o de pestaña
// no lo borre.
const OffersEditor: React.FC<{ p: StoreFormProduct; rate: number; t: Tokens; list: StoreFormOffer[]; setList: (l: StoreFormOffer[]) => void; onSaved: (p: StoreFormProduct, sent: StoreFormOffer[]) => void }> = ({ p, rate, t, list, setList, onSaved }) => {
    const [saving, setSaving] = useState(false);
    const changed = JSON.stringify(list) !== JSON.stringify(p.offers);
    const edit = (i: number, x: Partial<StoreFormOffer>) => setList(list.map((o, j) => (j === i ? { ...o, ...x } : x.is_default ? { ...o, is_default: false } : o)));
    const move = (i: number, d: number) => { const n = [...list]; const [o] = n.splice(i, 1); n.splice(i + d, 0, o); setList(n); };
    const save = async () => {
        setSaving(true);
        const sent = list;
        try {
            const res = await api<{ message: string; product: StoreFormProduct }>(`/store-form/products/${p.id}/offers`, "PUT", { offers: sent });
            toast.success(res.message);
            onSaved(res.product, sent);
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    return (
        <Box>
            {list.length === 0 && <Typography sx={{ fontSize: 13, color: t.muted, mb: 1 }}>Sin ofertas, el formulario vende 1 unidad a {usdText(p.price)}.</Typography>}
            <Box component="ol" sx={{ p: 0, m: 0 }}>
                {list.map((o, i) => {
                    const usd = offerUsd(p.price, o.units, o.discount_pct);
                    return (
                        <Box component="li" key={i} sx={{ ...cardSx(t), p: 1.5, mb: 1, listStyle: "none", opacity: o.is_active ? 1 : 0.6 }}>
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                                <TextField size="small" label="Título" value={o.title ?? ""} fullWidth onChange={(e) => edit(i, { title: e.target.value })} placeholder="LLEVA 2 GALONES CON 25% DE DESCUENTO" />
                                <TextField size="small" label="Etiqueta" value={o.badge ?? ""} onChange={(e) => edit(i, { badge: e.target.value })} placeholder="🏆 LA OPCIÓN FAVORITA" sx={{ minWidth: 200 }} />
                            </Stack>
                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                                <TextField size="small" type="number" label="Unidades" value={o.units} onChange={(e) => edit(i, { units: Number(e.target.value) })} sx={{ width: 110 }} slotProps={{ htmlInput: { min: 1, max: 10 } }} />
                                <TextField size="small" type="number" label="% descuento" value={o.discount_pct} onChange={(e) => edit(i, { discount_pct: Number(e.target.value) })} sx={{ width: 130 }} slotProps={{ htmlInput: { min: 0, max: 90 } }} />
                                <Typography sx={{ fontSize: 14, fontVariantNumeric: "tabular-nums" }}>= {usdText(usd)} · hoy {bsText(usd * rate)}</Typography>
                            </Stack>
                            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                                <FormControlLabel sx={{ m: 0 }} control={<Checkbox checked={o.is_default} onChange={(e) => edit(i, { is_default: e.target.checked })} />} label={<Typography sx={{ fontSize: 14 }}>Sale marcada</Typography>} />
                                <FormControlLabel sx={{ m: 0 }} control={<Checkbox checked={o.is_active} onChange={(e) => edit(i, { is_active: e.target.checked })} />} label={<Typography sx={{ fontSize: 14 }}>Activa</Typography>} />
                                <TextAction onClick={() => move(i, -1)} disabled={i === 0}>Subir</TextAction>
                                <TextAction onClick={() => move(i, 1)} disabled={i === list.length - 1}>Bajar</TextAction>
                                <TextAction onClick={() => setList(list.filter((_, j) => j !== i))}>Quitar</TextAction>
                            </Stack>
                            {o.is_active && o.units >= 1 && <OfferToday p={p} units={o.units} t={t} />}
                        </Box>
                    );
                })}
            </Box>
            <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                <Button variant="outlined" onClick={() => setList([...list, { units: list.length + 1, discount_pct: 0, title: "", badge: "", is_default: list.length === 0, is_active: true }])}
                    disabled={list.length >= 6} sx={{ ...lineSx(t), ...tapSx }}>Agregar oferta</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || !changed} sx={{ ...inkSx(t), ...tapSx }}>{saving ? "Guardando…" : "Guardar ofertas"}</Button>
            </Stack>
        </Box>
    );
};

/**
 * La venta extra de un producto (dueño, 15/12/2026, «apruebo todo»): otro producto, sin tallas, que el cliente suma en una
 * casilla antes del resumen, con su descuento. Al lado, su precio y cuánto ganas por unidad con el costo de su última compra
 * (cambia al momento); debajo, lo guardado: con quién sale hoy y cuántos pedidos la sumaron en 30 días. Nace apagada. Aquí sí
 * van dólares: es tu pantalla (al cliente, solo bolívares).
 */
const ExtraEditor: React.FC<{ p: StoreFormProduct; data: Data; t: Tokens; f: ExtraForm; setF: (f: ExtraForm) => void; onSaved: (p: StoreFormProduct, sent: ExtraForm) => void }> = ({ p, data, t, f, setF, onSaved }) => {
    const x = p.extra ?? null;
    const [saving, setSaving] = useState(false);
    const changed = JSON.stringify(f) !== JSON.stringify(extraSaved(p));
    // otro producto, sin tallas; los que no tienen precio o una compra registrada salen, pero no se eligen (dicen por qué)
    const options = data.products.filter((o) => o.id !== p.id && (!o.sizes || o.id === f.extra_product_id));
    const why = (o: Data["products"][number]) => (o.sizes ? "tiene tallas" : o.price <= 0 ? "sin precio" : typeof o.cost !== "number" ? "sin costo: registra una compra" : null);
    const chosen = options.find((o) => o.id === f.extra_product_id) ?? null;
    const usd = chosen ? offerUsd(chosen.price, f.units, f.discount_pct) : null;
    const cost = chosen && typeof chosen.cost === "number" ? chosen.cost : null;
    const margin = chosen && cost !== null ? Math.round((offerUsd(chosen.price, 1, f.discount_pct) - cost) * 100) / 100 : null;
    const pct = f.discount_pct.toLocaleString("es-VE", { maximumFractionDigits: 2 });
    const save = async () => {
        setSaving(true);
        const sent = f;
        try {
            const res = await api<{ message: string; product: StoreFormProduct }>(`/store-form/products/${p.id}/extra`, "PUT", sent);
            toast.success(res.message);
            onSaved(res.product, sent);
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    // lo guardado: si sale hoy, y con quién
    const status = !x ? null : !x.is_active ? { color: t.gray, text: "Apagada: no sale en el formulario." }
        : x.margin_usd !== null && x.margin_usd < 0 ? { color: t.red, text: `Hoy pierdes ${usdText(-x.margin_usd)} por unidad: no sale hasta que bajes el descuento.` }
            : x.problem ? { color: t.red, text: `${x.problem} Mientras tanto, no sale.` }
                : p.extra_today ? { color: t[extraToday(p.extra_today).tone], text: extraToday(p.extra_today).text } : null;
    return (
        <Box>
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                Otro producto que el cliente suma en una casilla antes de elegir cómo paga, con su descuento. Sale solo donde la misma agencia tiene los dos y nunca por
                debajo de lo que te costó. La vendedora no cobra el $1 de upsell por ella.
            </Typography>
            <Autocomplete size="small" sx={{ mt: 1.5 }} options={options} value={chosen} getOptionLabel={(o) => o.name} isOptionEqualToValue={(a, b) => a.id === b.id}
                getOptionDisabled={(o) => why(o) !== null} onChange={(_, v) => setF({ ...f, extra_product_id: v ? v.id : null })}
                renderOption={(props, o) => {
                    const { key, ...rest } = props as React.HTMLAttributes<HTMLLIElement> & { key: React.Key };
                    return (
                        <li key={key} {...rest}>
                            <Box sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontSize: 14 }}>{o.name}</Typography>
                                <Typography sx={{ fontSize: 12, color: t.muted }}>{why(o) ?? `${usdText(o.price)} · su última compra: ${usdText(o.cost as number)}`}</Typography>
                            </Box>
                        </li>
                    );
                }}
                renderInput={(params) => <TextField {...params} label="Producto" helperText="Uno por producto, sin tallas, con su compra registrada." />} />
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                <TextField size="small" type="number" label="Unidades" value={f.units} onChange={(e) => setF({ ...f, units: Number(e.target.value) })} sx={{ width: 110 }}
                    slotProps={{ htmlInput: { min: 1, max: 3 } }} />
                <TextField size="small" type="number" label="% descuento" value={f.discount_pct} onChange={(e) => setF({ ...f, discount_pct: Number(e.target.value) })} sx={{ width: 130 }}
                    slotProps={{ htmlInput: { min: 0, max: 90 } }} />
                {usd !== null && <Typography sx={{ fontSize: 14, fontVariantNumeric: "tabular-nums" }}>= {usdText(usd)} · hoy {bsText(usd * data.rate)}</Typography>}
            </Stack>
            {margin !== null && (
                <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.75 }}>
                    {margin < 0 && <Box sx={{ pt: "5px" }}><Dot color={t.red} size={8} /></Box>}
                    <span>{margin < 0 ? `Con ese descuento pierdes ${usdText(-margin)} por unidad: bájalo.` : `Ganas ${usdText(margin)} por unidad (su última compra: ${usdText(cost as number)}).`}</span>
                </Stack>
            )}
            <TextField size="small" label="Título (opcional)" value={f.title} fullWidth sx={{ mt: 1.5 }} onChange={(e) => setF({ ...f, title: e.target.value })}
                placeholder={chosen ? `AGREGA ${f.units} ${chosen.name.toUpperCase()}${f.discount_pct > 0 ? ` CON ${pct} % DE DESCUENTO` : ""}` : "AGREGA 1 …"}
                helperText="El cliente lee «(OPCIONAL) {título} por solo Bs …». Vacío = el de ejemplo." slotProps={{ htmlInput: { maxLength: 120 } }} />
            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                <FormControlLabel sx={{ m: 0 }} control={<Checkbox checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} />}
                    label={<Typography sx={{ fontSize: 14 }}>Activa</Typography>} />
                <Button variant="contained" disableElevation onClick={save} disabled={saving || !changed || f.extra_product_id === null} sx={{ ...inkSx(t), ...tapSx }}>
                    {saving ? "Guardando…" : "Guardar venta extra"}
                </Button>
            </Stack>
            {status && (
                <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 1.25 }}>
                    <Box sx={{ pt: "5px" }}><Dot color={status.color} size={8} /></Box><span>{status.text}</span>
                </Stack>
            )}
            {x && p.extra_stats && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5, fontVariantNumeric: "tabular-nums" }}>{extraStatsText(p.extra_stats)}</Typography>}
        </Box>
    );
};

/**
 * El formulario sin terminar (5A): «¿Cuántos se van sin terminar y cuántos vuelven?». El marcador de 3 números de verdad
 * (escribieron su WhatsApp, se fueron sin terminar y volvieron solos: el «antes»), la línea y el detalle. Sin nombres ni
 * teléfonos. «Recuperados» y «Grupo sin mensajes» entran con los mensajes (la 5B): hoy uno sería siempre 0 y el otro, lo mismo
 * que «Se fueron sin terminar».
 */
const AbandonedCard: React.FC<{ a: StoreFormAbandoned; t: Tokens }> = ({ a, t }) => (
    <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
        {/* el marcador trae su espacio de arriba (va suelto en la página): dentro de la tarjeta, no hace falta */}
        <Box sx={{ mt: -2 }}>
            <Scoreboard tiles={[
                { label: "Escribieron su WhatsApp", value: a.drafts,
                    help: "Escribieron su nombre y un WhatsApp válido en el formulario (con o sin pedido). Cada persona cuenta una vez por producto." },
                { label: "Se fueron sin terminar", value: a.abandoned,
                    help: "Escribieron su nombre y su WhatsApp y se fueron sin tocar «Confirmar pedido» (15 minutos sin tocar el formulario y sin pedido). No cuenta a los que tocaron «Confirmar» y no entraron." },
                { label: "Volvieron solos", value: a.came_back,
                    help: "De los que se fueron sin recibir ningún mensaje, los que volvieron y pidieron (por la tienda, por WhatsApp o con una vendedora). Es el «antes»: lo que pasa sin mensajes." },
            ]} />
        </Box>
        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 1.25 }}>
            <Box sx={{ pt: "5px" }}><Dot color={t.gray} size={8} /></Box><span>{abandonedText(a)}</span>
        </Stack>
        {/* 2C: los que llegaron al pago, aparte (pueden haber pagado) */}
        {abandonedPayText(a) && (
            <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.75, fontVariantNumeric: "tabular-nums" }}>
                <Box sx={{ pt: "5px" }}><Dot color={a.pay_left || a.pay_blocked ? t.amber : t.gray} size={8} /></Box><span>{abandonedPayText(a)}</span>
            </Stack>
        )}
        {(a.on || a.drafts > 0) && (
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5, fontVariantNumeric: "tabular-nums" }}>{abandonedDetail(a)}</Typography>
        )}
    </Box>
);

/**
 * El formulario sin terminar (5B): «¿Los mensajes de WhatsApp traen pedidos y cuánto cuestan?». La línea de estado (con el
 * freno si se apagó solo), «Escribirle por WhatsApp (n8n)» (nace apagado; no se prende sin las 2 plantillas «Activa»), el
 * marcador de 3 números de verdad (con mensaje, volvieron por el mensaje, cada recuperado te costó), el veredicto del grupo sin
 * mensajes, cada mensaje, el tope del día, el precio por mensaje (USD, de la factura de Meta: se ve solo aquí) y las 2
 * plantillas con su texto exacto para crearlas en Meta. Sin nombres ni teléfonos.
 */
const AbandonedWhatsappCard: React.FC<{ w: StoreFormAbandonedWhatsapp; t: Tokens; onSaved: (w: StoreFormAbandonedWhatsapp) => void }> = ({ w, t, onSaved }) => {
    const [daily, setDaily] = useState(String(w.daily_max));
    const [price, setPrice] = useState(w.price_usd === null ? "" : String(w.price_usd));
    const [control, setControl] = useState(w.control_on);
    const [saving, setSaving] = useState(false);
    useEffect(() => { setDaily(String(w.daily_max)); setPrice(w.price_usd === null ? "" : String(w.price_usd)); setControl(w.control_on); }, [w]);
    const status = abandonedWaStatus(w);
    const tone = { green: t.green, amber: t.amber, red: t.red, gray: t.gray }[status.tone];
    const v = w.verdict;
    const changed = daily !== String(w.daily_max) || price !== (w.price_usd === null ? "" : String(w.price_usd)) || control !== w.control_on;
    const put = async (body: Record<string, unknown>) => {
        setSaving(true);
        try {
            const res = await api<{ message: string; abandoned_whatsapp: StoreFormAbandonedWhatsapp }>("/store-form/sin-terminar", "PUT", body);
            toast.success(res.message);
            onSaved(res.abandoned_whatsapp);
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    const copy = async (text: string) => {
        try { await navigator.clipboard.writeText(text); toast.success("Copiado"); } catch { toast.error("No se pudo copiar: selecciónalo y cópialo a mano."); }
    };
    const cell = { py: 0.75, px: 1, fontSize: 13, borderBottom: `1px solid ${t.line}`, textAlign: "right" as const, whiteSpace: "nowrap" as const };
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, mt: 1 }}>
            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>Mensajes de WhatsApp</Typography>
            <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.75 }} role="status">
                <Box sx={{ pt: "5px" }}><Dot color={tone} size={8} /></Box><span>{status.text}</span>
            </Stack>
            <Box sx={{ mt: 1.25 }}>
                <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Escribirle por WhatsApp (n8n)</Typography>}
                    control={<Switch checked={w.on} disabled={saving} onChange={(e) => put({ whatsapp_on: e.target.checked })} />} />
                <Typography sx={{ fontSize: 13, color: t.muted }}>Hasta 2 mensajes a quien se fue sin terminar: a los 20–30 minutos y el siguiente día de trabajo, en horario, nunca un domingo ni un feriado. Con «Terminar mi pedido» (abre su formulario con sus datos, sin la dirección) y «No, gracias» (no recibe nunca más). Se apaga solo si muchos dicen «No, gracias» o si baja la nota de tu número en Meta.</Typography>
            </Box>
            <Box sx={{ mt: -0.5 }}>
                <Scoreboard tiles={[
                    { label: "Con mensaje", value: w.messaged,
                        help: `Recibieron al menos un mensaje (últimos 7 días). Sin mensaje, para comparar: ${w.control}. Avisados a n8n: ${w.notified}.` },
                    { label: "Volvieron por el mensaje", value: w.recovered, color: w.recovered > 0 ? t.green : undefined,
                        help: "Pidieron después de recibir un mensaje (por el botón, por WhatsApp o con una vendedora). Los que pidieron antes de cualquier mensaje van aparte: volvieron solos." },
                    { label: "Cada recuperado te costó", value: w.cost.per_recovered_usd !== null ? usdText(w.cost.per_recovered_usd) : w.price_usd === null ? "Falta el precio" : "—",
                        help: w.price_usd === null ? "Pon abajo lo que te cobra Meta por cada mensaje de marketing (lo ves en tu factura de WhatsApp Manager): sin eso, el costo no se inventa."
                            : `Lo que costaron los ${w.cost.sent} mensajes (${w.cost.total_usd !== null ? usdText(w.cost.total_usd) : "—"}) dividido entre los que volvieron por el mensaje.` },
                ]} />
            </Box>
            <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 1.25 }}>
                <Box sx={{ pt: "5px" }}><Dot color={v.ready ? (v.better ? t.green : t.red) : t.gray} size={8} /></Box><span>{abandonedVerdictText(w)}</span>
            </Stack>

            <Box sx={{ overflowX: "auto", mt: 1.5 }}>
                <Box component="table" sx={{ borderCollapse: "collapse", width: "100%", minWidth: 520, fontVariantNumeric: "tabular-nums" }} aria-label="Cada mensaje, últimos 7 días">
                    <thead>
                        <tr>
                            {["Mensaje", "Enviados", "Entregados", "Leídos", "Tocaron «Terminar mi pedido»", "«No, gracias»", "Pidieron"].map((h, i) => (
                                <Box component="th" key={h} sx={{ ...cell, fontWeight: 600, color: t.muted, textAlign: i === 0 ? "left" : "right", whiteSpace: "normal" }}>{h}</Box>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {w.by_message.map((m) => (
                            <tr key={m.n}>
                                <Box component="td" sx={{ ...cell, textAlign: "left" }}>{m.n === 1 ? "1 · a los 20–30 min" : `${m.n} · día siguiente`}</Box>
                                {[m.sent, m.delivered, m.read, m.clicked, m.no_thanks, m.ordered].map((x, i) => <Box component="td" key={i} sx={cell}>{x}</Box>)}
                            </tr>
                        ))}
                    </tbody>
                </Box>
            </Box>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2 }}>
                <TextField size="small" type="number" label="Mensajes por día (tope)" value={daily} onChange={(e) => setDaily(e.target.value)}
                    helperText={`De 10 a 1.000. Hoy van ${w.today}.`} slotProps={{ htmlInput: { min: 10, max: 1000 } }} />
                <TextField size="small" type="number" label="Lo que te cobra Meta por mensaje (USD)" value={price} onChange={(e) => setPrice(e.target.value)}
                    helperText={w.price_usd !== null ? `Hoy: ${usdPrice(w.price_usd)} por mensaje de marketing.` : "De tu factura de WhatsApp Manager (marketing, Venezuela). Vacío: el costo no se inventa."}
                    slotProps={{ htmlInput: { min: 0, max: 1, step: 0.001 } }} />
            </Stack>
            <Box sx={{ mt: 1 }}>
                <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Grupo sin mensajes, para comparar</Typography>}
                    control={<Switch checked={control} onChange={(e) => setControl(e.target.checked)} />} />
                <Typography sx={{ fontSize: 13, color: t.muted }}>1 de cada 5 que se van no recibe nada, hasta juntar {v.control_target}: así se sabe cuántos vuelven por el mensaje y no por su cuenta. Después le llega a todos.</Typography>
            </Box>
            <Button variant="contained" disableElevation disabled={saving || !changed} sx={{ ...inkSx(t), ...tapSx, mt: 1.5 }}
                onClick={() => put({ daily_max: Number(daily), price_usd: price.trim() === "" ? null : Number(price), control })}>{saving ? "Guardando…" : "Guardar"}</Button>

            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 2.5 }}>Las 2 plantillas para Meta</Typography>
            <NumberedSteps size={13} label="Cómo crear cada plantilla en Meta" steps={ABANDONED_META_STEPS(w)} />
            {w.templates.map((x) => (
                <Box key={x.name} sx={{ mt: 1.5 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{x.name}</Typography>
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13 }}>
                            <Dot color={x.active ? t.green : t.gray} size={8} /><span>{x.active ? "Activa" : x.status}</span>
                        </Stack>
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{x.when}</Typography>
                    <Box component="pre" sx={{ mt: 0.75, p: 1.5, bgcolor: t.soft, borderRadius: "8px", fontSize: 13, whiteSpace: "pre-wrap", overflowWrap: "anywhere", userSelect: "all", m: 0, fontFamily: "inherit" }}>{x.text}</Box>
                    <TextAction onClick={() => copy(x.text)} sx={{ fontSize: 13, mt: 0.5 }}>Copiar el texto</TextAction>
                </Box>
            ))}
        </Box>
    );
};

/** El bloque para pegar en la landing, con los pasos. */
const SnippetCard: React.FC<{ data: Data; t: Tokens }> = ({ data, t }) => {
    const code = snippet(data.base_url);
    const test = /api-test|localhost|127\.0\.0\.1/.test(data.base_url);
    const copy = async () => {
        try { await navigator.clipboard.writeText(code); toast.success("Copiado"); } catch { toast.error("No se pudo copiar: selecciónalo y cópialo a mano."); }
    };
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
            <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13 }}>
                <Box sx={{ pt: "5px" }}><Dot color={test ? t.amber : t.green} size={8} /></Box>
                <span>{test ? "Este es el código del servidor de pruebas: úsalo primero para tu pedido de prueba. El de producción te lo da esta misma página en nuviora.cloud."
                    : "Este es el código de producción: los pedidos entran a tu sistema de verdad."}</span>
            </Stack>
            <Box component="pre" sx={{ mt: 1.5, p: 1.5, bgcolor: t.soft, borderRadius: "8px", fontSize: 12.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", userSelect: "all", m: 0 }}>{code}</Box>
            <Button variant="contained" disableElevation startIcon={<ContentCopyRounded />} onClick={copy} sx={{ ...inkSx(t), ...tapSx, mt: 1.5 }}>Copiar</Button>
            <Box sx={{ mt: 2 }}>
                <NumberedSteps label="Cómo ponerlo" steps={[
                    "En Releasit, deja prendido el formulario en ese producto: es el respaldo si el nuestro falla.",
                    "En la landing del producto (su sección de Liquid), pega este bloque donde quieres el formulario, en vez del botón de Releasit.",
                    "Prende el formulario arriba, con tu tienda, el producto y las direcciones de tu tienda.",
                    "Haz un pedido de prueba con tu teléfono y revisa con Meta Pixel Helper que salgan InitiateCheckout, Purchase y Lead.",
                ]} />
            </Box>
        </Box>
    );
};

/** Lo que se está escribiendo en cada producto y todavía no se guardó (sin borrador = como está guardado). */
type Draft = { design?: StoreFormDesign; offers?: StoreFormOffer[]; extra?: ExtraForm };
const TABS = [["diseno", "Diseño"], ["textos", "Textos"], ["ofertas", "Ofertas"], ["purchase", "Purchase"]] as const;
type Tab = (typeof TABS)[number][0];

/**
 * «Cada producto» (dueño, 21/12/2026; ficha guias/trabajo/PLAN-FORMULARIO-DISENO-POR-PRODUCTO.md): arriba se elige el
 * producto; abajo se edita solo ese, en 4 pestañas (Diseño, Textos, Ofertas y Purchase), con la vista previa en vivo a la
 * derecha (en el celular, «Ver cómo queda»). El producto y la pestaña van en la dirección (?producto=&tab=); lo escrito sin
 * guardar vive aquí, uno por producto, y no se borra al cambiar de producto o de pestaña ni al tocar «Guardar ajustes».
 */
const EachProduct: React.FC<{ data: Data; form: Settings; t: Tokens; onSaved: (p: StoreFormProduct) => void; version: number }> = ({ data, form, t, onSaved, version }) => {
    const [params, setParams] = useSearchParams();
    const [drafts, setDrafts] = useState<Record<number, Draft>>({});
    // qué producto se está guardando (el «Guardando…» no pasa a otro producto)
    const [saving, setSaving] = useState<number | null>(null);
    const [peek, setPeek] = useState(false);
    // dos columnas solo desde 1.200 px: más angosto, con el menú abierto, la vista «Teléfono» (390 px) no cabe
    const wide = useMediaQuery((th: Theme) => th.breakpoints.up("lg"), { noSsr: true });
    // una sola hora de la última carga de la vista previa para toda la página (el tope de 3 segundos)
    const lastLoad = useRef(0);
    const selected = data.selected;
    const p = selected.find((x) => String(x.id) === params.get("producto")) ?? selected[0] ?? null;
    const tabParam = params.get("tab");
    const tab: Tab = TABS.some(([k]) => k === tabParam) ? (tabParam as Tab) : "diseno";
    const go = (key: "producto" | "tab", value: string) => setParams((prev) => { prev.set(key, value); return prev; });
    const draft = (x: StoreFormProduct) => drafts[x.id] ?? {};
    const edit = (id: number, part: Draft) => setDrafts((all) => ({ ...all, [id]: { ...all[id], ...part } }));
    const designOf = (x: StoreFormProduct) => draft(x).design ?? x.design;
    const dirty = (x: StoreFormProduct) => {
        const dr = draft(x);
        return (!!dr.design && designChanges(dr.design, x.design, data) > 0)
            || (!!dr.offers && JSON.stringify(dr.offers) !== JSON.stringify(x.offers))
            || (!!dr.extra && JSON.stringify(dr.extra) !== JSON.stringify(extraSaved(x)));
    };
    // lo que se guardó deja de ser borrador (solo esa parte: lo demás sigue como estaba); si mientras se guardaba se siguió
    // escribiendo, el borrador ya no es lo enviado y se queda
    const saved = (part: keyof Draft, sent: unknown) => (np: StoreFormProduct) => {
        setDrafts((all) => {
            const cur = all[np.id]?.[part];
            if (cur !== undefined && JSON.stringify(cur) !== JSON.stringify(sent)) return all;
            const n = { ...all[np.id] }; delete n[part]; return { ...all, [np.id]: n };
        });
        onSaved(np);
    };
    // un producto que se quitó en «Ajustes» pierde su borrador (si se vuelve a agregar, empieza como está guardado)
    useEffect(() => {
        setDrafts((all) => {
            const keep = Object.entries(all).filter(([id]) => selected.some((x) => String(x.id) === id));
            return keep.length === Object.keys(all).length ? all : Object.fromEntries(keep);
        });
    }, [selected]);
    const added = data.products.filter((x) => form.product_ids.includes(x.id) && !selected.some((y) => y.id === x.id));
    const toSettings = () => {
        document.getElementById("ajustes")?.scrollIntoView({ behavior: "smooth" });
        document.getElementById("nvf-en-que-producto")?.focus({ preventScroll: true }); // con el teclado, el foco va al campo
    };

    const saveDesign = async () => {
        if (!p) return;
        setSaving(p.id);
        const sent = designOf(p);
        try {
            const res = await api<{ message: string; product: StoreFormProduct }>(`/store-form/products/${p.id}/design`, "PUT", sent);
            toast.success(`${res.message.replace(/\.$/, "")} en ${p.name}.`);
            saved("design", sent)(res.product);
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(null); }
    };

    const d = p ? designOf(p) : null;
    const count = p && d ? designChanges(d, p.design, data) : 0;
    const blocked = !!d && (!fontOk(d.font) || (d.radius !== null && (!Number.isInteger(d.radius) || d.radius < 0 || d.radius > 30)));
    const setD = (x: StoreFormDesign) => p && edit(p.id, { design: x });
    const preview = p && d ? <PreviewPane key={p.id} p={p} design={d} data={data} version={version} dirty={count > 0} t={t} fill={!wide} lastLoad={lastLoad} /> : null;

    return (
        <Section name="Cada producto" hint="Lo que cambias aquí vale solo para el producto elegido.">
            {selected.length > 0 && (
                <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} role="group" aria-label="Elige el producto">
                    {selected.map((x) => (
                        <ProductChip key={x.id} p={x} design={designOf(x)} base={data.colors} on={x.id === p?.id} dirty={dirty(x)} t={t}
                            onClick={() => go("producto", String(x.id))} />
                    ))}
                </Stack>
            )}
            <Stack direction="row" columnGap={1.5} rowGap={0.5} flexWrap="wrap" alignItems="center" sx={{ mt: selected.length ? 1 : 0 }}>
                {selected.length === 0 && (
                    <Typography sx={{ fontSize: 14 }}>Todavía no elegiste productos. Elige uno en «En qué producto» y toca «Guardar ajustes».</Typography>
                )}
                <TextAction onClick={toSettings} sx={{ fontSize: 13 }}>Agregar o quitar productos</TextAction>
            </Stack>
            {added.length > 0 && (
                <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 1 }} role="status">
                    <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={8} /></Box>
                    <span>Agregaste {added.map((x) => x.name).join(" y ")}: toca «Guardar ajustes» para {added.length === 1 ? "editarlo" : "editarlos"} aquí.</span>
                </Stack>
            )}

            {p && d && (
                <Box sx={{ ...cardSx(t), ...appear, mt: 2, p: { xs: 1.5, sm: 2 } }}>
                    <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>
                        {p.name} <Box component="span" sx={{ fontSize: 13, color: t.muted, fontWeight: 400 }}>· Precio en el sistema: {usdText(p.price)}</Box>
                    </Typography>
                    <Tabs value={tab} onChange={(_, v: Tab) => go("tab", v)} variant="scrollable" allowScrollButtonsMobile aria-label={`Qué editar de ${p.name}`}
                        sx={{ mt: 1, minHeight: 44, borderBottom: `1px solid ${t.line}`, "& .MuiTabs-indicator": { bgcolor: t.ink },
                            "& .MuiTab-root": { textTransform: "none", fontSize: 14, minHeight: { xs: 48, sm: 44 }, color: t.muted, px: 1.5, minWidth: 0 },
                            "& .MuiTab-root.Mui-selected": { color: t.ink, fontWeight: 600 }, "& .MuiTab-root.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: -2 } }}>
                        {TABS.map(([k, label]) => <Tab key={k} value={k} label={label} id={`nvf-tab-${k}`} aria-controls="nvf-tab-panel" />)}
                    </Tabs>
                    {!wide && (
                        <Button variant="outlined" fullWidth onClick={() => setPeek(true)} sx={{ ...lineSx(t), ...tapSx, mt: 1.5 }}>Ver cómo queda</Button>
                    )}
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: { lg: 3 }, mt: 2, alignItems: "start" }}>
                        <Box id="nvf-tab-panel" role="tabpanel" aria-labelledby={`nvf-tab-${tab}`} sx={{ minWidth: 0 }}>
                            {tab === "diseno" && <DesignTab key={p.id} d={d} saved={p.design} set={setD} data={data} landing={p.landing_url ?? null} t={t} />}
                            {tab === "textos" && <TextsTab key={p.id} d={d} set={setD} data={data} name={p.name} t={t} />}
                            {(tab === "diseno" || tab === "textos") && (
                                <DesignSaveBar count={count} saving={saving === p.id} blocked={blocked} t={t} onSave={saveDesign}
                                    onUndo={() => setDrafts((all) => { const n = { ...all[p.id] }; delete n.design; return { ...all, [p.id]: n }; })} />
                            )}
                            {tab === "ofertas" && (
                                <>
                                    {p.warnings.map((w) => (
                                        <Stack key={w} direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mb: 1 }}>
                                            <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={8} /></Box><span>{w}</span>
                                        </Stack>
                                    ))}
                                    <OffersEditor key={p.id} p={p} rate={data.rate} t={t} list={draft(p).offers ?? p.offers} setList={(l) => edit(p.id, { offers: l })} onSaved={(np, sent) => saved("offers", sent)(np)} />
                                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                                        {p.stock.never_sold_out ? "Tus ciudades con delivery" : "Pagan al recibir en"}: {p.cities.length ? p.cities.map((c) => c.name).join(", ") : "ninguna ciudad (no tienes agencias activas para este producto): el formulario no sale"}.
                                    </Typography>
                                    <StockToday p={p} t={t} />
                                    {/* La venta extra: otro producto que el cliente suma antes del resumen */}
                                    <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, mt: 2.5, mb: 1 }}>Venta extra</Typography>
                                    <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
                                        <ExtraEditor key={p.id} p={p} data={data} t={t} f={draft(p).extra ?? extraSaved(p)} setF={(f) => edit(p.id, { extra: f })} onSaved={(np, sent) => saved("extra", sent)(np)} />
                                    </Box>
                                </>
                            )}
                            {tab === "purchase" && <PurchaseByPaymentCard key={p.id} p={p} t={t} onSaved={onSaved} />}
                        </Box>
                        {wide && <Box sx={{ position: "sticky", top: 16, minWidth: 0 }}>{preview}</Box>}
                    </Box>
                </Box>
            )}
            {!wide && (
                <Dialog fullScreen open={peek && !!preview} onClose={() => setPeek(false)} aria-labelledby="nvf-peek-title">
                    <Box sx={{ ...geist, color: t.ink, bgcolor: t.card, p: 1.5, height: "100%", display: "flex", flexDirection: "column", gap: 1 }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography component="h2" id="nvf-peek-title" sx={{ fontSize: 15, fontWeight: 600 }}>Cómo queda {p?.name}</Typography>
                            <Button variant="outlined" onClick={() => setPeek(false)} sx={{ ...lineSx(t), ...tapSx }}>Cerrar</Button>
                        </Stack>
                        <Box sx={{ flex: 1, minHeight: 0 }}>{peek && preview}</Box>
                    </Box>
                </Dialog>
            )}
        </Section>
    );
};

export const StoreFormPage: React.FC = () => {
    const t = useTokens();
    const { loadingSession, isValid } = useValidateSession();
    const [data, setData] = useState<Data | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [form, setForm] = useState<StoreFormForm | null>(null);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState<number | null>(null);
    const [counted, setCounted] = useState<number | null>(null); // el producto elegido en «¿Funciona?»

    const load = useCallback(() => {
        setError(null);
        api<Data>("/store-form").then((d) => { setData(d); setForm(formOf(d.settings)); }).catch((e) => setError((e as Error).message));
    }, []);
    useEffect(() => { if (isValid) load(); }, [isValid, load]);
    // «Ir a «Permiso de Shopify»» de «Tu día» (#permiso-de-shopify): baja cuando la pantalla ya cargó
    const { hash } = useLocation();
    const loaded = !!data;
    useEffect(() => { if (loaded && hash) goTo(hash.slice(1)); }, [loaded, hash]);

    const changed = !!data && !!form && settingsChanged(form, data.settings);
    const save = async () => {
        if (!form || !data) return;
        const problem = storesProblem(form.stores ?? [], data.shops);
        if (problem) { toast.error(problem); goTo("otra-tienda"); return; }
        setSaving(true);
        try {
            const res = await api<{ message: string; settings: Settings }>("/store-form/settings", "PUT", settingsPayload(form, data.settings));
            toast.success(res.message);
            // lo guardado entra ya: así ninguna clave escrita se queda en la pantalla, aunque la recarga falle
            setData((d) => (d ? { ...d, settings: res.settings } : d));
            setForm(formOf(res.settings));
            load();
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    // lo guardado de un producto: la vista previa vuelve a pedir el formulario (por ejemplo, con las ofertas nuevas)
    const [version, setVersion] = useState(0);
    const replace = (p: StoreFormProduct) => {
        setData((d) => (d ? { ...d, selected: d.selected.map((x) => (x.id === p.id ? p : x)) } : d));
        setVersion((v) => v + 1);
    };
    // .170: el Purchase "al entregar" de un pedido de prueba, sin entregarlo (solo con el código de prueba de eventos guardado)
    const testPurchase = async (id: number) => {
        if (!data) return;
        setTesting(id);
        try {
            const res = await api<{ message: string; orders: Data["orders"] }>(`/store-form/orders/${id}/test-purchase`, "POST");
            toast.success(res.message);
            setData({ ...data, orders: res.orders });
        } catch (e) { toast.error((e as Error).message); } finally { setTesting(null); }
    };
    // «¿Funciona?»: cada producto con su cuenta (un servidor de antes manda una sola, sin products)
    const chosen = data?.kpis.products?.find((p) => p.id === counted) ?? data?.kpis.products?.[0];
    const works = chosen ?? data?.kpis ?? { kpis: [], verdict: { key: "empty", text: "" }, window: { days: 0, orders: 0 } };
    const several = (data?.kpis.products?.length ?? 0) > 1;
    const live = chosen ? ["counting", "stopped"].includes(chosen.count.status) : works.window.orders > 0;
    // «Otra tienda» (lo guardado): con alguna, se dice de qué tienda es cada cosa
    const extraStores = data?.settings.stores ?? [];
    const mainShop = data ? shopName(data.shops, data.settings.shop_id, "«Tu tienda»") : "";
    const storeOf = (id: number) => { const x = extraStores.find((s) => s.product_ids.includes(id)); return x && data ? shopName(data.shops, x.shop_id, "otra tienda") : mainShop; };
    // las tiendas con el código de prueba puesto y dónde se borra
    const testCodes = !data ? [] : [
        ...(data.settings.capi_test_code ? [{ shop: mainShop, id: "meta", where: "«Meta»" }] : []),
        ...extraStores.filter((x) => x.capi_test_code).map((x) => ({ shop: shopName(data.shops, x.shop_id, "otra tienda"), id: "otra-tienda", where: "«Otra tienda»" })),
    ];
    const testPlaces = testCodes.filter((x, i) => testCodes.findIndex((y) => y.id === x.id) === i);
    // cada pedido, con la Meta de su tienda (un servidor de antes no lo dice: vale la de siempre)
    const capiOn = (o: StoreFormOrder) => o.capi_on ?? !!(data?.settings.capi_set && data.settings.pixel_id);
    const capiTest = (o: StoreFormOrder) => o.capi_test ?? !!data?.settings.capi_test_code;
    const saveBar = (
        <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button variant="contained" disableElevation onClick={save} disabled={saving || !changed} sx={{ ...inkSx(t), ...tapSx }}>{saving ? "Guardando…" : "Guardar ajustes"}</Button>
            {changed && data && <Button variant="outlined" onClick={() => setForm(formOf(data.settings))} disabled={saving} sx={{ ...lineSx(t), ...tapSx }}>Deshacer</Button>}
        </Stack>
    );

    return (
        <Layout>
            {/* «Cada producto» se ensancha hasta 1.200 px (editor y vista previa lado a lado); lo demás sigue en 640 px (regla 21) */}
            <Box sx={{ ...geist, color: t.ink, maxWidth: 1200, mx: "auto", px: { xs: 0, sm: 1 }, py: 2, pb: 6, "& > .nvf-narrow": { maxWidth: 640, mx: "auto" } }}>
                <Box className="nvf-narrow">
                    <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>Formulario de la tienda</Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                        Nuestro formulario de pedido dentro de tu landing, ya abierto y con el diseño de cada producto: los pedidos entran directo al sistema (WEB-12).
                        Si falla, tu landing muestra el de Releasit.
                    </Typography>
                </Box>

                {error && !data ? (
                    <Box role="alert" className="nvf-narrow" sx={{ ...cardSx(t), p: 3, mt: 2.5 }}>
                        <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir el formulario de la tienda</Typography></Stack>
                        <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={load}>Reintentar</Button>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
                    </Box>
                ) : loadingSession || !data || !form ? (
                    <Box aria-busy="true" aria-label="Cargando el formulario de la tienda" className="nvf-narrow">
                        <Skeleton variant="rounded" height={64} sx={{ mt: 2 }} />
                        {[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={160} sx={{ mt: 1 }} />)}
                    </Box>
                ) : (
                    <>
                        <Box className="nvf-narrow">
                            {testCodes.length > 0 && (
                                <Box role="alert" sx={{ ...cardSx(t), borderColor: t.red, p: "12px 14px", mt: 2, display: "flex", gap: 1, alignItems: "flex-start" }}>
                                    <ReportProblemRounded sx={{ color: t.red, fontSize: 20, mt: "1px" }} />
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Tienes guardado el código de prueba de Meta{extraStores.length ? ` de ${testCodes.map((x) => x.shop).join(" y ")}` : ""}</Typography>
                                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                                            Ya no toca tus pedidos de verdad: solo lo usa «Probar el Purchase al entregar». Cuando termines de probar, bórralo en {testPlaces.map((x) => x.where).join(" y ")} y toca «Guardar ajustes».
                                        </Typography>
                                        <Stack direction="row" columnGap={2} flexWrap="wrap">
                                            {testPlaces.map((x) => <TextAction key={x.id} onClick={() => goTo(x.id)} sx={{ fontSize: 13, minHeight: 44 }}>Ir a {x.where}</TextAction>)}
                                        </Stack>
                                    </Box>
                                </Box>
                            )}
                            <Scoreboard tiles={[
                                { label: "En la landing", value: data.settings.enabled ? "Prendido" : "Apagado", color: data.settings.enabled ? t.green : undefined,
                                    help: "Apagado, tu landing muestra el formulario de Releasit. Lo prendes en «Ajustes»." },
                                { label: several ? `Pedidos de ${chosen?.name}` : "Pedidos", value: works.window.orders, help: "Pedidos que entraron por el formulario desde la fecha en que se cuenta. Se decide a los 100 pedidos o a los 14 días." },
                                { label: "Días terminados", value: live ? `${Math.min(works.window.days, 14)} de 14` : "—", help: "Días enteros con el formulario en la página y con anuncios. Hoy no cuenta hasta que termine." },
                            ]} />

                            {data.experiment.active && (
                                <Section dot={data.experiment.verdict.key === "go" ? t.green : data.experiment.verdict.key === "back" ? t.red : undefined}
                                    name="Purchase según cómo paga" hint={data.experiment.days > 0
                                        ? `¿Funciona en ${data.experiment.product}? Días cerrados: ${data.experiment.days} (del ${data.experiment.from.split("-").reverse().join("/")} al ${data.experiment.to.split("-").reverse().join("/")})`
                                        : `¿Funciona en ${data.experiment.product}? Cuenta los días que ya cerraron (4 días después): todavía ninguno`}>
                                    <Box role="status" sx={{ ...cardSx(t), ...appear, p: "12px 14px", mb: 1, display: "flex", gap: 1, alignItems: "flex-start" }}>
                                        <Box sx={{ pt: "6px" }}><Dot color={data.experiment.verdict.key === "go" ? t.green : data.experiment.verdict.key === "back" ? t.red : t.gray} size={8} /></Box>
                                        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{data.experiment.verdict.text}</Typography>
                                    </Box>
                                    <Typography sx={{ fontSize: 13, color: t.muted, mb: 1 }}>
                                        {data.experiment.basis === "own" && data.experiment.before
                                            ? `Antes: ${data.experiment.product} del ${data.experiment.before.from!.split("-").reverse().join("/")} al ${data.experiment.before.to!.split("-").reverse().join("/")} (sus últimos 14 días con anuncios), con el Purchase al pedir.`
                                            : data.experiment.basis === "launches"
                                                ? `Antes: el arranque de tus otros ${data.experiment.before?.products ?? 0} productos (sus primeros 14 días), con el Purchase al pedir: ${data.experiment.product} no tenía ventas de antes.`
                                                : "Todavía no hay ventas de antes con qué comparar."}
                                    </Typography>
                                    <ExperimentCard before={data.experiment.before} after={data.experiment.after} t={t} />
                                </Section>
                            )}

                            <Section dot={works.verdict.key === "go" ? t.green : works.verdict.key === "review" ? t.red : undefined} name="¿Funciona?" hint={chosen ? countBasis(chosen) : "Contra tus productos con Releasit en su arranque"}>
                                {several && (
                                    <Stack direction="row" gap={1} flexWrap="wrap" role="group" aria-label="Producto" sx={{ mb: 1 }}>
                                        {data.kpis.products!.map((p) => (
                                            <ButtonBase key={p.id} aria-pressed={p.id === chosen?.id} onClick={() => setCounted(p.id)} sx={{ ...cardSx(t), ...tapSx, px: 1.5, fontSize: 14, fontWeight: 600,
                                                borderColor: p.id === chosen?.id ? t.ink : t.line, color: p.id === chosen?.id ? t.ink : t.muted, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{p.name}</ButtonBase>
                                        ))}
                                    </Stack>
                                )}
                                {chosen && <CountLine key={chosen.id} p={chosen} t={t} onSaved={(kpis) => { setCounted(chosen.id); setData((d) => (d ? { ...d, kpis } : d)); }} />}
                                <Box role="status" sx={{ ...cardSx(t), ...appear, p: "12px 14px", mb: 1, display: "flex", gap: 1, alignItems: "flex-start" }}>
                                    <Box sx={{ pt: "6px" }}><Dot color={works.verdict.key === "go" ? t.green : works.verdict.key === "review" ? t.red : t.gray} size={8} /></Box>
                                    <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{works.verdict.text}</Typography>
                                </Box>
                                <Box component="ul" sx={{ p: 0, m: 0 }}>{works.kpis.map((k) => <KpiRow key={k.key} k={k} t={t} />)}</Box>
                            </Section>

                            {/* El formulario sin terminar (5A): ¿cuántos se van y cuántos vuelven? */}
                            {data.abandoned && (
                                <Section name="Formularios sin terminar" hint={`Últimos ${data.abandoned.days} días`}>
                                    <AbandonedCard a={data.abandoned} t={t} />
                                    {/* La 5B: los mensajes de WhatsApp */}
                                    {data.abandoned_whatsapp && (
                                        <AbandonedWhatsappCard w={data.abandoned_whatsapp} t={t} onSaved={(w) => setData({ ...data, abandoned_whatsapp: w })} />
                                    )}
                                </Section>
                            )}
                        </Box>

                        <EachProduct data={data} form={form} t={t} onSaved={replace} version={version} />

                        <Box className="nvf-narrow">
                            {/* Lo general: vale para todos los productos elegidos */}
                            <Box sx={{ mt: 5, pt: 2, borderTop: `1px solid ${t.line}` }}>
                                <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Igual para todos los productos</Typography>
                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                                    {data.selected.length ? `Vale para: ${data.selected.map((p) => (extraStores.length ? `${p.name} (${storeOf(p.id)})` : p.name)).join(", ")}.` : "Vale para todos los productos que elijas."}
                                    {extraStores.length > 0 && " Lo propio de cada tienda (su píxel y su clave) va en «Otra tienda»."}
                                </Typography>
                            </Box>

                            <Section id="ajustes" name="Ajustes" mt={2}>
                                <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
                                    <GeneralCard data={data} form={form} set={(f) => setForm({ ...form, ...f })} t={t} />
                                    {saveBar}
                                </Box>
                                {data.shopify_permits && <PermitCard list={data.shopify_permits} onList={(list) => setData((d) => (d ? { ...d, shopify_permits: list } : d))} />}
                            </Section>

                            <Section dot={data.rate_check.off || data.store_rate_checks?.some((x) => x.off) ? t.red : undefined} name="La tasa de hoy" hint="Tu landing contra la del sistema">
                                <Stack spacing={1}>
                                    <RateToday rc={data.rate_check} t={t} shop={data.store_rate_checks?.length ? mainShop : undefined} />
                                    {data.store_rate_checks?.map((x) => <RateToday key={x.shop_id} rc={x} t={t} shop={x.shop ?? "la otra tienda"} />)}
                                </Stack>
                            </Section>

                            <Section name="Pago anticipado, asesora y encomiendas">
                                <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
                                    <PrepaidCard data={data} form={form} set={(f) => setForm({ ...form, ...f })} t={t} />
                                    {saveBar}
                                </Box>
                            </Section>

                            {form.courier_enabled && (
                                <Section name="Oficinas de encomienda" hint="Las que ve el cliente">
                                    <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
                                        <OfficesCard data={data} t={t} />
                                    </Box>
                                </Section>
                            )}

                            <Section id="meta" name="Meta" hint="Como en Releasit">
                                <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
                                    <MetaCard data={data} form={form} set={setForm} t={t} />
                                    {saveBar}
                                </Box>
                            </Section>

                            {/* un servidor de antes no manda las tiendas: la sección no sale */}
                            {form.stores && (
                                <Section id="otra-tienda" name="Otra tienda" hint="Con su propio píxel">
                                    <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
                                        <StoresCard data={data} form={form} set={(stores) => setForm({ ...form, stores })} t={t} />
                                        {saveBar}
                                    </Box>
                                </Section>
                            )}

                            <Section name="Después del pedido" hint="Pasa a tu WhatsApp">
                                <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
                                    <WhatsappCard form={form} set={(f) => setForm({ ...form, ...f })} t={t} />
                                    {saveBar}
                                </Box>
                            </Section>

                            <Section name="Pegar en tu landing">
                                <SnippetCard data={data} t={t} />
                            </Section>

                            <Section name="Pedidos del formulario" hint="Los últimos 30">
                                {data.orders.length === 0 ? (
                                    <Box sx={{ ...cardSx(t), p: 2 }}><Typography sx={{ fontSize: 14, color: t.muted }}>Todavía no entró ningún pedido por el formulario.</Typography></Box>
                                ) : (
                                    <Box component="ul" sx={{ p: 0, m: 0 }}>
                                        {data.orders.map((o) => (
                                            <Box component="li" key={o.id} sx={{ ...cardSx(t), p: "12px 14px", mb: 1, listStyle: "none" }}>
                                                <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="baseline">
                                                    <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{o.name} · {o.product}</Typography>
                                                    <Typography sx={{ fontSize: 12, color: t.muted, whiteSpace: "nowrap" }}>{dateTime(o.at)}</Typography>
                                                </Stack>
                                                <Stack direction="row" columnGap={1.25} rowGap={0.25} flexWrap="wrap" sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                                                    {extraStores.length > 0 && o.shop && <span>{o.shop}</span>}
                                                    <span>{o.units} {o.units === 1 ? "unidad" : "unidades"}</span>
                                                    {o.extra && <span>+ venta extra</span>}
                                                    {o.recovered && <span>↩ Recuperado</span>}
                                                    <span>{bsText(o.total_bs)} ({usdText(o.total_usd)})</span>
                                                    <span>{o.to_cash ? "Pasó a efectivo: se cobra al entregar" : o.courier ? `Encomienda ${o.courier}` : PAYMENT_TEXT[o.payment] ?? o.payment}</span>
                                                    <OrderRate o={o} t={t} onApproved={load} />
                                                    {o.express && <span>⚡ Express</span>}
                                                    {o.city && <span>{o.city}</span>}
                                                    {o.status && <span>{o.status}</span>}
                                                    <span>{o.whatsapp ? "Pasó a WhatsApp" : "No pasó a WhatsApp"}</span>
                                                    {o.capi === "sent" ? <span>{o.purchase_sent_at ? "Meta recibió la compra al entregar" : "Meta recibió la compra"}</span>
                                                        : o.capi === "failed" ? <span>Meta no recibió la compra</span>
                                                            : o.capi_on !== false && o.purchase_mode === "delivery" && o.payment !== "pago_movil" ? <span>La compra le llega a Meta al entregar</span>
                                                                // .223 (tienda-3): con la API puesta, la compra sale por la cola; a los 10 minutos sin salir, en rojo
                                                                : !capiOn(o) ? <span>Sin API de Meta</span>
                                                                    : o.recent ? <span>Mandando la compra a Meta…</span>
                                                                        : <MetaFail t={t}>La compra todavía no salió hacia Meta</MetaFail>}
                                                    {capiTest(o) && o.purchase_mode === "delivery" && o.payment !== "pago_movil" && o.capi !== "sent" && (
                                                        <TextAction onClick={() => testPurchase(o.id)} disabled={testing !== null} sx={{ fontSize: 13, color: t.ink }}>
                                                            {testing === o.id ? "Mandando…" : "Probar el Purchase al entregar"}
                                                        </TextAction>
                                                    )}
                                                    {/* .223 (tienda-3): el «pedido hecho» que no llegó (después de sus 3 intentos), o que todavía no salió */}
                                                    {o.placed === "failed" && <MetaFail t={t}>Meta no recibió el «pedido hecho»{o.placed_error ? `: ${o.placed_error}` : ""}</MetaFail>}
                                                    {o.placed === null && capiOn(o) && !o.recent && (
                                                        <MetaFail t={t}>El «pedido hecho» todavía no salió hacia Meta</MetaFail>
                                                    )}
                                                    {o.confirm && CONFIRM_TEXT[o.confirm] && <span>{CONFIRM_TEXT[o.confirm]}</span>}
                                                </Stack>
                                            </Box>
                                        ))}
                                    </Box>
                                )}
                            </Section>
                        </Box>
                    </>
                )}
            </Box>
        </Layout>
    );
};
