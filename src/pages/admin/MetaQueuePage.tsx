// src/pages/admin/MetaQueuePage.tsx
// Etapa 5, paso 4a (2026-10-30): la cola de producción y la banca de creativos. Cada encargo es un batch con sus piezas:
// se crea (o lo proponen las reglas, en el paso 4b), el dueño lo aprueba y el sistema le da su número único B#### y a cada
// pieza su C####. "En test" y "Testeado" se ponen solos con lo que trae Meta. Nada de esto toca Meta: los nombres los
// pone el dueño, y "Copiar encargo" solo copia el texto para el editor.
// Paso 5a: los editores tienen sus pantallas (Mis encargos y Encargos del equipo); aquí el dueño ve quién tiene cada
// encargo y sus entregas, y también asigna y revisa (las entregas del editor líder, solo aquí).
// .57: "Subir a Meta" en los batches en banca (por ahora el simulacro: muestra lo que se crearía, sin tocar Meta).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    Alert, Box, Button, Chip, CircularProgress, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Menu, MenuItem, Paper,
    Stack, TextField, Tooltip, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import {
    AddRounded, ArrowDownwardRounded, ArrowUpwardRounded, CheckRounded, ContentCopyRounded, DeleteOutlineRounded, EditRounded, ExpandLessRounded,
    ExpandMoreRounded, InsightsRounded, SwapHorizRounded, OpenInNewRounded, RateReviewRounded, CloudUploadRounded,
} from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { Loading } from "../../components/ui/content/Loading";
import { DescripcionDeVista } from "../../components/ui/content/DescripcionDeVista";
import { useValidateSession } from "../../hooks/useValidateSession";
import { api, dateTime, fmt } from "../../components/meta-ads/metaAds";
import { AssignButton, DeliveriesList } from "../../components/meta-ads/editorWork";
import { ReviewDialog } from "../../components/meta-ads/reviewDialog";
import type { StoredFile } from "../../components/meta-ads/fileUpload";
import { BatchTask, EditorFields, EditorOption, PieceOrder, dueLabel, reviewContext } from "../../components/meta-ads/editorShared";
import { UploadPlanDialog } from "../../components/meta-ads/UploadPlanDialog";
import { PersonaInfo, ProductInfo, TestingBox, TestingSummary } from "../../components/meta-ads/productProfile";
import { Forecast, ForecastCard, Unfilled } from "../../components/meta-ads/editorDemand";
import { OwnerTeamCard } from "../../components/meta-ads/editorTeam";

type Status = "proposed" | "approved" | "production" | "review" | "bank" | "testing" | "tested" | "discarded";
/** .81: qué prueba la pieza, su formato, su hipótesis, por qué ese formato y, al terminar el test, si ganó. */
type Piece = { id?: number; code?: string | null; change: string | null; format: string | null; link?: string | null; file?: StoredFile | null; hook?: string | null;
    test_label?: string | null; style_label?: string | null; hypothesis?: string | null; reason?: string | null; result?: string | null;
    /** La orden de la pieza, la misma que leen el editor y el líder. */
    order?: PieceOrder | null };
const RESULT_COLOR: Record<string, "success" | "error" | "default"> = { "Ganó": "success", "Perdió": "error", "Empate": "default" };
type Verdict = { city: string | null; key: string; label: string };
type Batch = {
    id: number; code: string | null; product_id: number; product: string; status: Status; status_label: string; status_at: string | null; status_by: string | null;
    position: number | null; source: string; kind: string; angle_code: string | null; angle_name: string | null; concept: string | null; hypothesis: string | null;
    /** .63: para el editor: lo que buscamos y lo que hay que mejorar ("keep" es lo que funcionó). */
    goal?: string | null; improve?: string | null; test_idea?: string | null;
    /** .93: de qué trata el ángulo (para revisar con todo a la vista). */
    angle_about?: string | null;
    /** .64: el buyer persona de la ficha al que le habla y lo del producto que ve el editor. */
    persona_id?: number | null; persona?: PersonaInfo | null; product_info?: ProductInfo | null;
    /** .65: de qué ronda de testeo es (vacío = un encargo normal). */
    testing_round?: number | null;
    /** .66: el estilo (testimonio, video animado…), para aprender qué formato funciona. */
    style?: string | null;
    audience: string | null; reference_id: number | null; reference: string | null; city_id: number | null; city: string | null; format: string | null;
    keep: string | null; offer: string | null; deliverables: string | null; urgency: number | null; due_date: string | null; approved_at: string | null;
    approved_by: string | null; discard_reason: string | null; testing_at: string | null; tested_at: string | null;
    result: { verdicts: Verdict[]; spend: number; purchases: number; cpa: number | null } | null; learning: string | null; pieces: Piece[];
    meta_names: { adset: string | null; ads: string[] }; brief: string;
    /** .87: en qué ciudades salió en Meta y para cuáles sigue en banca (solo los que ya salieron). */
    cities?: { launched: string[]; bank_for: string[] } | null;
    /** .88: por qué hace falta y para cuándo (lo que ve el líder). */
    need?: string | null;
    /** .99: qué hay que hacer, en una frase, y si está en espera (su producto está en pausa o abandonado; en liquidación, no:
     *  desde la .188, ProductModes::stoppedIds). */
    task?: BatchTask | null; on_hold?: boolean;
    /** Fallas viejas 17/12, 7: el modo del producto en espera («En pausa» o «Abandonado», ProductModes::LABELS). */
    hold_label?: string | null;
} & EditorFields;
type ProductRow = {
    id: number; name: string; active_campaigns: number; bank: number; ready: number;
    urgency: { level: number; label: string; to_order: string; needed: string } | null;
    /** .65: en testeo, o un testeo que terminó hace poco. */
    testing?: TestingSummary | null;
};
type Data = {
    batches: Batch[]; products: ProductRow[];
    /** .88: si alcanza el equipo y lo que hace falta pero no se pudo pedir (sin ficha o sin ciudad). */
    forecast?: Forecast | null; unfilled?: Unfilled[];
    settings: { batch_pieces: number; due_days: number; bank_min: number; bank_max: number; video_editors: number; capacity: number };
    statuses: Record<Status, string>; kinds: Record<string, string>; formats: Record<string, string>; styles?: Record<string, string>;
    last_run: { at: string; created: number; replaced: number; learnings: number; status: "ok" | "example" | "no_ai" | "error" | "nothing" | "template"; model: string | null; error: string | null;
        /** .64: los productos que no recibieron encargos porque les falta la ficha. */
        missing_profile?: string[];
        /** .233: los productos sin ficha cuyo batch urgente salió con la plantilla (sin ficha, la IA no escribe). */
        template_urgent?: string[] } | null;
    editors: EditorOption[];
    landing_tests?: { product_id: number; code: string | null; landing: string | null; published_at: string | null; max_days: number }[];
};
const RUN_STATUS: Record<string, string> = { ok: "redactados por la IA", example: "con una plantilla (en esta PC no hay IA)", no_ai: "con una plantilla (la IA no está configurada)",
    error: "con una plantilla (la IA falló)",
    // .233: solo variaciones urgentes de productos sin ficha (sin ficha, la IA no escribe)
    template: "con la plantilla del sistema (sin ficha, la IA no escribe)" };
type Options = {
    angles: { code: string; name: string | null; hypothesis: string | null }[];
    creatives: { id: number; label: string; status: string | null; angle_code: string | null; batch_code: string | null }[];
    cities: { id: number; name: string }[]; price: number | null;
    /** .64: los buyer personas de su ficha y lo que le falta a la ficha. */
    personas?: { id: number; name: string }[]; profile_missing?: string[];
};
type Form = {
    product_id: number | ""; kind: string; angle_code: string; concept: string; hypothesis: string; test_idea: string; goal: string; improve: string; audience: string; persona_id: number | ""; reference_creative_id: number | "";
    learning_city_id: number | ""; format: string; style: string; keep: string; offer: string; deliverables: string; due_date: string; learning: string; pieces: Piece[];
};

const card = { borderRadius: 3, border: "1px solid", borderColor: "divider", p: 2 } as const;
const STATUS_COLOR: Record<Status, "default" | "info" | "primary" | "secondary" | "success" | "warning" | "error"> = {
    proposed: "default", approved: "info", production: "primary", review: "secondary", bank: "success", testing: "warning", tested: "success", discarded: "default",
};
const VERDICT_COLOR: Record<string, "success" | "warning" | "error" | "default"> = { proven: "success", promising: "success", intermediate: "warning", failing: "warning", loser: "error" };
/** .87: "Aragua", "Carabobo y Caracas", "Aragua, Carabobo y Caracas". */
const andList = (xs: string[]) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
const URGENCY_COLOR: Record<number, "error" | "warning" | "success" | "default"> = { 1: "error", 2: "warning", 3: "success", 4: "default", 5: "default" };
const QUEUE: Status[] = ["approved", "production", "review"];
/** Fallas viejas 17/12, 7: «En espera: producto en pausa» o «… producto abandonado», con el modo que manda el servidor
 *  (hold_label). Un servidor de antes no lo manda: entonces dice «en pausa», como antes. */
const holdText = (label?: string | null) => `En espera: producto ${label ? label.toLowerCase() : "en pausa"}`;
const MANUAL: Status[] = ["approved", "production", "review", "bank", "testing", "tested", "discarded"];

/** Lo mismo que QueueRules::canMove del servidor. */
const canMove = (from: Status, to: Status, numbered: boolean) => {
    if (from === to || (to === "proposed" && numbered)) return false;
    if (from === "proposed") return to === "discarded";
    if (from === "discarded") return to === (numbered ? "approved" : "proposed");
    return to !== "proposed";
};

const emptyForm = (pieces: number, productId: number | "" = ""): Form => ({
    product_id: productId, kind: "iteration", angle_code: "", concept: "", hypothesis: "", test_idea: "", goal: "", improve: "", audience: "", persona_id: "", reference_creative_id: "", learning_city_id: "",
    format: "video", style: "", keep: "", offer: "", deliverables: "", due_date: "", learning: "", pieces: Array.from({ length: pieces }, () => ({ change: "", format: null })),
});

const fromBatch = (b: Batch): Form => ({
    product_id: b.product_id, kind: b.kind, angle_code: b.angle_code ?? "", concept: b.concept ?? "", hypothesis: b.hypothesis ?? "",
    test_idea: b.test_idea ?? "", goal: b.goal ?? "", improve: b.improve ?? "", audience: b.audience ?? "", persona_id: b.persona_id ?? "",
    reference_creative_id: b.reference_id ?? "", learning_city_id: b.city_id ?? "", format: b.format ?? "", style: b.style ?? "", keep: b.keep ?? "", offer: b.offer ?? "",
    deliverables: b.deliverables ?? "", due_date: b.due_date ?? "", learning: b.learning ?? "", pieces: b.pieces.map((p) => ({ ...p })),
});

const BatchDialog: React.FC<{ data: Data; batch: Batch | null; open: boolean; onClose: () => void; onSaved: (b: Batch) => void }> = ({ data, batch, open, onClose, onSaved }) => {
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [form, setForm] = useState<Form>(emptyForm(data.settings.batch_pieces));
    const [options, setOptions] = useState<Options | null>(null);
    const [saving, setSaving] = useState(false);
    const closed = batch?.status === "tested" || batch?.status === "discarded";

    const [custom, setCustom] = useState(false); // un código de ángulo que todavía no está en el diccionario
    useEffect(() => { if (open) { setForm(batch ? fromBatch(batch) : emptyForm(data.settings.batch_pieces)); setCustom(false); } }, [open, batch, data.settings.batch_pieces]);
    useEffect(() => {
        if (!open || form.product_id === "") { setOptions(null); return; }
        api<Options>(`/meta/queue/options?product_id=${form.product_id}`).then((o) => {
            setOptions(o);
            setForm((f) => { setCustom(!!f.angle_code && !o.angles.some((a) => a.code === f.angle_code)); return f; });
        }).catch((e) => toast.error(e.message));
    }, [open, form.product_id, batch]);

    const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
    const setPiece = (i: number, p: Partial<Piece>) => setForm((f) => ({ ...f, pieces: f.pieces.map((x, j) => (j === i ? { ...x, ...p } : x)) }));
    const save = async () => {
        setSaving(true);
        const body = closed ? { learning: form.learning || null } : {
            ...(batch ? {} : { product_id: form.product_id }), kind: form.kind, angle_code: form.angle_code || null, concept: form.concept || null,
            hypothesis: form.hypothesis || null, test_idea: form.test_idea || null, goal: form.goal || null, improve: form.improve || null, audience: form.audience || null,
            persona_id: form.persona_id || null, reference_creative_id: form.reference_creative_id || null,
            learning_city_id: form.learning_city_id || null, format: form.format || null, style: form.style || null, keep: form.keep || null, offer: form.offer || null,
            deliverables: form.deliverables || null, due_date: form.due_date || null, ...(batch ? { learning: form.learning || null } : {}),
            pieces: form.pieces.map((p) => ({ id: p.id ?? null, change: p.change || null, format: p.format || null })),
        };
        try {
            const r = await api<{ batch: Batch }>(batch ? `/meta/queue/${batch.id}` : "/meta/queue", batch ? "PUT" : "POST", body);
            onSaved(r.batch);
            onClose();
            toast.success(batch ? "Encargo guardado" : "Encargo creado: queda para aprobar");
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    const field = (label: string, k: keyof Form, extra: Partial<React.ComponentProps<typeof TextField>> = {}) => (
        <TextField size="small" label={label} value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} fullWidth {...extra} />
    );

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" fullScreen={phone}>
            <DialogTitle>{batch ? `Encargo ${batch.code ?? "(sin aprobar)"} · ${batch.product}` : "Nuevo encargo"}</DialogTitle>
            <DialogContent>
                {closed ? (
                    <Stack spacing={1.5} sx={{ mt: 1 }}>
                        <Typography variant="body2" color="text.secondary">De un encargo {batch?.status_label.toLowerCase()} solo se cambia el aprendizaje.</Typography>
                        {field("Aprendizaje", "learning", { multiline: true, minRows: 3, inputProps: { maxLength: 2000 } })}
                    </Stack>
                ) : (
                    <Stack spacing={1.5} sx={{ mt: 1 }}>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                            <TextField select size="small" label="Producto" value={form.product_id} disabled={!!batch} fullWidth
                                onChange={(e) => setForm({ ...emptyForm(data.settings.batch_pieces, Number(e.target.value)), kind: form.kind, format: form.format })}>
                                {data.products.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                            </TextField>
                            <TextField select size="small" label="Tipo" value={form.kind} onChange={(e) => set("kind", e.target.value)} fullWidth>
                                {Object.entries(data.kinds).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                            </TextField>
                        </Stack>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                            <TextField select size="small" label="Ángulo" value={custom ? "__new" : form.angle_code}
                                onChange={(e) => { setCustom(e.target.value === "__new"); set("angle_code", e.target.value === "__new" ? "" : e.target.value); }} fullWidth disabled={!options}>
                                <MenuItem value="">Sin ángulo</MenuItem>
                                {options?.angles.map((a) => <MenuItem key={a.code} value={a.code}>{a.code}{a.name ? ` · ${a.name}` : ""}</MenuItem>)}
                                <MenuItem value="__new">Otro (código nuevo)…</MenuItem>
                            </TextField>
                            {custom && field("Código del ángulo nuevo", "angle_code", {
                                inputProps: { maxLength: 20 }, helperText: "Solo letras y números; va en el nombre de Meta.",
                                onChange: (e) => set("angle_code", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")),
                            })}
                        </Stack>
                        {field("Hipótesis (solo la ves tú)", "hypothesis", { multiline: true, minRows: 2, inputProps: { maxLength: 2000 },
                            placeholder: options?.angles.find((a) => a.code === form.angle_code)?.hypothesis ?? "Qué crees que va a pasar y por qué" })}
                        {field("Qué estamos probando (para el editor, sin números)", "test_idea", { multiline: true, minRows: 2, inputProps: { maxLength: 2000 },
                            placeholder: "Por ejemplo: probamos si abrir mostrando el problema que vive el cliente en su día a día, antes de mostrar el producto, engancha a gente que todavía no busca una solución" })}
                        {field("Lo que buscamos (para el editor)", "goal", { multiline: true, minRows: 2, inputProps: { maxLength: 2000 },
                            placeholder: "Por ejemplo: 3 versiones bien distintas, con el mismo hook, que hagan que la gente se quede hasta el final" })}
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                            {field("Concepto", "concept", { inputProps: { maxLength: 120 } })}
                            {field("Dolor o público", "audience", { inputProps: { maxLength: 255 } })}
                        </Stack>
                        {/* .64: a qué buyer persona de la ficha le habla (el editor solo ve ese) */}
                        <TextField select size="small" label="A qué buyer persona le habla" value={form.persona_id} fullWidth disabled={!options || !(options.personas ?? []).length}
                            onChange={(e) => set("persona_id", e.target.value === "" ? "" : Number(e.target.value))}
                            helperText={options && !(options.personas ?? []).length ? "Este producto todavía no tiene buyer personas en su ficha." : "El editor solo ve este buyer persona, nunca la lista completa."}>
                            <MenuItem value="">Ninguno</MenuItem>
                            {(options?.personas ?? []).map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                        </TextField>
                        {options && (options.profile_missing ?? []).length > 0 && (
                            <Alert severity="warning" action={<Button size="small" component={RouterLink} to={`/admin/integraciones?seccion=meta&tab=profile&producto=${form.product_id}`}>Abrir la ficha</Button>}>
                                A la ficha de este producto le falta: {(options.profile_missing ?? []).join(", ")}. El editor va a tener menos contexto.
                            </Alert>
                        )}
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                            <TextField select size="small" label="Creativo de referencia" value={form.reference_creative_id} fullWidth disabled={!options}
                                onChange={(e) => set("reference_creative_id", e.target.value === "" ? "" : Number(e.target.value))}>
                                <MenuItem value="">Ninguno</MenuItem>
                                {options?.creatives.map((c) => <MenuItem key={c.id} value={c.id}>{c.label}{c.status ? ` · ${c.status}` : ""}</MenuItem>)}
                            </TextField>
                            <TextField select size="small" label="Ciudad de aprendizaje" value={form.learning_city_id} fullWidth disabled={!options}
                                onChange={(e) => set("learning_city_id", e.target.value === "" ? "" : Number(e.target.value))}>
                                <MenuItem value="">Sin elegir</MenuItem>
                                {options?.cities.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                            </TextField>
                        </Stack>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                            <TextField select size="small" label="Formato" value={form.format} onChange={(e) => set("format", e.target.value)} fullWidth>
                                <MenuItem value="">Sin elegir</MenuItem>
                                {Object.entries(data.formats).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                            </TextField>
                            {/* .66: el estilo, para aprender qué formato funciona en cada producto */}
                            <TextField select size="small" label="Estilo" value={form.style} onChange={(e) => set("style", e.target.value)} fullWidth>
                                <MenuItem value="">Sin elegir</MenuItem>
                                {Object.entries(data.styles ?? {}).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                            </TextField>
                            {field("Oferta", "offer", { inputProps: { maxLength: 255 }, helperText: "El editor no ve precios ni montos: solo promociones como 2x1 o envío gratis" })}
                            {field("Plazo", "due_date", { type: "date", InputLabelProps: { shrink: true },
                                helperText: batch?.code ? undefined : `Si lo dejas vacío: ${data.settings.due_days} día(s) después de aprobar` })}
                        </Stack>
                        {field("Lo que funcionó (no lo cambies)", "keep", { multiline: true, minRows: 2, inputProps: { maxLength: 2000 }, placeholder: "Por ejemplo: el hook, engancha muy bien en los primeros segundos" })}
                        {field("Lo que hay que mejorar", "improve", { multiline: true, minRows: 2, inputProps: { maxLength: 2000 }, placeholder: "Por ejemplo: la gente se va en la parte del medio del video" })}
                        <Box>
                            <Typography variant="subtitle2" sx={{ mb: 1 }}>Ideas para cada versión (el editor decide cómo)</Typography>
                            <Stack spacing={1}>
                                {form.pieces.map((p, i) => (
                                    <Stack key={p.id ?? `n${i}`} direction="row" spacing={1} alignItems="flex-start">
                                        <Chip size="small" label={p.code ?? `${i + 1}`} sx={{ mt: 1, minWidth: 56 }} />
                                        <TextField size="small" value={p.change ?? ""} onChange={(e) => setPiece(i, { change: e.target.value })} fullWidth multiline
                                            placeholder={i === 0 ? "Por ejemplo: hook 1, con la pregunta del dolor" : ""} inputProps={{ maxLength: 1000, "aria-label": `Pieza ${i + 1}` }} />
                                        <Tooltip title={p.code ? "Ya tiene su número: no se quita" : "Quitar la pieza"}>
                                            <span>
                                                <IconButton size="small" disabled={!!p.code || form.pieces.length <= 1} aria-label="Quitar la pieza"
                                                    onClick={() => setForm((f) => ({ ...f, pieces: f.pieces.filter((_, j) => j !== i) }))}>
                                                    <DeleteOutlineRounded fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                    </Stack>
                                ))}
                            </Stack>
                            <Button size="small" startIcon={<AddRounded />} disabled={form.pieces.length >= 10} sx={{ mt: 1 }}
                                onClick={() => setForm((f) => ({ ...f, pieces: [...f.pieces, { change: "", format: null }] }))}>Agregar pieza</Button>
                        </Box>
                        {field("Entregables", "deliverables", { multiline: true, minRows: 2, inputProps: { maxLength: 2000 }, placeholder: "Por ejemplo: 3 videos 9:16 de 20–30 s" })}
                        {batch && field("Aprendizaje", "learning", { multiline: true, minRows: 2, inputProps: { maxLength: 2000 } })}
                    </Stack>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancelar</Button>
                <Button variant="contained" onClick={save} disabled={saving || form.product_id === ""}>{saving ? "Guardando…" : "Guardar"}</Button>
            </DialogActions>
        </Dialog>
    );
};

const BatchCard: React.FC<{
    b: Batch; data: Data; onEdit: () => void; onChanged: (b: Batch) => void; move?: { up?: () => void; down?: () => void };
}> = ({ b, data, onEdit, onChanged, move }) => {
    const [menu, setMenu] = useState<HTMLElement | null>(null);
    const [discard, setDiscard] = useState(false);
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [manualCopy, setManualCopy] = useState(false);
    const [review, setReview] = useState(false);
    const [upload, setUpload] = useState(false);
    const numbered = b.code !== null;
    const pending = b.deliveries.find((d) => d.review === "pending") ?? null;
    const targets = (numbered ? MANUAL : (["discarded", "proposed"] as Status[])).filter((s) => canMove(b.status, s, numbered))
        .filter((s) => !(b.status === "review" && pending) || s === "bank" || s === "discarded");

    const setStatus = async (status: Status, why?: string) => {
        setBusy(true);
        try {
            const r = await api<{ batch: Batch }>(`/meta/queue/${b.id}/status`, "PUT", { status, reason: why ?? null });
            onChanged(r.batch);
            toast.success(`${b.code ?? "Encargo"}: ${r.batch.status_label}`);
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    const approve = async () => {
        setBusy(true);
        try {
            const r = await api<{ batch: Batch }>(`/meta/queue/${b.id}/approve`, "POST");
            onChanged(r.batch);
            toast.success(`Aprobado: ${r.batch.code}`);
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    // Si el navegador no deja copiar solo (algunos teléfonos), se muestra el texto seleccionado para copiarlo a mano
    const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(b.brief) : Promise.reject(new Error("sin portapapeles")))
        .then(() => toast.success("Encargo copiado")).catch(() => setManualCopy(true));

    return (
        <Box sx={{ py: 1.5, borderBottom: "1px solid", borderColor: "divider", "&:last-child": { borderBottom: 0 } }}>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Chip size="small" color={numbered ? "primary" : "default"} variant={numbered ? "filled" : "outlined"} label={b.code ?? "Sin número"} sx={{ fontWeight: 700 }} />
                <Typography variant="body2" fontWeight={700}>{b.product}</Typography>
                <Chip size="small" variant="outlined" label={data.kinds[b.kind] ?? b.kind} />
                {b.angle_code && <Chip size="small" variant="outlined" label={b.angle_name ? `${b.angle_code} · ${b.angle_name}` : b.angle_code} />}
                <Chip size="small" color={STATUS_COLOR[b.status]} label={b.status_label} />
                {b.source === "rules" && <Chip size="small" variant="outlined" color="secondary" label="Propuesto por tus reglas" />}
                {b.source === "imported" && <Chip size="small" variant="outlined" label="Cargado por el líder (de antes del sistema)" />}
                {b.testing_round && <Chip size="small" color="secondary" label={`Testeo · ronda ${b.testing_round}`} />}
                {b.urgency && <Chip size="small" color={URGENCY_COLOR[b.urgency]} variant="outlined" label={`U${b.urgency}`} />}
                {numbered && QUEUE.includes(b.status) && (
                    <Chip size="small" variant="outlined" color={b.editor ? "default" : "warning"} label={b.editor ? `Editor: ${b.editor}` : "Sin editor"} />
                )}
                {b.on_hold && <Chip size="small" variant="outlined" label={holdText(b.hold_label)} />}
                {b.overdue && !b.on_hold && <Chip size="small" color="error" label={`Atrasado (era para el ${dueLabel(b.due_date)})`} />}
                {b.returned && <Chip size="small" color="warning" variant="outlined" label={`Devuelto (${b.returned.version})`} />}
                {pending && <Chip size="small" color="secondary" label={`${pending.version} por revisar`} />}
            </Stack>
            {b.task && <Typography variant="body2" sx={{ mt: 0.75, overflowWrap: "anywhere" }}><b>Qué hay que hacer:</b> {b.task.title}{b.task.detail && !b.task.hypothesis ? `. ${b.task.detail}` : ""}</Typography>}
            {/* .128: lo que leen el líder y el editor en una variación; de un encargo de las reglas no les llega lo que redactó la IA */}
            {b.task?.hypothesis && <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: "anywhere" }}><b>La hipótesis (la leen el líder y el editor):</b> {b.task.hypothesis}</Typography>}
            {b.task?.hypothesis && b.task.detail && <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: "anywhere" }}><b>Cómo hacerlo:</b> {b.task.detail}</Typography>}
            {b.test_idea && (b.source !== "rules" || b.kind !== "iteration") && <Typography variant="body2" sx={{ mt: b.task ? 0.25 : 0.75, overflowWrap: "anywhere" }}><b>Qué estamos probando:</b> {b.test_idea}</Typography>}
            {b.persona?.name && <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: "anywhere" }}><b>Le habla a:</b> {b.persona.name}</Typography>}
            {b.goal && b.source !== "rules" && <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: "anywhere" }}><b>Lo que buscamos:</b> {b.goal}</Typography>}
            {b.keep && b.source !== "rules" && <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: "anywhere" }}><b>Lo que funcionó:</b> {b.keep}</Typography>}
            {b.improve && b.source !== "rules" && <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: "anywhere" }}><b>Lo que hay que mejorar:</b> {b.improve}</Typography>}
            {b.hypothesis && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, overflowWrap: "anywhere" }}><b>Hipótesis (solo tú):</b> {b.hypothesis}</Typography>}
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.25 }}>
                {[b.reference && `Referencia: ${b.reference}`, b.city && `Ciudad: ${b.city}`, b.format && data.formats[b.format], b.style && (data.styles?.[b.style] ?? b.style), b.due_date && `Plazo: ${b.due_date}`,
                    b.status_at && `${b.status_label} ${dateTime(b.status_at)}${b.status_by ? ` por ${b.status_by}` : b.status === "testing" || b.status === "tested" ? " (solo)" : ""}`]
                    .filter(Boolean).join(" · ")}
            </Typography>
            {/* .103: el video del ganador que se itera (el mismo que ve el editor); .104: si no está, dónde buscarlo. .141: en un
                concepto nuevo, el de su referencia */}
            {b.iteration?.file?.url ? (
                <Typography variant="caption" component="div" sx={{ mt: 0.25, overflowWrap: "anywhere" }}>
                    {b.kind === "iteration" ? "Video del ganador" : "Video de la referencia"}: <a href={b.iteration.file.url} target="_blank" rel="noopener noreferrer">ver</a>
                    {b.iteration.file.download_url && <> · <a href={b.iteration.file.download_url}>bajar «{b.iteration.file.name}»</a></>}
                </Typography>
            ) : b.iteration?.video_note && (
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.25, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{b.iteration.video_note}</Typography>
            )}
            {b.need && ["approved", "production", "review"].includes(b.status) && (
                <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: "anywhere" }}><b>Por qué:</b> {b.need}</Typography>
            )}
            {b.cities && (
                <Typography variant="body2" sx={{ mt: 0.25, overflowWrap: "anywhere" }}>
                    <b>Lanzado en</b> {andList(b.cities.launched)}
                    {b.cities.bank_for.length > 0 && <> · <b>en banca para</b> {andList(b.cities.bank_for)}</>}
                </Typography>
            )}
            {b.pieces.length > 0 && (
                <Box component="ol" sx={{ m: 0, mt: 0.75, pl: 2.5 }}>
                    {b.pieces.map((p, i) => (
                        <Typography key={p.id ?? i} component="li" variant="body2" sx={{ overflowWrap: "anywhere" }}>
                            {p.code && <b>{p.code} </b>}{(p.order || p.test_label) && <b>{p.order?.title ?? `${p.test_label}${p.style_label ? ` (${p.style_label})` : ""}`}{b.source !== "rules" && p.change ? ": " : ""}</b>}
                            {(b.source !== "rules" && p.change) || (!p.order && !p.test_label && <span style={{ opacity: 0.6 }}>sin detalle</span>)}
                            {/* .90: el archivo en el sistema (ver y bajar con su nombre); los viejos, en Drive */}
                            {p.file?.url ? <> · <a href={p.file.url} target="_blank" rel="noopener noreferrer">ver</a>{p.file.download_url && <> · <a href={p.file.download_url}>bajar «{p.file.name}»</a></>}</>
                                : p.link && <> · <a href={p.link} target="_blank" rel="noopener noreferrer">video <OpenInNewRounded sx={{ fontSize: 12, verticalAlign: "middle" }} /></a></>}
                            {p.result && <> <Chip size="small" color={RESULT_COLOR[p.result] ?? "default"} label={p.result} sx={{ height: 18, ml: 0.5 }} /></>}
                            {(p.hypothesis || p.reason) && (
                                <Typography variant="caption" color="text.secondary" component="div">
                                    {[p.hypothesis && `Qué probamos: ${p.hypothesis}`, p.reason && `Por qué este formato: ${p.reason}`].filter(Boolean).join(" · ")}
                                </Typography>
                            )}
                        </Typography>
                    ))}
                </Box>
            )}
            {b.meta_names.adset && (
                <Typography variant="caption" component="div" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>
                    Nombres en Meta: <b>{b.meta_names.adset}</b>{b.meta_names.ads.length > 0 && <> · {b.meta_names.ads.join(", ")}</>}
                </Typography>
            )}
            {b.result && (
                <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                    {b.result.verdicts.map((v, i) => <Chip key={i} size="small" color={VERDICT_COLOR[v.key] ?? "default"} label={`${v.city ?? "Meta"}: ${v.label}`} />)}
                    <Typography variant="caption" color="text.secondary">
                        Gasto {fmt.money(b.result.spend)} · {fmt.num(b.result.purchases)} compras · CPA {fmt.money(b.result.cpa)}
                    </Typography>
                </Stack>
            )}
            {b.learning && <Typography variant="body2" sx={{ mt: 0.5 }}><b>Aprendizaje:</b> {b.learning}</Typography>}
            {b.discard_reason && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}><b>Descartado:</b> {b.discard_reason}</Typography>}
            <DeliveriesList deliveries={b.deliveries} />
            <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                {b.status === "proposed" && (
                    <Button size="small" variant="contained" startIcon={busy ? <CircularProgress size={14} /> : <CheckRounded />} disabled={busy} onClick={approve}>Aprobar</Button>
                )}
                {b.can.review && (
                    <Button size="small" variant="contained" color="secondary" startIcon={<RateReviewRounded />} onClick={() => setReview(true)}>Revisar entrega</Button>
                )}
                {b.can.assign && (
                    <AssignButton<Batch> editors={data.editors} current={b.editor_id} url={`/meta/queue/${b.id}/editor`} allowNone={b.status === "approved"} onDone={onChanged}
                        code={b.code} productId={b.product_id} angleCode={b.angle_code} suggestedRef={b.suggested_reference?.id ?? null} referencesUrl="/meta/references" />
                )}
                {b.status === "bank" && (
                    <Button size="small" variant="outlined" startIcon={<CloudUploadRounded />} onClick={() => setUpload(true)}>Subir a Meta</Button>
                )}
                <Button size="small" startIcon={<EditRounded />} onClick={onEdit}>{b.status === "tested" || b.status === "discarded" ? "Aprendizaje" : "Editar"}</Button>
                <Button size="small" startIcon={<ContentCopyRounded />} onClick={copy}>Copiar encargo</Button>
                {targets.length > 0 && (
                    <Button size="small" startIcon={<SwapHorizRounded />} disabled={busy} onClick={(e) => setMenu(e.currentTarget)}>Cambiar estado</Button>
                )}
                {move && (
                    <>
                        <IconButton size="small" aria-label="Subir en la cola" disabled={!move.up} onClick={move.up}><ArrowUpwardRounded fontSize="small" /></IconButton>
                        <IconButton size="small" aria-label="Bajar en la cola" disabled={!move.down} onClick={move.down}><ArrowDownwardRounded fontSize="small" /></IconButton>
                    </>
                )}
            </Stack>
            <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
                {targets.map((s) => (
                    <MenuItem key={s} onClick={() => { setMenu(null); if (s === "discarded") { setReason(""); setDiscard(true); } else setStatus(s); }}>
                        {data.statuses[s]}
                    </MenuItem>
                ))}
            </Menu>
            {upload && <UploadPlanDialog batchId={b.id} code={b.code} open={upload} onClose={() => setUpload(false)} />}
            <ReviewDialog<Batch> open={review} title={b.code ?? "el encargo"} delivery={pending} context={reviewContext(b)} url={`/meta/queue/${b.id}/review`}
                onClose={() => setReview(false)} onDone={onChanged} />
            <Dialog open={manualCopy} onClose={() => setManualCopy(false)} fullWidth maxWidth="sm">
                <DialogTitle>Copia el encargo</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>El navegador no dejó copiarlo solo: el texto ya está seleccionado, cópialo (Ctrl+C o mantener apretado).</Typography>
                    <TextField value={b.brief} fullWidth multiline minRows={6} InputProps={{ readOnly: true }} autoFocus onFocus={(e) => e.target.select()} />
                </DialogContent>
                <DialogActions><Button onClick={() => setManualCopy(false)}>Listo</Button></DialogActions>
            </Dialog>
            <Dialog open={discard} onClose={() => setDiscard(false)} fullWidth maxWidth="sm">
                <DialogTitle>Descartar {b.code ?? "el encargo"}</DialogTitle>
                <DialogContent>
                    <TextField label="¿Por qué se descarta?" value={reason} onChange={(e) => setReason(e.target.value)} fullWidth multiline minRows={2} sx={{ mt: 1 }} inputProps={{ maxLength: 255 }} />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDiscard(false)}>Cancelar</Button>
                    <Button color="error" variant="contained" disabled={!reason.trim()} onClick={() => { setDiscard(false); setStatus("discarded", reason.trim()); }}>Descartar</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export const MetaQueuePage: React.FC = () => {
    const { loadingSession, isValid } = useValidateSession();
    const [data, setData] = useState<Data | null>(null);
    const [editing, setEditing] = useState<{ batch: Batch | null } | null>(null);
    const [history, setHistory] = useState(false);

    const load = useCallback(() => { api<Data>("/meta/queue").then(setData).catch((e) => toast.error(e.message)); }, []);
    useEffect(() => { if (isValid) load(); }, [isValid, load]);

    const byStatus = useMemo(() => {
        const list = data?.batches ?? [];
        return {
            proposed: list.filter((b) => b.status === "proposed"),
            queue: list.filter((b) => QUEUE.includes(b.status)).sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || a.id - b.id),
            bank: list.filter((b) => b.status === "bank"),
            testing: list.filter((b) => b.status === "testing"),
            closed: list.filter((b) => b.status === "tested" || b.status === "discarded").sort((a, b) => (b.status_at ?? "").localeCompare(a.status_at ?? "")),
        };
    }, [data]);

    const nextRound = async (productId: number) => {
        try {
            await api(`/meta/product-profiles/${productId}/next-round`, "POST");
            toast.success("Empieza otra ronda de testeo: sus batches le llegan solos al editor líder");
            load();
        } catch (e) { toast.error((e as Error).message); }
    };
    // Después de guardar o mover uno, se vuelve a leer todo (la banca de cada producto cambia)
    const changed = () => load();
    const reorder = async (i: number, dir: -1 | 1) => {
        const ids = byStatus.queue.map((b) => b.id);
        [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
        try { await api("/meta/queue/order", "PUT", { ids }); load(); } catch (e) { toast.error((e as Error).message); }
    };

    if (loadingSession || !isValid || !data) return <Loading />;
    const section = (title: string, help: string, list: Batch[], empty: string, withMove = false) => (
        <Paper elevation={0} sx={card}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                <Typography variant="subtitle1" fontWeight="bold">{title}</Typography>
                <Typography variant="caption" color="text.secondary">{list.length}</Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary">{help}</Typography>
            {list.length === 0 ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{empty}</Typography>
                : list.map((b, i) => (
                    <BatchCard key={b.id} b={b} data={data} onEdit={() => setEditing({ batch: b })} onChanged={changed}
                        move={withMove ? { up: i > 0 ? () => reorder(i, -1) : undefined, down: i < list.length - 1 ? () => reorder(i, 1) : undefined } : undefined} />
                ))}
        </Paper>
    );
    const s = data.settings;
    const noCity = (data.unfilled ?? []).filter((u) => !u.blocked.startsWith("Falta la ficha"));
    // .233: sin ficha, el que sí recibió su batch urgente (una variación con la plantilla) y los que no recibieron nada
    const urgentOnly = (data.last_run?.missing_profile ?? []).filter((n) => (data.last_run?.template_urgent ?? []).includes(n));
    const noProfile = (data.last_run?.missing_profile ?? []).filter((n) => !urgentOnly.includes(n));

    return (
        <Layout>
            <Box sx={{ p: { xs: 1, sm: 2 }, maxWidth: 1100, mx: "auto" }}>
                <DescripcionDeVista title="Cola y banca" backPath="/meta-ads"
                    description="Los encargos de creativos de cada producto: cada mañana tus reglas piden todo lo que hace falta, con su fecha (para hoy o en 2 días), sin tope de editores; la IA los redacta, el sistema les da su número único (B#### y C####) y le llegan directo al editor líder, que los reparte y revisa. Si no estás de acuerdo con uno, descártalo. Pasan solos a En test y Testeado cuando aparecen en Meta. Nada de esto cambia Meta." />
                {/* .88: si alcanza el equipo y lo que hace falta pero no se pudo pedir (lo de la ficha ya lo dice el aviso de abajo) */}
                <ForecastCard f={data.forecast} />
                {/* .175: el horario de cada editor (el del líder lo pones tú) y cómo va cada uno hoy contra la meta */}
                <OwnerTeamCard />
                {noCity.length > 0 && (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                        <b>Hace falta y no se pudo pedir</b> (no hay una ciudad activa con stock donde probarlo): {[...new Set(noCity.map((u) => u.product))].join(", ")}.
                    </Alert>
                )}
                {(data.landing_tests ?? []).length > 0 && (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                        <b>Tests de landing en curso</b> (nunca creativo y landing a la vez):{" "}
                        {data.landing_tests!.map((t) => `${t.code} en ${data.products.find((p) => p.id === t.product_id)?.name ?? "el producto"} (${t.landing ?? "landing"}) desde el ${dateTime(t.published_at)}`).join("; ")}.
                        {" "}No cambies los anuncios que llevan a esa landing; los batches nuevos van en su propio ad set.
                    </Alert>
                )}
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between" alignItems={{ sm: "center" }} sx={{ mb: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                        {s.video_editors} {s.video_editors === 1 ? "editor" : "editores"} (con el líder): ≈{Math.max(1, Math.round(s.capacity))} batches nuevos por día si cumplen su meta. Un batch a la vez por producto; el líder puede adelantar.
                    </Typography>
                    <Stack direction="row" spacing={1}>
                        <Button size="small" startIcon={<InsightsRounded />} component={RouterLink} to="/meta-ads/analisis">Análisis del día</Button>
                        <Button size="small" startIcon={<InsightsRounded />} component={RouterLink} to="/meta-ads/lo-que-sabemos">Lo que sabemos</Button>
                        <Button size="small" variant="contained" startIcon={<AddRounded />} onClick={() => setEditing({ batch: null })}>Nuevo encargo</Button>
                    </Stack>
                </Stack>
                {data.last_run && (
                    <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1.5 }}>
                        Última propuesta de tus reglas: {dateTime(data.last_run.at)} · {data.last_run.status === "nothing" ? "no faltaba ningún encargo"
                            : `${data.last_run.created} ${data.last_run.created === 1 ? "encargo" : "encargos"} ${RUN_STATUS[data.last_run.status] ?? ""}`}
                        {/* .233: con la IA, el batch urgente de un producto sin ficha igual sale con la plantilla */}
                        {data.last_run.status === "ok" && (data.last_run.template_urgent ?? []).length > 0
                            ? ` (salvo el batch urgente de ${(data.last_run.template_urgent ?? []).join(", ")}: sin ficha, la IA no escribe y sale con la plantilla del sistema)` : ""}
                        {data.last_run.replaced > 0 ? ` · ${data.last_run.replaced} de días anteriores reemplazados` : ""}
                        {data.last_run.learnings > 0 ? ` · ${data.last_run.learnings} aprendizajes escritos` : ""}. Se propone sola cada día a las 12:30 a. m.
                    </Typography>
                )}
                {data.last_run?.status === "error" && data.last_run.error && <Alert severity="warning" sx={{ mb: 1.5 }}>{data.last_run.error}</Alert>}
                {(data.last_run?.missing_profile ?? []).length > 0 && (
                    <Alert severity="warning" sx={{ mb: 1.5 }}
                        action={<Button size="small" component={RouterLink} to="/admin/integraciones?seccion=meta&tab=profile">Llenar la ficha</Button>}>
                        {/* .233: el que sí recibió su batch urgente (una variación, con la plantilla) no sale como «No propuse encargos» */}
                        {noProfile.length > 0 && <>No propuse encargos para <b>{noProfile.join(", ")}</b>: le falta la ficha del producto. </>}
                        {urgentOnly.length > 0 && <>A <b>{urgentOnly.join(", ")}</b> le falta la ficha del producto: solo le pedí su batch urgente, como variación de un creativo que funciona y con la plantilla del sistema. </>}
                        Llénala o pásale la información a tu asistente.
                    </Alert>
                )}
                <Stack spacing={2}>
                    <Paper elevation={0} sx={card}>
                        <Typography variant="subtitle1" fontWeight="bold">La banca de cada producto</Typography>
                        <Typography variant="caption" color="text.secondary">Banca = aprobados sin testear. "Pedir" ya resta lo que hay en la banca.</Typography>
                        {data.products.filter((p) => p.active_campaigns > 0 || p.bank > 0 || p.testing).length === 0
                            ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>No hay productos con campañas activas.</Typography>
                            : data.products.filter((p) => p.active_campaigns > 0 || p.bank > 0 || p.testing).map((p) => (
                                <Box key={p.id} sx={{ py: 0.75, borderBottom: "1px solid", borderColor: "divider", "&:last-child": { borderBottom: 0 } }}>
                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                        <Typography variant="body2" fontWeight={700} sx={{ minWidth: 140 }}>{p.name}</Typography>
                                        {p.testing?.phase === "testing" && <Chip size="small" color="secondary" label="En testeo" />}
                                        {p.urgency && p.testing?.phase !== "testing" && <Chip size="small" color={URGENCY_COLOR[p.urgency.level]} variant="outlined" label={p.urgency.label} />}
                                        <Chip size="small" color={p.bank >= s.bank_min ? "success" : "default"} label={`En banca: ${p.bank}${p.ready ? ` (${p.ready} listos)` : ""}`} />
                                        {p.urgency && p.testing?.phase !== "testing" && <Typography variant="caption" color="text.secondary">Pedir: <b>{p.urgency.to_order}</b>{p.urgency.needed !== p.urgency.to_order ? ` (pedía ${p.urgency.needed})` : ""}</Typography>}
                                    </Stack>
                                    {/* .65: en qué va su testeo, o cómo terminó */}
                                    <TestingBox testing={p.testing} onNext={() => nextRound(p.id)} />
                                </Box>
                            ))}
                    </Paper>
                    {byStatus.proposed.length > 0 || byStatus.queue.length + byStatus.bank.length + byStatus.testing.length + byStatus.closed.length > 0 ? null
                        : <Alert severity="info">Todavía no hay encargos. Tus reglas los piden solas cada día a las 12:30 a. m. (hora de Venezuela) y cada vez que lanzas un batch, o crea uno con "Nuevo encargo".</Alert>}
                    {section("Para aprobar", "Al aprobar, el sistema le da su número y entra al final de la cola.", byStatus.proposed, "Nada para aprobar.")}
                    {section("En la cola", "Aprobados, en producción o en revisión, en el orden en que se hacen. Las entregas del editor líder las revisas tú.", byStatus.queue, "La cola está vacía.", true)}
                    {section("En banca", "Listos para lanzar: \"Copiar encargo\" trae el enlace de cada video. Cuando aparece en Meta un ad set con su número, pasa solo a En test.", byStatus.bank, "Nada en banca.")}
                    {section("En test", "Ya están en Meta. Cuando tus reglas les dan un veredicto en cada ciudad, pasan solos a Testeado. Si salió en una sola ciudad, sigue en banca para las demás: el análisis te dice cuándo lanzarlo ahí.", byStatus.testing, "Nada en test.")}
                    <Paper elevation={0} sx={card}>
                        <Button size="small" onClick={() => setHistory(!history)} endIcon={history ? <ExpandLessRounded /> : <ExpandMoreRounded />} sx={{ textTransform: "none", fontWeight: 700 }}>
                            Testeados y descartados ({byStatus.closed.length})
                        </Button>
                        <Collapse in={history}>
                            {byStatus.closed.length === 0 ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Todavía ninguno.</Typography>
                                : byStatus.closed.map((b) => <BatchCard key={b.id} b={b} data={data} onEdit={() => setEditing({ batch: b })} onChanged={changed} />)}
                        </Collapse>
                    </Paper>
                </Stack>
                <BatchDialog data={data} batch={editing?.batch ?? null} open={!!editing} onClose={() => setEditing(null)} onSaved={changed} />
            </Box>
        </Layout>
    );
};
