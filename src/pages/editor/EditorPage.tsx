// src/pages/editor/EditorPage.tsx
// Etapa 5, paso 5a (2026-10-30): las pantallas de los editores de video. "Mis encargos" (los dos editores) y "Encargos del
// equipo" (solo el editor líder: asignar y revisar). Sin dinero.
// .91 (dueño, 2026-11-03: "se debe saber en menos de 3 segundos qué se debe hacer, cómo se debe hacer… debe ser muy
// intuitivo todo"): rehechas con las reglas del juego (guias/DISENO-UX-UI.md). Cada una responde una pregunta:
// - Mis encargos: "¿Qué entrego ahora?" → arriba la misión (el encargo más urgente: lo devuelto, lo atrasado, por fecha)
//   con dónde, qué, los pasos y un solo botón ("Entregar"); el marcador (por entregar, atrasados, en revisión); lo demás
//   debajo. Sin "Empezar": el primer archivo lo empieza solo.
// - Encargos del equipo: "¿Qué reviso o asigno ahora?" → arriba lo más urgente con su botón ("Revisar" o "Asignar"); el
//   marcador (para revisar, sin asignar, atrasados); "Lo que necesitamos" (cada uno se toca); "¿Alcanza el equipo?" en
//   una línea; las listas debajo.
// .93 (dueño: "la pantalla principal debería ser la de encargos del equipo"; "no veo ningún lado que diga por revisar"):
//   el líder entra aquí; "Por revisar" va justo debajo de lo de ahora y se ve siempre (vacío también); tocar un encargo
//   abre "Revisar", que compara la referencia con lo entregado y al terminar ofrece el siguiente.
// .99: cada encargo dice qué hay que hacer ("Asigna B0101: 3 iteraciones del hook de C0146"); la banca pasa a su pantalla
//   (BankPage, en el menú del líder) y aquí queda una línea; lo de un producto parado por el dueño queda en espera.
// .175 (dueño, 2026-11-23: meta mínima de 2 batches por día, también el líder; "nunca se le da la opción al editor, le debe
//   aparecer una misión al líder para que le asigne otro"; "el líder… debe ver absolutamente todo lo que se tiene que hacer"):
//   cada uno ve su meta de hoy; el líder, "Tu equipo hoy" (con el horario de sus editores), la misión de asignarle otro al que
//   quedó libre y "Para adelantar" dentro de "Todo lo que hay que hacer".
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Button, ButtonBase, Collapse, IconButton, Link, Skeleton, Stack, Tooltip, Typography } from "@mui/material";
import { CheckCircleRounded, CloseRounded, EmojiEventsRounded, PauseCircleOutlineRounded, RateReviewRounded, ReportProblemRounded, TaskAltRounded, UploadRounded } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { api, dateTime } from "../../components/meta-ads/metaAds";
import { AssignButton, CopyBrief, DeliverDialog, DeliveriesList } from "../../components/meta-ads/editorWork";
import { ReviewDialog } from "../../components/meta-ads/reviewDialog";
import { EditorBatch, EditorGameData, EditorOption, dueLabel, notifyEditorChanged, reviewContext, todayVe, whenLabel } from "../../components/meta-ads/editorShared";
import { Forecast, ForecastCard, NeedsList, Unfilled } from "../../components/meta-ads/editorDemand";
import { BriefDetail, SuggestedRef } from "../../components/meta-ads/briefView";
import { CareBox, TalkList } from "../../components/meta-ads/pointExamples";
import { LateAlert, LateAlerts } from "../../components/meta-ads/pieceWatch";
import { BofuList } from "../../components/meta-ads/pieceFunnel";
import { TeachCard } from "../../components/meta-ads/pieceTeach";
import { OrderList } from "../../components/meta-ads/pieceOrder";
import { OwnerNotesView } from "../../components/meta-ads/ownerReview";
import { ReturnedPieceView } from "../../components/meta-ads/pieceFailures";
import { CommissionBar } from "../../components/meta-ads/commissionBar";
import { AdvanceDialog, AdvanceList, GoalMeter, TeamStrip } from "../../components/meta-ads/editorTeam";
import { AdvanceItem, BatchDraft, BofuWaiting, EditorToday, PieceDraft, Teaching, TeamMember, hourLabel, leftLabel, unanswered } from "../../components/meta-ads/editorShared";
import { appear, cardSx, geist, inkSx, lineSx, plural, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { Dot, NumberedSteps, Scoreboard, Section, TextAction } from "../../components/ui/designParts";

type Data = {
    me: { id: number; name: string; leader: boolean }; batches: EditorBatch[]; editors: EditorOption[];
    pending: { todo: number; to_assign: number; to_review: number; total: number };
    /** .88: para el líder: lo que hace falta y no se pudo pedir, si alcanza el equipo y el día de hoy (hora de Venezuela). */
    unfilled?: Unfilled[]; forecast?: Forecast | null; today?: string;
    /** .89: entrega + estos días de correcciones = lista en la banca. .90: se entrega subiendo el archivo. */
    corrections_days?: number; uploads?: boolean;
    /** .133: los formatos para elegir al entregar. */
    styles?: Record<string, string>;
    /** .94: los números del juego (racha, a la primera, ganadores; para el líder, también los del equipo). */
    game?: EditorGameData;
    /** .99: para el líder, los encargos en espera porque el dueño paró su producto (en pausa, en liquidación o abandonado). */
    on_hold?: { product_id: number; product: string | null; mode_label: string; codes: string[] }[];
    /** .175: la meta, cómo va quien mira hoy y, para el líder, su equipo y lo que se puede adelantar. */
    /** A quién se le repitió el mismo punto (solo el líder). */
    /** Avisos que llegaron cuando lo suyo ya estaba en la banca. */
    late_alerts?: LateAlert[]; bofu?: BofuWaiting[];
    /** «Enséñale a la IA» (solo el líder); null: no empieza todavía o ya terminó. */
    teach?: Teaching | null;
    talks?: { id: number; name: string; point: string; times: number; nth: number }[];
    goal?: number; me_today?: EditorToday | null; team?: TeamMember[]; advance?: AdvanceItem[]; queued?: number;
};

/** .94: los ganadores que ya celebró quien mira (en este navegador). */
const WINS_KEY = "nuviora.editor.wins";
const readSeen = (): string[] => {
    try { return JSON.parse(localStorage.getItem(WINS_KEY) ?? "[]") as string[]; } catch { return []; }
};

const DONE = ["bank", "testing", "tested", "discarded"];
const TODO = ["approved", "production"];

const addDays = (date: string, n: number) => {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** La fecha que cuenta: la entrega; lo entregado o devuelto, "lista" (entrega + correcciones del líder). */
const dueOf = (b: EditorBatch, corrections: number) => ((b.returned || b.status === "review") && b.due_date ? addDays(b.due_date, corrections) : b.due_date);
/** Lo devuelto primero, después lo atrasado, por fecha y por el orden de la cola. */
const byUrgency = (corrections: number) => (a: EditorBatch, b: EditorBatch) =>
    Number(!!b.returned) - Number(!!a.returned) || Number(b.overdue) - Number(a.overdue)
    || (dueOf(a, corrections) ?? "9").localeCompare(dueOf(b, corrections) ?? "9")
    // .139: a igual fecha, lo de los productos Buenos primero y lo de los Regulares después
    || (a.product_rank ?? 1) - (b.product_rank ?? 1) || (a.position ?? 1e9) - (b.position ?? 1e9) || a.id - b.id;
/** .139: "Va después: producto regular", solo para el líder. */
/** Lo que ya subió y eligió sin entregar: cuánto lleva, en una frase (vacío si no hay nada guardado). */
const draftOf = (b: EditorBatch) => {
    const n = b.pieces.filter((p) => p.draft?.file || p.draft?.link).length;
    const what = (k: number) => (b.uploads ? plural(k, "archivo", "archivos") : plural(k, "enlace", "enlaces"));
    if (n === 0) return b.draft || b.pieces.some((p) => p.draft) ? { short: "empezado", text: "Lo que elegiste está guardado: sigue donde quedaste." } : null;
    if (b.returned) return { short: `${what(n)} por entregar`, text: `${what(n)} de la corrección ${n === 1 ? "guardado" : "guardados"}. Todavía no está entregado.` };
    const short = `${n} de ${what(b.pieces.length)} ${b.uploads ? (b.pieces.length === 1 ? "subido" : "subidos") : b.pieces.length === 1 ? "puesto" : "puestos"}`;
    return { short, text: `${short}. ${n === b.pieces.length ? "Todavía no está entregado: toca «Entregar»." : "Está guardado: sigue donde quedaste."}` };
};
const noteOf = (b: EditorBatch) => (b.product_note ? ` · ${b.product_note}` : "");
const signal = (t: Tokens, level: string) => (level === "late" ? t.red : level === "today" ? t.amber : t.gray);
const angleOf = (b: EditorBatch) => b.angle_name ?? b.angle_code;
const piecesText = (b: EditorBatch) => plural(b.pieces.length, "pieza", "piezas");
/** .99 (dueño: "no dice si es iteración… si es tres piezas totalmente nuevas de un ángulo en particular"): qué hay que hacer. */
const whatOf = (b: EditorBatch) => b.task?.title ?? piecesText(b);

/** .99: el detalle de qué hay que hacer, debajo del título de la misión. .128: en una variación, la hipótesis y cómo hacerlo. */
const TaskDetail: React.FC<{ b: EditorBatch }> = ({ b }) => {
    const t = useTokens();
    if (b.task?.hypothesis) {
        return (
            <>
                {([["La hipótesis", b.task.hypothesis], ["Cómo hacerlo", b.task.detail]] as const).map(([label, text]) => text && (
                    <Typography key={label} sx={{ fontSize: 14, lineHeight: 1.5, mt: 1, overflowWrap: "anywhere" }}><b style={{ fontWeight: 600 }}>{label}:</b> {text}</Typography>
                ))}
            </>
        );
    }
    return b.task?.detail ? <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>{b.task.detail}</Typography> : null;
};

/**
 * Lo que te devolvieron: lo que pidió el líder, a la vista. `.219`: si lo devolvió el dueño desde «Revisa los batches nuevos»,
 * lo que dijo pieza por pieza (los motivos, los segundos, sus notas y sus notas de voz: solo lo que es para quien mira).
 */
const Returned: React.FC<{ b: EditorBatch }> = ({ b }) => {
    const t = useTokens();
    if (!b.returned) return null;
    const fromOwner = !!b.sent_back && !!b.returned.comment?.startsWith(b.sent_back.note);
    const failures = b.returned.failures;
    return (
        <>
            {/* Lo del dueño va entero abajo: sus puntos, sus segundos, su nota y su voz */}
            {fromOwner && b.owner_notes ? null : failures ? (
                <>
                    {failures.pieces.map((p) => <ReturnedPieceView key={p.piece_id} p={p} own={b.can.deliver} title={`Qué corregir en ${p.code} · lo pidió ${b.returned?.by ?? "el líder"}`} />)}
                    {failures.general && <Typography sx={{ fontSize: 14, lineHeight: 1.5, mt: 1, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{failures.general}</Typography>}
                </>
            ) : (
                <Box sx={{ mt: 1.25, p: "10px 12px", borderRadius: "8px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Lo que pidió {b.returned.by ?? "el líder"} ({b.returned.version})</Typography>
                    <Typography sx={{ fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{b.returned.comment}</Typography>
                </Box>
            )}
            {b.owner_notes && <OwnerNotesView notes={b.owner_notes} own={b.can.deliver} />}
        </>
    );
};

/** Un encargo de la lista: qué es, para cuándo y su botón; todo el encargo, plegado. */
const BatchRow: React.FC<{
    b: EditorBatch; sub: string; dot: string; open: boolean; onToggle: () => void; action?: React.ReactNode; extra?: React.ReactNode;
    /** .93: tocar el encargo lo abre (en "Por revisar", la ventana de revisar). */
    onOpen?: () => void;
}> = ({ b, sub, dot, open, onToggle, action, extra, onOpen }) => {
    const t = useTokens();
    const head = (
        <>
            <Typography sx={{ fontSize: 15, fontWeight: 500, overflowWrap: "anywhere" }}>
                {b.code ?? "Encargo"} · {b.product}{angleOf(b) ? ` · ${angleOf(b)}` : ""}
            </Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{sub}</Typography>
        </>
    );
    return (
        <Box id={`encargo-${b.id}`} sx={{ ...cardSx(t), p: "12px 14px", mb: 0.75, scrollMarginTop: 80 }}>
            <Stack direction="row" spacing={1.25} alignItems="flex-start">
                <Box sx={{ pt: "6px" }}><Dot color={dot} size={9} /></Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    {onOpen ? (
                        <ButtonBase onClick={onOpen} aria-label={`Revisar ${b.code ?? "el encargo"}`}
                            sx={{ display: "block", textAlign: "left", width: "100%", borderRadius: "6px", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            {head}
                        </ButtonBase>
                    ) : head}
                    <TextAction onClick={onToggle} aria-expanded={open} sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{open ? "Ocultar" : "Ver el encargo"}</TextAction>
                </Box>
                {action && <Box sx={{ flex: "none" }}>{action}</Box>}
            </Stack>
            <Collapse in={open} unmountOnExit>
                <Box sx={{ pl: { xs: 0, sm: 2.5 } }}>
                    <Returned b={b} />
                    <BriefDetail b={b} />
                    <DeliveriesList deliveries={b.deliveries} />
                    <Stack direction="row" columnGap={2} rowGap={0.5} flexWrap="wrap" sx={{ mt: 1, fontSize: 14 }}>
                        <CopyBrief text={b.brief} asLink />
                        {extra}
                    </Stack>
                </Box>
            </Collapse>
        </Box>
    );
};

/** .94: los otros números del juego, en una línea; cada uno explica qué es al pasar el mouse (regla 4). */
const GameLine: React.FC<{ items: { text: string; help: string }[]; link?: React.ReactNode }> = ({ items, link }) => {
    const t = useTokens();
    return (
        <Typography component="div" sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
            {items.map((x, i) => (
                <React.Fragment key={x.text}>
                    {i > 0 && " · "}
                    <Tooltip title={x.help}><Box component="span" tabIndex={0} sx={{ borderBottom: `1px dotted ${t.faint}`, "&:focus-visible": { outline: `2px solid ${t.ink}` } }}>{x.text}</Box></Tooltip>
                </React.Fragment>
            ))}
            {link && <>{" · "}{link}</>}
        </Typography>
    );
};

/** Un botón con borde para la lista (lo principal de cada fila). */
const RowButton: React.FC<{ onClick: () => void; children: React.ReactNode; icon?: React.ReactNode }> = ({ onClick, children, icon }) => {
    const t = useTokens();
    return <Button variant="outlined" size="small" startIcon={icon} onClick={onClick} sx={{ ...lineSx(t), ...tapSx, whiteSpace: "nowrap" }}>{children}</Button>;
};

const PageSkeleton: React.FC = () => (
    <Box aria-busy="true" aria-label="Cargando tus encargos">
        <Skeleton width={220} height={34} />
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, mt: 2 }}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={58} />)}</Box>
        <Skeleton variant="rounded" height={230} sx={{ mt: 2 }} />
        <Skeleton variant="rounded" height={64} sx={{ mt: 3 }} />
        <Skeleton variant="rounded" height={64} sx={{ mt: 1 }} />
    </Box>
);

export const EditorPage: React.FC<{ team?: boolean }> = ({ team = false }) => {
    const t = useTokens();
    const { loadingSession, isValid } = useValidateSession();
    const [data, setData] = useState<Data | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [openId, setOpenId] = useState<number | null>(null);
    const [deliverId, setDeliverId] = useState<number | null>(null);
    const [reviewId, setReviewId] = useState<number | null>(null);
    const [missionOpen, setMissionOpen] = useState(false);
    // El aviso verde de lo que acabas de hacer, solo en la pantalla donde lo hiciste
    const [cheerAt, setCheer] = useState<{ team: boolean; text: string } | null>(null);
    const cheer = cheerAt && cheerAt.team === team ? cheerAt.text : null;
    const [showDone, setShowDone] = useState(false);
    // .94: los ganadores que ya se celebraron
    const [seenWins, setSeenWins] = useState<string[]>(readSeen);
    // .175: "Adelantar y dárselo a…" desde la misión del editor libre
    const [advanceFor, setAdvanceFor] = useState<{ item: AdvanceItem; preset: number } | null>(null);

    const load = useCallback(() => {
        setError(null);
        api<Data>("/editor/queue").then(setData).catch((e) => setError((e as Error).message));
    }, []);
    useEffect(() => { if (isValid) load(); }, [isValid, load]);

    const today = data?.today ?? todayVe();
    const corrections = data?.corrections_days ?? 1;
    const lists = useMemo(() => {
        const all = data?.batches ?? [];
        const mine = all.filter((b) => b.editor_id === data?.me.id);
        const urgent = byUrgency(corrections);
        return {
            todo: mine.filter((b) => TODO.includes(b.status)).sort(urgent),
            inReview: mine.filter((b) => b.status === "review"),
            done: mine.filter((b) => DONE.includes(b.status)),
            toReview: all.filter((b) => b.status === "review").sort((a, b) => Number(b.can.review) - Number(a.can.review) || urgent(a, b)),
            toAssign: all.filter((b) => b.status === "approved" && !b.editor_id).sort(urgent),
            working: all.filter((b) => (b.status === "approved" && b.editor_id) || b.status === "production").sort(urgent),
            bank: all.filter((b) => b.status === "bank"),
        };
    }, [data, corrections]);

    const changed = (message?: string) => { if (message) setCheer({ team, text: message }); setMissionOpen(false); load(); notifyEditorChanged(); };
    /** Lo que se va guardando mientras prepara una entrega, para verlo enseguida sin volver a pedir todo. */
    const keepDraft = (id: number, pieces: Record<number, Partial<PieceDraft>>, general?: BatchDraft) => setData((d) => d && ({ ...d, batches: d.batches.map((b) => (b.id !== id ? b : {
        ...b, draft: general && Object.keys(general).length ? { ...b.draft, ...general } : b.draft,
        pieces: b.pieces.map((p) => (p.id && pieces[p.id] ? { ...p, draft: { file: null, link: null, style: null, source: null, reference_id: null, ...p.draft, ...pieces[p.id] } } : p)),
    })) }));
    const toggle = (id: number) => setOpenId((o) => (o === id ? null : id));
    /** Desde "Lo que necesitamos": abre ese encargo y lo trae a la vista. */
    const openFromNeeds = (id: number) => {
        setOpenId(id);
        setTimeout(() => document.getElementById(`encargo-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    };

    const frame = (children: React.ReactNode) => (
        <Layout><Box sx={{ ...geist, maxWidth: 640, mx: "auto", px: { xs: 0, sm: 2 }, py: 2, color: t.ink }}>{children}</Box></Layout>
    );
    if (loadingSession || !isValid) return frame(<PageSkeleton />);
    if (error && !data) {
        return frame(
            <Box role="alert" sx={{ ...cardSx(t), p: 3 }}>
                <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                    <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudieron abrir tus encargos</Typography></Stack>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>Revisa tu conexión a internet y vuelve a intentar.</Typography>
                <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={load}>Reintentar</Button>
                <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
            </Box>,
        );
    }
    if (!data) return frame(<PageSkeleton />);
    const leader = data.me.leader;
    if (team && !leader) {
        return frame(<Typography sx={{ fontSize: 15 }}>Esta pantalla es del editor líder. Tus encargos están en <RouterLink to="/editor">Mis encargos</RouterLink>.</Typography>);
    }
    const byId = (id: number | null) => data.batches.find((b) => b.id === id) ?? null;
    const deliverBatch = byId(deliverId);
    const reviewBatch = byId(reviewId);
    const when = (b: EditorBatch) => whenLabel(dueOf(b, corrections), today);
    const reviewable = lists.toReview.filter((b) => b.can.review);
    // .94: para asignar: el encargo (título y referencias de su producto) y la referencia ya sugerida
    const assignOf = (b: EditorBatch) => ({ code: b.code, productId: b.product_id, angleCode: b.angle_code, suggestedRef: b.suggested_reference?.id ?? null, task: b.task,
        madeBy: b.sent_back?.editor_id ?? null }); // .148: lo devuelto por el dueño viene con el que lo hizo elegido
    // .93: lo que queda por revisar después del que está abierto
    const after = reviewable.filter((b) => b.id !== reviewId);
    const late = (list: EditorBatch[]) => list.filter((b) => when(b).level === "late").length;

    const header = (title: string, hint: string) => (
        <>
            <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>{title}</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted }}>{hint} · hoy {dueLabel(today)} (hora de Venezuela)</Typography>
            {cheer && (
                <Box role="status" sx={{ mt: 2, p: "10px 14px", borderRadius: "8px", display: "flex", gap: 1, alignItems: "center", bgcolor: t.greenSoft, color: t.greenInk, ...appear }}>
                    <CheckCircleRounded sx={{ fontSize: 20 }} /><Typography sx={{ fontSize: 14, color: "inherit" }}>{cheer}</Typography>
                </Box>
            )}
        </>
    );
    const empty = (title: string, hint: string) => (
        <Box sx={{ ...cardSx(t), p: "14px 16px", mt: 2, display: "flex", gap: 1.5, alignItems: "center" }}>
            <TaskAltRounded sx={{ color: t.green }} />
            <Box>
                <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{title}</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted }}>{hint}</Typography>
            </Box>
        </Box>
    );
    const missionFrame = (label: string, dot: string, where: string, title: string, children: React.ReactNode) => (
        <Box component="section" aria-label="Lo de ahora" sx={{ ...cardSx(t), p: "16px 18px", mt: 2, borderColor: t.ink, ...appear }}>
            <Stack direction="row" spacing={1} alignItems="center"><Dot color={dot} size={9} /><Typography sx={{ fontSize: 13, color: t.muted }}>{label}</Typography></Stack>
            <Typography sx={{ fontSize: 14, fontWeight: 500, color: t.muted, mt: 1.25 }}>{where}</Typography>
            <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3, mt: 0.25, overflowWrap: "anywhere" }}>{title}</Typography>
            {children}
        </Box>
    );
    const dialogs = (
        <>
            {deliverBatch && (
                <DeliverDialog<EditorBatch> open={!!deliverBatch} code={deliverBatch.code ?? "el encargo"} product={`${deliverBatch.product}${angleOf(deliverBatch) ? ` · ${angleOf(deliverBatch)}` : ""}`}
                    pieces={deliverBatch.pieces} url={`/editor/queue/${deliverBatch.id}/deliver`} uploads={!!(data.uploads ?? deliverBatch.uploads)} own={leader} batchId={deliverBatch.id}
                    productId={deliverBatch.product_id} angleCode={deliverBatch.angle_code} iterationOf={deliverBatch.iteration_of} iteration={deliverBatch.iteration} photos={deliverBatch.photos} returned={deliverBatch.returned?.failures?.pieces} ownerNotes={deliverBatch.owner_notes}
                    suggestedRef={deliverBatch.suggested_reference?.id ?? null} styles={data.styles}
                    concept={deliverBatch.deliveries[0]?.concept ?? deliverBatch.concept ?? ""}
                    angle={deliverBatch.deliveries[0]?.angle ?? [deliverBatch.angle_code, deliverBatch.angle_name].filter(Boolean).join(" — ")}
                    draft={deliverBatch.draft} onDraft={(pieces, general) => keepDraft(deliverBatch.id, pieces, general)}
                    onIteration={(iteration) => setData((d) => d && { ...d, batches: d.batches.map((b) => (b.id === deliverBatch.id ? { ...b, iteration } : b)) })}
                    care={deliverBatch.care} lesson={deliverBatch.lesson}
                    onLesson={() => setData((d) => d && { ...d, batches: d.batches.map((b) => (b.lesson?.id === deliverBatch.lesson?.id ? { ...b, lesson: null } : b)) })}
                    onClose={() => setDeliverId(null)}
                    onDone={(r) => changed(r?.status === "bank" ? `${deliverBatch.code} entregado: pasa directo a la banca.` : `${deliverBatch.code} entregado: va a revisión del líder.`)} />
            )}
            {advanceFor && (
                <AdvanceDialog item={advanceFor.item} team={data.team ?? []} preset={advanceFor.preset} onClose={() => { setAdvanceFor(null); load(); }}
                    onDone={(m) => { setAdvanceFor(null); changed(m); }} />
            )}
            {reviewBatch && (
                <ReviewDialog<EditorBatch> key={reviewBatch.id} open={!!reviewBatch} title={reviewBatch.code ?? "el encargo"}
                    delivery={reviewBatch.deliveries.find((d) => d.review === "pending") ?? null}
                    batchId={reviewBatch.id} context={reviewContext(reviewBatch)} detail={<BriefDetail b={reviewBatch} hideOrder />} ownerNotes={reviewBatch.owner_notes}
                    next={after[0] ? { code: after[0].code ?? "el siguiente", left: after.length, onOpen: () => setReviewId(after[0].id) } : null}
                    onBofu={(r) => setData((d) => d && { ...d, bofu: r.bofu })}
                    url={`/editor/queue/${reviewBatch.id}/review`} onClose={() => { setReviewId(null); if (data.teach) load(); }}
                    onDone={(r) => changed(r?.status === "bank" ? `${reviewBatch.code} aprobado: pasa a la banca.` : `${reviewBatch.code} devuelto: le llega al editor con tus cambios.`)} />
            )}
        </>
    );

    // ---------- Encargos del equipo (el líder): ¿qué reviso o asigno ahora? ----------
    if (team) {
        const nextReview = reviewable[0];
        // .175: un editor libre (también el líder) va primero: es plata perdida y darle trabajo es un clic; después revisar y asignar
        const freeOne = (data.team ?? []).find((m) => m.free) ?? null;
        const firstAssign = lists.toAssign[0] ?? null;
        const nextAssign = nextReview ? null : firstAssign;
        const firstAdvance = (data.advance ?? []).find((a) => !a.blocked) ?? null;
        const lateWorking = late(lists.working);
        // Lo que la IA dijo y nadie le contestó, en lo que puede revisar
        const toTeach = reviewable.map((b) => ({ b, n: unanswered(b.deliveries.find((d) => d.review === "pending")?.pieces ?? []) })).filter((x) => x.n > 0);
        return frame(
            <>
                {header("Encargos del equipo", "Lo más urgente primero")}
                {/* .153: su comisión de la quincena (solo el líder) */}
                <CommissionBar />
                {lists.todo.length > 0 && (
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                        Tú también tienes {plural(lists.todo.length, "encargo por entregar", "encargos por entregar")} · <Link component={RouterLink} to="/editor" sx={{ color: t.ink }}>Ir a Mis encargos</Link>
                    </Typography>
                )}
                <Scoreboard tiles={[
                    { label: "Por revisar", value: reviewable.length, color: reviewable.length ? t.amber : undefined, help: "Entregas de los editores que esperan tu revisión. Las tuyas las revisa el dueño." },
                    { label: "Sin asignar", value: lists.toAssign.length, help: "Encargos aprobados que todavía no tienen editor." },
                    { label: "Atrasados", value: lateWorking, color: lateWorking ? t.red : undefined, help: "Encargos en curso que pasaron su fecha de entrega (o de correcciones)." },
                ]} />
                {data.game?.team && (
                    <GameLine items={[
                        { text: `Racha al día: ${plural(data.game.team.streak, "día", "días")}`, help: `Días seguidos sin entregas esperando tu revisión más de ${plural(corrections, "día", "días")}. Un día sin nada para revisar no la corta.` },
                        { text: `Equipo a tiempo este mes: ${data.game.team.on_time.ok} de ${data.game.team.on_time.total}`, help: "Encargos del equipo que se entregaron por primera vez dentro del plazo, este mes." },
                        { text: `Ganadores del equipo: ${data.game.team.winners}`, help: "Creativos del equipo que ganaron en Meta este mes." },
                    ]} link={<Link component={RouterLink} to="/editor/resultados" sx={{ color: t.ink }}>Ver el equipo</Link>} />
                )}
                <BofuList list={data.bofu} onAnswered={(r) => setData((d) => d && { ...d, bofu: r.bofu, batches: d.batches.map((b) => ({ ...b, deliveries: b.deliveries.map((x) => ({ ...x, pieces: x.pieces.map((p) => (p.piece_id === r.piece.id ? { ...p, funnel: r.piece.funnel ?? p.funnel, bofu: r.piece.bofu } : p)) })) })) })} />
                <TalkList talks={data.talks} onTalked={load} />
                <LateAlerts alerts={data.late_alerts} onChange={(late_alerts) => setData((d) => d && { ...d, late_alerts })} />
                {/* .99: lo que está en espera porque el dueño paró su producto (no sale en ninguna lista) */}
                {(data.on_hold ?? []).map((h) => (
                    <Stack key={h.product_id} direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 1 }}>
                        <PauseCircleOutlineRounded sx={{ fontSize: 18, color: t.muted, mt: "1px" }} />
                        <Typography sx={{ fontSize: 13, color: t.muted }}>
                            En espera: el dueño paró {h.product ?? "un producto"} ({h.mode_label.toLowerCase()}), así que {h.codes.join(", ")} no {h.codes.length === 1 ? "sale" : "salen"} en
                            ninguna lista. {h.codes.length === 1 ? "Vuelve" : "Vuelven"} solo{h.codes.length === 1 ? "" : "s"} cuando lo reactive.
                        </Typography>
                    </Stack>
                ))}
                {freeOne ? missionFrame(`Libre · ${freeOne.free_since ? `desde las ${hourLabel(freeOne.free_since)}` : "ahora"}`, t.amber, "Tu equipo",
                        freeOne.id === data.me.id ? "Estás libre: asígnate otro" : `${freeOne.name} está libre: asígnale otro`, <>
                            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                                Hoy lleva {freeOne.done} de {freeOne.goal}{freeOne.left !== null ? ` y le quedan ${leftLabel(freeOne.left)} de su horario` : ""}.
                                {freeOne.done >= freeOne.goal ? " Ya cumplió su meta: con otro, adelanta trabajo." : " Que no se quede sin trabajo."}
                            </Typography>
                            {firstAssign ? <>
                                <Typography sx={{ fontSize: 14, mt: 1.25, overflowWrap: "anywhere" }}>
                                    El siguiente: <b style={{ fontWeight: 600 }}>{firstAssign.code}</b> · {firstAssign.product} · {whatOf(firstAssign)} · {when(firstAssign).text}
                                </Typography>
                                <NumberedSteps label="Cómo hacerlo" steps={[`Toca «Asignar»: viene elegido ${freeOne.id === data.me.id ? "tú" : freeOne.name}.`, "Le llega en «Mis encargos» con su plazo y todo el encargo."]} />
                                <Box sx={{ mt: 2 }}>
                                    <AssignButton<EditorBatch> primary {...assignOf(firstAssign)} madeBy={freeOne.id} editors={data.editors} current={null}
                                        url={`/editor/queue/${firstAssign.id}/editor`} allowNone onDone={() => changed(`${firstAssign.code} asignado.`)} />
                                </Box>
                            </> : firstAdvance ? <>
                                <Typography sx={{ fontSize: 14, mt: 1.25, overflowWrap: "anywhere" }}>
                                    No hay nada sin asignar. Lo siguiente para adelantar: <b style={{ fontWeight: 600 }}>{firstAdvance.product}</b>. {firstAdvance.why}
                                </Typography>
                                <NumberedSteps label="Cómo hacerlo" steps={[`Toca «Adelantar»: el sistema escribe el encargo y se lo da a ${freeOne.id === data.me.id ? "ti" : freeOne.name}.`, "Le llega en «Mis encargos» con su plazo."]} />
                                <Button variant="contained" disableElevation onClick={() => setAdvanceFor({ item: firstAdvance, preset: freeOne.id })}
                                    sx={{ ...inkSx(t), ...tapSx, mt: 2, width: { xs: "100%", sm: "auto" } }}>
                                    {freeOne.id === data.me.id ? "Adelantar y hacerlo yo" : `Adelantar y dárselo a ${freeOne.name}`}
                                </Button>
                            </> : (
                                <Typography sx={{ fontSize: 14, mt: 1.25 }}>
                                    No hay nada sin asignar ni para adelantar en las próximas 2 semanas. Si pasa seguido, avísale al dueño.
                                </Typography>
                            )}
                        </>)
                    : nextReview ? missionFrame(`Por revisar · ${when(nextReview).text}`, signal(t, when(nextReview).level), `${nextReview.product}${angleOf(nextReview) ? ` · ${angleOf(nextReview)}` : ""}`,
                    `Revisa ${nextReview.code}: lo entregó ${nextReview.deliveries.find((d) => d.review === "pending")?.editor ?? nextReview.editor ?? "el editor"}`, <>
                        {nextReview.task && <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>Lo que había que hacer: {nextReview.task.title}</Typography>}
                        <NumberedSteps label="Cómo revisar" steps={[
                            `Mira ${nextReview.pieces.length === 1 ? "la pieza" : `las ${nextReview.pieces.length} piezas`} en grande, una por una.`,
                            "En cada una toca «Está bien» o «Cambiar algo» y escribe qué cambiar.",
                            "Aprueba (pasa a la banca) o devuélvelo con los cambios.",
                        ]} />
                        <Button variant="contained" disableElevation startIcon={<RateReviewRounded />} onClick={() => setReviewId(nextReview.id)}
                            sx={{ ...inkSx(t), ...tapSx, mt: 2, width: { xs: "100%", sm: "auto" } }}>Revisar {nextReview.code}</Button>
                    </>)
                    : nextAssign ? missionFrame(`${nextAssign.sent_back ? "Te lo devolvió el dueño" : "Sin asignar"} · ${when(nextAssign).text}`, signal(t, when(nextAssign).level), `${nextAssign.product}${angleOf(nextAssign) ? ` · ${angleOf(nextAssign)}` : ""}`,
                        nextAssign.sent_back ? `Asigna ${nextAssign.code} para corregirlo` : `Asigna ${nextAssign.code}: ${whatOf(nextAssign)}`, <>
                            {/* .148: lo devolvió el dueño desde la banca: su nota y las piezas a corregir */}
                            <Returned b={nextAssign} />
                            <TaskDetail b={nextAssign} />
                            {nextAssign.need && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Por qué hace falta: {nextAssign.need}</Typography>}
                            <NumberedSteps label="Cómo asignar" steps={nextAssign.sent_back
                                ? [`Toca «Asignar»: viene elegido ${nextAssign.sent_back.editor ?? "el que lo hizo"}; puedes dárselo a otro (o a ti).`, "Le llega como «Te lo devolvieron», con la nota del dueño y las piezas a corregir."]
                                : ["Toca «Asignar» y elige quién lo hace (puedes ser tú).", "Le llega en «Mis encargos» con su plazo y todo el encargo."]} />
                            <Box sx={{ mt: 2 }}><AssignButton<EditorBatch> primary {...assignOf(nextAssign)} editors={data.editors} current={null} url={`/editor/queue/${nextAssign.id}/editor`} allowNone onDone={() => changed(`${nextAssign.code} asignado.`)} /></Box>
                        </>)
                    : empty("Todo en orden: nada por revisar ni asignar", "Cuando alguien entregue o llegue un encargo nuevo, aparece aquí.")}

                <TeachCard teach={data.teach} left={toTeach.reduce((n, x) => n + x.n, 0)} first={toTeach[0]?.b.code ?? null} onOpen={() => setReviewId(toTeach[0].b.id)} />

                {/* .175: cada uno hoy contra la meta, si está libre y su horario (el de sus editores lo pone el líder) */}
                <TeamStrip team={data.team ?? []} meId={data.me.id} base="/editor/team" onChanged={load} />

                {/* .93: "Por revisar", siempre a la vista; tocar un encargo abre la ventana de revisar */}
                <Section dot={t.amber} name="Por revisar" hint={lists.toReview.length ? "toca uno para revisarlo" : undefined} mt={3}>
                    {lists.toReview.length === 0 ? (
                        <Typography sx={{ fontSize: 14, color: t.muted }}>Nada por revisar: cuando un editor entregue, aparece aquí.</Typography>
                    ) : lists.toReview.map((b) => (
                        <BatchRow key={b.id} b={b} dot={t.amber} open={openId === b.id} onToggle={() => toggle(b.id)} onOpen={b.can.review ? () => setReviewId(b.id) : undefined}
                            sub={b.can.review ? `Lo entregó ${b.deliveries.find((d) => d.review === "pending")?.editor ?? b.editor ?? "el editor"}${b.sent_back ? " · lo devolvió el dueño" : ""} · ${when(b).text}` : "Es tu entrega: la revisa el dueño"}
                            action={b.can.review ? <RowButton icon={<RateReviewRounded />} onClick={() => setReviewId(b.id)}>Revisar</RowButton> : undefined} />
                    ))}
                </Section>

                <Box sx={{ mt: 3 }}>
                    <ForecastCard f={data.forecast} compact />
                    <NeedsList batches={data.batches} unfilled={data.unfilled ?? []} today={today} correctionsDays={corrections} onOpen={openFromNeeds}
                        after={<AdvanceList items={(data.advance ?? []).filter((a) => a.kind !== "new")} queued={data.queued ?? 0} team={data.team ?? []}
                            onDone={(m) => changed(m)} onBlocked={load} />} />
                </Box>

                {lists.toAssign.length > 0 && (
                    <Section dot={t.gray} name="Sin asignar" hint="lo más urgente arriba">
                        {lists.toAssign.map((b) => (
                            <BatchRow key={b.id} b={b} dot={signal(t, when(b).level)} open={openId === b.id} onToggle={() => toggle(b.id)}
                                sub={`${b.sent_back ? "Te lo devolvió el dueño · " : ""}${whatOf(b)} · ${when(b).text}${noteOf(b)}`}
                                action={<AssignButton<EditorBatch> asLink {...assignOf(b)} editors={data.editors} current={null} url={`/editor/queue/${b.id}/editor`} allowNone onDone={() => changed(`${b.code} asignado.`)} />} />
                        ))}
                    </Section>
                )}
                {lists.working.length > 0 && (
                    <Section dot={t.ink} name="En curso" hint="asignados o en producción">
                        {lists.working.map((b) => (
                            <BatchRow key={b.id} b={b} dot={signal(t, when(b).level)} open={openId === b.id} onToggle={() => toggle(b.id)}
                                sub={`${whatOf(b)} · lo hace ${b.editor ?? "—"}${b.status === "approved" ? " (sin empezar)" : ""}${b.returned ? " · corrigiendo" : ""} · ${when(b).text}${noteOf(b)}`}
                                extra={b.can.assign ? <AssignButton<EditorBatch> asLink {...assignOf(b)} editors={data.editors} current={b.editor_id} url={`/editor/queue/${b.id}/editor`} allowNone={b.status === "approved"} onDone={() => changed()} /> : undefined} />
                        ))}
                    </Section>
                )}
                {/* .99 (dueño: "la banca… que le aparezca en el menú del lado izquierdo"): la banca tiene su pantalla; aquí, una línea */}
                <Box sx={{ ...cardSx(t), p: "12px 14px", mt: 3, display: "flex", gap: 1.25, alignItems: "center", flexWrap: "wrap" }}>
                    <Dot color={t.green} size={9} />
                    <Typography sx={{ fontSize: 15, flex: 1, minWidth: 180 }}>
                        En banca: <b style={{ fontWeight: 600 }}>{plural(lists.bank.length, "batch listo", "batches listos")}</b> para lanzar
                    </Typography>
                    <Link component={RouterLink} to="/editor/banca" sx={{ color: t.ink, fontSize: 14 }}>Ver la banca y cargar batches</Link>
                </Box>
                {dialogs}
            </>,
        );
    }

    // ---------- Mis encargos: ¿qué entrego ahora? ----------
    const mission = lists.todo[0];
    const rest = lists.todo.slice(1);
    const lateMine = late(lists.todo);
    // .94: los ganadores de la última semana que todavía no se celebraron
    const winKey = (w: { code: string; at: string }) => `${w.code}@${w.at}`;
    const newWins = (data.game?.me.recent_wins ?? []).filter((w) => !seenWins.includes(winKey(w)));
    const dismissWins = () => {
        const all = [...seenWins, ...newWins.map(winKey)].slice(-50);
        setSeenWins(all);
        try { localStorage.setItem(WINS_KEY, JSON.stringify(all)); } catch { /* sin almacenamiento: vuelve a salir la próxima vez */ }
    };
    const missionSteps = (b: EditorBatch) => b.returned ? [
        `Cambia lo que pidió ${b.returned.by ?? "el líder"} (arriba).`,
        b.uploads ? "Toca «Entregar de nuevo» y sube solo las piezas que cambiaste: las demás quedan como estaban." : "Toca «Entregar de nuevo» y pega el enlace de las piezas que cambiaste.",
        "Revisa el formato de cada una y entrega.",
    ] : [
        `Haz ${b.pieces.length === 1 ? "la pieza" : `las ${b.pieces.length} piezas`}: ${b.pieces.map((p) => p.code).filter(Boolean).join(", ")}.`,
        b.uploads ? "Toca «Entregar» y sube el archivo de cada pieza: se nombra solo." : "Sube cada video a Drive con su código y toca «Entregar» para pegar los enlaces.",
        "Elige el formato de cada una (testimonio, UGC, venta directa…) y entrega.",
    ];
    return frame(
        <>
            {header("Mis encargos", "Lo más urgente primero")}
            {leader && (data.pending.to_review > 0 || data.pending.to_assign > 0) && (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                    En el equipo: {[data.pending.to_review > 0 && `${data.pending.to_review} por revisar`, data.pending.to_assign > 0 && `${data.pending.to_assign} sin asignar`].filter(Boolean).join(" · ")}
                    {" · "}<Link component={RouterLink} to="/editor/equipo" sx={{ color: t.ink }}>Ir a Encargos del equipo</Link>
                </Typography>
            )}
            <Scoreboard tiles={[
                { label: "Por entregar", value: lists.todo.length, help: "Tus encargos asignados que todavía no entregaste (también lo que te devolvieron)." },
                { label: "Atrasados", value: lateMine, color: lateMine ? t.red : undefined, help: "Los que pasaron su fecha de entrega (o de correcciones, si te los devolvieron)." },
                { label: "Racha a tiempo", value: plural(data.game?.me.streak ?? 0, "día", "días"), color: (data.game?.me.streak ?? 0) > 0 ? t.green : undefined,
                    help: "Días seguidos entregando a tiempo todo lo que vencía ese día. Un día sin entregas no la corta; uno tarde, sí." },
            ]} />
            {data.game && (
                <GameLine items={[
                    { text: data.game.me.first.total ? `Este mes: ${data.game.me.first.ok} de ${data.game.me.first.total} aprobados a la primera` : "Este mes: todavía sin revisiones",
                        help: "De tus encargos revisados este mes, cuántos se aprobaron sin devolverte nada." },
                    { text: `${plural(data.game.me.winners, "ganador", "ganadores")} en Meta`, help: "Tus creativos que ganaron en Meta este mes." },
                ]} link={<Link component={RouterLink} to="/editor/resultados" sx={{ color: t.ink }}>Mis resultados</Link>} />
            )}
            {/* La meta de hoy solo la ve el líder; el editor de video ve su horario: si termina, su líder le manda más */}
            {data.me_today && (data.me.leader ? <GoalMeter today={data.me_today} /> : (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                    {data.me_today.schedule_text ? `Tu horario: ${data.me_today.schedule_text}` : "Sin horario todavía: pídele a tu líder que lo ponga."}
                </Typography>
            ))}
            {newWins.length > 0 && (
                <Box role="status" sx={{ mt: 2, p: "12px 14px", borderRadius: "10px", display: "flex", gap: 1.25, alignItems: "center", bgcolor: t.greenSoft, color: t.greenInk, ...appear }}>
                    <EmojiEventsRounded />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontSize: 15, fontWeight: 600, color: "inherit" }}>
                            {newWins.length === 1 ? `¡Tu ${newWins[0].code} ganó en Meta!` : `¡Ganaron en Meta: ${newWins.map((w) => w.code).join(", ")}!`}
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: "inherit" }}>
                            {newWins.length === 1 ? "Es un ganador." : "Son ganadores."} <Link component={RouterLink} to="/editor/resultados" sx={{ color: "inherit" }}>Ver mis resultados</Link>
                        </Typography>
                    </Box>
                    <IconButton aria-label="Listo, ya lo vi" onClick={dismissWins} sx={{ color: "inherit", width: 44, height: 44 }}><CloseRounded /></IconButton>
                </Box>
            )}
            {mission ? missionFrame(
                `${mission.returned ? "Te lo devolvieron" : `Encargo 1 de ${lists.todo.length}`} · ${when(mission).text}`, signal(t, when(mission).level),
                `${mission.product}${angleOf(mission) ? ` · ${angleOf(mission)}` : ""}`,
                mission.returned ? `Corrige ${mission.code} y entrégalo de nuevo` : `Haz y entrega ${mission.code}: ${whatOf(mission)}`, <>
                    {mission.returned ? mission.task && <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>Era: {mission.task.title}</Typography>
                        : <OrderList pieces={mission.pieces} format={mission.format} />}
                    <Returned b={mission} />
                    {mission.suggested_reference && <SuggestedRef r={mission.suggested_reference} />}
                    <CareBox care={mission.care} />
                    <NumberedSteps label="Pasos para entregar" steps={missionSteps(mission)} />
                    {mission.goal && <Typography sx={{ fontSize: 14, mt: 1, overflowWrap: "anywhere" }}><b style={{ fontWeight: 600 }}>Lo que buscamos:</b> {mission.goal}</Typography>}
                    {draftOf(mission) && <Typography role="status" sx={{ fontSize: 14, fontWeight: 600, mt: 2 }}>{draftOf(mission)?.text}</Typography>}
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }} sx={{ mt: draftOf(mission) ? 1 : 2 }}>
                        <Button variant="contained" disableElevation startIcon={<UploadRounded />} onClick={() => setDeliverId(mission.id)} disabled={!mission.can.deliver}
                            sx={{ ...inkSx(t), ...tapSx }}>{mission.returned ? "Entregar de nuevo" : "Entregar"}</Button>
                        <TextAction onClick={() => setMissionOpen((o) => !o)} aria-expanded={missionOpen} sx={{ fontSize: 14, alignSelf: { xs: "center", sm: "auto" } }}>
                            {missionOpen ? "Ocultar el encargo" : "Ver todo el encargo"}
                        </TextAction>
                    </Stack>
                    <Collapse in={missionOpen} unmountOnExit>
                        <Box sx={{ mt: 1.5, pt: 1.5, borderTop: `1px solid ${t.line}` }}>
                            <BriefDetail b={mission} hideSuggested hideOrder={!mission.returned} />
                            <DeliveriesList deliveries={mission.deliveries} />
                            <Stack direction="row" columnGap={2} flexWrap="wrap" sx={{ mt: 1, fontSize: 14 }}>
                                <CopyBrief text={mission.brief} asLink />
                                {mission.can.assign && <AssignButton<EditorBatch> asLink {...assignOf(mission)} editors={data.editors} current={mission.editor_id} url={`/editor/queue/${mission.id}/editor`} allowNone={mission.status === "approved"} onDone={() => changed()} />}
                            </Stack>
                        </Box>
                    </Collapse>
                </>)
                : empty("Estás al día: no tienes encargos por entregar", data.me_today?.free
                    ? (leader ? "Estás libre: asígnate otro en «Encargos del equipo» (o adelanta uno)." : "¡Bien! Ya le avisamos a tu líder: te manda el siguiente.")
                    : "Cuando te asignen uno, aparece aquí con su plazo y todo lo que necesitas.")}

            {rest.length > 0 && (
                <Section dot={t.ink} name="Lo que sigue" hint="por fecha">
                    {rest.map((b) => (
                        <BatchRow key={b.id} b={b} dot={signal(t, when(b).level)} open={openId === b.id} onToggle={() => toggle(b.id)}
                            sub={`${b.returned ? "Te lo devolvieron · " : ""}${draftOf(b) ? `${draftOf(b)?.short} · ` : ""}${whatOf(b)} · ${when(b).text}`}
                            action={b.can.deliver ? <RowButton icon={<UploadRounded />} onClick={() => setDeliverId(b.id)}>Entregar</RowButton> : undefined}
                            extra={b.can.assign ? <AssignButton<EditorBatch> asLink {...assignOf(b)} editors={data.editors} current={b.editor_id} url={`/editor/queue/${b.id}/editor`} allowNone={b.status === "approved"} onDone={() => changed()} /> : undefined} />
                    ))}
                </Section>
            )}
            {lists.inReview.length > 0 && (
                <Section dot={t.amber} name="Esperando revisión" hint="ya los entregaste">
                    {lists.inReview.map((b) => (
                        <BatchRow key={b.id} b={b} dot={t.amber} open={openId === b.id} onToggle={() => toggle(b.id)}
                            sub={b.review_by_owner ? "Lo revisa el dueño" : `Lo revisa el líder${b.delivered_at ? ` · entregado el ${dateTime(b.delivered_at)}` : ""}`} />
                    ))}
                </Section>
            )}
            {lists.done.length > 0 && (
                <Box sx={{ mt: 3, fontSize: 14 }}>
                    <TextAction onClick={() => setShowDone((s) => !s)} aria-expanded={showDone} sx={{ color: t.muted }}>
                        {showDone ? "Ocultar los terminados" : `Ver los terminados de los últimos 14 días (${lists.done.length})`}
                    </TextAction>
                    <Collapse in={showDone} unmountOnExit>
                        <Box sx={{ mt: 1 }}>
                            {lists.done.map((b) => (
                                <BatchRow key={b.id} b={b} dot={b.status === "discarded" ? t.gray : t.green} open={openId === b.id} onToggle={() => toggle(b.id)}
                                    sub={`${b.status_label}${b.status_at ? ` desde el ${dateTime(b.status_at)}` : ""}`} />
                            ))}
                        </Box>
                    </Collapse>
                </Box>
            )}
            {dialogs}
        </>,
    );
};
