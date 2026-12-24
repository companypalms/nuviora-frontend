// src/components/meta-ads/ownerReview.tsx
// .219 «Revisa los batches nuevos» (dueño, 11/12/2026: "necesito poder revisar todos los creativos que hacen mis editores
// para que yo publique… ahí mismo cuando le doy a hacer, simplemente me abre los creativos, me abre el mensaje de qué se
// supone que es lo que le estamos pidiendo, qué ángulo, si lo que tenía que cambiar era el hook o no… y el creativo de
// referencia… si yo por casualidad no lo reviso, pues no pasa absolutamente nada… una nota de voz… marcar segundos").
// La pregunta de la ventana: «¿Esto está bien para publicarlo?». La abre «Tu día» (la acción "review"), sin cambiar de
// página: los batches nuevos de la banca, uno detrás del otro, pieza por pieza. Aquí también: la nota de voz (grabar,
// escuchar, borrar), «Para: Los dos · Líder · Editor» (dueño: "debo poder decidir yo quiero que lea o escuche x cosas en
// particular, o ambos") y cómo ven el líder y el editor lo que dijo el dueño (OwnerNotesView).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Skeleton, Stack, TextField, Typography,
    useMediaQuery, useTheme,
} from "@mui/material";
import { CheckCircleRounded, CheckRounded, CloseRounded, DeleteOutlineRounded, EditRounded, MicRounded, StopRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { StoredFile, sendFile } from "./fileUpload";
import { CompareMedia } from "./compare";
import { UseAsExample } from "./exampleForm";
import { ProofCheck, Proven } from "./referenceProof";
import { FunnelCheck, IdeaWhy } from "./pieceFunnel";
import { BriefDetail, OwnerAsk, ReviewOrder } from "./briefView";
import { EditorAlerts } from "./pieceChecklist";
import { SameNote, TrialBox } from "./pieceWatch";
import { PurposeBox } from "./piecePurpose";
import { FailurePicker, FailureRow, Touched } from "./pieceFailures";
import {
    Audience, Delivery, EditorBatch, OwnerMark, OwnerNotePiece, OwnerNotes, OwnerVoice, clock, markLabel, pointsOfAsks, refsOf, reviewContext, purposeLine, sourceSides,
} from "./editorShared";
import { useVoiceRecorder } from "../internal-chat/chat/useVoiceRecorder";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { notifyCalendarChanged } from "../calendar/calendar";

/** Un batch por revisar (OwnerReview::queue del servidor): el encargo, la entrega que llegó a la banca y lo que pediste la vez pasada. */
type QueueBatch = EditorBatch & { review_delivery: Delivery; previous: OwnerNotes | null; /** Por qué conviene mirarlo (null: lo de siempre). */ mark?: { key: string; label: string | null }; owner_review: string | null; owner_review_at: string | null };
type QueueData = { batches: QueueBatch[]; on: boolean };

type Verdict = "ok" | "change";
/** "touched": los puntos que no cumplen, con sus segundos; "marks": lo que marcó sin decir todavía qué pasa ahí. */
type PieceState = { verdict?: Verdict; touched: Touched; note: string; noteFor: Audience; marks: OwnerMark[]; voice: StoredFile | null; voiceFor: Audience };
const EMPTY: PieceState = { touched: [], note: "", noteFor: "both", marks: [], voice: null, voiceFor: "both" };
type General = { open: boolean; note: string; noteFor: Audience; voice: StoredFile | null; voiceFor: Audience };
const GENERAL: General = { open: false, note: "", noteFor: "both", voice: null, voiceFor: "both" };

const AUDIENCES: [Audience, string][] = [["both", "Los dos"], ["leader", "Líder"], ["editor", "Editor"]];

/** Una pastilla que se prende (motivos rápidos y «Para:»), como en «Revisar» del líder. */
const pillSx = (t: ReturnType<typeof useTokens>, on: boolean) => ({
    px: 1.5, minHeight: { xs: 40, sm: 34 }, borderRadius: "999px", fontSize: 13, border: `1px solid ${on ? t.ink : t.line}`,
    bgcolor: on ? t.ink : "transparent", color: on ? t.onInk : t.ink, gap: 0.5, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 },
});

/** «Para: Los dos · Líder · Editor»: quién lee o escucha esa nota. */
const AudiencePick: React.FC<{ value: Audience; onChange: (a: Audience) => void; label: string }> = ({ value, onChange, label }) => {
    const t = useTokens();
    return (
        <Stack direction="row" spacing={0.75} alignItems="center" role="radiogroup" aria-label={label} sx={{ mt: 0.75 }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Para:</Typography>
            {AUDIENCES.map(([k, l]) => (
                <ButtonBase key={k} role="radio" aria-checked={value === k} onClick={() => onChange(k)} sx={pillSx(t, value === k)}>{l}</ButtonBase>
            ))}
        </Stack>
    );
};

/** La nota de voz: grabar (hasta 5 minutos), escucharla, borrarla y para quién es. Se sube sola al terminar de grabar. */
const VoiceNote: React.FC<{
    batchId: number; value: StoredFile | null; onChange: (f: StoredFile | null) => void; forValue: Audience; onFor: (a: Audience) => void; label: string;
}> = ({ batchId, value, onChange, forValue, onFor, label }) => {
    const t = useTokens();
    const [progress, setProgress] = useState<number | null>(null);
    const upload = async (file: File) => {
        setProgress(0);
        try {
            const r = await sendFile<{ file: StoredFile }>(`/meta/owner-review/${batchId}/voice`, {}, file, (id) => `/meta/owner-review/files/${id}/confirm`, setProgress);
            onChange(r.file);
        } catch (e) {
            toast.error(`No se guardó la nota de voz: ${(e as Error).message}`);
        } finally {
            setProgress(null);
        }
    };
    const rec = useVoiceRecorder((file) => { void upload(file); });
    const start = async () => {
        try {
            await rec.start();
        } catch {
            toast.error("Permite el micrófono en el navegador para grabar la nota de voz.");
        }
    };

    if (value) {
        return (
            <Box sx={{ mt: 1 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <audio src={value.url ?? undefined} controls preload="metadata" aria-label={label} style={{ height: 40, minWidth: 0, flex: 1, maxWidth: 420 }} />
                    <IconButton aria-label={`Borrar ${label}`} onClick={() => onChange(null)} sx={{ width: 44, height: 44, color: t.muted }}><DeleteOutlineRounded /></IconButton>
                </Stack>
                <AudiencePick value={forValue} onChange={onFor} label={`Para quién es ${label}`} />
            </Box>
        );
    }
    if (!rec.supported) {
        return <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Este navegador no deja grabar notas de voz aquí: escribe la nota.</Typography>;
    }
    return (
        <Box sx={{ mt: 1 }}>
            {rec.recording ? (
                <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                    <Dot color={t.red} size={10} />
                    <Typography role="status" sx={{ fontSize: 14, fontFeatureSettings: '"tnum"' }}>Grabando {clock(rec.seconds)}</Typography>
                    <Button variant="contained" disableElevation startIcon={<StopRounded />} onClick={() => rec.stop(true)} sx={{ ...inkSx(t), ...tapSx }}>Listo</Button>
                    <Button onClick={() => rec.stop(false)} sx={{ color: t.muted, ...tapSx }}>Cancelar</Button>
                </Stack>
            ) : progress !== null ? (
                <Stack direction="row" spacing={1} alignItems="center">
                    <CircularProgress size={18} sx={{ color: t.ink }} />
                    <Typography role="status" sx={{ fontSize: 14, color: t.muted }}>Guardando la nota de voz… {progress} %</Typography>
                </Stack>
            ) : (
                <Button variant="outlined" startIcon={<MicRounded />} onClick={start} sx={{ ...lineSx(t), ...tapSx }}>Grabar nota de voz</Button>
            )}
        </Box>
    );
};

/** Una nota de voz para escuchar, con para quién es ("Solo el líder"). */
const VoicePlay: React.FC<{ v: OwnerVoice; label: string }> = ({ v, label }) => {
    const t = useTokens();
    return (
        <Box sx={{ mt: 0.75 }}>
            <audio src={v.url ?? undefined} controls preload="metadata" aria-label={label} style={{ height: 40, maxWidth: "100%", width: 360 }} />
            {v.for !== "both" && v.for_label && <Typography sx={{ fontSize: 12, color: t.muted }}>{v.for_label}</Typography>}
        </Box>
    );
};

/** Lo que dijo el dueño de una pieza: los puntos que no cumplen (o los motivos, en lo de antes), los segundos (tocarlos lleva el video ahí, si se puede), la nota y la nota de voz. */
export const OwnerPieceNotes: React.FC<{ p: OwnerNotePiece; onSeek?: (at: number) => void; showCode?: boolean; own?: boolean }> = ({ p, onSeek, showCode = true, own = false }) => {
    const t = useTokens();
    const items = p.items ?? [];
    const title = [showCode ? p.code : null, items.length ? null : p.reasons.join(", ")].filter(Boolean).join(" · ");
    return (
        <Box sx={{ minWidth: 0 }}>
            {title && <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{title}</Typography>}
            {items.length > 0 && <Box>{items.map((f) => <FailureRow key={f.ask} f={f} own={own} onSeek={onSeek} />)}</Box>}
            {p.marks.length > 0 && (
                <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" sx={{ mt: 0.5 }} aria-label="Segundos marcados">
                    {p.marks.map((m, i) => onSeek ? (
                        <ButtonBase key={i} onClick={() => onSeek(m.from)} aria-label={`Ir al segundo ${markLabel(m)}`} sx={{ ...pillSx(t, false), minHeight: 32, fontFeatureSettings: '"tnum"' }}>
                            ▶ {markLabel(m)}
                        </ButtonBase>
                    ) : (
                        <Box key={i} component="span" sx={{ px: 1.25, py: 0.25, borderRadius: "999px", border: `1px solid ${t.line}`, fontSize: 13, fontFeatureSettings: '"tnum"' }}>{markLabel(m)}</Box>
                    ))}
                </Stack>
            )}
            {p.note && (
                <Typography sx={{ fontSize: 14, lineHeight: 1.5, mt: 0.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                    {p.note}{p.note_for && p.note_for !== "both" && p.note_for_label ? <Box component="span" sx={{ color: t.muted, fontSize: 12 }}> · {p.note_for_label}</Box> : null}
                </Typography>
            )}
            {p.voice && <VoicePlay v={p.voice} label={`Nota de voz del dueño sobre ${p.code ?? "la pieza"}`} />}
        </Box>
    );
};

/**
 * Lo que dijo el dueño al devolver un batch, para el líder y el editor (cada uno ve lo que es para él). "onSeek": en
 * «Revisar», tocar un segundo lleva el video entregado ahí.
 */
export const OwnerNotesView: React.FC<{ notes: OwnerNotes; title?: string; own?: boolean; onSeek?: (pieceId: number, at: number) => void }> = ({ notes, title = "Lo que dijo el dueño", own, onSeek }) => {
    const t = useTokens();
    return (
        <Box component="section" aria-label={title} sx={{ mt: 1.25, p: "10px 12px", borderRadius: "8px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>{title}{notes.version ? ` (${notes.version})` : ""}</Typography>
            <Stack spacing={1.25} sx={{ mt: 0.5 }}>
                {notes.pieces.map((p) => <OwnerPieceNotes key={p.piece_id} p={p} own={own} onSeek={onSeek ? (at) => onSeek(p.piece_id, at) : undefined} />)}
                {(notes.note || notes.voice) && (
                    <Box>
                        <Typography sx={{ fontSize: 13, color: t.muted }}>Para todo el batch</Typography>
                        {notes.note && <Typography sx={{ fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{notes.note}</Typography>}
                        {notes.voice && <VoicePlay v={notes.voice} label="Nota de voz del dueño para todo el batch" />}
                    </Box>
                )}
            </Stack>
        </Box>
    );
};

/** Un batch, pieza por pieza: lo que se pidió, la referencia al lado, «Está bien» o «Cambiar algo» y, al final, aprobar o devolver. */
const BatchReview: React.FC<{
    b: QueueBatch; position: number; total: number; single?: boolean; onDecided: (approved: boolean, message: string) => void; onSkip: (() => void) | null; onClose: () => void;
}> = ({ b, position, total, single = false, onDecided, onSkip, onClose }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const d = b.review_delivery;
    const pieces = d.pieces;
    const ctx = useMemo(() => reviewContext(b), [b]);
    const [idx, setIdx] = useState(0);
    const [st, setSt] = useState<Record<number, PieceState>>({});
    const [general, setGeneral] = useState<General>(GENERAL);
    const [busy, setBusy] = useState(false);
    const [seek, setSeek] = useState<{ at: number; n: number } | null>(null);
    const time = useRef<(() => number | null) | null>(null);

    const p = pieces[Math.min(idx, Math.max(pieces.length - 1, 0))];
    /** Las referencias que comprobó aquí (si quiere: no se le exige). */
    const [proven, setProven] = useState<Record<number, Proven>>({});
    const of = (id: number) => st[id] ?? EMPTY;
    const set = (id: number, patch: Partial<PieceState>) => setSt((s) => ({ ...s, [id]: { ...(s[id] ?? EMPTY), ...patch } }));
    const says = (x: PieceState) => x.touched.length > 0 || x.note.trim() !== "" || x.marks.length > 0 || !!x.voice;
    const refs = (x: Delivery["pieces"][number]) => refsOf(x).map((r) => (proven[r.id] ? { ...r, link: proven[r.id].link, proof: proven[r.id].proof } : r));
    const falseRef = (x: Delivery["pieces"][number]) => refs(x).some((r) => r.proof?.state === "blocked");
    const changes = pieces.filter((x) => of(x.piece_id).verdict === "change");
    const missing = changes.filter((x) => !says(of(x.piece_id)) && !falseRef(x));
    const seen = pieces.filter((x) => of(x.piece_id).verdict).length;
    const canReturn = changes.length > 0 && missing.length === 0;

    /** Otra pieza: su video empieza desde el principio, no en el segundo de la anterior. */
    const show = (i: number) => { setIdx(i); setSeek(null); };
    const choose = (v: Verdict) => {
        if (!p) return;
        set(p.piece_id, { verdict: v });
        // "Está bien" pasa sola a la siguiente pieza que falta mirar
        if (v === "ok") {
            const next = pieces.findIndex((x, i) => i > idx && !of(x.piece_id).verdict);
            if (next >= 0) show(next);
        }
    };
    /** Un segundo (o de un segundo a otro): la pieza pasa a «Cambiar algo». */
    const addMark = (from: number, to: number | null) => {
        if (!p) return;
        const cur = of(p.piece_id);
        set(p.piece_id, { verdict: "change", marks: [...cur.marks, { from, to }].sort((a, z) => a.from - z.from) });
    };
    const removeMark = (i: number) => p && set(p.piece_id, { marks: of(p.piece_id).marks.filter((_, k) => k !== i) });

    const send = async (approve: boolean) => {
        if (approve && changes.length > 0 && !window.confirm(`Marcaste cambios en ${changes.length === 1 ? "1 pieza" : `${changes.length} piezas`}. ¿Aprobar igual? (Tus notas quedan guardadas, pero no le llegan a nadie.)`)) return;
        setBusy(true);
        try {
            await api(`/meta/owner-review/${b.id}`, "POST", {
                approve,
                pieces: pieces.map((x) => {
                    const s = of(x.piece_id);
                    return { piece_id: x.piece_id, verdict: s.verdict === "change" ? "change" : "ok", failures: s.touched.map((x) => ({ ask: x.ask, marks: x.marks.map((m) => ({ from: m.from, to: m.to })) })), note: s.note.trim() || null, note_for: s.noteFor,
                        marks: s.marks.map((m) => ({ from: m.from, to: m.to })), voice_file_id: s.voice?.id ?? null, voice_for: s.voiceFor };
                }),
                note: general.note.trim() || null, note_for: general.noteFor, voice_file_id: general.voice?.id ?? null, voice_for: general.voiceFor,
            });
            onDecided(approve, approve ? `${b.code} aprobado.` : `${b.code} devuelto al líder con ${changes.length === 1 ? "1 pieza" : `${changes.length} piezas`} para corregir.`);
        } catch (e) {
            toast.error(`No se guardó: ${(e as Error).message}`);
        } finally {
            setBusy(false);
        }
    };

    const pick = (v: Verdict, label: string, icon: React.ReactNode) => {
        const on = p && of(p.piece_id).verdict === v;
        return (
            <Button variant="outlined" startIcon={icon} onClick={() => choose(v)} aria-pressed={!!on}
                sx={{ ...lineSx(t), ...tapSx, flex: 1, ...(on ? { borderColor: t.ink, borderWidth: 2, "&:hover": { borderColor: t.ink, borderWidth: 2 } } : {}) }}>
                {label}
            </Button>
        );
    };
    const cur = p ? of(p.piece_id) : EMPTY;
    const status = seen < pieces.length ? `Miraste ${seen} de ${pieces.length}. ` : "Miraste todas. ";

    return (
        <>
            <DialogTitle sx={{ pb: 1, pr: 7, position: "relative" }}>
                <IconButton aria-label="Cerrar (lo que no revisaste sigue aquí)" onClick={onClose} disabled={busy} sx={{ position: "absolute", right: 8, top: 8, width: 44, height: 44, color: t.muted }}>
                    <CloseRounded />
                </IconButton>
                <Typography component="span" sx={{ display: "block", fontSize: 13, color: t.muted }}>
                    {single ? "" : `Batch ${position} de ${total} · `}{b.imported ? "Cargado" : b.kind_label}
                </Typography>
                <Typography component="span" sx={{ display: "block", fontSize: 20, fontWeight: 600, overflowWrap: "anywhere" }}>
                    {b.code} · {b.product}{d.version ? ` · ${d.version}` : ""}
                </Typography>
                {b.mark?.label && <Typography component="span" sx={{ fontSize: 14, fontWeight: 600, mt: 0.25, display: "flex", alignItems: "center", gap: 0.75 }}><Dot color={b.mark.key === "grave" ? t.red : b.mark.key === "sample" ? t.green : t.amber} size={8} />{b.mark.label}</Typography>}
                <Typography component="span" sx={{ display: "block", fontSize: 13, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>
                    {[d.editor ? `Lo hizo ${d.editor}` : b.editor ? `Lo hizo ${b.editor}` : null, b.task?.title].filter(Boolean).join(" · ")}
                </Typography>
                {purposeLine(pieces) && <Typography component="span" sx={{ display: "block", fontSize: 14, mt: 0.25 }}>{purposeLine(pieces)}</Typography>}
            </DialogTitle>
            <DialogContent dividers sx={{ borderColor: t.line }}>
                {!p ? <Typography sx={{ color: t.muted }}>Este batch no tiene piezas para ver.</Typography> : <>
                    {/* Si ya lo habías devuelto: lo que pediste, para ver si se corrigió */}
                    {b.previous && <OwnerNotesView notes={b.previous} title="La vez pasada pediste" />}
                    <Box sx={{ mt: b.previous ? 1.5 : 0 }}><OwnerAsk note={ctx.ownerNote} /></Box>
                    {/* Las piezas como un mapa: bien (verde), con cambios (ámbar) o sin mirar */}
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
                        <Typography sx={{ fontSize: 13, color: t.muted }}>Pieza {idx + 1} de {pieces.length}</Typography>
                        {pieces.map((x, i) => {
                            const v = of(x.piece_id).verdict;
                            return (
                                <ButtonBase key={x.piece_id} onClick={() => show(i)} aria-label={`${x.code ?? `Pieza ${i + 1}`}: ${v === "ok" ? "está bien" : v === "change" ? "con cambios" : "sin mirar"}`}
                                    sx={{ px: 1.25, minHeight: 36, borderRadius: "8px", fontSize: 13, gap: 0.5, border: `1px solid ${i === idx ? t.ink : t.line}`, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                                    <Dot color={v === "ok" ? t.green : v === "change" ? t.amber : t.gray} size={8} />{x.code ?? i + 1}{x.alerts?.length ? ` · ${plural(x.alerts.length, "aviso", "avisos")}` : ""}
                                </ButtonBase>
                            );
                        })}
                    </Stack>
                    <PurposeBox p={p.purpose} base="/meta" onSeek={(at) => setSeek({ at, n: Date.now() })} />
                    <EditorAlerts alerts={p.alerts} onSeek={(at) => setSeek({ at, n: Date.now() })} />
                    <IdeaWhy p={p} />
                    <ReviewOrder c={ctx} pieceId={p.piece_id} code={p.code} detail={<BriefDetail b={b} hideSuggested hideOrder />} parts={p.parts} />
                    <CompareMedia key={`comparar-${b.id}-${p.piece_id}`} onRange={addMark} seek={seek} timeRef={time} part={ctx.asked[p.piece_id]?.order?.part}
                        parts={p.parts} closes={{ left: ctx.iteration?.parts?.close, right: p.parts?.close }}
                        left={sourceSides(p, ctx.iteration)}
                        right={{
                            label: `Lo nuevo · ${p.code ?? "la pieza"}`, file: p.file,
                            lines: [p.style_label ? `Formato: ${p.style_label}` : p.hook ? `Hook: ${p.hook}` : ""].filter(Boolean),
                            empty: !p.file && p.link ? "Entrega de antes: está en Drive." : "Esta pieza no tiene archivo.",
                            link: !p.file && p.link ? { href: p.link, label: "abrir en Drive" } : null,
                        }} />
                    <FunnelCheck key={`etapa-${p.piece_id}`} p={p} decide={false} onAnswered={() => undefined} />
                    {refs(p).map((r) => (
                        <ProofCheck key={r.id} r={r} base="/meta" hook={r.id === p.hook_reference?.id && r.id !== p.reference?.id}
                            onChecked={(x) => { setProven((s) => ({ ...s, [x.id]: x })); if (x.proof.verified === "no") set(p.piece_id, { verdict: "change" }); }} />
                    ))}
                    {cur.marks.length > 0 && (
                        <Stack direction="row" spacing={0.75} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
                            <Typography sx={{ fontSize: 13, color: t.muted }}>Marcaste:</Typography>
                            {cur.marks.map((m, i) => (
                                <Box key={`${m.from}-${i}`} sx={{ display: "inline-flex", alignItems: "center", border: `1px solid ${t.line}`, borderRadius: "999px", pl: 0.25 }}>
                                    <ButtonBase onClick={() => setSeek({ at: m.from, n: Date.now() })} aria-label={`Ir al segundo ${markLabel(m)}`}
                                        sx={{ px: 1, minHeight: 32, fontSize: 13, borderRadius: "999px", fontFeatureSettings: '"tnum"', "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                                        ▶ {markLabel(m)}
                                    </ButtonBase>
                                    <IconButton aria-label={`Quitar ${markLabel(m)}`} onClick={() => removeMark(i)} sx={{ width: 32, height: 32, color: t.muted }}><CloseRounded sx={{ fontSize: 16 }} /></IconButton>
                                </Box>
                            ))}
                        </Stack>
                    )}
                    <SameNote same={p.trial?.same} />
                    <TrialBox trial={p.trial} base="/meta" onSeek={(at) => setSeek({ at, n: Date.now() })} />
                    <UseAsExample key={`ejemplo-${p.piece_id}`} base="/meta" batchId={b.id} file={p.file} points={pointsOfAsks(p.asks)} time={() => time.current?.() ?? null} />
                    <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                        {pick("ok", "Está bien", <CheckRounded />)}
                        {pick("change", "Cambiar algo", <EditRounded />)}
                    </Stack>
                    {cur.verdict === "change" && (
                        <Box key={`cambiar-${p.piece_id}`} sx={{ mt: 1.5 }}>
                            <FailurePicker plain groups={p.asks ?? []} touched={cur.touched} code={p.code ?? "esta pieza"} video={p.file?.type === "video"} time={() => time.current?.() ?? null}
                                held={cur.marks} onSeek={(at) => setSeek({ at, n: Date.now() })} onChange={(touched, usedHeld) => set(p.piece_id, { touched, ...(usedHeld ? { marks: [] } : {}) })} />
                            <TextField label="Nota (opcional)" placeholder="Qué pasa y qué quieres en su lugar" value={cur.note}
                                onChange={(e) => set(p.piece_id, { note: e.target.value })} fullWidth multiline minRows={2} sx={{ mt: 1.25 }} inputProps={{ maxLength: 600 }} />
                            {cur.note.trim() !== "" && <AudiencePick value={cur.noteFor} onChange={(a) => set(p.piece_id, { noteFor: a })} label={`Para quién es la nota de ${p.code ?? "la pieza"}`} />}
                            <VoiceNote batchId={b.id} value={cur.voice} onChange={(f) => set(p.piece_id, { voice: f })} forValue={cur.voiceFor}
                                onFor={(a) => set(p.piece_id, { voiceFor: a })} label={`la nota de voz de ${p.code ?? "la pieza"}`} />
                        </Box>
                    )}
                    <Stack direction="row" justifyContent="space-between" sx={{ mt: 1.5, fontSize: 14 }}>
                        <TextAction onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}>← Anterior</TextAction>
                        <TextAction onClick={() => setIdx((i) => Math.min(pieces.length - 1, i + 1))} disabled={idx >= pieces.length - 1}>Siguiente →</TextAction>
                    </Stack>
                    <Box sx={{ mt: 2, fontSize: 14 }}>
                        {general.open ? (
                            <Box>
                                <TextField label="Para todo el batch (opcional)" value={general.note} onChange={(e) => setGeneral((g) => ({ ...g, note: e.target.value }))}
                                    fullWidth multiline minRows={2} inputProps={{ maxLength: 800 }} />
                                {general.note.trim() !== "" && <AudiencePick value={general.noteFor} onChange={(a) => setGeneral((g) => ({ ...g, noteFor: a }))} label="Para quién es la nota de todo el batch" />}
                                <VoiceNote batchId={b.id} value={general.voice} onChange={(f) => setGeneral((g) => ({ ...g, voice: f }))} forValue={general.voiceFor}
                                    onFor={(a) => setGeneral((g) => ({ ...g, voiceFor: a }))} label="la nota de voz de todo el batch" />
                            </Box>
                        ) : <TextAction onClick={() => setGeneral((g) => ({ ...g, open: true }))} sx={{ color: t.muted }}>Agregar algo para todo el batch</TextAction>}
                    </Box>
                </>}
            </DialogContent>
            <DialogActions sx={{ flexDirection: "column", alignItems: "stretch", gap: 1, p: 2 }}>
                <Typography role="status" sx={{ fontSize: 13, color: missing.length ? t.red : t.muted }}>
                    {missing.length > 0 ? `Di qué cambiar en ${missing.map((x) => x.code).join(", ")}: toca lo que no cumple, marca un segundo, escribe o graba.`
                        : `${status}${changes.length > 0 ? `Para cambiar: ${changes.map((x) => x.code).join(", ")}.` : b.owner_review !== "pending" ? "Para devolverlo, toca «Cambiar algo» en la pieza." : "Si no lo revisas, no pasa nada: se lanza igual."}`}
                </Typography>
                <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center" useFlexGap flexWrap="wrap">
                    {onSkip && <TextAction onClick={onSkip} disabled={busy} sx={{ color: t.muted, mr: "auto", fontSize: 14 }}>Después</TextAction>}
                    <Button variant="outlined" disabled={busy || !canReturn} onClick={() => send(false)}
                        sx={{ ...lineSx(t), ...tapSx, flex: { xs: 1, sm: "none" }, color: t.red, borderColor: t.red, "&:hover": { borderColor: t.red, bgcolor: "transparent" } }}>
                        {phone ? "Devolver" : "Devolver al líder"}
                    </Button>
                    {b.owner_review === "pending" && <Button variant="contained" disableElevation disabled={busy} onClick={() => send(true)} startIcon={busy ? <CircularProgress size={16} sx={{ color: t.onInk }} /> : <CheckCircleRounded />}
                        sx={{ ...inkSx(t), ...tapSx, flex: { xs: 1, sm: "none" } }}>
                        Aprobar
                    </Button>}
                </Stack>
            </DialogActions>
        </>
    );
};

/**
 * La ventana de «Revisa los batches nuevos»: los batches de la banca que no revisaste, en el orden en que llegaron. Al
 * decidir uno, entra el siguiente; «Después» lo deja para el final. Cerrar no cambia nada: lo que no revisaste sigue ahí.
 * "batchId": solo ese batch de la banca («Devolver al líder» en la misión de lanzarlo), aunque ya lo hubieras aprobado.
 */
export const OwnerReviewDialog: React.FC<{ open: boolean; onClose: () => void; batchId?: number; onDone?: (approved: boolean) => void }> = ({ open, onClose, batchId, onDone }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const [data, setData] = useState<QueueData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [later, setLater] = useState<number[]>([]);
    const [done, setDone] = useState({ approved: 0, returned: 0 });

    const load = useCallback(() => {
        setError(null);
        (batchId ? api<{ batch: QueueBatch }>(`/meta/owner-review/${batchId}`).then((r) => ({ batches: [r.batch], on: true })) : api<QueueData>("/meta/owner-review"))
            .then(setData).catch((e) => setError((e as Error).message));
    }, [batchId]);
    useEffect(() => {
        if (!open) return;
        setData(null);
        setLater([]);
        setDone({ approved: 0, returned: 0 });
        load();
    }, [open, load]);

    const list = data?.batches ?? [];
    const order = [...list.filter((b) => !later.includes(b.id)), ...later.map((id) => list.find((b) => b.id === id)).filter((b): b is QueueBatch => !!b)];
    const batch = order[0] ?? null;
    const total = list.length + done.approved + done.returned;
    const decided = (id: number) => (approved: boolean, message: string) => {
        toast.success(message);
        setData((d) => (d ? { ...d, batches: d.batches.filter((b) => b.id !== id) } : d));
        setLater((l) => l.filter((x) => x !== id));
        setDone((s) => (approved ? { ...s, approved: s.approved + 1 } : { ...s, returned: s.returned + 1 }));
        notifyCalendarChanged();
        onDone?.(approved);
    };

    let body: React.ReactNode;
    if (error) {
        body = (
            <DialogContent sx={{ pt: 3 }}>
                <Typography role="alert" sx={{ fontSize: 15 }}>No se pudo abrir: {error}</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                    <Button variant="outlined" onClick={load} sx={{ ...lineSx(t), ...tapSx }}>Intentar de nuevo</Button>
                    <Button onClick={onClose} sx={{ color: t.muted, ...tapSx }}>Cerrar</Button>
                </Stack>
            </DialogContent>
        );
    } else if (!data) {
        body = (
            <DialogContent sx={{ pt: 3 }} aria-busy="true">
                <Skeleton variant="text" width="40%" height={32} />
                <Skeleton variant="rounded" height={90} sx={{ mt: 1.5 }} />
                <Skeleton variant="rounded" height={phone ? 260 : 420} sx={{ mt: 1.5 }} />
            </DialogContent>
        );
    } else if (!batch) {
        const any = done.approved + done.returned > 0;
        body = (
            <>
                <DialogContent sx={{ textAlign: "center", pt: 4 }}>
                    <CheckCircleRounded sx={{ fontSize: 40, color: t.green }} />
                    <Typography role="status" sx={{ fontSize: 18, fontWeight: 600, mt: 1 }}>{any ? "Revisaste todo lo nuevo" : "No hay batches nuevos por revisar"}</Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                        {!data.on ? "La revisión está apagada (Meta Ads › Configuración › Cola y banca)."
                            : any ? [done.approved ? `Aprobaste ${done.approved === 1 ? "1 batch" : `${done.approved} batches`}` : "", done.returned ? `devolviste ${done.returned === 1 ? "1" : done.returned} al líder` : ""].filter(Boolean).join(" y ") + "."
                                : "Cuando un batch llegue a la banca, aparece aquí."}
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button variant="contained" disableElevation onClick={onClose} sx={{ ...inkSx(t), ...tapSx, flex: { xs: 1, sm: "none" } }}>Cerrar</Button>
                </DialogActions>
            </>
        );
    } else {
        body = (
            <BatchReview key={batch.id} b={batch} position={done.approved + done.returned + 1} total={total} single={!!batchId} onDecided={decided(batch.id)} onClose={onClose}
                onSkip={order.length > 1 ? () => setLater((l) => [...l.filter((x) => x !== batch.id), batch.id]) : null} />
        );
    }

    return (
        <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth maxWidth={error || (data && !batch) ? "xs" : "lg"} PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            {body}
        </Dialog>
    );
};
