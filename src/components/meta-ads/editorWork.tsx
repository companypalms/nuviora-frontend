// src/components/meta-ads/editorWork.tsx
// Etapa 5, paso 5a (2026-10-30): lo de los editores en la cola de producción, compartido entre sus pantallas (Mis encargos y
// El equipo) y la Cola y banca del dueño: entregar, revisar (aprobar a la banca o devolver con un comentario), asignar y el
// historial de versiones (V01, V02…).
// .90: con el almacén encendido, cada pieza se sube al sistema (no más enlaces de Drive) y se ve ahí mismo.
// .91 (dueño: "se debe saber en menos de 3 segundos qué se debe hacer, cómo se debe hacer"): "Entregar" y "Revisar" como
// un juego: cuántas piezas van listas, una zona grande para cada archivo, qué pasa al entregar, y revisar pieza por pieza
// con el video en grande. Diseño nuevo (guias/DISENO-UX-UI.md).
// .93: revisar comparando (la referencia a la izquierda, lo entregado a la derecha) con lo que se busca a la vista, motivos
// rápidos y "Marcar este segundo"; y el editor se compara antes de entregar.
import React, { useEffect, useRef, useState } from "react";
import {
    Box, Button, ButtonBase, CircularProgress, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Link, MenuItem,
    Stack, TextField, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import {
    CheckCircleRounded, ContentCopyRounded, ExpandLessRounded, ExpandMoreRounded, OpenInNewRounded,
    PersonAddAlt1Rounded, UploadFileRounded,
} from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, dateTime } from "./metaAds";
import {
    AiStage, BatchTask, BofuAnswer, DELIVERY_STYLES, Delivery, Funnel, IDEA_REFS_MAX, IDEA_WHY_MIN, EditorOption, Iteration, OwnerNotes, ReferenceLibraryData, ReturnedPiece, ReferenceSource, BatchDraft, CheckGroup, PieceDraft, PieceOrder, PointAnswer, Points,
    EMPTY_LOOK, LOOK_PARTS, PointExample, PointLesson, unproven, Look, PieceLists, WatchData, lookPartDone, driveFileId, keptPoints, pointDone, referenceOption, referenceSide,
} from "./editorShared";
import { UploadReferenceDialog } from "./references";
import { ACCEPT, StoredFile, fileProblem, openWithKeys, sendFile } from "./fileUpload";
import { FileView } from "./fileView";
import { CompareMedia } from "./compare";
import { OrderView } from "./pieceOrder";
import { PieceChecklist } from "./pieceChecklist";
import { PieceLook } from "./pieceLook";
import { OriginalBox, PieceSource } from "./pieceSource";
import { FunnelPicker, OwnBofu } from "./pieceFunnel";
import { CareBox, LessonGate } from "./pointExamples";
import { ReturnedPieceView } from "./pieceFailures";
import { OwnerPieceNotes } from "./ownerReview";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { Guide } from "../guide/Guide";
import { WatchBox } from "./pieceWatch";
import { DialogHelp } from "../help/HelpChat";

type DeliverPiece = { id?: number; code?: string | null; change: string | null; format: string | null; link?: string | null; file?: StoredFile | null; hook?: string | null; style?: string | null;
    source?: ReferenceSource | null; reference_id?: number | null; order?: PieceOrder | null; draft?: PieceDraft | null; checklist?: PieceLists | null; hook_reference_id?: number | null; asks_hook?: boolean;
    idea_why?: string | null; idea_reference_ids?: number[]; funnel?: Funnel | null; bofu?: BofuAnswer | null; funnel_fixed?: boolean };

const linkProblem = (url: string) => (url.includes("/folders/")
    ? "Es una carpeta: pega el enlace de este video."
    : "Pega el enlace de Drive del archivo (clic derecho › Compartir › Copiar enlace).");

/** Copiar el encargo; si el navegador no deja (algunos teléfonos), el texto seleccionado para copiarlo a mano. */
export const CopyBrief: React.FC<{ text: string; label?: string; asLink?: boolean }> = ({ text, label = "Copiar encargo", asLink = false }) => {
    const [manual, setManual] = useState(false);
    const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error("sin portapapeles")))
        .then(() => toast.success("Encargo copiado")).catch(() => setManual(true));
    return (
        <>
            {asLink ? <TextAction onClick={copy}>{label}</TextAction> : <Button size="small" startIcon={<ContentCopyRounded />} onClick={copy}>{label}</Button>}
            <Dialog open={manual} onClose={() => setManual(false)} fullWidth maxWidth="sm">
                <DialogTitle>Copia el encargo</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>El navegador no dejó copiarlo solo: el texto ya está seleccionado, cópialo (Ctrl+C o mantener apretado).</Typography>
                    <TextField value={text} fullWidth multiline minRows={6} InputProps={{ readOnly: true }} autoFocus onFocus={(e) => e.target.select()} />
                </DialogContent>
                <DialogActions><Button onClick={() => setManual(false)}>Listo</Button></DialogActions>
            </Dialog>
        </>
    );
};

/**
 * Asignar o cambiar el editor. Sin asignar solo se puede dejar lo que todavía no se empezó. `.91`: "primary" = el botón
 * principal de la misión ("Asignar"); "asLink" = un enlace chico ("Cambiar editor"). `.94` (dueño: "el sistema sugiere,
 * él confirma"): una ventana con lo que tiene cada editor ("2 encargos, 1 atrasado"), el más libre marcado como
 * "Sugerido", y la referencia de la que conviene partir (opcional; el editor la ve y ya viene elegida al entregar).
 */
export const AssignButton = <B,>({ editors, current, url, allowNone, onDone, primary = false, asLink = false, code, productId, angleCode, suggestedRef, task, referencesUrl = "/editor/references", madeBy = null }: {
    editors: EditorOption[]; current: number | null; url: string; allowNone: boolean; onDone: (b: B) => void; primary?: boolean; asLink?: boolean;
    /** .94: el encargo (para el título y para ofrecer primero las referencias de su producto y ángulo). */
    code?: string | null; productId?: number; angleCode?: string | null; suggestedRef?: number | null; referencesUrl?: string;
    /** .99: qué hay que hacer (para saber a quién dárselo). */
    task?: BatchTask | null;
    /** .148: lo devolvió el dueño: quien lo había hecho viene elegido (para que lo corrija el mismo, si el líder quiere). */
    madeBy?: number | null;
}) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [pick, setPick] = useState<number | null>(null);
    const [ref, setRef] = useState<number | "">("");
    const [lib, setLib] = useState<ReferenceLibraryData | null>(null);
    const suggested = editors.find((e) => e.suggested)?.id ?? null;

    const start = () => {
        setPick(current ?? (madeBy !== null && editors.some((e) => e.id === madeBy) ? madeBy : null) ?? suggested ?? editors[0]?.id ?? null);
        setRef(suggestedRef ?? "");
        setOpen(true);
        api<ReferenceLibraryData>(`${referencesUrl}${productId ? `?product_id=${productId}` : ""}`).then(setLib).catch(() => setLib(null));
    };
    const rank = (r: ReferenceLibraryData["references"][number]) => (r.product_id && r.product_id === productId ? (r.angle_code && r.angle_code === angleCode ? 0 : 1) : 2);
    const library = [...(lib?.references ?? [])].sort((a, b) => rank(a) - rank(b));
    const assign = async (editorId: number | null) => {
        setBusy(true);
        try {
            const r = await api<{ batch: B }>(url, "PUT", { editor_id: editorId, reference_id: ref === "" ? null : ref });
            onDone(r.batch);
            setOpen(false);
            toast.success(editorId ? `Asignado a ${editors.find((e) => e.id === editorId)?.name ?? "el editor"}` : "Quedó sin asignar");
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    const load = (e: EditorOption) => (e.open === undefined ? null
        : e.open === 0 ? "Libre" : `${e.open === 1 ? "1 encargo" : `${e.open} encargos`}${e.late ? `, ${e.late === 1 ? "1 atrasado" : `${e.late} atrasados`}` : ""}`);
    const label = current ? "Cambiar editor" : "Asignar editor";
    const chosen = editors.find((e) => e.id === pick);

    return (
        <>
            {primary ? (
                <Button variant="contained" disableElevation disabled={busy} onClick={start} aria-haspopup="dialog"
                    startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : <PersonAddAlt1Rounded />} sx={{ ...inkSx(t), ...tapSx }}>
                    {current ? "Cambiar editor" : "Asignar"}
                </Button>
            ) : asLink ? (
                <TextAction onClick={start} disabled={busy} aria-haspopup="dialog">{busy ? "Asignando…" : label}</TextAction>
            ) : (
                <Button size="small" startIcon={busy ? <CircularProgress size={14} /> : <PersonAddAlt1Rounded />} disabled={busy} onClick={start}>{label}</Button>
            )}
            <Dialog open={open} onClose={busy ? undefined : () => setOpen(false)} fullScreen={phone} fullWidth maxWidth="xs" PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
                <DialogTitle sx={{ pb: 1 }}>
                    <Typography component="span" sx={{ display: "block", fontSize: 20, fontWeight: 600 }}>{current ? "Cambiar el editor" : "Asignar"}{code ? ` ${code}` : ""}</Typography>
                    {/* .99: qué hay que hacer, para elegir a quién dárselo */}
                    {task && (
                        <Typography component="span" sx={{ display: "block", fontSize: 15, fontWeight: 500, mt: 0.5, overflowWrap: "anywhere" }}>
                            {task.title}
                            {/* .128: en una variación, la hipótesis y cómo hacerlo */}
                            {task.hypothesis && <Typography component="span" sx={{ display: "block", fontSize: 13, color: t.muted, fontWeight: 400, mt: 0.5 }}><b style={{ fontWeight: 600 }}>La hipótesis:</b> {task.hypothesis}</Typography>}
                            {task.detail && <Typography component="span" sx={{ display: "block", fontSize: 13, color: t.muted, fontWeight: 400, mt: task.hypothesis ? 0.5 : 0 }}>{task.hypothesis && <b style={{ fontWeight: 600 }}>Cómo hacerlo: </b>}{task.detail}</Typography>}
                        </Typography>
                    )}
                    <Typography component="span" sx={{ display: "block", fontSize: 13, color: t.muted, mt: task ? 1 : 0 }}>¿Quién lo hace? El sugerido es el que está más libre.</Typography>
                </DialogTitle>
                <DialogContent dividers sx={{ borderColor: t.line }}>
                    {editors.length === 0 && <Typography sx={{ fontSize: 14, color: t.muted }}>No hay editores: créalos en Usuarios con el rol "Editor de video" o "Editor líder".</Typography>}
                    <Stack spacing={0.75} role="radiogroup" aria-label="Editor">
                        {editors.map((e) => {
                            const on = pick === e.id;
                            return (
                                <ButtonBase key={e.id} role="radio" aria-checked={on} onClick={() => setPick(e.id)}
                                    sx={{ justifyContent: "flex-start", textAlign: "left", p: "10px 12px", minHeight: 52, borderRadius: "10px", border: `${on ? 2 : 1}px solid ${on ? t.ink : t.line}`,
                                        gap: 1.25, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                    <Dot color={on ? t.ink : t.gray} size={10} />
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                        <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{e.name}{e.leader ? " (líder)" : ""}{e.id === current ? " · ahora" : ""}{e.id === madeBy && e.id !== current ? " · lo hizo" : ""}</Typography>
                                        {load(e) && <Typography sx={{ fontSize: 13, color: e.late ? t.red : t.muted }}>{load(e)}</Typography>}
                                    </Box>
                                    {e.suggested && <Typography sx={{ fontSize: 12, fontWeight: 600, color: t.greenInk, bgcolor: t.greenSoft, px: 1, py: 0.25, borderRadius: "999px" }}>Sugerido</Typography>}
                                </ButtonBase>
                            );
                        })}
                    </Stack>
                    {/* .94: de qué referencia conviene partir (opcional) */}
                    <TextField select label="Referencia sugerida (opcional)" value={ref === "" ? "" : String(ref)} onChange={(e) => setRef(e.target.value === "" ? "" : Number(e.target.value))}
                        fullWidth sx={{ mt: 2 }} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}
                        helperText={lib && library.length === 0 ? "Todavía no hay referencias para este producto." : "El editor la ve en su encargo y ya viene elegida al entregar."}>
                        <MenuItem value="">Ninguna: que el editor elija</MenuItem>
                        {library.map((r) => (
                            <MenuItem key={r.id} value={String(r.id)} sx={{ whiteSpace: "normal" }}>
                                {referenceOption(r)}
                            </MenuItem>
                        ))}
                    </TextField>
                </DialogContent>
                <DialogActions sx={{ p: 2, gap: 1, flexWrap: "wrap" }}>
                    {allowNone && current && <Button onClick={() => assign(null)} disabled={busy} sx={{ color: t.muted, ...tapSx, mr: "auto" }}>Dejar sin asignar</Button>}
                    <Button onClick={() => setOpen(false)} disabled={busy} sx={{ color: t.muted, ...tapSx }}>Cancelar</Button>
                    <Button variant="contained" disableElevation disabled={busy || pick === null} onClick={() => assign(pick)} sx={{ ...inkSx(t), ...tapSx, flex: { xs: 1, sm: "none" } }}
                        startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : undefined}>
                        {chosen ? `Asignar a ${chosen.name}` : "Asignar"}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};

const REVIEW_TONE: Record<Delivery["review"], "amber" | "green" | "red"> = { pending: "amber", approved: "green", returned: "red" };

/** Las versiones entregadas, la más nueva arriba, con el archivo (o el enlace) y el hook de cada pieza y lo que dijo la revisión. */
export const DeliveriesList: React.FC<{ deliveries: Delivery[]; defaultOpen?: boolean }> = ({ deliveries, defaultOpen = false }) => {
    const t = useTokens();
    const [open, setOpen] = useState(defaultOpen);
    if (deliveries.length === 0) return null;
    return (
        <Box sx={{ mt: 0.75 }}>
            <Button size="small" onClick={() => setOpen(!open)} endIcon={open ? <ExpandLessRounded /> : <ExpandMoreRounded />} aria-expanded={open}
                sx={{ textTransform: "none", px: 0.5, color: t.ink, minHeight: 36 }}>
                Entregas ({deliveries.map((d) => d.version).join(", ")})
            </Button>
            <Collapse in={open}>
                <Stack spacing={1.25} sx={{ mt: 0.5 }}>
                    {deliveries.map((d) => (
                        <Box key={d.id} sx={{ borderLeft: `3px solid ${t[REVIEW_TONE[d.review]]}`, pl: 1.25 }}>
                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{d.version}</Typography>
                                <Dot color={t[REVIEW_TONE[d.review]]} size={8} />
                                <Typography sx={{ fontSize: 13 }}>{d.review_label}</Typography>
                                <Typography sx={{ fontSize: 12, color: t.muted }}>
                                    {[d.editor, d.delivered_at && dateTime(d.delivered_at), d.reviewed_by && `revisó ${d.reviewed_by}`].filter(Boolean).join(" · ")}
                                </Typography>
                            </Stack>
                            {(d.concept || d.angle) && (
                                <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>
                                    {[d.concept && `Concepto: ${d.concept}`, d.angle && `Ángulo: ${d.angle}`].filter(Boolean).join(" · ")}
                                </Typography>
                            )}
                            {d.pieces.map((p) => (
                                <Box key={p.piece_id} sx={{ mt: 0.5 }}>
                                    <Typography sx={{ fontSize: 13, overflowWrap: "anywhere" }}>
                                        <b>{p.code ?? "Pieza"}</b>
                                        {!p.file && p.link && (
                                            <>{" "}<Link href={p.link} target="_blank" rel="noopener noreferrer" underline="hover">abrir en Drive <OpenInNewRounded sx={{ fontSize: 12, verticalAlign: "middle" }} /></Link></>
                                        )}
                                        {p.style_label ? <> · {p.style_label}</> : p.hook ? <> · hook: {p.hook}</> : null}
                                        {(p.reference || p.source_label) && <> · salió de {p.reference ? p.reference.code : p.source_label?.toLowerCase()}</>}
                                    </Typography>
                                    {p.file && <FileView file={p.file} />}
                                </Box>
                            ))}
                            {d.notes && <Typography sx={{ fontSize: 12, color: t.muted }}>Notas: {d.notes}</Typography>}
                            {d.comment && <Typography sx={{ fontSize: 14, mt: 0.25, overflowWrap: "anywhere", whiteSpace: "pre-line" }}><b>{d.review === "returned" ? "Para cambiar" : "Comentario"}:</b> {d.comment}</Typography>}
                        </Box>
                    ))}
                </Stack>
            </Collapse>
        </Box>
    );
};

type FormPiece = { id: number; code: string | null; change: string | null; link: string; style: string; file: StoredFile | null; progress: number | null; error: string | null;
    /** .92: de dónde salió ("" = falta elegir) y la referencia. */
    source: ReferenceSource | ""; ref: number | null;
    /** De qué otra referencia salió su hook (null: del mismo video). */
    hookRef: number | null; hookOther: boolean;
    /** «Una idea distinta»: su porqué y sus otras referencias (0: falta elegirla). Y para quién es. */
    why: string; more: number[]; funnel: Funnel | "";
    /** Lo contestado de su checklist, y si su archivo es de antes de que existiera (se entrega sin ella). */
    points: Points; before: boolean;
    /** La última mirada de su video. */
    look: Look };

/** Lo que falta para entregar: de qué pieza (null: del encargo entero), cómo se dice y a dónde lleva. */
type Missing = { piece: number | null; text: string; field: string };

/**
 * Entregar: el archivo (`.90`, subido al sistema; sin almacén, el enlace de Drive) y el formato de cada pieza (`.133`: ya no
 * se escribe el hook), y la ficha
 * (concepto y ángulo, ya llenos). En una corrección cada pieza parte con su archivo de antes: se vuelve a subir solo la que
 * cambió. `.91`: "2 de 3 listas", una zona grande para tocar o soltar cada archivo, qué pasa al entregar ("own": lo del
 * líder pasa directo a la banca), te lleva a lo que falta y avisa antes de cerrar mientras sube algo. Lo que sube y lo que
 * elige se guarda solo (PieceDrafts en el servidor): puede cerrar y seguir después, también en otra computadora.
 * Va pieza por pieza, cada una con su checklist (pieceChecklist.tsx): el botón de abajo dice qué falta y lleva ahí, y se enciende
 * cuando está todo. Lo del encargo entero (el concepto, el ángulo, la nota) va con la última pieza.
 */
export const DeliverDialog = <B,>({ open, code, product, pieces, angle, concept, url, uploads, own, batchId, productId, angleCode, iterationOf, iteration, suggestedRef, styles, photos = [], returned = [], ownerNotes, draft, onDraft, onIteration, care, lesson, onLesson, onClose, onDone }: {
    open: boolean; code: string; product?: string; pieces: DeliverPiece[]; angle: string; concept: string; url: string; uploads: boolean; own?: boolean; batchId: number;
    /** .133: los formatos para elegir en cada pieza (testimonio, UGC, venta directa…). */
    styles?: Record<string, string>;
    /** .92: para ofrecer primero las referencias de este producto y ángulo; "iterationOf": el ganador de una iteración. */
    productId?: number; angleCode?: string | null; iterationOf?: string | null;
    /** .93: el ganador que se itera, para compararse antes de entregar. */
    iteration?: Iteration | null;
    /** .94: la referencia que sugirió el líder (ya viene elegida en las piezas que todavía no dicen de dónde salieron). */
    suggestedRef?: number | null;
    /** Las fotos del producto, para compararlo al contestar su punto. */
    photos?: StoredFile[];
    /** Lo que hay que corregir de cada pieza devuelta: la que pide archivo nuevo no se entrega con el de antes. */
    returned?: ReturnedPiece[];
    /** Lo que dejó el dueño al devolverlo desde la banca (su nota y su voz van con cada pieza). */
    ownerNotes?: OwnerNotes | null;
    /** Lo que ya había escrito del encargo entero (la nota…), y avisar a la pantalla de lo que se va guardando. */
    draft?: BatchDraft | null; onDraft?: (pieces: Record<number, Partial<PieceDraft>>, general?: BatchDraft) => void;
    /** Subió el original que se varía, o dijo que no aparece. */
    onIteration?: (i: Iteration) => void;
    /** Lo que más le conviene cuidar, y los ejemplos que mira antes de subir el primer archivo. */
    care?: PointExample[] | null; lesson?: PointLesson | null; onLesson?: () => void;
    onClose: () => void; onDone: (b: B) => void;
}) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const formats = styles && Object.keys(styles).length ? styles : DELIVERY_STYLES;
    // Si ya eligió de dónde salió, vale lo que dejó (también «sale de este mismo video»); si no, lo de su entrega anterior
    const hookOf = (p: (typeof pieces)[number]) => {
        const hookRef = (p.draft?.source ? p.draft.hook_reference_id : p.hook_reference_id) ?? null;
        return { hookRef, hookOther: hookRef !== null };
    };
    const fresh = () => ({
        // Primero, lo que ya había subido y elegido sin entregar; si no, lo de su entrega anterior o lo que se pidió
        concept: draft?.concept ?? concept, angle: draft?.angle ?? angle, notes: draft?.notes ?? "",
        pieces: pieces.map((p): FormPiece => ({ id: p.id as number, code: p.code ?? null, change: p.change, link: p.draft?.link ?? p.link ?? "", file: p.draft?.file ?? p.file ?? null,
            // .133: el formato que ya tiene la pieza (el que se pidió o el de la entrega anterior), si es de la lista
            style: [p.draft?.style, p.style].find((s) => s && formats[s]) ?? "",
            // .98: en el encargo de iterar un ganador, todas las piezas salen de ese ganador (fijo, lo marca el sistema)
            progress: null, error: null, source: iterationOf ? "iteration" : p.draft?.source ?? p.source ?? (suggestedRef ? "reference" : ""),
            ref: iterationOf ? null : p.draft?.source ? p.draft.reference_id : p.reference_id ?? (!p.source ? suggestedRef ?? null : null),
            ...hookOf(p),
            why: (p.draft?.source ? p.draft.idea_why : p.idea_why) ?? "", more: (p.draft?.source ? p.draft.idea_reference_ids : p.idea_reference_ids) ?? [], funnel: p.draft?.funnel ?? p.funnel ?? "",
            points: { ...p.draft?.points }, before: !!p.draft?.before, look: p.draft?.look ?? EMPTY_LOOK })),
    });
    const [form, setForm] = useState(fresh);
    const [busy, setBusy] = useState(false);
    const [tried, setTried] = useState(false);
    const [ficha, setFicha] = useState(!!draft?.notes || !(draft?.concept ?? concept).trim() || !(draft?.angle ?? angle).trim());
    const [idx, setIdx] = useState(0);
    const content = useRef<HTMLDivElement | null>(null);
    const [dragging, setDragging] = useState<number | null>(null);
    // .92: la biblioteca, para decir de dónde salió cada pieza (las de este producto primero)
    const [lib, setLib] = useState<ReferenceLibraryData | null>(null);
    const [libFailed, setLibFailed] = useState(false);
    const [libAsk, setLibAsk] = useState(0);
    const [uploadFor, setUploadFor] = useState<{ piece: number; hook: boolean } | null>(null);
    // .93: la pieza que se está comparando con su referencia
    const [comparing, setComparing] = useState<number | null>(null);
    // Lo que se va encontrando en lo que subió (pieceWatch.tsx): se pregunta cada 5 segundos mientras falte algo
    const [watch, setWatch] = useState<Record<number, WatchData | null>>(() => Object.fromEntries(pieces.map((x) => [x.id as number, x.draft?.watch ?? null])));
    const [asking, setAsking] = useState(true);
    const [seek, setSeek] = useState<{ at: number; n: number } | null>(null);
    // «Una idea distinta» puede venir de un formato que funciona en otro nicho: para ella, toda la biblioteca
    const hasIdea = form.pieces.some((p) => p.source === "idea");
    useEffect(() => {
        if (!open) return;
        api<ReferenceLibraryData>(`/editor/references${productId && !hasIdea ? `?product_id=${productId}` : ""}`).then((d) => { setLib(d); setLibFailed(false); }).catch(() => setLibFailed(true));
    }, [open, productId, libAsk, hasIdea]);
    const rank = (r: ReferenceLibraryData["references"][number]) => (!r.product_id ? 2 : r.product_id !== productId ? 3 : r.angle_code && r.angle_code === angleCode ? 0 : 1);
    const library = [...(lib?.references ?? [])].sort((a, b) => rank(a) - rank(b));
    const ofProduct = productId ? library.filter((r) => rank(r) < 3) : library;
    // Al abrir de nuevo se parte de lo último entregado (si se lo devolvieron, cambia solo lo que hace falta)
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) { setForm(fresh()); setTried(false); setIdx(0); setFicha(!concept.trim() || !angle.trim()); }
    }

    // Si cerró mientras subía y volvió a abrir, el archivo aparece cuando termina
    const [seen, setSeen] = useState(pieces);
    if (pieces !== seen) {
        setSeen(pieces);
        setForm((f) => ({ ...f, pieces: f.pieces.map((p) => {
            const d = pieces.find((x) => x.id === p.id)?.draft;
            return d?.file && p.progress === null && d.file.id > (p.file?.id ?? 0) ? { ...p, file: d.file, before: !!d.before, points: keptPoints(p.points), look: d.look ?? EMPTY_LOOK, error: null } : p;
        }) }));
    }

    const original = (p: FormPiece) => pieces.find((x) => x.id === p.id);
    const canHook = (p: FormPiece) => original(p)?.asks_hook !== undefined;
    const isImage = (p: FormPiece) => (uploads && p.file ? p.file.type === "image" : p.style === "imagen");
    const canIdea = (p: FormPiece) => original(p)?.idea_reference_ids !== undefined;
    const canFunnel = (p: FormPiece) => original(p)?.funnel_fixed !== undefined;
    /** Lo de su idea, para guardar y para entregar. */
    const ideaOf = (p: FormPiece) => (canIdea(p) ? { idea_why: p.source === "idea" ? p.why : null, idea_reference_ids: p.source === "idea" ? p.more.filter((x) => x > 0) : [] } : {});
    const refOf = (p: FormPiece) => (p.source === "reference" || p.source === "idea" ? p.ref : null);
    /** De qué video salió el hook: una imagen no lleva, aunque lo hubiera elegido antes de cambiar el archivo. */
    const hookRefOf = (p: FormPiece) => (isImage(p) ? null : p.hookRef);
    // Se guarda solo lo que cambió: así, lo que ya venía marcado sigue siendo lo que diga el encargo
    const choiceOf = (p: FormPiece) => ({ style: p.style || null, source: p.source || null, reference_id: refOf(p), ...ideaOf(p), ...(canFunnel(p) && p.funnel ? { funnel: p.funnel } : {}), ...(canHook(p) ? { hook_reference_id: hookRefOf(p) } : {}), ...(uploads ? {} : { link: p.link }),
        ...(original(p)?.checklist ? { points: p.points } : {}), ...(original(p)?.checklist?.look ? { look: p.look } : {}) });
    const generalOf = (f: typeof form) => ({ notes: f.notes, concept: f.concept, angle: f.angle });
    const saved = useRef<{ pieces: Record<number, string>; general: BatchDraft } | null>(null);
    saved.current ??= { pieces: Object.fromEntries(form.pieces.map((p) => [p.id, JSON.stringify(choiceOf(p))])), general: generalOf(form) };
    const [saveError, setSaveError] = useState<string | null>(null);
    const [retry, setRetry] = useState(0);
    const queue = useRef<Promise<void>>(Promise.resolve());
    const closed = useRef(false);
    const delivered = useRef(false); // se está entregando o ya se entregó: va todo en la entrega, no se guarda aparte
    const saveDraft = () => {
        const was = saved.current;
        if (delivered.current || !was) return;
        const changed = form.pieces.filter((p) => JSON.stringify(choiceOf(p)) !== was.pieces[p.id]);
        const general = Object.fromEntries(Object.entries(generalOf(form)).filter(([k, v]) => v !== was.general[k as keyof BatchDraft])) as BatchDraft;
        if (changed.length === 0 && Object.keys(general).length === 0) return;
        // Se da por guardado ya (para no mandarlo dos veces) y, si falla, vuelve a quedar pendiente
        const before = { pieces: { ...was.pieces }, general: { ...was.general } };
        changed.forEach((p) => { was.pieces[p.id] = JSON.stringify(choiceOf(p)); });
        Object.assign(was.general, general);
        onDraft?.(Object.fromEntries(changed.map((p) => [p.id, choiceOf(p)])), general);
        queue.current = queue.current.then(() => api(`/editor/queue/${batchId}/draft`, "PUT", { ...general, pieces: changed.map((p) => ({ id: p.id, ...choiceOf(p) })) }))
            .then(() => {
                setSaveError(null);
                // Con otra referencia, un aviso se puede ir: manda el ganador
                if (changed.some((p) => watch[p.id]?.alerts.some((a) => !a.answer))) setAsking(true);
            })
            .catch((e: Error & { status?: number }) => {
                changed.forEach((p) => { was.pieces[p.id] = before.pieces[p.id]; });
                Object.keys(general).forEach((k) => { was.general[k as keyof BatchDraft] = before.general[k as keyof BatchDraft]; });
                if (delivered.current) return; // va en la entrega
                if (closed.current) { toast.error(`No se guardó lo último que elegiste en ${code}. Ábrelo y revísalo antes de entregar.`); return; }
                // Si el servidor dijo que no (por ejemplo, el encargo ya es de otra persona), se dice y no se insiste
                const refused = !!e.status && e.status >= 400 && e.status < 500 && e.status !== 429;
                setSaveError(refused ? `No se guardó lo último que elegiste. ${e.message}` : "No se pudo guardar lo último que elegiste. Revisa tu internet: lo intentamos otra vez solos.");
                if (!refused) setTimeout(() => setRetry((n) => n + 1), 5000);
            });
    };
    const saveNow = useRef(saveDraft);
    useEffect(() => { saveNow.current = saveDraft; });
    // Mientras elige, espera a que pare un momento; al cerrar, lo guarda enseguida
    useEffect(() => {
        const timer = setTimeout(() => saveNow.current(), 600);
        return () => clearTimeout(timer);
    }, [form, retry]);
    useEffect(() => {
        closed.current = false;
        return () => { closed.current = true; saveNow.current(); };
    }, []);

    const linkError = (link: string) => (link.trim() === "" ? "Falta el enlace." : driveFileId(link) ? null : linkProblem(link));
    const fixOf = (p: FormPiece) => returned.find((x) => x.piece_id === p.id);
    /** Lo que dijo el dueño de esa pieza además de los puntos: su nota, su voz y los segundos sueltos. */
    const ownerOf = (p: FormPiece) => {
        const o = ownerNotes?.pieces.find((x) => x.piece_id === p.id);
        return o && (o.note || o.voice || o.marks.length > 0) ? <OwnerPieceNotes p={{ ...o, reasons: [], items: [] }} showCode={false} /> : null;
    };
    /** Se la devolvieron y todavía tiene el mismo archivo. */
    const stale = (p: FormPiece) => !!fixOf(p)?.new_file && (uploads ? p.file?.id === original(p)?.file?.id : p.link.trim() === (original(p)?.link ?? "").trim());
    const hasFile = (p: FormPiece) => (uploads ? !!p.file && p.progress === null : !linkError(p.link)) && !stale(p);
    const sourced = (p: FormPiece) => !!p.source && (p.source !== "reference" || !!p.ref);
    /** Lo primero que falta de su idea. */
    const ideaMissing = (p: FormPiece, name: string): { field: string; text: string } | null => (p.source !== "idea" ? null
        : p.why.trim().length < IDEA_WHY_MIN ? { field: "idea_why", text: `Falta el porqué de la idea de ${name}` }
            : !p.ref ? { field: "idea_reference", text: `Falta una referencia para la idea de ${name}` } : null);
    /** Ya se había entregado antes: lo que entonces no se preguntaba no se pide ahora. */
    const old = (p: FormPiece) => (uploads ? !!original(p)?.file : !!original(p)?.link);
    const wasOwn = (p: FormPiece) => old(p) && (original(p)?.source ?? "own") === "own";
    /** Su referencia (o la del hook) todavía no dice por qué es un ganador. */
    const toProve = (p: FormPiece) => [refOf(p), hookRefOf(p), ...(p.source === "idea" ? p.more : [])].map((id) => library.find((r) => r.id === id))
        .find((r) => unproven(r) && (r?.proof?.state === "blocked" || !(old(p) && [original(p)?.reference_id, original(p)?.hook_reference_id, ...(original(p)?.idea_reference_ids ?? [])].includes(r?.id))));
    const needsOriginal = uploads && !!iterationOf && !!iteration?.creative_id && !iteration.file && !iteration.missing && !pieces.some((x) => x.file || x.link);
    /** Su lista: solo la lleva un archivo nuevo (el que ya se había entregado, o el de antes de la checklist, no). */
    const groupsOf = (p: FormPiece): CheckGroup[] => {
        const was = original(p);
        if (!was?.checklist || !hasFile(p) || p.before || (uploads ? p.file?.id === was.file?.id : p.link.trim() === (was.link ?? "").trim())) return [];
        const image = uploads ? p.file?.type === "image" : p.style === "imagen";
        return was.checklist[image ? "image" : "video"].map((g) => ({ ...g, points: g.points.filter((x) => !x.reference || (p.source !== "own" && p.source !== "idea")) }));
    };
    /** Un video nuevo lleva además la última mirada: verlo completo y marcar dónde empieza cada parte. */
    const looks = (p: FormPiece) => !!original(p)?.checklist?.look && groupsOf(p).length > 0 && (uploads ? p.file?.type !== "image" : p.style !== "imagen");
    const lookMissing = (p: FormPiece, name: string): string | null => {
        if (!looks(p)) return null;
        if (!p.look.seen_by_hand && p.look.seen_pct < 95) return `Falta ver completo ${name}`;
        const part = LOOK_PARTS.find((x) => !lookPartDone(p.look.aida[x.key]));
        if (part) return `Falta marcar «${part.name}» en ${name}`;
        const ats = LOOK_PARTS.map((x) => p.look.aida[x.key]?.at).filter((x): x is number => x !== undefined);
        return ats.some((x, i) => i > 0 && x <= ats[i - 1]) ? `Ajusta las partes de ${name}` : null;
    };
    const pointsOf = (p: FormPiece) => groupsOf(p).flatMap((g) => g.points);
    /** Lo que se encontró en su archivo nuevo, y los avisos que todavía no contesta. */
    const watchOf = (p: FormPiece) => (uploads && p.file && p.progress === null && !stale(p) && p.file.id !== original(p)?.file?.id ? watch[p.id] ?? null : null);
    const openAlerts = (p: FormPiece) => (watchOf(p)?.alerts ?? []).filter((a) => !a.answer);
    /** El líder, en lo suyo: dijo TOFU o MOFU y la IA lo ve BOFU. */
    const ownBofu = (p: FormPiece) => {
        const ai = own && canFunnel(p) ? watchOf(p)?.stage : null;
        const said = original(p)?.funnel_fixed ? "tofu" : p.funnel;
        return ai?.stage === "bofu" && said && said !== "bofu" ? ai : null;
    };
    /** Su líder no quiere ese archivo, que se ve BOFU: hay que cambiarlo. */
    const noBofu = (p: FormPiece) => !own && !!p.file && original(p)?.bofu?.ai === true && original(p)?.bofu?.state === "rejected" && original(p)?.bofu?.file_id === p.file.id;
    const blockedOf = (p: FormPiece) => openAlerts(p).map((a) => a.point);
    const uploading = form.pieces.some((p) => p.progress !== null);
    const last = form.pieces.length - 1;
    const missingIn = (p: FormPiece, i: number): Missing[] => {
        const name = p.code ?? `la pieza ${i + 1}`;
        const [open, blocked] = [openAlerts(p).length, blockedOf(p)];
        const left = pointsOf(p).filter((x) => !pointDone(p.points[x.key]) && !blocked.includes(x.key));
        return [
            !hasFile(p) && p.progress === null && { piece: i, field: "file", text: stale(p) ? `Falta corregir ${name}` : `Falta ${uploads ? "el archivo" : "el enlace"} de ${name}` },
            open > 0 && { piece: i, field: "alerts", text: `${open === 1 ? "Contesta el aviso" : `Contesta los ${open} avisos`} de ${name}` },
            !sourced(p) && { piece: i, field: "source", text: `Falta decir de dónde salió ${name}` },
            !!ideaMissing(p, name) && { piece: i, ...(ideaMissing(p, name) as { field: string; text: string }) },
            p.source === "own" && (canIdea(p) || !isImage(p)) && canHook(p) && !wasOwn(p) && { piece: i, field: "source", text: `Elige de qué referencia salió ${name}` },
            !!original(p)?.asks_hook && !isImage(p) && !old(p) && !p.hookRef && { piece: i, field: "hook_reference", text: `Falta decir de dónde salió el hook de ${name}` },
            !original(p)?.asks_hook && canHook(p) && !isImage(p) && p.source === "reference" && !!p.ref && p.hookOther && !p.hookRef && { piece: i, field: "hook_reference", text: `Falta decir de qué video salió el hook de ${name}` },
            toProve(p) && { piece: i, field: "proof", text: `Falta decir por qué ${toProve(p)?.code} es un ganador` },
            canFunnel(p) && !original(p)?.funnel_fixed && !p.funnel && (!old(p) || (original(p)?.bofu?.state === "rejected" && !original(p)?.bofu?.ai)) && { piece: i, field: "funnel", text: `Falta para quién es ${name}` },
            noBofu(p) && { piece: i, field: "file", text: `Falta cambiar ${name}` },
            !!ownBofu(p) && ownBofu(p)?.answer === null && { piece: i, field: "bofu", text: `Di si ${name} es BOFU` },
            ownBofu(p)?.answer === "no" && { piece: i, field: "file", text: `Falta cambiar ${name}` },
            p.style === "" && { piece: i, field: "style", text: `Falta el formato de ${name}` },
            lookMissing(p, name) && { piece: i, field: "look", text: lookMissing(p, name) as string },
            left.length > 0 && { piece: i, field: `point:${left[0].key}`, text: `${left.length === 1 ? "Falta 1 punto" : `Faltan ${left.length} puntos`} de ${name}` },
            !!watchOf(p)?.waiting && { piece: i, field: "alerts", text: `Revisando ${name}…` },
        ].filter(Boolean) as Missing[];
    };
    const ready = (p: FormPiece, i: number) => p.progress === null && missingIn(p, i).length === 0;
    const done = form.pieces.filter(ready).length;
    const missing: Missing[] = [
        ...(needsOriginal ? [{ piece: idx, text: "Falta subir el original", field: "original" }] : []),
        ...form.pieces.flatMap(missingIn),
        ...([!form.concept.trim() && { piece: null, field: "concept", text: "Falta el concepto" }, !form.angle.trim() && { piece: null, field: "angle", text: "Falta el ángulo" }].filter(Boolean) as Missing[]),
    ];
    // Primero lo de la pieza que tiene delante
    const next = missing.find((m) => m.piece === idx) ?? missing[0] ?? null;
    const notesCount = form.pieces.reduce((n, p) => n + pointsOf(p).filter((x) => p.points[x.key]?.state === "note").length + (looks(p) && LOOK_PARTS.some((x) => p.look.aida[x.key]?.none) ? 1 : 0), 0);
    /** Lo que dejó así aunque salió un aviso. */
    const keptCount = form.pieces.reduce((n, p) => n + (watchOf(p)?.alerts ?? []).filter((a) => a.answer === "kept").length, 0);
    /** Cambiar de pieza: se empieza a leer desde arriba. */
    const show = (i: number) => {
        setIdx(i);
        setComparing(null);
        setSeek(null);
        setTried(false); // lo que falta en rojo sale solo si tocó el botón en esta pieza
        window.setTimeout(() => { content.current?.scrollTo({ top: 0 }); content.current?.querySelector<HTMLElement>("[data-piece-title]")?.focus({ preventScroll: true }); }, 0);
    };
    /** Lleva a lo que falta y deja el teclado ahí. */
    const goTo = (m: Missing) => {
        setTried(true);
        setIdx(m.piece ?? last);
        if ((m.piece ?? last) !== idx) setSeek(null);
        if (m.piece === null) setFicha(true);
        window.setTimeout(() => {
            const el = content.current?.querySelector<HTMLElement>(`[data-field="${m.field}"]`);
            el?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
            (el?.querySelector<HTMLElement>("textarea:not([aria-hidden])")
                ?? el?.querySelector<HTMLElement>("[role=combobox], input:not([type=file]):not([aria-hidden]), button[aria-pressed], label[role=button]"))?.focus({ preventScroll: true });
        }, 60);
    };
    const answer = (i: number, key: string, a: PointAnswer | null) => setForm((f) => ({ ...f, pieces: f.pieces.map((p, j) => {
        if (j !== i) return p;
        const points = { ...p.points };
        if (a) points[key] = a; else delete points[key];
        return { ...p, points };
    }) }));
    /** Lo que se midió y está bien se marca solo, una vez. */
    const takeWatch = (all: Record<number, WatchData | null>) => {
        setWatch((w) => ({ ...w, ...all }));
        if (Object.values(all).some((x) => x?.ok.length)) {
            setForm((f) => ({ ...f, pieces: f.pieces.map((x) => {
                const ok = (all[x.id]?.ok ?? []).filter((k) => !x.points[k] && original(x)?.checklist?.video.some((g) => g.points.some((y) => y.key === k)));
                return ok.length ? { ...x, points: { ...x.points, ...Object.fromEntries(ok.map((k) => [k, { state: "ok" as const }])) } } : x;
            }) }));
        }
    };
    const uploadsDone = useRef(0);
    const take = useRef(takeWatch);
    useEffect(() => { take.current = takeWatch; });
    /** Contestó un aviso: su punto queda marcado (ya contó por qué) y, si se arrepiente, se desmarca. */
    const answered = (i: number, w: WatchData) => {
        const x = form.pieces[i];
        const was = watch[x.id]?.alerts ?? [];
        setWatch((all) => ({ ...all, [x.id]: w }));
        for (const a of w.alerts) {
            if (a.answer === was.find((y) => y.id === a.id)?.answer || !pointsOf(x).some((y) => y.key === a.point)) continue;
            answer(i, a.point, w.alerts.some((y) => y.point === a.point && !y.answer) ? null : { state: "ok" });
        }
    };
    const pendingWatch = asking || Object.values(watch).some((w) => w?.status === "pending");
    useEffect(() => {
        if (!open || !uploads || !pendingWatch) return;
        let on = true;
        const ask = () => {
            const upTo = uploadsDone.current;
            return api<{ pieces: Record<number, WatchData | null> }>(`/editor/queue/${batchId}/watch`)
                // Lo que se preguntó antes de subir otro archivo habla del archivo anterior: no vale
                .then((r) => { if (on && upTo === uploadsDone.current) { take.current(r.pieces); setAsking(false); } })
                // Un corte no apaga la pregunta: se intenta otra vez en 5 segundos. Si el servidor dijo que no, se deja
                .catch((e: Error & { status?: number }) => { if (on && e.status && e.status >= 400 && e.status < 500 && e.status !== 429) setAsking(false); });
        };
        void ask();
        const timer = setInterval(ask, 5000);
        return () => { on = false; clearInterval(timer); };
    }, [open, uploads, batchId, pendingWatch]);
    /** Subió una referencia para su idea: va en el primer lugar libre. */
    const ideaWith = (x: FormPiece, id: number): Partial<FormPiece> | null => (x.source !== "idea" ? null : !x.ref ? { ref: id }
        : x.more.includes(0) ? { more: x.more.map((y, j) => (j === x.more.indexOf(0) ? id : y)) } : x.more.length < IDEA_REFS_MAX - 1 ? { more: [...x.more, id] } : {});
    const setPiece = (i: number, patch: Partial<FormPiece>) => setForm((f) => ({ ...f, pieces: f.pieces.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));

    /** Sube el archivo de una pieza (queda con el nombre de su anuncio). */
    const upload = async (i: number, file: File | undefined) => {
        if (!file) return;
        const problem = fileProblem("piece", file);
        if (problem) { setPiece(i, { error: problem }); return; }
        setPiece(i, { progress: 0, error: null });
        try {
            const r = await sendFile<{ file: StoredFile }>(`/editor/queue/${batchId}/pieces/${form.pieces[i].id}/upload`, {}, file,
                (id) => `/editor/files/${id}/confirm`, (percent) => setPiece(i, { progress: percent }));
            setForm((f) => ({ ...f, pieces: f.pieces.map((p, j) => (j === i ? { ...p, file: r.file, progress: null, before: false, points: keptPoints(p.points), look: EMPTY_LOOK } : p)) }));
            uploadsDone.current += 1;
            setSeek(null);
            setWatch((w) => ({ ...w, [form.pieces[i].id]: null }));
            setAsking(true);
            onDraft?.({ [form.pieces[i].id]: { file: r.file, before: false, look: EMPTY_LOOK, watch: null } }); // ya quedó guardado, aunque haya cerrado la ventana
        } catch (e) { setPiece(i, { progress: null, error: (e as Error).message }); }
    };
    const close = () => {
        if (busy) return;
        if (uploading && !window.confirm("Se está subiendo un archivo. Si cierras ahora, puede que ese no quede. Lo demás ya está guardado. ¿Cerrar igual?")) return;
        onClose();
    };

    const send = async () => {
        if (next) { goTo(next); return; }
        if (uploading) return;
        setBusy(true);
        delivered.current = true;
        try {
            await queue.current; // lo que se estaba guardando termina antes
            const r = await api<{ batch: B }>(url, "POST", {
                concept: form.concept, angle: form.angle, notes: form.notes,
                pieces: form.pieces.map((p) => ({ ...(uploads ? { id: p.id, file_id: p.file?.id ?? null, style: p.style } : { id: p.id, link: p.link, style: p.style }),
                    source: p.source || null, reference_id: refOf(p), ...ideaOf(p), ...(canFunnel(p) && p.funnel ? { funnel: p.funnel } : {}), ...(canHook(p) ? { hook_reference_id: hookRefOf(p) } : {}), ...(pointsOf(p).length > 0 ? { points: p.points } : {}), ...(looks(p) ? { look: p.look } : {}) })),
            });
            // .89: lo que entrega el editor líder pasa directo a la banca
            toast.success((r.batch as { status?: string } | null)?.status === "bank" ? `${code} entregado: pasa directo a la banca` : `${code} entregado: va a revisión del líder`);
            onDone(r.batch);
            onClose();
        } catch (e) {
            // No se entregó: sigue guardando lo que elija
            delivered.current = false;
            setRetry((n) => n + 1);
            toast.error((e as Error).message);
        } finally { setBusy(false); }
    };

    const p = form.pieces[idx];
    const groups = p ? groupsOf(p) : [];
    const err = !p ? null : p.error ?? (tried && !hasFile(p) && p.progress === null ? (stale(p) ? (uploads ? "Sube el archivo corregido." : "Pega el enlace del archivo corregido.") : uploads ? "Falta el video o la imagen." : linkError(p.link)) : null);
    return (
        <Dialog open={open} onClose={close} fullScreen={phone} fullWidth maxWidth="sm" PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogHelp guide="entregar" sx={{ right: 16, top: 10 }} />
            <DialogTitle sx={{ pb: 1 }}>
                <Typography component="span" sx={{ display: "block", fontSize: 20, fontWeight: 600, pr: 11 }}>Entregar {code}</Typography>
                {product && <Typography component="span" sx={{ display: "block", fontSize: 13, color: t.muted }}>{product}</Typography>}
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                    <Typography component="span" sx={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }} role="status">
                        {done} de {form.pieces.length} {form.pieces.length === 1 ? "pieza lista" : "piezas listas"}
                    </Typography>
                    <LinearProgress variant="determinate" value={form.pieces.length ? (done / form.pieces.length) * 100 : 0} aria-hidden
                        sx={{ flex: 1, height: 6, borderRadius: 3, bgcolor: t.soft, "& .MuiLinearProgress-bar": { bgcolor: done === form.pieces.length ? t.green : t.ink } }} />
                </Stack>
            </DialogTitle>
            <DialogContent ref={content} dividers sx={{ borderColor: t.line }}>
                {lesson ? <LessonGate lesson={lesson} onPassed={() => onLesson?.()} /> : <>
                {!uploads && (
                    <Typography sx={{ fontSize: 13, color: t.muted, mb: 1.5 }}>
                        Sube cada video a Drive y pega el enlace <b>de cada archivo</b> (no de la carpeta). Dale acceso al dueño. Ponle a cada archivo su número (por ejemplo, C0457).
                    </Typography>
                )}
                {form.pieces.length > 1 && (
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                        <Typography sx={{ fontSize: 13, color: t.muted }}>Pieza {idx + 1} de {form.pieces.length}</Typography>
                        {form.pieces.map((x, i) => {
                            const ok = ready(x, i);
                            return (
                                <ButtonBase key={x.id} onClick={() => show(i)} aria-current={i === idx ? "step" : undefined}
                                    aria-label={`${x.code ?? `Pieza ${i + 1}`}: ${ok ? "lista" : x.progress !== null ? "subiendo" : "falta"}`}
                                    sx={{ px: 1.25, minHeight: { xs: 44, sm: 36 }, borderRadius: "8px", fontSize: 13, gap: 0.5, border: `1px solid ${i === idx ? t.ink : t.line}`, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                                    {ok ? <CheckCircleRounded sx={{ fontSize: 16, color: t.green }} /> : <Dot color={t.gray} size={8} />}{x.code ?? i + 1}
                                </ButtonBase>
                            );
                        })}
                    </Stack>
                )}
                {uploads && !!iterationOf && iteration?.creative_id && !iteration.file && (needsOriginal || iteration.missing) && (
                    <OriginalBox iteration={iteration} batchId={batchId} tried={tried} onUploaded={(file) => onIteration?.({ ...iteration, file, video_note: null })} onMissing={(missing) => onIteration?.({ ...iteration, missing })} />
                )}
                {p && (
                    <Box key={p.id}>
                        <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1} sx={{ mb: 0.5 }}>
                            <Typography data-piece-title tabIndex={-1} component="h3" sx={{ fontSize: 16, fontWeight: 600, outline: "none" }}>{p.code ?? `Pieza ${idx + 1}`}</Typography>
                            <Typography sx={{ fontSize: 13, color: ready(p, idx) ? t.green : t.muted, display: "flex", alignItems: "center", gap: 0.5, whiteSpace: "nowrap" }}>
                                {ready(p, idx) ? <><CheckCircleRounded sx={{ fontSize: 16 }} />Lista</> : p.progress !== null ? `Subiendo ${p.progress} %` : "Falta"}
                            </Typography>
                        </Stack>
                        {original(p)?.order && <OrderView o={original(p)!.order!} parts={iteration?.parts} />}
                        {fixOf(p) ? <ReturnedPieceView p={fixOf(p)!} own guide title="Qué corregir" extra={ownerOf(p)} /> : ownerOf(p) && (
                            <Box data-guide="entregar-corregir" sx={{ mt: 1.25, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
                                <Typography sx={{ fontSize: 13, color: t.muted }}>Qué corregir</Typography>
                                {ownerOf(p)}
                            </Box>
                        )}
                        <CareBox care={care} guide />
                    {uploads ? (
                        <Box data-guide="entregar-subir" data-field="file" sx={{ mt: 1.5 }}>
                            {p.progress !== null ? (
                                <Box sx={{ p: 2, borderRadius: "10px", bgcolor: t.soft }}>
                                    <LinearProgress variant="determinate" value={p.progress} sx={{ height: 6, borderRadius: 3, "& .MuiLinearProgress-bar": { bgcolor: t.ink } }} />
                                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>Subiendo… {p.progress} % · no cierres hasta que termine</Typography>
                                </Box>
                            ) : p.file && !stale(p) ? (
                                <>
                                    {/* Con la última mirada, el video va más abajo, en grande */}
                                    {looks(p) ? <Typography sx={{ fontSize: 14, overflowWrap: "anywhere", display: "flex", alignItems: "center", gap: 0.75 }}><CheckCircleRounded sx={{ fontSize: 18, color: t.green }} />{p.file.name}</Typography> : <FileView file={p.file} height={200} />}
                                    <ButtonBase component="label" onKeyDown={openWithKeys} sx={{ fontSize: 14, color: t.ink, textDecoration: "underline", textUnderlineOffset: 3, mt: 0.5, minHeight: 32, borderRadius: 1,
                                        "&:focus-within": { outline: `2px solid ${t.ink}` } }}>
                                        Cambiar el archivo
                                        <input hidden type="file" accept={ACCEPT.piece} onChange={(e) => { upload(idx, e.target.files?.[0]); e.target.value = ""; }} />
                                    </ButtonBase>
                                </>
                            ) : (
                                <ButtonBase component="label" onKeyDown={openWithKeys}
                                    onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragging(idx); }} onDragLeave={() => setDragging(null)}
                                    onDrop={(e: React.DragEvent) => { e.preventDefault(); setDragging(null); upload(idx, e.dataTransfer.files?.[0]); }}
                                    sx={{ width: "100%", minHeight: 96, p: 2, borderRadius: "10px", border: `1.5px dashed ${dragging === idx ? t.ink : err ? t.red : t.faint}`,
                                        bgcolor: dragging === idx ? t.soft : "transparent", display: "flex", flexDirection: "column", gap: 0.5, textAlign: "center",
                                        "&:hover": { bgcolor: t.soft }, "&:focus-within": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                    <UploadFileRounded sx={{ color: t.muted }} />
                                    <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{stale(p) ? (p.file?.type === "image" ? "Subir la imagen corregida" : "Subir el video corregido") : phone ? "Toca para elegir el video" : "Toca para elegir el video o suéltalo aquí"}</Typography>
                                    <Typography sx={{ fontSize: 12, color: t.muted }}>mp4, mov o webm (hasta 1 GB), o una imagen. Se nombra solo.</Typography>
                                    <input hidden type="file" accept={ACCEPT.piece} onChange={(e) => { upload(idx, e.target.files?.[0]); e.target.value = ""; }} />
                                </ButtonBase>
                            )}
                            {err && <Typography role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.75 }}>{err}</Typography>}
                        </Box>
                    ) : (
                        <TextField data-field="file" label="Enlace de Drive del video" value={p.link} onChange={(e) => setPiece(idx, { link: e.target.value })} fullWidth sx={{ mt: 1 }}
                            error={!!err} helperText={err ?? " "} inputProps={{ maxLength: 1000, inputMode: "url" }} />
                    )}
                    <WatchBox key={`avisos-${p.file?.id ?? p.id}`} w={watchOf(p)} image={isImage(p)} own={!!own} tried={tried} accept={ACCEPT.piece} onFile={(f) => upload(idx, f)} onChange={(w) => answered(idx, w)}
                        onSeek={looks(p) ? (at) => setSeek({ at, n: Date.now() }) : undefined} />
                    {/* .92: de dónde salió (para medir qué referencias dan ganadores), con su prueba, y de dónde salió el hook */}
                    <PieceSource key={`origen-${p.id}`} value={{ source: p.source, ref: p.ref, hookRef: p.hookRef, hookOther: p.hookOther, why: p.why, more: p.more }} library={ofProduct} everything={library} state={lib ? "ready" : libFailed ? "error" : "loading"} onRetry={() => { setLibFailed(false); setLibAsk((n) => n + 1); }} image={isImage(p)} iterationOf={iterationOf}
                        asksHook={!!original(p)?.asks_hook} canHook={canHook(p)} canIdea={canIdea(p)} wasOwn={wasOwn(p)} tried={tried} canUpload={!!lib?.uploads} onChange={(v) => setPiece(idx, v)}
                        onProven={(r) => setLib((l) => (l ? { ...l, references: l.references.map((x) => (x.id === r.id ? { ...x, link: r.link, proof: r.proof } : x)) } : l))}
                        onUpload={(hook) => setUploadFor({ piece: idx, hook })} />
                    {/* .93: compararse con la referencia antes de entregar */}
                    {p.file && p.progress === null && (refOf(p) || (p.source === "iteration" && iteration)) && (() => {
                        const ref = refOf(p) ? library.find((r) => r.id === p.ref) : null;
                        return (
                            <Box sx={{ mt: 0.75 }}>
                                <TextAction onClick={() => setComparing((c) => (c === idx ? null : idx))} aria-expanded={comparing === idx} sx={{ fontSize: 14 }}>
                                    {comparing === idx ? "Ocultar la comparación" : `Comparar con ${ref ? ref.code : `el ganador ${iteration?.code ?? ""}`.trim()}`}
                                </TextAction>
                                <Collapse in={comparing === idx} unmountOnExit>
                                    <Box sx={{ mt: 1 }}>
                                        <CompareMedia left={referenceSide(p.source || null, ref, iteration)} right={{ label: `Tu pieza · ${p.code ?? `Pieza ${idx + 1}`}`, file: p.file, lines: [] }} />
                                    </Box>
                                </Collapse>
                            </Box>
                        );
                    })()}
                    {canFunnel(p) && <FunnelPicker key={`etapa-${p.id}`} value={p.funnel} fixed={!!original(p)?.funnel_fixed} bofu={original(p)?.bofu?.ai && !noBofu(p) && original(p)?.bofu?.state === "rejected" ? null : original(p)?.bofu ?? null} own={!!own} tried={tried} onChange={(funnel) => setPiece(idx, { funnel })} />}
                    {ownBofu(p) && <OwnBofu key={`bofu-${p.file?.id ?? p.id}`} pieceId={p.id} ai={ownBofu(p) as AiStage} tried={tried} onSeek={looks(p) ? (at) => setSeek({ at, n: Date.now() }) : undefined}
                        onAnswered={(answer) => { setWatch((all) => { const w = all[p.id]; return w?.stage ? { ...all, [p.id]: { ...w, stage: { ...w.stage, answer } } } : all; }); if (answer === "yes" && !original(p)?.funnel_fixed) setPiece(idx, { funnel: "bofu" }); }} />}
                    {/* .133: ya no se escribe el hook: se elige qué formato es (lo que dice el video lo saca la transcripción) */}
                    <TextField data-field="style" select label="Formato de esta pieza" value={p.style} onChange={(e) => setPiece(idx, { style: e.target.value })} fullWidth sx={{ mt: 1.5 }}
                        error={tried && p.style === ""} helperText={tried && p.style === "" ? "Elige su formato." : "Testimonio, UGC, venta directa, animación con IA…"}>
                        {Object.entries(formats).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                    </TextField>
                        {looks(p) && <PieceLook key={`mirar-${p.file?.id ?? p.id}`} file={uploads ? p.file : null} look={p.look} tried={tried} seek={seek}
                            onChange={(l) => setForm((f) => ({ ...f, pieces: f.pieces.map((x) => (x.id === p.id ? { ...x, look: { ...x.look, ...l } } : x)) }))} />}
                        {groups.length > 0 && (
                            <PieceChecklist groups={groups} points={p.points} onAnswer={(key, a) => answer(idx, key, a)} own={!!own} tried={tried} photos={photos} file={p.file} short={!!original(p)?.checklist?.short} blocked={blockedOf(p)} measured={watchOf(p)?.ok} />
                        )}
                    </Box>
                )}
                {form.pieces.length > 1 && (
                    <Stack direction="row" spacing={1} justifyContent="space-between" sx={{ mt: 2.5, pt: 2, borderTop: `1px solid ${t.line}` }}>
                        {idx > 0 ? <Button variant="outlined" onClick={() => show(idx - 1)} sx={{ ...lineSx(t), ...tapSx }}>Pieza anterior</Button> : <span />}
                        {idx < last && <Button variant="outlined" onClick={() => show(idx + 1)} sx={{ ...lineSx(t), ...tapSx }}>Siguiente pieza</Button>}
                    </Stack>
                )}
                {idx === last && <Box sx={{ mt: 2.5 }}>
                    {/* El concepto y el ángulo ya vienen llenos: se cambian solo si hace falta */}
                    <Box sx={{ fontSize: 14 }}>
                        {!ficha ? (
                            <Typography component="div" sx={{ fontSize: 14, color: t.muted, overflowWrap: "anywhere" }}>
                                Concepto: <b style={{ color: t.ink, fontWeight: 500 }}>{form.concept}</b> · Ángulo: <b style={{ color: t.ink, fontWeight: 500 }}>{form.angle}</b>
                                {" · "}<TextAction onClick={() => setFicha(true)}>Cambiar o agregar una nota</TextAction>
                            </Typography>
                        ) : (
                            <Stack spacing={1.5}>
                                <TextField data-field="concept" label="Concepto" value={form.concept} onChange={(e) => setForm({ ...form, concept: e.target.value })} fullWidth
                                    error={tried && !form.concept.trim()} inputProps={{ maxLength: 255 }} />
                                <TextField data-field="angle" label="Ángulo" value={form.angle} onChange={(e) => setForm({ ...form, angle: e.target.value })} fullWidth
                                    error={tried && !form.angle.trim()} inputProps={{ maxLength: 120 }} />
                                <TextField label="Nota para el líder (opcional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} fullWidth multiline minRows={2}
                                    inputProps={{ maxLength: 2000 }} />
                            </Stack>
                        )}
                    </Box>
                </Box>}
                </>}
            </DialogContent>
            <DialogActions disableSpacing sx={{ flexDirection: "column", alignItems: "stretch", gap: 1, p: 2 }}>
                <Typography sx={{ fontSize: 13, color: t.muted }}>{own ? "Al entregar: pasa directo a la banca, a tu nombre." : "Al entregar: va a revisión del líder."}</Typography>
                <Typography role="status" sx={{ fontSize: 13, color: saveError ? t.red : t.muted }}>
                    {saveError ?? (uploading ? "Se guarda solo. Cuando termine de subir, puedes cerrar y seguir después." : "Se guarda solo. Puedes cerrar y seguir después.")}
                </Typography>
                <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button onClick={close} disabled={busy} sx={{ color: t.muted, ...tapSx }}>Cerrar</Button>
                    {/* Mientras falte algo dice qué y lleva ahí; con todo listo se enciende */}
                    {!lesson && <Button data-guide="entregar-boton" variant={next || keptCount > 0 ? "outlined" : "contained"} disableElevation disabled={busy || (uploading && !next)} onClick={send}
                        sx={{ ...(next || keptCount > 0 ? lineSx(t) : inkSx(t)), ...tapSx, flex: { xs: 1, sm: "none" } }} startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : undefined}>
                        {busy ? "Entregando…" : next ? next.text : uploading ? "Esperando la subida…"
                            : keptCount > 0 ? `Entregar con ${plural(keptCount, "aviso", "avisos")} sin corregir`
                                : notesCount > 0 ? `Entregar con ${plural(notesCount, "nota", "notas")} para ${own ? "el dueño" : "tu líder"}` : `Entregar ${code}`}
                    </Button>}
                </Stack>
            </DialogActions>
            {!lesson && <Guide guide="entregar" moment={`${idx}-${groups.length > 0}-${!!p && (watchOf(p)?.alerts.length ?? 0) > 0}`} />}
            {lib && (
                <UploadReferenceDialog open={!!uploadFor} products={lib.products} types={lib.types} productId={productId} angleCode={angleCode}
                    onClose={() => setUploadFor(null)}
                    onCreated={(r) => {
                        setLib((l) => (l ? { ...l, references: [r, ...l.references] } : l));
                        if (uploadFor) setPiece(uploadFor.piece, uploadFor.hook ? { hookRef: r.id, hookOther: true } : ideaWith(form.pieces[uploadFor.piece], r.id) ?? { source: "reference", ref: r.id });
                    }} />
            )}
        </Dialog>
    );
};
