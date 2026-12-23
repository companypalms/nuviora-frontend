// src/pages/admin/MetaAnalysisPage.tsx
// Etapa 5, paso 3a (2026-10-30): el análisis de campañas de cada día. Lo arma el sistema a las 12:30 a. m. (`.85`) con las reglas del
// dueño (Paso 2) y lo redacta la IA. Nada de esto toca Meta.
// .82 (dueño, 2026-11-02: "mucho más intuitivo, minimalista y fácil de entender, que cada cosa tenga una lógica y un
// porqué"): la pantalla responde una sola pregunta, "¿qué hago hoy en Ads Manager?". Arriba, cuánto falta; después las
// tareas en el orden en que se hacen (frenar pérdidas, arreglar, crecer), cada una con su porqué plegado; después lo que
// ya tiene el equipo y los avisos que no son de Ads Manager; al final, cada producto plegado y lo de la IA, en chico. El
// color es solo para las señales (rojo, ámbar, verde); los botones, en tinta. Como un juego (dueño: "que todo tenga la lógica
// y la usabilidad de un juego para que se vea fácil y se quiera usar y hacer"): una misión a la vez en grande, las 3 etapas
// como un mapa (todas abiertas: el dueño eligió sin candado), un marcador con números de verdad (misiones, racha y
// presupuesto movido), una celebración corta al terminar cada etapa y "Día completo" al final.
// .83 (dueño: "debo poder saber en 3 segundos qué es lo que debo hacer"): cada misión dice dónde (producto corto y ciudad),
// qué (una frase corta con el verbo primero) y cómo (los pasos en Ads Manager con los nombres exactos entre « »).
// .84: si "Volver a analizar" se queda sin respuesta (el servidor cortó la espera, pero el análisis sigue), la pantalla no
// muestra un error: dice "Sigue analizando…" y revisa sola hasta que aparece el análisis nuevo.
// .85: si el de hoy todavía no está, lo dice y ofrece "Analizar hoy" (antes "Ver el de hoy" volvía al de ayer).
// .155: las misiones que lanzan batches de la banca traen "Aprobar y subir" (AutoUpload): el sistema los sube solo a Meta.
// .189: arriba, lo que Meta rechazó, restringió o desactivó (MetaAlerts), con qué hacer y el enlace para arreglarlo.
// .190: las misiones de subir, bajar o devolver el presupuesto traen "Aprobar y cambiar en Meta" (ApproveBudget).
// .191: las que apagan anuncios, pausan la campaña o quitan el gasto mínimo traen su "Aprobar" (ApproveOff).
// .192: "Revive X" y las que duplican un batch de otra ciudad traen su "Aprobar" (ApproveCreate).
// .193: "Lanza el testeo" de un producto nuevo trae "Aprobar y montar en Meta" (ApproveNewCampaigns): sus campañas apagadas.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Box, Button, ButtonBase, Checkbox, CircularProgress, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, Link, MenuItem, Skeleton,
    Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import {
    CheckCircleRounded, CheckRounded, ContentCopyRounded, EmojiEventsRounded, ExpandMoreRounded, GroupsRounded, InsightsRounded, ListAltRounded, LocalFireDepartmentRounded,
    NotificationsNoneRounded, RemoveRounded, ReportProblemRounded, TaskAltRounded,
} from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { api, dateTime, fmt } from "../../components/meta-ads/metaAds";
// .91: los colores y las piezas del diseño nuevo, en un archivo común (las pantallas de los editores también los usan)
import { appear, cardSx, geist, inkSx, plural, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { NewProductCard, NewProductView } from "../../components/meta-ads/NewProductCard";
import { Dot, Section, TextAction } from "../../components/ui/designParts";
import { BatchVideos } from "../../components/meta-ads/batchVideos";
import { OwnerReviewDialog } from "../../components/meta-ads/ownerReview";
import { AutoUpload } from "../../components/meta-ads/AutoUpload";
import { MetaAlerts } from "../../components/meta-ads/MetaAlerts";
import { ApproveBudget } from "../../components/meta-ads/ApproveBudget";
import { ActionRow, ActionsContext, BudgetTarget, TurnOffTarget } from "../../components/meta-ads/approveBudgetState";
import { ApproveOff } from "../../components/meta-ads/ApproveOff";
import { ApproveCreate } from "../../components/meta-ads/ApproveCreate";
import { ApproveNewCampaigns } from "../../components/meta-ads/ApproveNewCampaigns";
import { useApprovable } from "../../components/meta-ads/approveOpen";
import { UploadRow, UploadsContext, UploadTarget, uploadsOpen, useAutoUploaded } from "../../components/meta-ads/autoUploadState";

type Tone = "default" | "info" | "success" | "warning" | "error";
type Group = "frenar" | "arreglar" | "crecer" | "aviso";
/** .82: title, why, detail y group los arma el sistema; los análisis de antes no los traen (se arman aquí con lo que hay). */
type UrgentItem = {
    key: string; product_id: number; product: string; city: string | null; kind: string; label: string; text: string; tone: Tone; urgency: string | null;
    group?: Group; title?: string; why?: string | null; detail?: string[];
    /** .83: dónde ("FlexiStep · Aragua") y cómo (los pasos en Ads Manager; los nombres exactos van entre « »). */
    where?: string; steps?: string[];
    /** .102: los batches de la banca que lanza la misión (sus videos se bajan ahí mismo). */
    batches?: string[];
    /** Los batches que pasaron con algo grave y que no has aprobado. */
    grave?: { id: number; lines: string[] }[];
    /** .124: los parámetros de URL de los anuncios nuevos, para copiarlos ahí mismo. */
    copy?: { label: string; text: string } | null;
    /** .155: lo que "Aprobar y subir" sube solo (cada batch de la banca en su campaña). */
    upload?: UploadTarget[];
    /** .190: lo que "Aprobar y cambiar en Meta" cambia solo (la campaña, de cuánto a cuánto). */
    budget?: BudgetTarget | null;
    /** .191: lo que «Aprobar» apaga solo (los anuncios, la campaña o el gasto mínimo). */
    turn_off?: TurnOffTarget | null;
    /** .192: lo que «Aprobar» revive solo (el anuncio que descansa) o duplica de otra ciudad. */
    revive_ad?: object | null;
    duplicate?: object[];
    /** .193: lo que «Aprobar y montar en Meta» crea solo (una campaña apagada por ciudad, con los batches del testeo). */
    new_campaigns?: object | null;
    /** Cuánto presupuesto por día mueve: lo que se baja o se pausa (cut) y lo que se sube (add). */
    money?: { cut: number | null; add: number | null } | null;
    /** .118: no se puede descartar (no_disagree) o se marca sola (no_done). */
    no_disagree?: boolean; no_done?: boolean;
    /** .132: lo que pasó la última vez que se hizo lo mismo en esa ciudad (el historial de cambios) y el "ojo" si falló 3 veces seguidas. */
    last?: { text: string; result: "met" | "not_met"; warn: string | null; kind: string; city: string | null; product_id: number } | null;
};
type Mark = { status: "done" | "disagree"; note: string | null; by: string | null; at: string };
type CityFact = {
    campaign_meta_id: string; campaign: string | null; city: string | null; notes: string[]; budget_notes: string[]; price_option: string | null;
    action: { key: string; label: string; tone: Tone; data: string; reading: string; proposal: string | null };
    /** .126: lo que dejó la campaña en 3 y en 7 días (compras de Meta × BE − gasto). Los análisis de antes no lo traen. */
    numbers?: { gain3?: number | null; gain7?: number | null } | null;
};
type CreativeFact = {
    id: number; label: string; verdict: string; verdict_key: string; tone: Tone; reading: string; proposal: string | null; cross: string | null;
    funnel: string | null; week: { spend: number; purchases: number; cpa: number | null } | null;
    video: { window: string; diagnosis: string[]; iterate: string | null } | null;
    /** .70: ESCALAR, MANTENER, PARAR o ITERAR (de tus reglas), sus números y qué hacer el editor (en palabras). Los análisis viejos no lo traen. */
    call?: { key: "scale" | "keep" | "stop" | "iterate" | "stop_city"; label: string; tone: Tone; todo: string; editor: string | null };
    numbers?: string[];
    /** .126: lo que dejó en 7 días y en toda su vida. */
    gain?: { week: number | null; life: number | null } | null;
};
type ProductFact = {
    product_id: number; product: string; mode: string; money_at_risk: number;
    urgency: { level: number; label: string; batches: string; reasons: string[] } | null;
    next_work: string[]; price: string[]; price_watch: string | null; alarms: string[];
    cities: CityFact[]; creatives: CreativeFact[]; batches: { name: string; verdict: string; reading: string; proposal: string | null }[];
    /** .126: lo que dejó el producto entero en 3 y en 7 días, y lo gastado. */
    gain?: { d3: number; d7: number; spend3: number; spend7: number } | null;
};
type AiProduct = { producto: string; diagnostico: string; ciudades: { ciudad: string; lectura: string }[]; decisiones_creativas: string[]; mensaje_editor: string; aprendizaje: string };
type Analysis = {
    id: number; date: string; version: number; status: "ok" | "example" | "no_ai" | "error"; created_at: string; requested_by: string | null;
    model: string | null; error: string | null; warnings: string[]; urgent: UrgentItem[]; marks: Record<string, Mark>;
    facts: ProductFact[]; text: { resumen: string; productos: AiProduct[] } | null;
    versions: { version: number; created_at: string; auto: boolean }[];
    /** .71: por creativo, el encargo que ya tiene el equipo (se le mandó solo al editor líder). */
    sent: Record<string, Sent>;
    /** .78: por producto, su turno: el creativo que va primero y sus encargos en camino o en la banca. */
    turns?: Record<string, Turn>;
    /** .82: días seguidos con todas las misiones resueltas, hasta el día anterior a este análisis. */
    streak?: { before: number };
};
type Sent = { code: string | null; status: string; status_label: string; editor: string | null };
type Turn = { pick: number; open: string[]; full: boolean };
type Data = {
    analysis: Analysis | null; dates: { date: string; versions: number }[]; runs_left: number; queue_pending?: number; new_product?: NewProductView | null; upload_on?: boolean; budget_on?: boolean;
    /** diseno-5 (la versión del botón Aprobar, .238): alguna conexión tiene el permiso para cambiar Meta (si no viene, se cuenta que sí). */
    can_write?: boolean;
};

/** Los grupos, en el orden en que se hacen, con su porqué. */

/** Las etapas del día, en el orden en que se hacen, con su porqué, qué se logró y su celebración. */
const GROUPS: { key: Exclude<Group, "aviso">; name: string; hint: string; color: (t: Tokens) => string; did: (n: number) => string;
    cheer: (items: UrgentItem[], marks: Record<string, Mark>) => string }[] = [
    { key: "frenar", name: "Frenar pérdidas", hint: "primero esto: hoy te cuesta plata", color: (t) => t.red,
        did: (n) => `frenaste ${plural(n, "pérdida", "pérdidas")}`,
        cheer: (items, m) => {
            const cut = items.filter((i) => m[i.key]?.status === "done").reduce((sum, i) => sum + (i.money?.cut ?? 0), 0);
            return `Etapa completa: frenaste ${plural(items.length, "pérdida", "pérdidas")}.${cut > 0 ? ` Bajaste ${fmt.money(cut)} por día en lo que pierde.` : ""}`;
        } },
    { key: "arreglar", name: "Arreglar", hint: "va mal pero tiene arreglo", color: (t) => t.amber,
        did: (n) => `arreglaste ${plural(n, "cosa", "cosas")}`,
        cheer: (items) => `Etapa completa: arreglaste ${plural(items.length, "cosa", "cosas")}.` },
    { key: "crecer", name: "Crecer", hint: "al final, con lo de arriba resuelto", color: (t) => t.green,
        did: (n) => `subiste ${plural(n, "ganador", "ganadores")}`,
        cheer: (items, m) => {
            const add = items.filter((i) => m[i.key]?.status === "done").reduce((sum, i) => sum + (i.money?.add ?? 0), 0);
            return `Etapa completa: subiste ${plural(items.length, "ganador", "ganadores")}.${add > 0 ? ` Le das ${fmt.money(add)} más por día a lo que gana.` : ""}`;
        } },
];
/** "Frenaste 3 pérdidas, arreglaste 2 cosas y subiste 3 ganadores." (y en cuántas no estuvo de acuerdo) */
const daySummary = (tasks: UrgentItem[], marks: Record<string, Mark>) => {
    const parts = GROUPS.map((g) => ({ g, n: tasks.filter((i) => groupOf(i) === g.key).length })).filter((x) => x.n > 0).map((x) => x.g.did(x.n));
    const no = tasks.filter((i) => marks[i.key]?.status === "disagree").length;
    const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}` : parts[0] ?? "";
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}.${no ? ` En ${plural(no, "misión", "misiones")} no estuviste de acuerdo: quedó tu nota.` : ""}`;
};
/** El grupo de cada cosa para los análisis de antes de la .82 (el mismo de UrgentList::GROUP). */
const KIND_GROUP: Record<string, Group> = {
    drop: "frenar", pause_city: "frenar", not_sold: "frenar", stop_creatives: "frenar", decrease: "frenar",
    intervene: "arreglar", last_test: "arreglar", tracking: "arreglar", hold_prune: "arreglar", few_batches: "arreglar",
    late_urgent: "arreglar", late_batch: "arreglar", launch_ready: "arreglar",
    scale: "crecer", launch_test: "crecer", stock_out: "aviso", alarm: "aviso", price: "aviso", cooldown: "aviso", lesson: "aviso",
};
/** .132: el historial de cambios, ya filtrado en ese tipo de cambio y esa ciudad. */
const historyLink = (l: NonNullable<UrgentItem["last"]>) => {
    const q = new URLSearchParams({ kind: l.kind, product_id: String(l.product_id) });
    if (l.city) q.set("city", l.city);
    return `/meta-ads/cambios?${q}`;
};
/** .126: "dejó unos $1.050,00" o "perdió unos $50,00" (ganancia estimada: compras de Meta × tu BE − gasto). */
const leftText = (gain: number) => `${gain >= 0 ? "dejó" : "perdió"} unos ${fmt.money(Math.abs(gain))}`;
/** "B0110, B0111 y B0112". */
const andList = (xs: string[]) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
const groupOf = (i: UrgentItem): Group => i.group ?? KIND_GROUP[i.kind] ?? "aviso";
const titleOf = (i: UrgentItem) => i.title ?? i.label;
/** Dónde. Las de la .82 ya traen el producto y la ciudad en la frase; las de antes, no. */
const whereOf = (i: UrgentItem) => i.where ?? (i.title ? null : `${i.product}${i.city ? ` · ${i.city}` : ""}`);
/** Las de antes de la .82 no traen ni pasos ni porqué: se muestra lo que decía la regla. */
const oldRule = (i: UrgentItem) => !i.steps?.length && !i.why && !i.detail?.length ? i.text : null;
const toneColor = (tone: Tone, t: Tokens) => ({ error: t.red, warning: t.amber, success: t.green, info: t.ink, default: t.gray }[tone]);

/** .84: cada cuánto y cuántas veces se revisa si ya está el análisis nuevo (10 s × 18 = 3 minutos). */
const WAIT_MS = 10000;
const WAIT_TRIES = 18;

/** Hoy en Caracas ("AAAA-MM-DD"), para saber si el análisis que se ve es el de hoy. */
const todayYmd = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Caracas" });
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const hour = (iso: string) => new Date(iso).toLocaleTimeString("es-VE", { timeZone: "America/Caracas", hour: "2-digit", minute: "2-digit", hour12: false });


/** Hecho o "no estoy de acuerdo": las dos resuelven la misión (la segunda, porque decidiste no hacerla). */
const isResolved = (m?: Mark) => m?.status === "done" || m?.status === "disagree";

/** "No estoy de acuerdo" con una nota: resuelve la misión y sirve para ajustar tus reglas. Se monta al abrirse. */
const DisagreeDialog: React.FC<{ item: UrgentItem; mark?: Mark; onClose: () => void; onMark: (status: Mark["status"] | null, note?: string) => void }> = ({ item, mark, onClose, onMark }) => {
    const t = useTokens();
    const [note, setNote] = useState(mark?.status === "disagree" ? mark.note ?? "" : "");
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" PaperProps={{ sx: geist }}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>No estoy de acuerdo</DialogTitle>
            <DialogContent>
                <Typography sx={{ fontSize: 14, mb: 1.5 }}>{whereOf(item) && <>{whereOf(item)}: </>}{titleOf(item)}</Typography>
                <TextField label="¿Qué harías tú y por qué?" value={note} onChange={(e) => setNote(e.target.value)} multiline minRows={3} fullWidth autoFocus
                    inputProps={{ maxLength: 500 }} helperText="La misión queda resuelta y tu nota sirve para ajustar tus reglas." />
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                {mark?.status === "disagree" && <Button sx={{ color: t.muted, mr: "auto" }} onClick={() => { onMark(null); onClose(); }}>Quitar mi nota</Button>}
                <Button sx={{ color: t.ink }} onClick={onClose}>Cancelar</Button>
                <Button variant="contained" disableElevation sx={inkSx(t)} onClick={() => { onMark("disagree", note); onClose(); }}>Guardar nota</Button>
            </DialogActions>
        </Dialog>
    );
};

/** .83: un texto con los nombres exactos entre « » (campaña, anuncios, batch): cada nombre se ve como una etiqueta. */
const Rich: React.FC<{ text: string }> = ({ text }) => {
    const t = useTokens();
    return <>{text.split(/«([^»]+)»/).map((part, i) => i % 2 === 1
        ? <Box key={i} component="span" sx={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: "0.88em", bgcolor: t.soft, border: `1px solid ${t.line}`,
            borderRadius: "5px", px: 0.75, py: "1px", overflowWrap: "anywhere" }}>{part}</Box>
        : <React.Fragment key={i}>{part}</React.Fragment>)}</>;
};

/** .83: cómo, paso a paso, en Ads Manager. */
const Steps: React.FC<{ steps: string[]; size?: number }> = ({ steps, size = 15 }) => {
    const t = useTokens();
    return (
        <Box component="ol" aria-label="Pasos en Ads Manager" sx={{ listStyle: "none", p: 0, m: 0, mt: 1.25 }}>
            {steps.map((s, i) => (
                <Box component="li" key={i} sx={{ display: "flex", gap: 1.25, alignItems: "flex-start", py: 0.5 }}>
                    <Box aria-hidden sx={{ flex: "none", width: 22, height: 22, borderRadius: "50%", bgcolor: t.soft, color: t.muted, fontSize: 12, fontWeight: 600,
                        display: "flex", alignItems: "center", justifyContent: "center", mt: "1px" }}>{i + 1}</Box>
                    <Typography sx={{ fontSize: size, lineHeight: 1.45, overflowWrap: "anywhere" }}><Rich text={s} /></Typography>
                </Box>
            ))}
        </Box>
    );
};

/** .124: los parámetros de URL de los anuncios nuevos: el texto a la vista (por si el navegador no deja copiar) y el botón. */
const CopyParams: React.FC<{ copy: { label: string; text: string } }> = ({ copy }) => {
    const t = useTokens();
    const [done, setDone] = useState(false);
    const onCopy = () => (navigator.clipboard ? navigator.clipboard.writeText(copy.text) : Promise.reject(new Error("sin portapapeles")))
        .then(() => { setDone(true); window.setTimeout(() => setDone(false), 2500); })
        .catch(() => toast.info("El navegador no dejó copiarlo solo: selecciona el texto y cópialo."));
    return (
        <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap", bgcolor: t.soft, borderRadius: "8px", p: "8px 10px", mt: 1 }}>
            <Typography component="code" sx={{ flex: "1 1 220px", minWidth: 0, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 12.5, lineHeight: 1.5, color: t.ink,
                overflowWrap: "anywhere", userSelect: "all" }}>{copy.text}</Typography>
            <Button variant="outlined" startIcon={done ? <CheckRounded /> : <ContentCopyRounded />} onClick={onCopy}
                sx={{ flex: "none", color: t.ink, borderColor: t.line, borderRadius: "10px", bgcolor: t.card, ...tapSx, "&:hover": { borderColor: t.faint, bgcolor: t.card } }}>
                <span aria-live="polite">{done ? "Copiado" : copy.label}</span>
            </Button>
        </Box>
    );
};

/** El porqué de una misión, plegado: los números en palabras y la regla. */
const WhyBox: React.FC<{ item: UrgentItem; children?: React.ReactNode }> = ({ item, children }) => {
    const t = useTokens();
    return (
        <Box sx={{ bgcolor: t.soft, borderRadius: "8px", p: "10px 12px", mt: 1, lineHeight: 1.55 }}>
            {/* .156: un poco de aire entre cada razón (los números, la regla, las otras ciudades) */}
            {(item.detail?.length ? item.detail : [item.text]).map((d, i) => <Typography key={i} sx={{ fontSize: 13, color: t.ink, overflowWrap: "anywhere", mt: i ? 0.75 : 0 }}><Rich text={d} /></Typography>)}
            {children}
        </Box>
    );
};

/** Lo grave con lo que pasó un batch que se va a lanzar: la última vez que se puede ver antes de Meta. */
const Grave: React.FC<{ grave: UrgentItem["grave"]; onReload?: () => void }> = ({ grave, onReload }) => {
    const t = useTokens();
    const [open, setOpen] = useState<number | null>(null);
    if (!grave?.length) return null;
    return (
        <Box sx={{ mt: 1.25, p: "8px 12px", borderRadius: "8px", bgcolor: t.soft, borderLeft: `3px solid ${t.red}` }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Pasó con algo grave</Typography>
            {grave.map((g) => (
                <Box key={g.id}>
                    {g.lines.map((line) => <Typography key={line} sx={{ fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere" }}>{line}</Typography>)}
                    <TextAction onClick={() => setOpen(g.id)} aria-haspopup="dialog" sx={{ fontSize: 14 }}>Verlo</TextAction>
                </Box>
            ))}
            {open !== null && <OwnerReviewDialog open batchId={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); onReload?.(); }} />}
        </Box>
    );
};

/** .132: lo que pasó la última vez que se hizo lo mismo ahí, con su color (verde se cumplió, rojo no) y el enlace al historial. */
const LastTime: React.FC<{ last: NonNullable<UrgentItem["last"]> }> = ({ last }) => {
    const t = useTokens();
    return (
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start", mt: 1.25, p: "8px 10px", borderRadius: "8px", border: `1px solid ${t.line}` }}>
            <Box sx={{ mt: "5px", display: "flex" }}><Dot color={last.result === "met" ? t.green : t.red} size={8} /></Box>
            <Typography component="div" sx={{ fontSize: 13, color: t.ink, overflowWrap: "anywhere", lineHeight: 1.5 }}>
                {last.warn && <Box component="span" sx={{ display: "block", fontWeight: 600, color: t.red }}>{last.warn}</Box>}
                {last.text}{" "}
                <Link component={RouterLink} to={historyLink(last)} sx={{ color: t.muted, textUnderlineOffset: 3, whiteSpace: "nowrap" }}>Ver el historial</Link>
            </Typography>
        </Box>
    );
};

/** Una misión de la lista: la casilla (se puede hacer en cualquier orden), qué y dónde; los pasos y el porqué, plegados. */
const TaskRow: React.FC<{ item: UrgentItem; mark?: Mark; onMark: (status: Mark["status"] | null, note?: string) => void; onReload?: () => void }> = ({ item, mark, onMark, onReload }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const [dialog, setDialog] = useState(false);
    const done = mark?.status === "done";
    const disagree = mark?.status === "disagree";
    const auto = useAutoUploaded(item.key); // .155: ya lo subió el sistema: los pasos a mano sobran
    const box = { width: 22, height: 22, borderRadius: "6px", display: "flex", alignItems: "center", justifyContent: "center" } as const;
    return (
        <Box sx={{ ...cardSx(t), display: "flex", gap: 1.5, alignItems: "flex-start", p: "12px 14px", mb: 0.75 }}>
            <Checkbox checked={done} indeterminate={disagree} onChange={(e) => onMark(e.target.checked ? "done" : null)} disabled={item.no_done} disableRipple sx={{ p: 0, mt: "1px" }}
                inputProps={{ "aria-label": `Hecho: ${whereOf(item) ? `${whereOf(item)}, ` : ""}${titleOf(item)}` }}
                icon={<Box sx={{ ...box, border: `1.5px solid ${t.faint}` }} />}
                checkedIcon={<Box sx={{ ...box, bgcolor: t.ink, color: t.onInk }}><CheckRounded sx={{ fontSize: 16 }} /></Box>}
                indeterminateIcon={<Box sx={{ ...box, bgcolor: t.soft, border: `1.5px solid ${t.faint}`, color: t.muted }}><RemoveRounded sx={{ fontSize: 16 }} /></Box>} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: 15, fontWeight: done || disagree ? 400 : 500, lineHeight: 1.4, overflowWrap: "anywhere",
                    color: done || disagree ? t.faint : t.ink, textDecoration: done ? "line-through" : "none" }}>
                    {titleOf(item)}
                </Typography>
                {disagree ? (
                    <Typography component="div" sx={{ fontSize: 13, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>
                        No estás de acuerdo{mark?.note ? `: ${mark.note}` : ""} · <TextAction onClick={() => setDialog(true)} sx={{ color: t.muted }}>Cambiar tu nota</TextAction>
                    </Typography>
                ) : !done ? (
                    <Typography component="div" sx={{ fontSize: 13, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>
                        {[whereOf(item), item.why].filter(Boolean).join(" · ")}{(whereOf(item) || item.why) && " · "}
                        <TextAction onClick={() => setOpen((o) => !o)} aria-expanded={open} sx={{ color: t.muted }}>
                            {open ? "Ocultar" : item.steps?.length ? "Cómo y por qué" : "¿Por qué?"}
                        </TextAction>
                    </Typography>
                ) : (whereOf(item) || item.batches?.length) && (
                    <Typography sx={{ fontSize: 13, color: t.faint, mt: 0.25, overflowWrap: "anywhere" }}>
                        {whereOf(item)}
                        {/* .102: el sistema lo pasa solo a En test cuando lo ve en Meta (lo lee cada 30 minutos) */}
                        {item.batches?.length ? `${whereOf(item) ? " · " : ""}${andList(item.batches)} ${item.batches.length === 1 ? "pasa" : "pasan"} a En test en cuanto Meta lo muestre (hasta 30 minutos)` : null}
                    </Typography>
                )}
                {!disagree && !done && <Grave grave={item.grave} onReload={onReload} />}
                {!disagree && <AutoUpload itemKey={item.key} targets={item.upload} done={done} />}
                {!disagree && <ApproveBudget itemKey={item.key} budget={item.budget} done={done} />}
                {!disagree && <ApproveOff itemKey={item.key} turnOff={item.turn_off} done={done} />}
                {!disagree && <ApproveCreate itemKey={item.key} revive={item.revive_ad} duplicate={item.duplicate} done={done} />}
                {!disagree && <ApproveNewCampaigns itemKey={item.key} newCampaigns={item.new_campaigns} done={done} />}
                <Collapse in={open && !done && !disagree} unmountOnExit>
                    {!auto && item.steps?.length ? <Steps steps={item.steps} size={14} /> : null}
                    {!auto && item.copy ? <CopyParams copy={item.copy} /> : null}
                    {!auto && item.batches?.length ? <BatchVideos codes={item.batches} onSentBack={onReload} /> : null}
                    {item.last ? <LastTime last={item.last} /> : null}
                    <WhyBox item={item}>
                        {!item.no_disagree && <TextAction onClick={() => setDialog(true)} sx={{ mt: 1, fontSize: 13, color: t.muted }}>No estoy de acuerdo</TextAction>}
                    </WhyBox>
                </Collapse>
            </Box>
            {dialog && <DisagreeDialog item={item} mark={mark} onClose={() => setDialog(false)} onMark={onMark} />}
        </Box>
    );
};

/**
 * La misión de ahora, en grande: una sola cosa, con "Hecho" y "No estoy de acuerdo". La siguiente entra sola. diseno-5 (la
 * versión del botón Aprobar, .238): si tiene un «Aprobar…» que el sistema puede hacer, esos son los únicos botones de tinta y "Hecho"
 * pasa a ser el texto «Ya lo hice a mano en Meta» (marca la misión igual).
 */
const MissionCard: React.FC<{ item: UrgentItem; mark?: Mark; n: number; total: number; onMark: (status: Mark["status"] | null, note?: string) => void; onReload?: () => void }> = ({ item, mark, n, total, onMark, onReload }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const [dialog, setDialog] = useState(false);
    const g = GROUPS.find((x) => x.key === groupOf(item)) ?? GROUPS[0];
    const auto = useAutoUploaded(item.key); // .155: ya lo subió el sistema: los pasos a mano sobran
    const approvable = useApprovable(item); // diseno-5: hay un «Aprobar…» que el sistema puede hacer (o lo está haciendo)
    return (
        <Box component="section" aria-label="Misión de ahora" sx={{ ...cardSx(t), p: "16px 18px", mt: 2, borderColor: t.ink, ...appear }}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Dot color={g.color(t)} size={9} />
                <Typography sx={{ fontSize: 13, color: t.muted }}>Misión {n} de {total} · {g.name}</Typography>
            </Stack>
            {whereOf(item) && <Typography sx={{ fontSize: 14, fontWeight: 500, color: t.muted, mt: 1.25 }}>{whereOf(item)}</Typography>}
            <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3, mt: whereOf(item) ? 0.25 : 1, overflowWrap: "anywhere" }}>{titleOf(item)}</Typography>
            <Grave grave={item.grave} onReload={onReload} />
            <AutoUpload itemKey={item.key} targets={item.upload} />
            <ApproveBudget itemKey={item.key} budget={item.budget} />
            <ApproveOff itemKey={item.key} turnOff={item.turn_off} />
            <ApproveCreate itemKey={item.key} revive={item.revive_ad} duplicate={item.duplicate} />
            <ApproveNewCampaigns itemKey={item.key} newCampaigns={item.new_campaigns} />
            {!auto && item.steps?.length ? <Steps steps={item.steps} /> : null}
            {!auto && item.copy ? <CopyParams copy={item.copy} /> : null}
            {!auto && item.batches?.length ? <BatchVideos codes={item.batches} onSentBack={onReload} /> : null}
            {item.last ? <LastTime last={item.last} /> : null}
            {oldRule(item) && <Typography sx={{ fontSize: 14, mt: 1, overflowWrap: "anywhere" }}>{oldRule(item)}</Typography>}
            {!oldRule(item) && <>
                <Typography component="div" sx={{ fontSize: 13, color: t.muted, mt: 1.25, overflowWrap: "anywhere" }}>
                    {item.why && <>{item.why} · </>}
                    <TextAction onClick={() => setOpen((o) => !o)} aria-expanded={open} sx={{ color: t.muted }}>{open ? "Ocultar" : "¿Por qué?"}</TextAction>
                </Typography>
                <Collapse in={open} unmountOnExit><WhyBox item={item} /></Collapse>
            </>}
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center" sx={{ mt: 2 }}>
                {item.no_done ? <Typography sx={{ fontSize: 13, color: t.muted }}>Se marca sola cuando la termines.</Typography>
                    : approvable
                        ? <TextAction onClick={() => onMark("done")} sx={{ color: t.muted, fontSize: 14, minHeight: { xs: 48, sm: 40 }, px: 0.5 }}>Ya lo hice a mano en Meta</TextAction>
                        : <Button variant="contained" disableElevation startIcon={<CheckRounded />} sx={{ ...inkSx(t), minHeight: 40 }} onClick={() => onMark("done")}>Hecho</Button>}
                {!item.no_disagree && <Button variant="outlined" sx={{ color: t.ink, borderColor: t.line, borderRadius: "10px", minHeight: 40, "&:hover": { borderColor: t.faint, bgcolor: "transparent" } }}
                    onClick={() => setDialog(true)}>No estoy de acuerdo</Button>}
            </Stack>
            {dialog && <DisagreeDialog item={item} mark={mark} onClose={() => setDialog(false)} onMark={onMark} />}
        </Box>
    );
};

/** El marcador: 3 números, todos de verdad (misiones, días seguidos y presupuesto movido). */
const Hud: React.FC<{ resolved: number; total: number; streak: number; cut: number; add: number }> = ({ resolved, total, streak, cut, add }) => {
    const t = useTokens();
    const tiles: { label: React.ReactNode; value: React.ReactNode; help: string }[] = [
        { label: "Misiones", value: `${resolved} de ${total}`, help: "Las que resolviste hoy: hechas o con \"No estoy de acuerdo\"." },
        { label: <><LocalFireDepartmentRounded sx={{ fontSize: 14, verticalAlign: "-2px", mr: 0.25 }} />Racha</>, value: plural(streak, "día", "días"),
            help: "Días seguidos en que resolviste todas tus misiones. Un día sin misiones no la corta." },
        { label: "Presupuesto hoy",
            help: "Presupuesto que moviste hoy, por día: lo que bajaste o pausaste (rojo) y lo que subiste (verde). Apagar creativos no cuenta: con CBO, Meta pasa esa plata a los otros anuncios.",
            value: cut || add ? <>{cut > 0 && <Box component="span" sx={{ color: t.red, display: "inline-block", whiteSpace: "nowrap", mr: 1 }}>−{fmt.money(cut)}</Box>}
                {add > 0 && <Box component="span" sx={{ color: t.green, display: "inline-block", whiteSpace: "nowrap" }}>+{fmt.money(add)}</Box>}</> : "$0" },
    ];
    return (
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, mt: 2 }}>
            {tiles.map((x, i) => (
                <Tooltip key={i} title={x.help}>
                    <Box tabIndex={0} sx={{ bgcolor: t.soft, borderRadius: "8px", p: "10px 12px", minWidth: 0, "&:focus-visible": { outline: `2px solid ${t.ink}` } }}>
                        <Typography sx={{ fontSize: 12, color: t.muted }}>{x.label}</Typography>
                        <Typography component="div" sx={{ fontSize: { xs: 15, sm: 18 }, fontWeight: 600, mt: 0.25, lineHeight: 1.3 }}>{x.value}</Typography>
                    </Box>
                </Tooltip>
            ))}
        </Box>
    );
};

/** Las 3 etapas del día, como un mapa: las terminadas con su marca, la de ahora resaltada. Todas abiertas (el dueño eligió sin candado). */
const StageTrack: React.FC<{ stats: Record<string, { n: number; d: number }>; current: Group | null }> = ({ stats, current }) => {
    const t = useTokens();
    return (
        <Stack direction="row" alignItems="flex-start" sx={{ mt: 2.5 }} role="list" aria-label="Etapas del día">
            {GROUPS.map((g, k) => {
                const { n, d } = stats[g.key];
                const done = n > 0 && d === n;
                const on = current === g.key;
                const c = g.color(t);
                const prev = k > 0 ? stats[GROUPS[k - 1].key] : null;
                return (
                    <React.Fragment key={g.key}>
                        {prev && <Box aria-hidden sx={{ flex: 1, height: 2, mt: "16px", bgcolor: prev.d === prev.n ? GROUPS[k - 1].color(t) : t.line, transition: "background-color 200ms" }} />}
                        <Stack role="listitem" alignItems="center" sx={{ width: 96, flex: "none", textAlign: "center" }}>
                            <Box sx={{ width: 34, height: 34, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 600,
                                transition: "all 200ms",
                                ...(done ? { bgcolor: c, color: t.onInk } : n === 0 ? { border: `1.5px dashed ${t.line}`, color: t.faint }
                                    : on ? { border: `2px solid ${c}`, color: c } : { border: `1.5px solid ${t.line}`, color: t.muted }) }}>
                                {done || n === 0 ? <CheckRounded sx={{ fontSize: 18 }} /> : k + 1}
                            </Box>
                            <Typography sx={{ fontSize: 13, mt: 0.5, lineHeight: 1.3, color: on ? t.ink : t.muted, fontWeight: on ? 600 : 400 }}>{g.name}</Typography>
                            <Typography sx={{ fontSize: 12, color: t.faint }}>{n === 0 ? "nada hoy" : `${d} de ${n}`}</Typography>
                        </Stack>
                    </React.Fragment>
                );
            })}
        </Stack>
    );
};

/** .78: por qué este creativo todavía no le llegó al editor líder (uno por producto a la vez, primero los ganadores). */
const notYet = (cr: CreativeFact, turn?: Turn): string | null => {
    if (!turn) return null;
    if (turn.open.length > 0) return `Este producto ya tiene su encargo en camino o listo en la banca (${turn.open.join(", ")}): va uno a la vez.`;
    if (turn.pick !== cr.id) return "Hoy va primero otro creativo de este producto (primero los ganadores).";
    return "Hoy no cupo en el día de tus editores: le llega solo al editor líder mañana, si sigue igual.";
};

/** .70: un creativo con su decisión (de tus reglas), sus números y qué hace el editor (.71: le llega solo). */
const CreativeCall: React.FC<{ cr: CreativeFact; sent?: Sent; today: boolean; turn?: Turn }> = ({ cr, sent, today, turn }) => {
    const t = useTokens();
    const call = cr.call!;
    const why = !sent && today ? notYet(cr, turn) : null;
    return (
        <Box sx={{ py: 1.25, borderTop: `1px solid ${t.line}` }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Dot color={toneColor(call.tone, t)} size={8} />
                <Typography sx={{ fontSize: 13, fontWeight: 600, letterSpacing: 0.3 }}>{call.label}</Typography>
                <Link component={RouterLink} to={`/meta-ads/creativos/${cr.id}`} sx={{ fontSize: 14, fontWeight: 500, color: t.ink, overflowWrap: "anywhere" }}>{cr.label}</Link>
                <Tooltip title={<Box>{cr.reading}{cr.proposal ? <><br />{cr.proposal}</> : null}</Box>}>
                    <Typography component="span" sx={{ fontSize: 13, color: t.muted }}>{cr.verdict}</Typography>
                </Tooltip>
            </Stack>
            <Typography sx={{ fontSize: 14, mt: 0.5 }}>{call.todo}</Typography>
            {(cr.numbers ?? []).map((n, i) => <Typography key={i} sx={{ fontSize: 12, color: t.muted }}>{n}</Typography>)}
            {call.editor && (
                <Box sx={{ mt: 0.75, p: "8px 10px", borderRadius: "8px", bgcolor: t.soft }}>
                    <Typography sx={{ fontSize: 13, whiteSpace: "pre-line" }}><b>Qué pasa con el video:</b> {call.editor}</Typography>
                    {sent ? (
                        <Typography sx={{ fontSize: 12, mt: 0.5, color: t.green, fontWeight: 600 }}>
                            Le llegó al editor líder: {sent.code ?? "encargo"} · {sent.status_label} · {sent.editor ? `lo hace ${sent.editor}` : "todavía sin editor"}
                        </Typography>
                    ) : why ? <Typography sx={{ fontSize: 12, mt: 0.5, color: t.muted }}>{why}</Typography> : null}
                </Box>
            )}
        </Box>
    );
};

/** El detalle de un producto (plegado): la IA, sus ciudades, sus creativos y su trabajo. */
const ProductDetail: React.FC<{ p: ProductFact; ai?: AiProduct; sent: Record<string, Sent>; today: boolean; turn?: Turn }> = ({ p, ai, sent, today, turn }) => {
    const t = useTokens();
    const cityText = (city: string | null) => ai?.ciudades.find((c) => city && norm(c.ciudad) === norm(city))?.lectura;
    const calls = p.creatives.length > 0 && p.creatives.every((cr) => cr.call);
    const sub = { fontSize: 13, fontWeight: 600, color: t.muted, mt: 2, mb: 0.5 } as const;
    const copy = async () => {
        try { await navigator.clipboard.writeText(ai?.mensaje_editor ?? ""); toast.success("Mensaje copiado"); } catch { toast.error("No se pudo copiar"); }
    };
    return (
        <Box sx={{ pb: 2 }}>
            {(p.urgency || p.mode !== "normal") && (
                <Typography sx={{ fontSize: 13, color: t.muted }}>
                    {p.urgency ? `${p.urgency.label} · batches a pedir: ${p.urgency.batches}` : ""}{p.mode !== "normal" ? ` · modo ${p.mode}` : ""}
                </Typography>
            )}
            {ai?.diagnostico && <Typography sx={{ fontSize: 14, mt: 1 }}>{ai.diagnostico}</Typography>}

            {p.cities.length > 0 && <>
                <Typography sx={sub}>Ciudades</Typography>
                {p.cities.map((c) => (
                    <Box key={c.campaign_meta_id} sx={{ mb: 1 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                            <Dot color={toneColor(c.action.tone, t)} size={8} />
                            <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{c.city ?? "—"}</Typography>
                            <Typography sx={{ fontSize: 13, color: t.muted }}>{c.action.label}</Typography>
                            {/* .126: lo que dejó, en dólares */}
                            {c.numbers?.gain3 != null && (
                                <Typography sx={{ fontSize: 13, color: c.numbers.gain3 < 0 ? t.red : t.muted }}>· {leftText(c.numbers.gain3)} en 3 días</Typography>
                            )}
                        </Stack>
                        <Typography sx={{ fontSize: 13, color: t.muted, pl: 2 }}>{cityText(c.city) ?? `${c.action.reading} ${c.action.proposal ?? ""}`}</Typography>
                        {c.action.data && <Typography sx={{ fontSize: 12, color: t.faint, pl: 2 }}>{c.action.data}</Typography>}
                        {[...c.notes, ...c.budget_notes].map((n, i) => <Typography key={i} sx={{ fontSize: 12, color: t.faint, pl: 2 }}>{n}</Typography>)}
                    </Box>
                ))}
            </>}

            {calls && <>
                <Typography sx={sub}>Cada creativo, del que más dejó al que menos (7 días)</Typography>
                {p.creatives.map((cr) => <CreativeCall key={cr.id} cr={cr} sent={sent[String(cr.id)]} today={today} turn={turn} />)}
            </>}
            {!calls && p.creatives.length > 0 && <>
                <Typography sx={sub}>Creativos, del que más dejó al que menos (7 días)</Typography>
                {p.creatives.map((cr) => (
                    <Typography key={cr.id} sx={{ fontSize: 13, mb: 0.5 }}>
                        <Link component={RouterLink} to={`/meta-ads/creativos/${cr.id}`} sx={{ color: t.ink, fontWeight: 500 }}>{cr.label}</Link>
                        <Box component="span" sx={{ color: t.muted }}> · {cr.verdict}{cr.week ? ` · 7 días: ${fmt.money(cr.week.spend)}, ${fmt.num(cr.week.purchases)} compras` : ""}</Box>
                    </Typography>
                ))}
                {ai && ai.decisiones_creativas.map((d, i) => <Typography key={i} sx={{ fontSize: 13 }}>• {d}</Typography>)}
            </>}

            {(p.next_work.length > 0 || p.price.length > 0) && <>
                <Typography sx={sub}>Trabajo y precio</Typography>
                {p.next_work.map((w, i) => <Typography key={i} sx={{ fontSize: 13 }}>{w}</Typography>)}
                {p.price.map((w, i) => <Typography key={`p${i}`} sx={{ fontSize: 13, color: t.muted }}>{w}</Typography>)}
            </>}
            {!calls && ai?.mensaje_editor && (
                <Box sx={{ mt: 2, p: "8px 10px", borderRadius: "8px", bgcolor: t.soft }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Mensaje al editor líder (borrador)</Typography>
                        <TextAction onClick={copy} sx={{ fontSize: 13 }}>Copiar</TextAction>
                    </Stack>
                    <Typography sx={{ fontSize: 13, whiteSpace: "pre-line", mt: 0.5 }}>{ai.mensaje_editor}</Typography>
                </Box>
            )}
            {ai?.aprendizaje && <Typography sx={{ fontSize: 13, mt: 2, color: t.muted }}>Aprendizaje: {ai.aprendizaje}</Typography>}
        </Box>
    );
};

/** El esqueleto de la pantalla mientras carga (la misma forma que el contenido). */
const PageSkeleton: React.FC = () => (
    <Box aria-busy="true" aria-label="Cargando el análisis">
        <Skeleton variant="text" width={220} height={36} />
        <Skeleton variant="rounded" height={8} sx={{ mt: 2, mb: 3 }} />
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={64} sx={{ mb: 0.75, borderRadius: "10px" }} />)}
    </Box>
);

export const MetaAnalysisPage: React.FC = () => {
    const t = useTokens();
    const { loadingSession, isValid } = useValidateSession();
    const [data, setData] = useState<Data | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [date, setDate] = useState<string>("");
    const [version, setVersion] = useState<number | "">("");
    const [running, setRunning] = useState(false);
    const [openProduct, setOpenProduct] = useState<number | null>(null);
    const [slow, setSlow] = useState(false);
    const [cheer, setCheer] = useState<string | null>(null);
    const [waiting, setWaiting] = useState(false);
    // La celebración de una etapa se va sola
    useEffect(() => {
        if (!cheer) return;
        const id = setTimeout(() => setCheer(null), 6000);
        return () => clearTimeout(id);
    }, [cheer]);

    const load = useCallback(() => {
        const q = new URLSearchParams();
        if (date) q.set("date", date);
        if (date && version !== "") q.set("version", String(version));
        setError(null);
        api<Data>(`/meta/analysis${q.toString() ? `?${q}` : ""}`).then(setData).catch((e) => setError((e as Error).message));
    }, [date, version]);
    useEffect(() => { if (isValid) load(); }, [isValid, load]);

    // .155: las subidas a Meta de este análisis; mientras alguna trabaja, se revisa cada 5 segundos
    const [uploads, setUploads] = useState<UploadRow[]>([]);
    const analysisId = data?.analysis?.id ?? null;
    const loadUploads = useCallback(() => {
        if (analysisId === null) return;
        api<{ uploads: UploadRow[] }>(`/meta/uploads?analysis_id=${analysisId}`).then((r) => setUploads(r.uploads)).catch(() => undefined);
    }, [analysisId]);
    useEffect(() => { loadUploads(); }, [loadUploads]);
    const working = uploadsOpen(uploads);
    useEffect(() => {
        if (!working) return;
        const id = setInterval(loadUploads, 5000);
        return () => clearInterval(id);
    }, [working, loadUploads]);
    // Al terminar, la misión pudo marcarse sola: se vuelve a pedir el análisis
    const wasWorking = useRef(false);
    useEffect(() => {
        if (wasWorking.current && !working) load();
        wasWorking.current = working;
    }, [working, load]);
    const uploadsCtx = useMemo(() => ({ on: !!data?.upload_on, analysisId, uploads, refresh: loadUploads }), [data?.upload_on, analysisId, uploads, loadUploads]);
    // .190: los cambios de presupuesto que el sistema hizo en Meta con este análisis (al terminar, la misión se marcó sola)
    const [actions, setActions] = useState<ActionRow[]>([]);
    const loadActions = useCallback(() => {
        if (analysisId === null) return;
        api<{ actions: ActionRow[] }>(`/meta/actions?analysis_id=${analysisId}`).then((r) => setActions(r.actions)).catch(() => undefined);
    }, [analysisId]);
    useEffect(() => { loadActions(); }, [loadActions]);
    const actionsCtx = useMemo(() => ({ on: !!data?.budget_on, write: data?.can_write !== false, analysisId, actions, refresh: () => { loadActions(); load(); } }),
        [data?.budget_on, data?.can_write, analysisId, actions, loadActions, load]);
    // Si tarda, decirlo (nunca una pantalla quieta sin explicación)
    useEffect(() => {
        if (data || error) return;
        const id = setTimeout(() => setSlow(true), 8000);
        return () => clearTimeout(id);
    }, [data, error]);

    const show = (a: Analysis) => {
        setDate(a.date);
        setVersion(a.version);
    };
    /** .84: después de que se cortó la espera, revisa cada 10 segundos (hasta 3 minutos) si ya está el análisis nuevo. */
    const waitForNew = async (before: number): Promise<Data | null> => {
        for (let k = 0; k < WAIT_TRIES; k++) {
            await new Promise((r) => setTimeout(r, WAIT_MS));
            try {
                const r = await api<Data>("/meta/analysis");
                if (r.analysis && r.analysis.id > before) return r;
            } catch { /* sigue esperando */ }
        }
        return null;
    };
    const run = async () => {
        const before = data?.analysis?.id ?? 0;
        setRunning(true);
        try {
            const r = await api<{ analysis: Analysis; runs_left: number }>("/meta/analysis/run", "POST");
            setData((d) => d ? { ...d, analysis: r.analysis, runs_left: r.runs_left } : d);
            show(r.analysis);
            toast.success("Análisis hecho de nuevo");
        } catch (e) {
            const status = (e as { status?: number }).status ?? 0;
            if (status !== 0 && status < 502) {
                toast.error((e as Error).message);
            } else {
                // Sin respuesta o el servidor cortó la espera: el análisis sigue haciéndose
                setWaiting(true);
                const r = await waitForNew(before);
                setWaiting(false);
                if (r?.analysis) {
                    setData(r);
                    show(r.analysis);
                    toast.success("Análisis hecho de nuevo");
                } else {
                    toast.info("Todavía no terminó. Recarga la página en unos minutos.");
                }
            }
        } finally { setRunning(false); }
    };
    // La casilla cambia al instante; si el servidor falla, vuelve como estaba
    const mark = async (key: string, status: Mark["status"] | null, note?: string) => {
        const a = data?.analysis;
        if (!a) return;
        const before = a.marks;
        const next = { ...before };
        if (status) next[key] = { status, note: note ?? null, by: null, at: new Date().toISOString() }; else delete next[key];
        setData((d) => d && d.analysis ? { ...d, analysis: { ...d.analysis, marks: next } } : d);
        // ¿Esta marca terminó una etapa (y no el día, que tiene su propio cierre)?
        const all = a.urgent.filter((i) => groupOf(i) !== "aviso");
        const left = (m: Record<string, Mark>, g?: Group) => all.filter((i) => (!g || groupOf(i) === g) && !isResolved(m[i.key])).length;
        const g = GROUPS.find((x) => all.some((i) => i.key === key && groupOf(i) === x.key));
        setCheer(g && left(before, g.key) > 0 && left(next, g.key) === 0 && left(next) > 0 ? g.cheer(all.filter((i) => groupOf(i) === g.key), next) : null);
        try {
            const r = await api<{ marks: Record<string, Mark> }>(`/meta/analysis/${a.id}/marks`, "PUT", { key, status, note: note ?? null });
            setData((d) => d && d.analysis ? { ...d, analysis: { ...d.analysis, marks: r.marks } } : d);
            if (key.startsWith("new_product:")) load(); // .118: la tarjeta de la misión también cambia
        } catch (e) {
            setData((d) => d && d.analysis ? { ...d, analysis: { ...d.analysis, marks: before } } : d);
            toast.error(`No se guardó: ${(e as Error).message}`);
        }
    };

    const a = data?.analysis ?? null;
    const tasks = useMemo(() => (a?.urgent ?? []).filter((i) => groupOf(i) !== "aviso"), [a]);
    const notices = useMemo(() => (a?.urgent ?? []).filter((i) => groupOf(i) === "aviso"), [a]);
    const today = a?.date === todayYmd();
    // ¿Ya hay un análisis de hoy? Si no, se ofrece hacerlo (y no "Ver el de hoy", que volvería al de ayer)
    const hasToday = (data?.dates ?? []).some((d) => d.date === todayYmd());
    const missingToday = !!a && !today && !hasToday;
    // El juego: cuántas resueltas, la misión de ahora (la primera sin resolver, en el orden de las etapas), la racha y el presupuesto movido
    const marks = a?.marks ?? {};
    const ordered = GROUPS.flatMap((g) => tasks.filter((i) => groupOf(i) === g.key));
    const resolved = ordered.filter((i) => isResolved(marks[i.key])).length;
    const current = ordered.find((i) => !isResolved(marks[i.key])) ?? null;
    const allDone = tasks.length > 0 && resolved === tasks.length;
    const streak = (a?.streak?.before ?? 0) + (allDone ? 1 : 0);
    const doneTasks = tasks.filter((i) => marks[i.key]?.status === "done");
    const cut = doneTasks.reduce((sum, i) => sum + (i.money?.cut ?? 0), 0);
    const add = doneTasks.reduce((sum, i) => sum + (i.money?.add ?? 0), 0);
    const stats = Object.fromEntries(GROUPS.map((g) => {
        const items = tasks.filter((i) => groupOf(i) === g.key);
        return [g.key, { n: items.length, d: items.filter((i) => isResolved(marks[i.key])).length }];
    })) as Record<string, { n: number; d: number }>;

    // Lo que ya tiene el equipo: los encargos de los creativos de este análisis
    const team = useMemo(() => {
        if (!a) return [];
        const product = new Map<number, string>();
        const label = new Map<number, string>();
        a.facts.forEach((p) => p.creatives.forEach((cr) => { product.set(cr.id, p.product); label.set(cr.id, cr.label); }));
        return Object.entries(a.sent ?? {}).map(([id, s]) => ({ ...s, product: product.get(Number(id)) ?? "", creative: label.get(Number(id)) ?? "" }));
    }, [a]);

    // .126: lo que dejó toda la publicidad en 3 días (la suma de los productos que se pueden calcular)
    const total = useMemo(() => {
        const withGain = (a?.facts ?? []).filter((p) => p.gain);
        return withGain.length ? { gain: withGain.reduce((sum, p) => sum + p.gain!.d3, 0), spend: withGain.reduce((sum, p) => sum + p.gain!.spend3, 0) } : null;
    }, [a]);

    const aiFor = (p: ProductFact, i: number) => a?.text?.productos.find((x) => norm(x.producto) === norm(p.product)) ?? a?.text?.productos[i];
    const summaryOf = (p: ProductFact) => {
        const mine = tasks.filter((i) => i.product_id === p.product_id && !isResolved(marks[i.key]));
        const parts = GROUPS.map((g) => ({ g, n: mine.filter((i) => groupOf(i) === g.key).length })).filter((x) => x.n > 0);
        return { color: parts[0] ? parts[0].g.color(t) : t.gray, text: parts.length ? parts.map((x) => `${x.n} para ${x.g.key}`).join(" · ") : "nada pendiente" };
    };

    const ink = inkSx(t);

    return (
        <UploadsContext.Provider value={uploadsCtx}>
        <ActionsContext.Provider value={actionsCtx}>
        <Layout>
            <Box sx={{ ...geist, color: t.ink, maxWidth: 640, mx: "auto", px: { xs: 0, sm: 1 }, pb: 6 }}>
                {loadingSession || !isValid || (!data && !error) ? (
                    <>
                        <PageSkeleton />
                        {slow && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Sigue cargando…</Typography>}
                    </>
                ) : !data ? (
                    <Box role="alert" sx={{ ...cardSx(t), p: 3, mt: 2 }}>
                        <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir el análisis</Typography></Stack>
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>Revisa tu conexión a internet y vuelve a intentar.</Typography>
                        <Button variant="contained" disableElevation sx={{ ...ink, mt: 2 }} onClick={load}>Reintentar</Button>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
                    </Box>
                ) : (
                    <>
                        {/* 1. Qué día es y qué tan frescos son los datos */}
                        <Stack direction="row" justifyContent="space-between" alignItems="baseline" flexWrap="wrap" useFlexGap spacing={1.5}>
                            <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>Tu día en Meta Ads</Typography>
                            <Typography component="div" sx={{ fontSize: 13, color: t.muted }}>
                                {a ? (today ? `Análisis de las ${hour(a.created_at)}` : `Análisis del ${dateTime(a.created_at)}`) : "Sin análisis"}
                                {" · "}
                                {!today && a && hasToday ? (
                                    <TextAction onClick={() => { setDate(""); setVersion(""); }}>Ver el de hoy</TextAction>
                                ) : (
                                    <Tooltip title={data.runs_left <= 0 ? "Ya usaste las 10 de hoy."
                                        : missingToday ? `Hace el análisis de hoy con los datos de ahora. Te quedan ${data.runs_left} hoy.`
                                        : `Lo vuelve a hacer con los datos de ahora. Te quedan ${data.runs_left} hoy.`}>
                                        <span>
                                            <TextAction onClick={run} disabled={running || data.runs_left <= 0}>
                                                {running ? <><CircularProgress size={11} sx={{ color: t.muted, mr: 0.75 }} />{waiting ? "Sigue analizando…" : "Analizando…"}</>
                                                    : missingToday ? "Analizar hoy" : "Volver a analizar"}
                                            </TextAction>
                                        </span>
                                    </Tooltip>
                                )}
                                {/* .134: cada cambio que hiciste en Meta y si se cumplió su hipótesis */}
                                {" · "}
                                <Link component={RouterLink} to="/meta-ads/cambios" sx={{ color: t.ink, textUnderlineOffset: 3 }}>Historial de cambios</Link>
                            </Typography>
                        </Stack>
                        {/* .189: lo que Meta rechazó, restringió o desactivó (no ocupa lugar si no hay nada) */}
                        <MetaAlerts />

                        {total && total.spend > 0 && (
                            <Typography sx={{ fontSize: 14, mt: 1, overflowWrap: "anywhere" }}>
                                En 3 días gastaste <b style={{ fontWeight: 600 }}>{fmt.money(total.spend)}</b> y la publicidad te{" "}
                                <Box component="b" sx={{ fontWeight: 600, color: total.gain < 0 ? t.red : t.ink }}>{leftText(total.gain)}</Box>
                                <Box component="span" sx={{ color: t.muted }}> (unos {fmt.money(Math.abs(total.gain) / 3)} por día) · estimado: compras de Meta × tu BE − gasto</Box>
                            </Typography>
                        )}
                        {missingToday && !running && (
                            <Typography role="status" sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                                Todavía no está el análisis de hoy: sale solo a las 12:30 a. m. (hora de Venezuela). Si no quieres esperar, toca "Analizar hoy". Abajo ves el de ayer.
                            </Typography>
                        )}
                        {waiting && (
                            <Typography role="status" sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                                Está tardando más de lo normal, pero sigue analizando. La pantalla se actualiza sola cuando termine.
                            </Typography>
                        )}
                        {!a ? (
                            // Vacío: qué significa y cómo avanzar
                            <Box sx={{ ...cardSx(t), p: 3, mt: 3, textAlign: "center" }}>
                                <ListAltRounded sx={{ fontSize: 36, color: t.faint }} />
                                <Typography sx={{ fontSize: 16, fontWeight: 600, mt: 1 }}>Todavía no hay análisis</Typography>
                                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Sale solo cada día a las 12:30 a. m. (hora de Venezuela), con los 3 días cerrados.</Typography>
                                <Button variant="contained" disableElevation sx={{ ...ink, mt: 2 }} onClick={run} disabled={running || data.runs_left <= 0}
                                    startIcon={running ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : undefined}>
                                    {running ? "Analizando…" : "Analizar ahora"}
                                </Button>
                            </Box>
                        ) : <>
                            {/* .118: la misión de lanzar un producto nuevo */}
                            {data.new_product && (today || missingToday) && <NewProductCard view={data.new_product} onChanged={(v) => setData((d) => d ? { ...d, new_product: v } : d)} />}
                            {/* 2. El marcador, las etapas y la misión de ahora */}
                            {tasks.length === 0 ? (
                                <Box sx={{ ...cardSx(t), p: "14px 16px", mt: 2, display: "flex", gap: 1.5, alignItems: "center" }}>
                                    <TaskAltRounded sx={{ color: t.green }} />
                                    <Box>
                                        <Typography sx={{ fontSize: 15, fontWeight: 500 }}>Nada que tocar hoy en Ads Manager</Typography>
                                        <Typography sx={{ fontSize: 13, color: t.muted }}>Tus campañas están en mantener o esperar. Tu racha sigue.</Typography>
                                    </Box>
                                </Box>
                            ) : <>
                                <Hud resolved={resolved} total={tasks.length} streak={streak} cut={cut} add={add} />
                                <StageTrack stats={stats} current={current ? groupOf(current) : null} />
                                {cheer && (
                                    <Box role="status" sx={{ mt: 2, p: "10px 14px", borderRadius: "8px", display: "flex", gap: 1, alignItems: "center",
                                        bgcolor: t.greenSoft, color: t.greenInk, ...appear }}>
                                        <CheckCircleRounded sx={{ fontSize: 20 }} /><Typography sx={{ fontSize: 14, color: "inherit" }}>{cheer}</Typography>
                                    </Box>
                                )}
                                {allDone ? (
                                    <Box role="status" sx={{ ...cardSx(t), p: 3, mt: 2, textAlign: "center", ...appear }}>
                                        <EmojiEventsRounded sx={{ fontSize: 48, color: t.green }} />
                                        <Typography sx={{ fontSize: 20, fontWeight: 600, mt: 0.5 }}>Día completo</Typography>
                                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75 }}>{daySummary(tasks, marks)}</Typography>
                                        {(cut > 0 || add > 0) && (
                                            <Typography sx={{ fontSize: 14, color: t.muted }}>
                                                Presupuesto por día: {[cut > 0 && `−${fmt.money(cut)} donde bajaste`, add > 0 && `+${fmt.money(add)} donde subiste`].filter(Boolean).join(" y ")}.
                                            </Typography>
                                        )}
                                        <Typography sx={{ fontSize: 14, color: t.muted }}>
                                            Racha: {plural(streak, "día seguido", "días seguidos")}.{today ? " Tu próxima misión sale a las 12:30 a. m." : ""}
                                        </Typography>
                                    </Box>
                                ) : current && (
                                    <MissionCard key={current.key} item={current} mark={marks[current.key]} n={resolved + 1} total={tasks.length}
                                        onMark={(st, n) => mark(current.key, st, n)} onReload={load} />
                                )}
                            </>}

                            {/* 3. Todas las misiones, por etapa: se pueden hacer en cualquier orden */}
                            {tasks.length > (current ? 1 : 0) && (
                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 3 }}>{allDone ? "Tus misiones de hoy." : "Todas tus misiones de hoy. Puedes hacerlas en el orden que quieras."}</Typography>
                            )}
                            {GROUPS.map((g) => {
                                const items = tasks.filter((i) => groupOf(i) === g.key && i.key !== current?.key);
                                return items.length === 0 ? null : (
                                    <Section key={g.key} dot={g.color(t)} name={g.name} hint={g.hint} mt={1.5}>
                                        {items.map((i) => <TaskRow key={i.key} item={i} mark={marks[i.key]} onMark={(st, n) => mark(i.key, st, n)} onReload={load} />)}
                                    </Section>
                                );
                            })}

                            {/* 4. Lo que ya tiene el equipo: no hay que hacerlo */}
                            {(team.length > 0 || (data.queue_pending ?? 0) > 0) && (
                                <Section icon={<GroupsRounded />} name="Tu equipo" hint="esto ya lo tienen los editores">
                                    <Box sx={{ ...cardSx(t), p: "10px 14px" }}>
                                        {team.map((s, i) => (
                                            <Typography key={i} sx={{ fontSize: 14, py: 0.25, overflowWrap: "anywhere" }}>
                                                <b style={{ fontWeight: 600 }}>{s.code ?? "Encargo"}</b> {s.product}
                                                <Box component="span" sx={{ color: t.muted }}> · {s.creative} · {s.status_label}{s.editor ? ` · lo hace ${s.editor}` : " · sin editor"}</Box>
                                            </Typography>
                                        ))}
                                        {(data.queue_pending ?? 0) > 0 && (
                                            <Typography sx={{ fontSize: 14, py: 0.25 }}>
                                                {data.queue_pending === 1 ? "1 encargo espera que lo apruebes." : `${data.queue_pending} encargos esperan que los apruebes.`}
                                            </Typography>
                                        )}
                                        <Link component={RouterLink} to="/meta-ads/cola" sx={{ fontSize: 13, color: t.muted, display: "inline-block", mt: 0.5 }}>Ver en Cola y banca</Link>
                                    </Box>
                                </Section>
                            )}

                            {/* 5. Avisos: no son de Ads Manager */}
                            {notices.length > 0 && (
                                <Section icon={<NotificationsNoneRounded />} name="Avisos" hint="no son de Ads Manager">
                                    <Box sx={{ ...cardSx(t), p: "10px 14px" }}>
                                        {notices.map((i) => (
                                            <Typography key={i.key} sx={{ fontSize: 14, py: 0.25, overflowWrap: "anywhere" }}>
                                                <b style={{ fontWeight: 600 }}>{i.where ?? i.product}</b> · {i.title ?? i.text}
                                                {/* .101: los pedidos esperando stock dicen también lo gastado desde entonces; .111: la espera, qué cambió y cuándo */}
                                                {(i.kind === "stock_waiting" || i.kind === "cooldown") && i.why && <Box component="span" sx={{ color: t.muted }}> · {i.why}</Box>}
                                                {/* .132: el mismo cambio no se cumplió 3 veces seguidas: el porqué y el historial */}
                                                {i.kind === "lesson" && i.last && <Box component="span" sx={{ color: t.muted }}> · {i.why} · <Link component={RouterLink} to={historyLink(i.last)}
                                                    sx={{ color: t.muted, textUnderlineOffset: 3 }}>Ver el historial</Link></Box>}
                                            </Typography>
                                        ))}
                                    </Box>
                                </Section>
                            )}

                            {/* 6. Cada producto, plegado */}
                            {a.facts.length > 0 && (
                                <Section icon={<ListAltRounded />} name="Cada producto" hint="del que más deja al que menos; el detalle, si lo quieres ver">
                                    <Box sx={{ ...cardSx(t), px: "14px" }}>
                                        {a.facts.map((p, i) => {
                                            const s = summaryOf(p);
                                            const open = openProduct === p.product_id;
                                            return (
                                                <Box key={p.product_id} sx={{ borderTop: i ? `1px solid ${t.line}` : 0 }}>
                                                    <ButtonBase onClick={() => setOpenProduct(open ? null : p.product_id)} aria-expanded={open}
                                                        sx={{ width: "100%", py: 1.25, display: "flex", justifyContent: "space-between", gap: 1, textAlign: "left", font: "inherit",
                                                            "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                                        <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, flex: "0 1 auto" }}>
                                                            <Dot color={s.color} />
                                                            <Typography sx={{ fontSize: 14, fontWeight: 500, overflowWrap: "anywhere" }}>{p.product}</Typography>
                                                        </Stack>
                                                        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: t.muted, minWidth: 0, flex: "0 1 auto" }}>
                                                            <Typography sx={{ fontSize: 13, textAlign: "right" }}>
                                                                {/* .126: lo que dejó en 7 días (la lista viene ordenada por eso) */}
                                                                {p.gain && <Box component="span" sx={{ color: p.gain.d7 < 0 ? t.red : t.ink }}>{leftText(p.gain.d7)} en 7 días · </Box>}
                                                                {s.text}
                                                            </Typography>
                                                            <ExpandMoreRounded sx={{ fontSize: 18, transform: open ? "rotate(180deg)" : "none", transition: "transform 200ms" }} />
                                                        </Stack>
                                                    </ButtonBase>
                                                    <Collapse in={open} unmountOnExit>
                                                        <ProductDetail p={p} ai={aiFor(p, i)} sent={a.sent ?? {}} today={today} turn={a.turns?.[String(p.product_id)]} />
                                                    </Collapse>
                                                </Box>
                                            );
                                        })}
                                    </Box>
                                </Section>
                            )}

                            {/* 7. Lo de la IA y el historial, al final y en chico */}
                            <Box sx={{ mt: 4, pt: 2, borderTop: `1px solid ${t.line}` }}>
                                {a.text?.resumen && <>
                                    <Typography sx={{ fontSize: 13, fontWeight: 600, color: t.muted }}>Resumen de la IA</Typography>
                                    <Typography sx={{ fontSize: 13, color: t.muted, whiteSpace: "pre-line", mt: 0.5 }}>{a.text.resumen}</Typography>
                                </>}
                                {a.status === "example" && <Typography sx={{ fontSize: 12, color: t.faint, mt: 1 }}>En esta PC no hay IA: el texto es una plantilla; las tareas y los montos son de tus reglas.</Typography>}
                                {(a.status === "no_ai" || a.status === "error") && a.error && <Typography sx={{ fontSize: 12, color: t.faint, mt: 1 }}>{a.error}</Typography>}
                                {a.warnings.length > 0 && (
                                    <Typography sx={{ fontSize: 12, color: t.red, mt: 1 }}>
                                        La IA escribió montos que no están en los datos ({a.warnings.join(", ")}). Fíate de las tareas de arriba, no de esos montos.
                                    </Typography>
                                )}
                                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
                                    <TextField select size="small" label="Día" value={a.date} onChange={(e) => { setDate(e.target.value); setVersion(""); }} sx={{ minWidth: 150 }}>
                                        {data.dates.map((d) => <MenuItem key={d.date} value={d.date}>{d.date}</MenuItem>)}
                                    </TextField>
                                    {a.versions.length > 1 && (
                                        <TextField select size="small" label="Versión" value={a.version} onChange={(e) => { setDate(a.date); setVersion(Number(e.target.value)); }} sx={{ minWidth: 190 }}>
                                            {a.versions.map((v) => <MenuItem key={v.version} value={v.version}>{v.version} · {dateTime(v.created_at)}{v.auto ? " (automático)" : ""}</MenuItem>)}
                                        </TextField>
                                    )}
                                    <Button size="small" startIcon={<InsightsRounded />} component={RouterLink} to="/meta-ads" sx={{ color: t.ink }}>Ver métricas</Button>
                                </Stack>
                                <Typography sx={{ fontSize: 12, color: t.faint, mt: 1 }}>
                                    Hecho {dateTime(a.created_at)}{a.requested_by ? ` por ${a.requested_by}` : " (automático)"}{a.model ? ` · ${a.model}` : ""} · con los 3 días cerrados. Nada de esto cambia Meta por su cuenta: solo lo que apruebas con «Aprobar».
                                </Typography>
                            </Box>
                        </>}
                    </>
                )}
            </Box>
        </Layout>
        </ActionsContext.Provider>
        </UploadsContext.Provider>
    );
};
