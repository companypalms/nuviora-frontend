// src/components/meta-ads/reviewDialog.tsx
// Revisar una entrega (el editor líder, y el dueño desde Cola y banca). Primero, si la IA ve que cumple lo que se pidió (piecePurpose). PLAN-CALIDAD-DE-CREATIVOS, pasos 5 a 9: una sola pregunta por
// pantalla, «¿esta pieza hizo lo que se le pidió?». De arriba hacia abajo: lo que se pidió cambiar la vez pasada, lo grave por
// decidir, la orden, los dos videos con «Ver solo lo que cambia» y lo que no cumple. El botón de abajo dice siempre lo que falta y
// lleva ahí. En una segunda vuelta, lo que no cambió y ya se vio completo no se revisa otra vez.
import React, { useRef, useState } from "react";
import {
    Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import { CheckCircleRounded, CheckRounded, CloseRounded, RateReviewRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { BofuAnswer, BofuWaiting, CompareSide, Decision, Delivery, Funnel, OTHER_ASK, OwnerNotes, PieceAlert, ReviewContext, clock, pointsOfAsks, refsOf, sourceSides, purposeLine } from "./editorShared";
import { CompareMedia } from "./compare";
import { OwnerAsk, ReviewOrder } from "./briefView";
import { EditorAlerts } from "./pieceChecklist";
import { SameNote, TrialBox } from "./pieceWatch";
import { PurposeBox } from "./piecePurpose";
import { FailurePicker, ReturnedPieceView, Touched } from "./pieceFailures";
import { OwnerNotesView, OwnerPieceNotes } from "./ownerReview";
import { ProofCheck, Proven } from "./referenceProof";
import { FunnelCheck, IdeaWhy } from "./pieceFunnel";
import { UseAsExample } from "./exampleForm";
import { useWatch } from "./watch";
import { useUserStore } from "../../store/user/UserStore";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { Guide } from "../guide/Guide";
import { DialogHelp } from "../help/HelpChat";

type Piece = Delivery["pieces"][number];
/** Un archivo, o la pieza (en negativo) si solo tiene un enlace. */
const seenKey = (x: Piece) => x.file?.id ?? -x.piece_id;
const calm = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;

/** El archivo de la vez pasada, para ponerlo al lado del nuevo. */
const beforeSide = (p: Piece): CompareSide | null => (!p.before || p.before.same ? null : {
    label: `Lo de antes · ${p.before.version}`, short: `Lo de antes (${p.before.version})`, file: p.before.file, lines: [],
    empty: p.before.link ? "Está en Drive." : "Ya no está ese archivo.", link: !p.before.file && p.before.link ? { href: p.before.link, label: "abrir en Drive" } : null,
});

/** "18 s" o "1:05": lo que falta por ver. */
const leftText = (s: number) => (s >= 60 ? clock(s) : `${s} s`);

export const ReviewDialog = <B,>({ open, title, delivery, url, batchId, context, detail, next, ownerNotes, onBofu, onClose, onDone }: {
    open: boolean; title: string; delivery: Delivery | null; url: string;
    /** De qué encargo es, para proponer un ejemplo. */
    batchId?: number;
    /** .93: lo que se busca y lo que se pidió en cada pieza; "detail": todo el encargo, plegado. */
    context?: ReviewContext | null; detail?: React.ReactNode;
    /** .219: lo que dijo el dueño al devolverlo (para comprobar que se corrigió; sus segundos llevan el video ahí). */
    ownerNotes?: OwnerNotes | null;
    /** .93: lo que queda por revisar después de este (null: nada; sin pasarlo, la ventana se cierra al terminar). */
    next?: { code: string; left: number; onOpen: () => void } | null;
    /** Contestó una BOFU: para que la lista de afuera quede al día. */
    onBofu?: (r: { bofu: BofuWaiting[] }) => void;
    onClose: () => void; onDone: (b: B) => void;
}) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const leader = useUserStore((s) => s.user?.role?.description) === "Editor líder";
    const pieces = delivery?.pieces ?? [];
    const first = Math.max(0, pieces.findIndex((x) => !x.skip));
    const [idx, setIdx] = useState(first);
    /** Las que dijo que están bien. */
    const [fine, setFine] = useState<number[]>([]);
    /** Lo que tocó en cada pieza, y el segundo que marcó antes de decir qué pasa ahí. */
    const [touched, setTouched] = useState<Record<number, Touched>>({});
    const [held, setHeld] = useState<{ piece: number; at: number } | null>(null);
    /** Qué se hace con cada aviso. El líder no aprueba con algo grave sin decidir (el servidor también lo comprueba). */
    const [decided, setDecided] = useState<Record<number, Decision>>({});
    /** Los archivos que terminó de ver (seenKey): se acuerda aunque cierre y vuelva a abrir. */
    const [watched, setWatched] = useState<number[]>([]);
    /** Las referencias que comprobó en esta ventana. */
    const [proven, setProven] = useState<Record<number, Proven>>({});
    /** Las BOFU que contestó aquí. */
    const [bofu, setBofu] = useState<Record<number, { funnel: Funnel | null; bofu: BofuAnswer | null }>>({});
    const [general, setGeneral] = useState("");
    const [showGeneral, setShowGeneral] = useState(false);
    const [busy, setBusy] = useState(false);
    const [finished, setFinished] = useState<string | null>(null);
    const [seek, setSeek] = useState<{ at: number; n: number } | null>(null);
    const time = useRef<(() => number | null) | null>(null);
    const content = useRef<HTMLDivElement | null>(null);
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) { setSeek(null); setIdx(first); setFine([]); setTouched({}); setHeld(null); setDecided({}); setWatched((w) => w.filter((k) => k > 0)); setProven({}); setBofu({}); setGeneral(""); setShowGeneral(false); setFinished(null); }
    }

    const p: Piece | undefined = pieces[Math.min(idx, Math.max(pieces.length - 1, 0))];
    const touchedOf = (x: Piece) => touched[x.piece_id] ?? [];
    const decisionOf = (a: PieceAlert) => decided[a.id] ?? a.verdict;
    const pointOf = (x: Piece, ask: string) => x.asks?.flatMap((g) => g.asks).find((a) => a.key === ask || a.options.some((o) => o.key === ask))?.point ?? ask;
    /** Lo que pidió corregir en un aviso y no tocó además abajo: también es un cambio. */
    const fixesOf = (x: Piece) => (x.alerts ?? []).filter((a) => decisionOf(a) === "fix" && !touchedOf(x).some((k) => pointOf(x, k.ask) === a.point));
    const refs = (x: Piece) => refsOf(x).map((r) => (proven[r.id] ? { ...r, link: proven[r.id].link, proof: proven[r.id].proof } : r));
    /** Una referencia que no era verdad también se devuelve. */
    const falseOf = (x: Piece) => (refs(x).some((r) => r.proof?.state === "blocked") ? 1 : 0);
    const withBofu = (x: Piece): Piece => (x.piece_id in bofu ? { ...x, ...bofu[x.piece_id], funnel: bofu[x.piece_id].funnel ?? x.funnel } : x);
    const bofuOf = (x: Piece) => (x.funnel === "bofu" || withBofu(x).bofu?.ai ? withBofu(x).bofu?.state ?? null : null);
    /** Una BOFU que no aceptó se devuelve con su porqué. */
    const noBofu = (x: Piece) => (bofuOf(x) === "rejected" ? 1 : 0);
    const changesOf = (x: Piece) => touchedOf(x).length + fixesOf(x).length + falseOf(x) + noBofu(x);
    const hasChange = (x: Piece) => changesOf(x) > 0;
    const changes = pieces.filter(hasChange);
    const count = changes.reduce((n, x) => n + changesOf(x), 0);
    const toFix = pieces.some((x) => x.alerts?.some((a) => decisionOf(a) === "fix")) || pieces.some((x) => falseOf(x) + noBofu(x) > 0);

    const unsaved = useRef(new Map<number, () => Promise<void>>());
    /** Terminó de ver una pieza: queda guardado en ese archivo, y no se le pide otra vez. */
    const saveSeen = (x: Piece, pct: number, byHand = false) => {
        const key = seenKey(x);
        setWatched((w) => (w.includes(key) ? w : [...w, key]));
        const save = () => api(url.replace(/\/review$/, `/pieces/${x.piece_id}/seen`), "POST", { pct, by_hand: byHand }).then(() => { unsaved.current.delete(key); });
        unsaved.current.set(key, save);
        // Si se cortó internet no se le pide verla otra vez: se guarda al aprobar o devolver
        save().catch(() => undefined);
    };
    const mustSee = (x: Piece) => leader && !!x.seen?.needed && !x.seen.done && !watched.includes(seenKey(x))
        // La que se rehace entera no hace falta terminar de verla
        && ![...touchedOf(x).map((k) => pointOf(x, k.ask)), ...fixesOf(x).map((a) => a.point)].some((k) => k === "orden" || k === "producto");
    const watching = !!p && open && !finished && mustSee(p);
    const watch = useWatch(watching && p?.file?.type === "video" ? p.file.id : null, (pct) => p && saveSeen(p, pct));

    /** Lo primero que falta en una pieza: cómo se dice y qué hace el botón. */
    const missing = (x: Piece): { text: string; go: () => void } | null => {
        const to = (selector: string, then?: () => void) => () => window.setTimeout(() => {
            const el = content.current?.querySelector<HTMLElement>(selector);
            el?.scrollIntoView({ block: "center", behavior: calm() });
            el?.querySelector<HTMLElement>("button, textarea:not([aria-hidden])")?.focus({ preventScroll: true });
            then?.();
        }, 60);
        if (leader && x.alerts?.some((a) => a.grave && !decisionOf(a))) return { text: "Decide lo grave", go: to(`[data-guide="revisar-grave"]`) };
        if (leader && bofuOf(x) === "pending") return { text: "Di si aceptas la BOFU", go: to(`[data-funnel="pending"]`) };
        const empty = touchedOf(x).find((k) => k.ask === OTHER_ASK && k.note.trim().length < 3);
        if (empty) return { text: "Escribe qué es la «Otra cosa»", go: to(`[data-ask="${OTHER_ASK}"]`) };
        if (mustSee(x)) {
            if (x.file?.type !== "video" || (x === p && watch.broken)) return { text: "Falta verla en tu programa", go: to("[data-seen]") };
            return { text: x === p && watch.left > 0 ? `Te falta ver ${leftText(watch.left)}` : "Te falta verla completa",
                go: to("[data-compare]", () => setSeek({ at: x === p ? watch.next : 0, n: Date.now() })) };
        }
        if (leader && refs(x).some((r) => r.proof?.check)) return { text: "Comprueba de dónde salió", go: to(`[data-check="pending"]`) };
        return null;
    };
    const done = (x: Piece) => !missing(x) && (hasChange(x) || fine.includes(x.piece_id) || !!x.skip);
    const others = p ? pieces.filter((x) => x !== p && !done(x)) : [];

    const show = (i: number) => { setIdx(i); setHeld(null); setSeek(null); window.setTimeout(() => content.current?.scrollTo({ top: 0 }), 0); };
    /** "Marcar este segundo": lo próximo que toque queda en ese segundo. */
    const mark = (seconds: number) => {
        if (!p) return;
        setHeld({ piece: p.piece_id, at: Math.round(seconds * 10) / 10 });
        window.setTimeout(() => content.current?.querySelector(`[data-guide="revisar-puntos"]`)?.scrollIntoView({ block: "nearest", behavior: calm() }), 50);
    };
    const send = async (approve: boolean) => {
        if (approve && changes.length > 0 && !window.confirm(`Marcaste cambios en ${changes.length === 1 ? "1 pieza" : `${changes.length} piezas`}. ¿Aprobar igual? (Lo que tocaste queda como comentario.)`)) return;
        setBusy(true);
        try {
            for (const x of pieces) await unsaved.current.get(seenKey(x))?.();
            const r = await api<{ batch: B }>(url, "POST", { approve, comment: general.trim() || null,
                verdicts: Object.entries(decided).map(([id, verdict]) => ({ alert_id: Number(id), verdict })),
                failures: changes.flatMap((x) => touchedOf(x).map((a) => ({ ...a, note: a.note.trim() || null, piece_id: x.piece_id }))) });
            const text = approve ? `${title} aprobado: pasa a la banca.` : `${title} devuelto${delivery?.editor ? ` a ${delivery.editor}` : ""} con ${plural(count, "cambio", "cambios")}.`;
            onDone(r.batch);
            if (next === undefined) { toast.success(text); onClose(); } else setFinished(text);
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };

    /** Lo que tocó no queda guardado hasta aprobar o devolver: no se pierde por un toque afuera. */
    const close = () => {
        if (busy) return;
        const marked = Object.values(touched).some((x) => x.length > 0) || Object.keys(decided).length > 0 || general.trim() !== "";
        if (marked && !window.confirm("Todavía no lo has devuelto ni aprobado. Si cierras, se pierde lo que marcaste. ¿Cerrar igual?")) return;
        onClose();
    };

    /** El botón de abajo: primero lo que falta en esta pieza, después la que sigue y al final aprobar o devolver. */
    const now = p ? missing(p) : null;
    const goNext = () => {
        if (!p) return;
        if (!hasChange(p)) setFine((f) => [...f.filter((id) => id !== p.piece_id), p.piece_id]);
        const target = others.find((x) => pieces.indexOf(x) > idx) ?? others[0];
        show(pieces.indexOf(target));
    };
    const main = !p ? null : now ? { text: now.text, run: now.go, kind: "missing" as const }
        : others.length > 0 ? { text: hasChange(p) ? "Siguiente pieza" : "Está bien, siguiente pieza", run: goNext, kind: "next" as const }
            : count > 0 ? { text: `Devolver con ${plural(count, "cambio", "cambios")}`, run: () => send(false), kind: "return" as const }
                : { text: "Aprobar: a la banca", run: () => send(true), kind: "approve" as const };

    // .93: terminado: lo que pasó y el siguiente por revisar (o "Equipo al día")
    if (finished) {
        return (
            <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" PaperProps={{ sx: { ...geist, borderRadius: "12px" } }}>
                <DialogContent sx={{ textAlign: "center", pt: 3 }}>
                    <CheckCircleRounded sx={{ fontSize: 40, color: t.green }} />
                    <Typography role="status" sx={{ fontSize: 16, fontWeight: 600, mt: 1 }}>{finished}</Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                        {next ? (next.left === 1 ? "Queda 1 por revisar." : `Quedan ${next.left} por revisar.`) : "Equipo al día: no queda nada por revisar."}
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2, gap: 1 }}>
                    <Button onClick={onClose} sx={{ color: t.muted, ...tapSx }}>Cerrar</Button>
                    {next && (
                        <Button variant="contained" disableElevation startIcon={<RateReviewRounded />} onClick={next.onOpen} sx={{ ...inkSx(t), ...tapSx, flex: 1 }}>
                            Revisar {next.code}
                        </Button>
                    )}
                </DialogActions>
            </Dialog>
        );
    }

    const ownerPiece = p ? ownerNotes?.pieces.find((x) => x.piece_id === p.piece_id) : undefined;
    const fix = p?.before?.fix ?? null;
    const old = p ? beforeSide(p) : null;
    const sides = p ? sourceSides(p, context?.iteration) : null;
    // Si el hook es de otro video, ese va primero; después, lo de la vez pasada
    const left = sides && [...sides.slice(0, -1), ...(old ? [old] : []), sides[sides.length - 1]];
    const toSeek = (at: number) => setSeek({ at, n: Date.now() });
    const pending = pieces.filter((x) => !done(x) && x !== p).length;
    const status = !p ? "" : p.skip && !hasChange(p) ? "Esta pieza no cambió y ya la viste completa." : changes.length > 0 ? `Para corregir: ${changes.map((x) => x.code).join(", ")}.`
        : pending > 0 ? `${pending === 1 ? "Queda 1 pieza" : `Quedan ${pending} piezas`} por revisar después de esta.` : "Si algo no cumple, tócalo arriba.";

    return (
        <Dialog open={open} onClose={close} fullScreen={phone} fullWidth maxWidth="lg" PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogHelp guide="revisar" sx={{ right: 56, top: 8 }} />
            <DialogTitle sx={{ pb: 1, pr: 7, position: "relative" }}>
                <IconButton aria-label="Cerrar sin revisar" onClick={close} disabled={busy} sx={{ position: "absolute", right: 8, top: 8, width: 44, height: 44, color: t.muted }}>
                    <CloseRounded />
                </IconButton>
                <Typography component="span" sx={{ display: "block", fontSize: 20, fontWeight: 600, pr: 11 }}>Revisar {title}{delivery ? ` · ${delivery.version}` : ""}</Typography>
                {delivery && (
                    <Typography component="span" sx={{ display: "block", fontSize: 13, color: t.muted, mt: 0.25 }}>
                        {[delivery.editor && `Lo entregó ${delivery.editor}`, delivery.concept && `Concepto: ${delivery.concept}`, delivery.angle && `Ángulo: ${delivery.angle}`].filter(Boolean).join(" · ")}
                    </Typography>
                )}
                {delivery && purposeLine(delivery.pieces) && <Typography component="span" sx={{ display: "block", fontSize: 14, mt: 0.25 }}>{purposeLine(delivery.pieces)}</Typography>}
            </DialogTitle>
            <DialogContent ref={content} dividers sx={{ borderColor: t.line }}>
                {!p || !left ? <Typography sx={{ color: t.muted }}>No hay una entrega para revisar.</Typography> : <>
                    <OwnerAsk note={context?.ownerNote} />
                    {/* .219: lo que dijo el dueño para todo el batch */}
                    {ownerNotes && (ownerNotes.note || ownerNotes.voice) && <Box sx={{ mb: 1.5 }}><OwnerNotesView notes={{ ...ownerNotes, pieces: [] }} title="El dueño, para todo el batch" /></Box>}
                    {/* Las piezas como un mapa: lista (verde), con cambios (ámbar) o por mirar */}
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
                        <Typography sx={{ fontSize: 13, color: t.muted }}>Pieza {idx + 1} de {pieces.length}</Typography>
                        {pieces.map((x, i) => {
                            const change = hasChange(x);
                            const ok = !change && done(x);
                            return (
                                <ButtonBase key={x.piece_id} onClick={() => show(i)} aria-current={i === idx ? "step" : undefined}
                                    aria-label={`${x.code ?? `Pieza ${i + 1}`}: ${x.skip && ok ? "no cambió, ya la viste" : ok ? "está bien" : change ? "con cambios" : "sin mirar"}`}
                                    sx={{ px: 1.25, minHeight: { xs: 44, sm: 36 }, borderRadius: "8px", fontSize: 13, gap: 0.5, border: `1px solid ${i === idx ? t.ink : t.line}`, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                                    {ok ? <CheckRounded sx={{ fontSize: 16, color: t.green }} /> : <Dot color={change ? t.amber : t.gray} size={8} />}{x.code ?? i + 1}
                                    {x.skip && ok ? " · no cambió" : x.alerts?.length ? ` · ${plural(x.alerts.length, "aviso", "avisos")}` : ""}
                                </ButtonBase>
                            );
                        })}
                    </Stack>
                    <PurposeBox p={p.purpose} base={leader ? "/editor" : "/meta"} decided={p.alerts?.some((a) => a.code === "no_cumple")} onSeek={toSeek} />
                    {/* Segunda vuelta: lo de la vez pasada, suyo o del dueño, con sus segundos */}
                    {(fix || ownerPiece) && (
                        <Box data-guide="revisar-corregir" sx={{ mb: 1.5 }}>
                            {fix ? <ReturnedPieceView p={fix} own={false} title={`Lo que se pidió cambiar en ${p.code ?? "esta pieza"} (${p.before?.version})`}
                                extra={ownerPiece && (ownerPiece.note || ownerPiece.voice || ownerPiece.marks.length > 0) ? <OwnerPieceNotes p={{ ...ownerPiece, reasons: [], items: [] }} showCode={false} onSeek={toSeek} /> : null} />
                                : ownerPiece && (
                                    <Box sx={{ p: "10px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
                                        <Typography sx={{ fontSize: 13, color: t.muted }}>Lo que pidió el dueño en {p.code ?? "esta pieza"}</Typography>
                                        <OwnerPieceNotes p={ownerPiece} showCode={false} onSeek={toSeek} />
                                    </Box>
                                )}
                        </Box>
                    )}
                    <EditorAlerts alerts={p.alerts?.filter((a) => a.grave)} title="Decide esto primero" guide="revisar-grave" decided={decided} onDecide={(a, d) => setDecided((s) => ({ ...s, [a.id]: d }))} onSeek={toSeek} />
                    <IdeaWhy p={p} />
                    {context && <ReviewOrder c={context} pieceId={p.piece_id} code={p.code} detail={detail} parts={p.parts} />}
                    <Box data-compare>
                        <CompareMedia key={`comparar-${p.piece_id}`} onMark={mark} seek={seek} timeRef={time} part={context?.asked[p.piece_id]?.order?.part} watch={watch}
                            parts={p.parts} closes={{ left: context?.iteration?.parts?.close, right: p.parts?.close }}
                            left={left}
                            right={{
                                label: `Lo entregado · ${p.code ?? "la pieza"}`, file: p.file,
                                lines: [p.style_label ? `Formato: ${p.style_label}` : p.hook ? `Hook: ${p.hook}` : ""].filter(Boolean),
                                empty: !p.file && p.link ? "Está en Drive." : "Esta pieza no tiene archivo.",
                                link: !p.file && p.link ? { href: p.link, label: "abrir en Drive" } : null,
                            }} />
                    </Box>
                    {watching && (p.file?.type === "video" && !watch.broken ? (
                        <Typography role="status" sx={{ fontSize: 13, color: watch.hint ? t.red : t.muted, mt: 1 }}>
                            {watch.hint ?? (watch.pct > 0 ? `Viste el ${watch.pct} %. Te falta ver ${leftText(watch.left)}.` : "Míralo completo, con sonido: así dices todo de una sola vez.")}
                        </Typography>
                    ) : (
                        <Box data-seen sx={{ mt: 1 }}>
                            <Typography component="div" sx={{ fontSize: 14, mb: 0.75 }}>
                                {p.file ? <>El video no abrió. Revisa tu internet y <TextAction onClick={watch.retry} sx={{ fontSize: 14 }}>prueba otra vez</TextAction>. Si sigue igual, bájalo y míralo en tu programa.</> : "Este video está en Drive: ábrelo y míralo completo."}
                            </Typography>
                            <Button variant="outlined" startIcon={<CheckRounded />} onClick={() => saveSeen(p, 0, true)} sx={{ ...lineSx(t), ...tapSx }}>Lo vi completo en mi programa</Button>
                        </Box>
                    ))}
                    <FunnelCheck key={`etapa-${p.piece_id}`} p={withBofu(p)} decide={leader} onSeek={toSeek} onAnswered={(r) => { setBofu((s) => ({ ...s, [r.piece.id]: { funnel: r.piece.funnel, bofu: r.piece.bofu } })); onBofu?.(r); }} />
                    {refs(p).map((r) => <ProofCheck key={r.id} r={r} base={leader ? "/editor" : "/meta"} hook={r.id === p.hook_reference?.id && r.id !== p.reference?.id} onChecked={(x) => setProven((s) => ({ ...s, [x.id]: x }))} />)}
                    {context?.iteration?.missing && <Typography sx={{ fontSize: 14, mt: 1.25, pl: 1.25, borderLeft: `3px solid ${t.amber}` }}>No encontró el original: «{context.iteration.missing}».</Typography>}
                    <SameNote same={p.trial?.same} />
                    {p.asks?.length ? (
                        <FailurePicker key={`cambiar-${p.piece_id}`} groups={p.asks} touched={touchedOf(p)} code={p.code ?? "esta pieza"} video={p.file?.type === "video"} time={() => time.current?.() ?? null}
                            held={held?.piece === p.piece_id ? [{ from: held.at, to: null }] : []} onSeek={toSeek}
                            onChange={(list, usedHeld) => { setTouched((s) => ({ ...s, [p.piece_id]: list })); if (usedHeld) setHeld(null); }} />
                    ) : <Typography role="alert" sx={{ fontSize: 14, color: t.red, mt: 1.5 }}>Recarga la página para ver qué puedes tocar.</Typography>}
                    {batchId && <UseAsExample key={`ejemplo-${p.piece_id}`} base={leader ? "/editor" : "/meta"} batchId={batchId} file={p.file} points={pointsOfAsks(p.asks)} time={() => time.current?.() ?? null} />}
                    <Box sx={{ mt: 2 }}><EditorAlerts alerts={p.alerts?.filter((a) => !a.grave)} title={p.alerts?.some((a) => !a.grave && a.code) ? "Lo demás que quedó así" : "También te avisó el editor"} decided={decided} onDecide={(a, d) => setDecided((s) => ({ ...s, [a.id]: d }))} onSeek={toSeek} /></Box>
                    <TrialBox trial={p.trial} base={leader ? "/editor" : "/meta"} onSeek={toSeek} />
                    {pieces.length > 1 && (
                        <Stack direction="row" justifyContent="space-between" sx={{ mt: 1.5, fontSize: 14 }}>
                            <TextAction onClick={() => show(Math.max(0, idx - 1))} disabled={idx === 0}>← Anterior</TextAction>
                            <TextAction onClick={() => show(Math.min(pieces.length - 1, idx + 1))} disabled={idx >= pieces.length - 1}>Siguiente →</TextAction>
                        </Stack>
                    )}
                    <Box sx={{ mt: 2, fontSize: 14 }}>
                        {/* Lo de todo el encargo: no alcanza para devolver, porque no dice qué pieza corregir */}
                        {showGeneral ? (
                            <TextField label="Comentario general (opcional)" value={general} onChange={(e) => setGeneral(e.target.value)} fullWidth multiline minRows={2} inputProps={{ maxLength: 800 }} />
                        ) : <TextAction onClick={() => setShowGeneral(true)} sx={{ color: t.muted }}>Agregar un comentario general</TextAction>}
                    </Box>
                </>}
            </DialogContent>
            <DialogActions disableSpacing sx={{ flexDirection: "column", alignItems: "stretch", gap: 1, p: 2 }}>
                <Typography role="status" sx={{ fontSize: 13, color: t.muted }}>{status}</Typography>
                <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center" useFlexGap flexWrap="wrap">
                    {/* Al dueño no se le exige mirar pieza por pieza: puede decidir cuando quiera */}
                    {main && main.kind !== "approve" && (leader ? main.kind === "return" && !toFix : count === 0 || main.kind === "return") && (
                        <TextAction onClick={() => send(true)} disabled={busy} sx={{ color: t.muted, fontSize: 14, minHeight: 44, mr: "auto" }}>{count > 0 ? "Aprobar igual" : "Aprobar ya"}</TextAction>
                    )}
                    {!leader && count > 0 && main?.kind === "next" && (
                        <Button variant="outlined" disabled={busy} onClick={() => send(false)} sx={{ ...lineSx(t), ...tapSx }}>Devolver ya</Button>
                    )}
                    {main && (
                        <Button data-guide="revisar-boton" variant={main.kind === "missing" ? "outlined" : "contained"} disableElevation disabled={busy} onClick={main.run}
                            startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : main.kind === "approve" ? <CheckCircleRounded /> : undefined}
                            sx={{ ...(main.kind === "missing" ? lineSx(t) : inkSx(t)), ...tapSx, flex: { xs: 1, sm: "none" } }}>{main.text}</Button>
                    )}
                </Stack>
            </DialogActions>
            <Guide guide="revisar" moment={p ? p.piece_id : undefined} />
        </Dialog>
    );
};
