// src/components/store-form/ProductEditor.tsx
// «Formulario de la tienda» › «Cada producto» (dueño, 21/12/2026: «lo más importante es que por producto se separe la
// estética… textos distintos también podrían ser»; ficha guias/trabajo/PLAN-FORMULARIO-DISENO-POR-PRODUCTO.md): la fila de
// productos (foto, nombre y una muestra de su estilo), «Diseño» (colores, letra, bordes y estilo propio), «Textos» (en
// grupos, con «Buscar un texto» y «Solo los cambiados») y la vista previa en vivo de lo que se está editando, sin guardar.
// Lo guardado va por las mismas rutas de antes: nada cambia en el servidor, la landing ni la base.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, ButtonBase, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { cardSx, inkSx, lineSx, tapSx, Tokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { LandingColors } from "./LandingColors";
import {
    COLOR_LABELS, fontOk, ownText, previewCss, previewDesign, previewDoc, PreviewDesign, StoreFormData as Data, StoreFormDesign, StoreFormProduct, TEXT_LABELS,
    textGroups,
} from "./storeForm";

/** "#F00" → "#FF0000" (el selector de color solo entiende 6 dígitos). */
const sixDigits = (c: string) => (/^#[0-9A-Fa-f]{3}$/.test(c) ? `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}` : c);
/** Para buscar sin mayúsculas ni acentos. */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const focusRing = (t: Tokens) => ({ "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } });

/** Un producto en la fila: su foto (o su inicial), su nombre y su estilo; «sin guardar» y sus avisos, con palabra. */
export const ProductChip: React.FC<{
    p: StoreFormProduct; design: StoreFormDesign; base: Data["colors"]; on: boolean; dirty: boolean; t: Tokens; onClick: () => void;
}> = ({ p, design, base, on, dirty, t, onClick }) => {
    const button = design.colors.button ?? base.button;
    const text = design.colors.text ?? base.text;
    const f = design.font?.trim();
    const font = f && fontOk(f) ? f : null;
    const swatch = (c: string) => <Box component="span" aria-hidden sx={{ width: 14, height: 14, borderRadius: "4px", bgcolor: c, border: `1px solid ${t.line}`, flex: "none" }} />;
    return (
        <ButtonBase onClick={onClick} aria-pressed={on} sx={{
            ...cardSx(t), ...focusRing(t), justifyContent: "flex-start", textAlign: "left", gap: 1.25, p: "8px 12px", minHeight: { xs: 56, sm: 52 }, maxWidth: "100%",
            borderColor: on ? t.ink : t.line, boxShadow: on ? `inset 0 0 0 1px ${t.ink}` : "none", "&:hover": { borderColor: on ? t.ink : t.faint },
        }}>
            {p.image ? (
                <Box component="img" src={p.image} alt="" sx={{ width: 32, height: 32, borderRadius: "8px", objectFit: "cover", flex: "none" }} />
            ) : (
                <Box aria-hidden sx={{ width: 32, height: 32, borderRadius: "8px", bgcolor: t.soft, color: t.muted, fontSize: 15, fontWeight: 600, flex: "none",
                    display: "flex", alignItems: "center", justifyContent: "center" }}>{p.name.trim().charAt(0).toUpperCase() || "?"}</Box>
            )}
            <Box component="span" sx={{ minWidth: 0, display: "block" }}>
                <Typography component="span" sx={{ display: "block", fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{p.name}</Typography>
                <Stack component="span" direction="row" columnGap={0.75} rowGap={0.25} alignItems="center" flexWrap="wrap" sx={{ fontSize: 12, color: t.muted }}>
                    {swatch(button)}{swatch(text)}
                    <span>{font ?? "La letra de tu página"}</span>
                    {dirty && <span>· sin guardar</span>}
                    {p.warnings.length > 0 && (
                        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: t.ink }}>
                            · <Dot color={t.amber} size={8} />{p.warnings.length === 1 ? "1 aviso" : `${p.warnings.length} avisos`}
                        </Box>
                    )}
                </Stack>
            </Box>
        </ButtonBase>
    );
};

/** «Diseño»: copiarlo de la landing, los colores, la letra, los bordes y el estilo propio (CSS) del producto elegido. */
export const DesignTab: React.FC<{ d: StoreFormDesign; saved: StoreFormDesign; set: (d: StoreFormDesign) => void; data: Data; landing: string | null; t: Tokens }> = ({ d, saved, set, data, landing, t }) => {
    const badFont = !fontOk(d.font);
    const badRadius = d.radius !== null && (!Number.isInteger(d.radius) || d.radius < 0 || d.radius > 30);
    return (
        <Box>
            <LandingColors d={d} saved={saved} set={set} data={data} landing={landing} t={t} />
            <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>Colores</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, columnGap: 1.5, rowGap: 1, mt: 1 }}>
                {Object.keys(data.colors).map((k) => (
                    <Stack key={k} direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box component="input" type="color" aria-label={COLOR_LABELS[k] ?? k} value={sixDigits(d.colors[k] ?? data.colors[k])}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ ...d, colors: { ...d.colors, [k]: e.target.value.toUpperCase() } })}
                            sx={{ width: 40, height: 32, p: 0, border: `1px solid ${t.line}`, borderRadius: "6px", bgcolor: "transparent", cursor: "pointer", flex: "none",
                                "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }} />
                        <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: 13 }}>{COLOR_LABELS[k] ?? k}</Typography>
                            {d.colors[k] && <TextAction onClick={() => { const c = { ...d.colors }; delete c[k]; set({ ...d, colors: c }); }} sx={{ fontSize: 12 }}>Volver al de siempre</TextAction>}
                        </Box>
                    </Stack>
                ))}
            </Box>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2.5 }}>
                <TextField size="small" label="Letra (de Google Fonts)" value={d.font ?? ""} onChange={(e) => set({ ...d, font: e.target.value || null })} error={badFont}
                    helperText={badFont ? "Solo letras sin acento, números y espacios, como la escribe Google Fonts (por ejemplo: Poppins). Así no se puede guardar." : "Vacío = la letra de tu página. Ejemplo: Poppins"} />
                <TextField size="small" type="number" label="Bordes redondeados (px)" value={d.radius ?? ""} error={badRadius}
                    onChange={(e) => set({ ...d, radius: e.target.value === "" ? null : Number(e.target.value) })}
                    helperText={badRadius ? "De 0 a 30, sin decimales." : "Vacío = 10."} slotProps={{ htmlInput: { min: 0, max: 30 } }} sx={{ maxWidth: { sm: 200 } }} />
            </Stack>
            <TextField label="Estilo propio (CSS, opcional)" value={d.custom_css ?? ""} onChange={(e) => set({ ...d, custom_css: e.target.value || null })} multiline minRows={3} fullWidth sx={{ mt: 2 }}
                helperText="Para ajustes finos, con las clases nvf-… (por ejemplo: #nuviora-pedido .nvf-title { letter-spacing: 1px }). En la vista previa se ve unos segundos después de dejar de escribir."
                slotProps={{ htmlInput: { maxLength: 20000, style: { fontFamily: "ui-monospace, Consolas, monospace", fontSize: 13 } } }} />
        </Box>
    );
};

/** «Textos»: los textos del formulario en grupos, con «Buscar un texto», «Solo los cambiados (N)» y «Volver al de siempre». */
export const TextsTab: React.FC<{ d: StoreFormDesign; set: (d: StoreFormDesign) => void; data: Data; name: string; t: Tokens }> = ({ d, set, data, name, t }) => {
    const [q, setQ] = useState("");
    const [onlyOwn, setOnlyOwn] = useState(false);
    const [open, setOpen] = useState<string[]>([]);
    const groups = useMemo(() => textGroups(Object.keys(data.texts)), [data.texts]);
    const own = (k: string) => ownText(d.texts[k], data.texts[k]);
    const ownCount = Object.keys(data.texts).filter(own).length;
    const needle = plain(q.trim());
    const shows = (k: string) => (!onlyOwn || own(k))
        && (!needle || [TEXT_LABELS[k] ?? k, data.texts[k] ?? "", d.texts[k] ?? ""].some((s) => plain(s).includes(needle)));
    const filtering = !!needle || onlyOwn;
    const visible = groups.map((g) => ({ ...g, keys: g.keys.filter(shows) })).filter((g) => g.keys.length > 0);
    const toggle = (g: string) => setOpen((o) => (o.includes(g) ? o.filter((x) => x !== g) : [...o, g]));
    return (
        <Box>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Vacío = el de siempre. Lo que escribas aquí sale solo en el formulario de {name}.</Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1.5 }}>
                <TextField size="small" label="Buscar un texto" value={q} onChange={(e) => setQ(e.target.value)} sx={{ flex: 1 }} type="search" />
                <Button variant="outlined" aria-pressed={onlyOwn} onClick={() => setOnlyOwn(!onlyOwn)} disabled={ownCount === 0 && !onlyOwn}
                    sx={{ ...lineSx(t), ...tapSx, ...(onlyOwn ? { borderColor: t.ink, boxShadow: `inset 0 0 0 1px ${t.ink}` } : {}), "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    Solo los cambiados ({ownCount})
                </Button>
            </Stack>
            {visible.length === 0 && (
                <Typography role="status" sx={{ fontSize: 14, color: t.muted, mt: 2 }}>
                    {onlyOwn && !needle ? `${name} todavía no tiene textos propios: usa los de siempre.` : "Ningún texto con esa búsqueda."}
                </Typography>
            )}
            <Box sx={{ mt: 1.5 }}>
                {visible.map((g) => {
                    const expanded = filtering || open.includes(g.name);
                    const mine = g.keys.filter(own).length;
                    const id = `nvf-grupo-${g.name.replace(/\W+/g, "-")}`;
                    return (
                        <Box key={g.name} sx={{ borderTop: `1px solid ${t.line}` }}>
                            <ButtonBase onClick={() => toggle(g.name)} aria-expanded={expanded} aria-controls={id} disabled={filtering}
                                sx={{ ...focusRing(t), width: "100%", justifyContent: "space-between", textAlign: "left", py: 1.25, minHeight: { xs: 48, sm: 40 }, gap: 1, "&.Mui-disabled": { color: t.ink } }}>
                                <Typography component="span" sx={{ fontSize: 14, fontWeight: 600 }}>{g.name}</Typography>
                                <Typography component="span" sx={{ fontSize: 13, color: t.muted, whiteSpace: "nowrap" }}>
                                    {g.keys.length === 1 ? "1 texto" : `${g.keys.length} textos`}{mine ? ` · ${mine === 1 ? "1 propio" : `${mine} propios`}` : ""}{filtering ? "" : expanded ? " · Cerrar" : " · Ver"}
                                </Typography>
                            </ButtonBase>
                            {expanded && (
                                <Stack id={id} spacing={1.5} sx={{ pb: 2, pt: 0.5 }}>
                                    {g.keys.map((k) => (
                                        <TextField key={k} size="small" label={TEXT_LABELS[k] ?? k} value={d.texts[k] ?? ""} placeholder={data.texts[k]} multiline maxRows={4}
                                            onChange={(e) => set({ ...d, texts: { ...d.texts, [k]: e.target.value } })} slotProps={{ htmlInput: { maxLength: 300 } }}
                                            helperText={own(k) ? (
                                                <Box component="span" sx={{ display: "inline-flex", gap: 1, flexWrap: "wrap", color: t.ink }}>
                                                    <span>Propio de {name}</span>
                                                    <TextAction onClick={() => { const x = { ...d.texts }; delete x[k]; set({ ...d, texts: x }); }} sx={{ fontSize: 12 }}>Volver al de siempre</TextAction>
                                                </Box>
                                            ) : undefined} />
                                    ))}
                                </Stack>
                            )}
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
};

/** «Guardar diseño» (guarda colores, letra, bordes, estilo propio y textos juntos), con «N cambios sin guardar» y «Deshacer». */
export const DesignSaveBar: React.FC<{ count: number; saving: boolean; blocked: boolean; t: Tokens; onSave: () => void; onUndo: () => void }> = ({ count, saving, blocked, t, onSave, onUndo }) => (
    <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 2.5, pt: 2, borderTop: `1px solid ${t.line}` }}>
        <Button variant="contained" disableElevation onClick={onSave} disabled={saving || count === 0 || blocked}
            sx={{ ...inkSx(t), ...tapSx, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{saving ? "Guardando…" : "Guardar diseño"}</Button>
        <Typography role="status" sx={{ fontSize: 13, color: t.muted }}>
            {count === 0 ? "Todo guardado" : count === 1 ? "1 cambio sin guardar" : `${count} cambios sin guardar`}
            {blocked && count > 0 ? " · revisa la letra o los bordes" : ""}
        </Typography>
        {count > 0 && <TextAction onClick={onUndo} disabled={saving} sx={{ fontSize: 13 }}>Deshacer</TextAction>}
    </Stack>
);

/**
 * La vista previa en vivo del producto elegido (un solo iframe: el de ese producto). Los colores, la letra y los bordes
 * cambian al instante, sin recargar (postMessage); los textos y el estilo propio recargan unos segundos después de dejar de
 * escribir y nunca más de una vez cada 3 segundos (el tope de /tienda/* es de 120 pedidos por minuto y cada recarga pide unos
 * 3). Las ofertas se ven como están guardadas.
 */
export const PreviewPane: React.FC<{
    p: StoreFormProduct; design: StoreFormDesign; data: Data; version: number; dirty: boolean; t: Tokens; fill?: boolean;
    /** La última carga de la vista previa, de toda la página: así el tope de 3 segundos vale también al cambiar de producto,
     *  al abrir «Ver cómo queda» y al guardar (cada uno monta o recarga el iframe). */
    lastLoad: React.MutableRefObject<number>;
}> = ({ p, design, data, version, dirty, t, fill, lastLoad }) => {
    const [size, setSize] = useState<"phone" | "pc">("phone");
    // 2B: qué paso se ve: «Tus datos» (el formulario de siempre) o «Realiza tu pago» (el paso 2 del pago por adelantado, con datos de muestra)
    const [payStep, setPayStep] = useState(false);
    const [shownPay, setShownPay] = useState(false);
    const payRef = useRef(false);
    const live = useMemo(() => previewDesign(design, data), [design, data]);
    const [snap, setSnap] = useState<PreviewDesign>(live);
    const [shown, setShown] = useState(version);
    const [nonce, setNonce] = useState(0);
    const [ready, setReady] = useState(() => Date.now() - lastLoad.current >= 3000);
    const timer = useRef<number | undefined>(undefined);
    const frame = useRef<HTMLIFrameElement>(null);
    const liveRef = useRef(live);
    const versionRef = useRef(version);
    useEffect(() => { liveRef.current = live; versionRef.current = version; }, [live, version]);

    // la primera carga: si otra vista previa cargó hace menos de 3 segundos, espera lo que falta
    useEffect(() => {
        if (ready) return;
        const id = window.setTimeout(() => setReady(true), Math.max(0, lastLoad.current + 3000 - Date.now()));
        return () => window.clearTimeout(id);
    }, [ready, lastLoad]);

    // recargar: después de la pausa y nunca antes de 3 segundos desde la última (de cualquier producto)
    const reload = useCallback((pause: number, force: boolean) => {
        window.clearTimeout(timer.current);
        const run = () => {
            const wait = lastLoad.current + 3000 - Date.now();
            if (wait > 0) { timer.current = window.setTimeout(run, wait); return; }
            setSnap(liveRef.current);
            setShown(versionRef.current);
            setShownPay(payRef.current);
            if (force) setNonce((n) => n + 1);
        };
        timer.current = window.setTimeout(run, pause);
    }, [lastLoad]);
    useEffect(() => () => window.clearTimeout(timer.current), []);
    const liveKey = JSON.stringify([live.texts, live.css]);
    const snapKey = JSON.stringify([snap.texts, snap.css]);
    useEffect(() => { if (liveKey !== snapKey) reload(1500, false); }, [liveKey, snapKey, reload]);
    // lo guardado (por ejemplo, ofertas nuevas) también recarga, con el mismo tope
    useEffect(() => { if (version !== shown) reload(0, false); }, [version, shown, reload]);

    const snapJson = JSON.stringify(snap);
    const srcDoc = useMemo(() => previewDoc(data.base_url, p.shopify_id, data.rate, shown * 1000 + nonce, JSON.parse(snapJson) as PreviewDesign, shownPay),
        [data.base_url, data.rate, p.shopify_id, shown, nonce, snapJson, shownPay]);
    // cambiar de paso recarga la vista previa, con el mismo tope de 3 segundos
    const pickStep = (v: boolean) => {
        payRef.current = v;
        setPayStep(v);
        reload(0, false);
    };
    useEffect(() => { if (ready) lastLoad.current = Date.now(); }, [srcDoc, ready, lastLoad]);

    // los colores, la letra y los bordes, al instante; el estilo propio va después, como en el cargador (así gana el suyo)
    const css = `${previewCss(live)}\n${live.css}`;
    const post = useCallback(() => {
        frame.current?.contentWindow?.postMessage({ nvfPreview: true, css, font: live.font }, window.location.origin);
    }, [css, live.font]);
    useEffect(() => { post(); }, [post]);

    return (
        <Box sx={fill ? { display: "flex", flexDirection: "column", height: "100%" } : undefined}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={1}>
                <Box sx={{ minWidth: 0 }}>
                    <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>{dirty ? "Vista previa de lo que estás editando (sin guardar)" : "Vista previa"}</Typography>
                    <TextAction onClick={() => reload(0, true)} sx={{ fontSize: 13 }}>Actualizar vista previa</TextAction>
                </Box>
                <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
                    <ToggleButtonGroup size="small" exclusive value={payStep ? "pay" : "data"} onChange={(_, v) => v && pickStep(v === "pay")}
                        aria-label="Qué paso del formulario ver">
                        <ToggleButton value="data">Tus datos</ToggleButton>
                        <ToggleButton value="pay">Realiza tu pago</ToggleButton>
                    </ToggleButtonGroup>
                    {/* el botón cambia al instante; la vista previa, con su tope de 3 segundos: mientras tanto se dice */}
                    {payStep !== shownPay && (
                        <Typography role="status" sx={{ fontSize: 12, color: t.muted, alignSelf: "center" }}>Cargando ese paso…</Typography>
                    )}
                    {/* en el celular la pantalla ya es un teléfono: el tamaño no se elige */}
                    {!fill && (
                        <ToggleButtonGroup size="small" exclusive value={size} onChange={(_, v) => v && setSize(v)} aria-label="Tamaño de la vista previa">
                            <ToggleButton value="phone">Teléfono</ToggleButton>
                            <ToggleButton value="pc">Computadora</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </Stack>
            </Stack>
            <Box sx={{ ...cardSx(t), mt: 1, p: 1, bgcolor: t.soft, display: "flex", justifyContent: "center", alignItems: "center", ...(fill ? { flex: 1, minHeight: 0 } : {}) }}>
                {ready ? (
                    <Box component="iframe" ref={frame} onLoad={post} title={`Vista previa del formulario de ${p.name}`} srcDoc={srcDoc}
                        sx={{ width: fill || size === "pc" ? "100%" : 390, maxWidth: "100%", height: fill ? "100%" : "min(760px, calc(100vh - 210px))", minHeight: 480,
                            border: 0, bgcolor: "#fff", borderRadius: "8px" }} />
                ) : (
                    <Typography role="status" sx={{ fontSize: 13, color: t.muted, minHeight: 480, display: "flex", alignItems: "center" }}>Cargando la vista previa…</Typography>
                )}
            </Box>
            <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.5 }}>
                Los colores, la letra y los bordes se ven al instante; los textos, unos segundos después de dejar de escribir. Las ofertas y la ventanita del chat
                salen como están guardadas. No envía pedidos ni avisa a Meta. Usa la tasa del sistema; en tu landing usa la tuya. «Realiza tu pago» muestra el paso 2
                de quien paga por adelantado, con datos de muestra (en tu landing sale la cuenta del día).
            </Typography>
        </Box>
    );
};
