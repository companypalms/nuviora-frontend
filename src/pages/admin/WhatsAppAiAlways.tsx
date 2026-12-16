// src/pages/admin/WhatsAppAiAlways.tsx
// «IA en WhatsApp» › «Atiende a todos» (solo el Admin): la etapa E de la IA en WhatsApp. La IA atiende primero a todos, también
// en horario, pero SOLO los temas del manual que el dueño suelta («La IA lo atiende siempre»). Lo demás lo atienden las
// vendedoras, como siempre.
// La pregunta de la pestaña: «¿Qué temas atiende ya la IA, cuáles suelto ahora y cómo le va?»
// Nace apagada (el interruptor y cada tema quedan en la auditoría). El juego: «La IA atiende N de M temas», la misión de ahora
// (soltar el que está «Listo para soltar», o mirar el que se frenó solo) y el marcador (atendidas, pasaron a una vendedora,
// entregados). Cada tema dice si está listo (la meta de la etapa C y lo de noche de la etapa D) y, si la IA lo atiende, lo
// medido antes y lo de ahora: si empeora, el freno lo apaga solo y lo avisa en «Tu día».
import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Box, Button, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, atWhen, dateTime } from "../../components/meta-ads/metaAds";
import { appear, cardSx, inkSx, lineSx, plural, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { Dot, Scoreboard, Section, TextAction } from "../../components/ui/designParts";

type Counts = { used: number; edited: number; ignored: number };
type After = { orders: number; delivered: number; lost: number; open: number };
type Reason = { code: string; label: string; n: number };
type State = "on" | "ready" | "measuring" | "worse" | "braked";
type Topic = {
    id: number; kind: string; topic: string; product: string | null; answer: string; on: boolean; on_at: string | null; night: boolean;
    state: State;
    suggestions: Counts & { ready: boolean };
    night_measure: { sent: number; orders: number; closed: number; delivered: number; lost: number; worse: boolean };
    sent: number;
    baseline: {
        lost: number | null; lost_source: string | null; complaints: number | null; complaints_source: string | null;
        handoffs: number | null; handoffs_source: string | null;
    } | null;
    now: { answers: number; complaints: number; handoffs: number; closed: number; lost: number } | null;
    brake: { at: string; kind: string | null; label: string | null; text: string | null } | null;
};
type Recent = {
    id: number; at: string | null; status: "sent" | "person"; reason: string | null; text: string | null; example: boolean;
    order: string | null; order_status: string | null; follow: "replied" | "attended" | "seller" | null;
};
type Board = {
    mode: "ai" | "example" | "off";
    settings: { enabled: boolean; daily: number };
    daily_range: [number, number];
    switched: { on: boolean; at: string | null; by: string | null } | null;
    secret: boolean;
    migrated: boolean;
    hours: { from: number; to: number; off_now: boolean };
    night_on: boolean;
    marked: number;
    ready: number;
    today: { asked: number; sent: number; daily: number; tokens_in: number; tokens_out: number; usd: number | null };
    days: number;
    goal: { uses: number; rate: number };
    brake_rules: {
        days: number; settle_days: number; min_answers: number; min_closed: number; lost_points: number; complaint_points: number;
        complaint_min: number; handoff_points: number;
    };
    score: {
        sent: number; person: number; not_theirs: number;
        reasons: Reason[]; not_theirs_reasons: Reason[];
        after: { sent: After; person: After };
        follow: { seller: number; replied: number; attended: number };
    };
    topics: Topic[];
    brakes: { id: number; item_id: number; at: string | null; text: string }[];
    recent: Recent[];
};

const thousands = (n: number) => n.toLocaleString("es-VE");
const pct = (n: number | null) => (n === null ? "sin medida" : `${Math.round(n)} %`);
const rate = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);
const SOURCE: Record<string, string> = {
    topic: "de este tema", general: "de todos los temas", answers: "de las vendedoras, todos los temas", sellers: "de todos los pedidos de las vendedoras",
    default: "de entrada", none: "sin medida",
};
/** La misión «se frenó solo» se muestra arriba solo el primer día (después queda en «Se frenaron solos»). */
const BRAKE_MISSION_HOURS = 24;
/**
 * Los frenos que el dueño ya vio («Entendido»), en este navegador: «id@cuándo se frenó». Es solo para no volver a mostrar la misión;
 * no es una decisión (el tema ya quedó apagado y el freno quedó en la auditoría). Sin almacenamiento, la misión vuelve al recargar.
 */
const SEEN_KEY = "nuviora.ia-todos.frenos-vistos";
const brakeKey = (id: number, at: string) => `${id}@${at}`;
const readSeen = (): string[] => {
    try {
        const saved = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
        return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : [];
    } catch {
        return [];
    }
};
const writeSeen = (keys: string[]) => {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(keys.slice(-50))); } catch { /* sin almacenamiento */ }
};

/** Los grupos de la lista de temas, en su orden (cada estado con su color y su palabra: el color nunca va solo). */
const GROUPS: { state: State; name: string; hint: string }[] = [
    { state: "on", name: "La IA los atiende", hint: "en horario y de noche" },
    { state: "ready", name: "Listos para soltar", hint: "la medición lo justifica" },
    { state: "braked", name: "Se frenaron solos", hint: "empeoraron" },
    { state: "worse", name: "De noche se cayeron más", hint: "mejor no soltarlos" },
    { state: "measuring", name: "Todavía midiendo", hint: "sin la meta" },
];

/** Una línea con su punto de color y su palabra (el color nunca va solo). */
const Signal: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.75 }}>
        <Box sx={{ pt: "5px" }}><Dot color={color} size={8} /></Box>
        <span>{children}</span>
    </Stack>
);

/** La barra del juego: cuántos temas atiende ya la IA. */
const Progress: React.FC<{ done: number; of: number; t: Tokens; label: string }> = ({ done, of, t, label }) => (
    <Box role="progressbar" aria-label={label} aria-valuenow={done} aria-valuemin={0} aria-valuemax={of}
        sx={{ mt: 0.75, height: 8, borderRadius: 4, bgcolor: t.soft, overflow: "hidden" }}>
        <Box sx={{ height: "100%", width: `${of > 0 ? Math.min(100, (done / of) * 100) : 0}%`, bgcolor: t.green, transition: "width 200ms",
            "@media (prefers-reduced-motion: reduce)": { transition: "none" } }} />
    </Box>
);

/** «De los N pedidos…: X entregados · Y cancelados o rechazados · Z en marcha». */
const AfterLine: React.FC<{ label: string; a: After; t: Tokens }> = ({ label, a, t }) => (
    <Typography sx={{ fontSize: 13, mt: 0.5 }}>
        {label}: {a.orders === 0 ? <Box component="span" sx={{ color: t.muted }}>todavía ninguno</Box> : (
            <>
                {plural(a.orders, "pedido", "pedidos")} · <Box component="span" sx={{ color: a.delivered ? t.green : undefined }}>{plural(a.delivered, "entregado", "entregados")}</Box>
                {" · "}{a.lost} cancelados o rechazados · {a.open} en marcha
            </>
        )}
    </Typography>
);

/** Los porqués, cada uno con cuántas veces pasó. */
const ReasonList: React.FC<{ reasons: Reason[]; t: Tokens }> = ({ reasons, t }) => (
    <Box component="ul" sx={{ p: 0, m: 0 }}>
        {reasons.map((r) => (
            <Box component="li" key={r.code} sx={{ listStyle: "none", py: 0.75, borderTop: `1px solid ${t.line}`, fontSize: 13 }}>
                <Stack direction="row" justifyContent="space-between" spacing={1}>
                    <span>{r.label}</span>
                    <Box component="span" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{r.n}</Box>
                </Stack>
            </Box>
        ))}
    </Box>
);

/** Lo que mide un tema: la guía de las etapas C y D y, si la IA lo atiende, lo de antes contra lo de ahora (lo que mira el freno). */
const TopicMeasure: React.FC<{ x: Topic; t: Tokens; goal: Board["goal"]; rules: Board["brake_rules"] }> = ({ x, t, goal, rules }) => {
    const c = x.suggestions;
    const decided = c.used + c.edited + c.ignored;
    const n = x.night_measure;
    return (
        <Box sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
            <div>
                {decided > 0 ? `Las vendedoras usaron su sugerencia tal cual ${c.used} de ${decided} veces (${rate(c.used, decided)} %).` : "Las vendedoras todavía no usaron su sugerencia."}
                {!c.ready && ` Meta para soltarlo: ${goal.uses} con el ${goal.rate} % tal cual.`}
            </div>
            <div>
                {n.sent > 0
                    ? `De noche la contestó sola ${plural(n.sent, "vez", "veces")}` + (n.closed > 0 ? `: de ${plural(n.closed, "pedido cerrado", "pedidos cerrados")}, ${n.lost} se cayeron (${rate(n.lost, n.closed)} %).` : ".")
                    : "De noche todavía no la contestó sola."}
            </div>
            {x.on && x.baseline && x.now && (
                <Box sx={{ mt: 0.5, pt: 0.5, borderTop: `1px solid ${t.line}` }}>
                    <div>
                        Antes de soltarlo: se caían {pct(x.baseline.lost)} ({SOURCE[x.baseline.lost_source ?? "none"] ?? ""}), quejas {pct(x.baseline.complaints)}
                        {" "}({SOURCE[x.baseline.complaints_source ?? "none"] ?? ""}), pedían una persona {pct(x.baseline.handoffs)} ({SOURCE[x.baseline.handoffs_source ?? "none"] ?? ""}).
                    </div>
                    <div>
                        {x.now.answers > 0
                            ? `Ahora (${rules.days} días): ${plural(x.now.answers, "respuesta", "respuestas")}, ${plural(x.now.complaints, "queja", "quejas")} (${rate(x.now.complaints, x.now.answers)} %), `
                                + `${x.now.handoffs} pidieron una persona (${rate(x.now.handoffs, x.now.answers)} %)`
                            : `Ahora (${rules.days} días): todavía sin respuestas`}
                        {x.now.closed > 0 ? `; de ${plural(x.now.closed, "pedido cerrado", "pedidos cerrados")}, ${x.now.lost} se cayeron (${rate(x.now.lost, x.now.closed)} %).` : "."}
                    </div>
                </Box>
            )}
        </Box>
    );
};

/** Un tema del manual: su respuesta aprobada, su estado, lo que mide y «La IA lo atiende siempre». */
const TopicRow: React.FC<{
    x: Topic; t: Tokens; goal: Board["goal"]; rules: Board["brake_rules"]; busy: boolean; confirming: boolean;
    onToggle: (x: Topic) => void; onAsk: (x: Topic | null) => void;
}> = ({ x, t, goal, rules, busy, confirming, onToggle, onAsk }) => {
    const color = { on: t.green, ready: t.green, braked: t.red, worse: t.amber, measuring: t.gray }[x.state];
    const word = {
        on: `La IA lo atiende siempre${x.sent ? ` · ${plural(x.sent, "respuesta", "respuestas")}` : ""}`,
        ready: "Listo para soltar",
        braked: `Se frenó solo${x.brake?.label ? `: ${x.brake.label.toLowerCase()}` : ""}`,
        worse: "De noche se cayó más que lo de las vendedoras",
        measuring: "Todavía midiendo",
    }[x.state];
    const focus = { "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } };
    return (
        <Box component="li" sx={{ ...cardSx(t), ...appear, listStyle: "none", p: "10px 14px", mb: 1 }}>
            <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="baseline">
                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{x.topic}</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted, whiteSpace: "nowrap" }}>{x.product ?? "Para todos"}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>Contesta: «{x.answer}»</Typography>
            <Signal color={color}>{word}{x.night && !x.on ? " · de noche la contesta sola" : ""}</Signal>
            {x.state === "braked" && x.brake?.text && (
                <Typography sx={{ fontSize: 12, mt: 0.5, pl: 1, borderLeft: `3px solid ${t.red}`, overflowWrap: "anywhere" }}>
                    {x.brake.text} {x.brake.at && <Box component="span" sx={{ color: t.muted }}>({dateTime(x.brake.at)})</Box>}
                </Typography>
            )}
            <TopicMeasure x={x} t={t} goal={goal} rules={rules} />
            {confirming ? (
                <Box role="alertdialog" aria-label={`Soltar «${x.topic}»`} sx={{ mt: 1, p: 1, borderLeft: `3px solid ${t.amber}`, bgcolor: t.soft, borderRadius: "6px" }}>
                    <Typography sx={{ fontSize: 13 }}>
                        {x.state === "worse"
                            ? "De noche, los pedidos de este tema se cayeron más que los de las vendedoras. ¿Lo sueltas igual? El freno lo apaga solo si empeora."
                            : x.state === "braked"
                                ? "Este tema se frenó solo porque empeoró. ¿Lo sueltas otra vez? Se vuelve a medir desde cero y el freno sigue cuidándolo."
                                : "Todavía no llega a la meta de «Listo para soltar». ¿Lo sueltas igual? El freno lo apaga solo si empeora."}
                    </Typography>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                        <Button variant="contained" disableElevation onClick={() => onToggle(x)} disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", ...focus }}>
                            Sí, soltarlo
                        </Button>
                        <Button variant="outlined" onClick={() => onAsk(null)} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", ...focus }}>
                            Mejor no
                        </Button>
                    </Stack>
                </Box>
            ) : (
                <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1 }}>
                    {x.on ? (
                        <Button variant="outlined" onClick={() => onToggle(x)} disabled={busy} aria-pressed
                            sx={{ ...lineSx(t), ...tapSx, textTransform: "none", ...focus }}>
                            Que ya no lo atienda
                        </Button>
                    ) : (
                        <Button variant={x.state === "ready" ? "contained" : "outlined"} disableElevation aria-pressed={false} disabled={busy}
                            onClick={() => (x.state === "ready" ? onToggle(x) : onAsk(x))}
                            sx={{ ...(x.state === "ready" ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", ...focus }}>
                            Que la IA lo atienda siempre
                        </Button>
                    )}
                </Stack>
            )}
        </Box>
    );
};

export const AlwaysPanel: React.FC = () => {
    const t = useTokens();
    const [board, setBoard] = useState<Board | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [dailyText, setDailyText] = useState("");
    const [asking, setAsking] = useState<number | null>(null);
    const [showRules, setShowRules] = useState(false);
    const [seenBrakes, setSeenBrakes] = useState<string[]>(readSeen);
    const [, setParams] = useSearchParams();

    const show = useCallback((b: Board) => { setBoard(b); setDailyText(String(b.settings.daily)); }, []);
    const load = useCallback(() => {
        setError(null);
        return api<Board>("/attention/always").then(show).catch((e) => setError((e as Error).message));
    }, [show]);
    useEffect(() => { load(); }, [load]);

    /** Lo que falta para que atienda de verdad (la tarjeta lo dice con su punto de color). */
    const missing = (b: Board) => !b.secret || b.mode === "off" || b.marked === 0 || !b.migrated;

    const save = async (changes: { enabled?: boolean; daily?: number }, done: string) => {
        setSaving(true);
        try {
            const b = await api<Board>("/attention/always/settings", "PUT", changes);
            show(b);
            if (changes.enabled && missing(b)) toast.info("Encendida, pero todavía no atiende: falta lo que dice la tarjeta.");
            else toast.success(done);
        } catch (e) {
            toast.error(`No se guardó: ${(e as Error).message}`);
        } finally {
            setSaving(false);
        }
    };

    const toggle = async (x: Topic) => {
        setSaving(true);
        try {
            show(await api<Board>(`/attention/always/topics/${x.id}`, "PUT", { on: !x.on }));
            setAsking(null);
            toast.success(x.on ? `«${x.topic}»: vuelve a las vendedoras.` : `«${x.topic}»: la IA lo atiende siempre. El freno lo cuida.`);
        } catch (e) {
            toast.error(`No se guardó: ${(e as Error).message}`);
        } finally {
            setSaving(false);
        }
    };

    if (error && !board) {
        return (
            <Box role="alert" sx={{ ...cardSx(t), p: 3, mt: 2 }}>
                <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                    <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir «Atiende a todos»</Typography></Stack>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Revisa tu conexión y vuelve a intentar.</Typography>
                <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={() => load()}>Reintentar</Button>
                <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
            </Box>
        );
    }
    if (!board) {
        return (
            <Box aria-busy="true" aria-label="Cargando «Atiende a todos»">
                <Skeleton variant="rounded" height={170} sx={{ mt: 2 }} />
                <Skeleton variant="rounded" height={64} sx={{ mt: 2 }} />
                <Skeleton variant="rounded" height={120} sx={{ mt: 2 }} />
            </Box>
        );
    }

    const on = board.settings.enabled;
    const s = board.score;
    const [min, max] = board.daily_range;
    const daily = Number(dailyText);
    const dailyOk = Number.isInteger(daily) && daily >= min && daily <= max;
    const dailyChanged = dailyText.trim() !== String(board.settings.daily);
    const blocked = missing(board);
    const r = board.brake_rules;
    // la misión de ahora: lo que se frenó solo en las últimas 24 horas primero (hasta «Entendido», que se recuerda en este
    // navegador); si no, el primer tema listo para soltar
    const braked = board.topics.find((x) => x.state === "braked" && !!x.brake?.at && !seenBrakes.includes(brakeKey(x.id, x.brake.at))
        && Date.now() - new Date(x.brake.at).getTime() < BRAKE_MISSION_HOURS * 3600 * 1000);
    const seeBrake = (x: Topic) => {
        if (!x.brake?.at) return;
        const keys = [...seenBrakes, brakeKey(x.id, x.brake.at)];
        setSeenBrakes(keys);
        writeSeen(keys);
    };
    const next = board.topics.find((x) => x.state === "ready");
    const focus = { "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } };

    return (
        <>
            <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, mt: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between">
                    <Box sx={{ minWidth: 0 }}>
                        <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>La IA atiende a todos</Typography>
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, mt: 0.25, flexWrap: "wrap" }}>
                            <Dot color={on ? (blocked ? t.amber : t.green) : t.gray} size={8} />
                            <span>{on ? (blocked ? "Encendida, pero todavía no atiende (mira abajo)" : "Encendida") : "Apagada"}</span>
                            {board.switched?.at && (
                                <Box component="span" sx={{ color: t.muted }}>
                                    · {board.switched.on ? "la encendió" : "la apagó"} {board.switched.by ?? "alguien"} {atWhen(board.switched.at)} (hora de Venezuela)
                                </Box>
                            )}
                        </Stack>
                    </Box>
                    {on ? (
                        <Button variant="outlined" onClick={() => save({ enabled: false }, "Apagada: todo lo atienden las vendedoras, como antes.")} disabled={saving}
                            sx={{ ...lineSx(t), ...tapSx, flex: "none", ...focus }}>
                            Apagar: todo a las vendedoras
                        </Button>
                    ) : (
                        <Button variant="contained" disableElevation onClick={() => save({ enabled: true }, "Encendida: la IA atiende los temas que soltaste, también en horario.")}
                            disabled={saving} sx={{ ...inkSx(t), ...tapSx, flex: "none", ...focus }}>
                            Encender
                        </Button>
                    )}
                </Stack>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>
                    Encendida, la IA le contesta primero al cliente que escribió, a cualquier hora, pero solo en los temas que tú sueltas abajo («La IA lo atiende
                    siempre») y solo si su pedido es simple: a domicilio, paga al recibir y todavía sin trabajar. Le sale tu respuesta aprobada del tema, tal cual
                    (con su nombre y el precio de hoy). Si pregunta si es un robot, se queja, habla de un pago o pide una persona, lo atiende la vendedora. El chat
                    queda en «Seguimiento» con «Respondida sola»; si el cliente no vuelve a escribir en 1 hora de trabajo, vuelve a «Atención» de su vendedora para
                    que lo llame. Nunca dice dólares ni la tasa, nunca dice que es una IA ni una persona, nunca le escribe primero a nadie y nunca confirma ni
                    mueve un pedido.
                </Typography>
                <Signal color={t.gray}>
                    El freno: si un tema empeora contra lo que se midió antes de soltarlo (se caen más pedidos, hay más quejas o más clientes piden una persona),
                    se apaga solo ese tema (también de noche, en «Atiende sola») y te lo dice en «Tu día».
                </Signal>
                {!board.secret && (
                    <Box role="alert">
                        <Signal color={t.red}>
                            Falta la clave secreta de Meta en el servidor (la firma de los mensajes): sin ella no atiende nada, porque no se puede saber si un mensaje viene
                            de verdad del cliente. Se pone al publicar, con la guía.
                        </Signal>
                    </Box>
                )}
                {!board.migrated && <Box role="alert"><Signal color={t.red}>Falta actualizar la base de datos del servidor (la migración de esta etapa).</Signal></Box>}
                {board.mode === "off" && <Box role="alert"><Signal color={t.red}>La IA no está configurada en este servidor: no atiende nada.</Signal></Box>}
                {board.mode === "example" && (
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 1 }}>
                        En esta PC no hay IA: contesta con el ejemplo (la respuesta del tema que más se parece). No se gasta nada.
                    </Typography>
                )}
                {board.marked === 0 && <Signal color={t.amber}>Todavía no soltaste ningún tema: no atiende nada. Suéltalos abajo cuando estén listos.</Signal>}
                {board.night_on && (
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 1 }}>
                        «Atiende sola» (de noche) también está encendida: de noche la IA contesta sus temas y los que sueltas aquí.
                    </Typography>
                )}

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "flex-start" }} sx={{ mt: 2 }}>
                    <TextField size="small" label="Tope por día" value={dailyText} onChange={(e) => setDailyText(e.target.value.replace(/\D/g, ""))}
                        error={!dailyOk} slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 4, "aria-describedby": "tope-todos-ayuda" } }}
                        sx={{ width: { xs: "100%", sm: 160 } }} />
                    {dailyChanged && (
                        <Button variant="outlined" onClick={() => save({ daily }, `Tope guardado: ${thousands(daily)} por día.`)} disabled={saving || !dailyOk}
                            sx={{ ...lineSx(t), ...tapSx }}>
                            Guardar el tope
                        </Button>
                    )}
                </Stack>
                <Typography id="tope-todos-ayuda" sx={{ fontSize: 12, color: dailyOk ? t.muted : t.red, mt: 0.5 }}>
                    {dailyOk
                        ? `Hoy: ${thousands(board.today.asked)} de ${thousands(board.today.daily)} consultas a la IA, ${thousands(board.today.sent)} salieron`
                            + ` · ${thousands(board.today.tokens_in)} tokens de entrada y ${thousands(board.today.tokens_out)} de salida`
                            + (board.today.usd !== null ? ` · unos $${board.today.usd.toLocaleString("es-VE", { maximumFractionDigits: 4 })}` : "")
                            + ". Al llegar al tope, lo demás queda para la vendedora."
                        : `El tope va de ${thousands(min)} a ${thousands(max)} por día.`}
                </Typography>
            </Box>

            <Scoreboard tiles={[
                { label: "Atendidas por la IA", value: s.sent, color: s.sent ? t.green : undefined,
                    help: `En los últimos ${board.days} días: los mensajes que la IA contestó sola con un tema que atiende siempre (en el chat dicen «Respondida sola»). No cuenta lo que contestó «Atiende sola» de noche, aunque sea con un tema de aquí: eso cuenta allá.` },
                { label: "Pasaron a una vendedora", value: s.person, color: s.person ? t.amber : undefined,
                    help: `En los últimos ${board.days} días: los mensajes que le tocaban a la IA (un pedido simple de un producto con un tema soltado, sin una vendedora conversando con él) y no contestó; los atendió la vendedora, cada uno con su porqué.` },
                { label: "Entregados de lo que atendió", value: `${s.after.sent.delivered} de ${s.after.sent.orders}`,
                    help: "De los pedidos cuyo cliente recibió una respuesta de la IA, cuántos ya se entregaron (cada pedido cuenta una vez)." },
            ]} />
            <Box sx={{ mt: 1.5 }} aria-live="polite">
                <AfterLine label="Qué pasó con los que atendió la IA" a={s.after.sent} t={t} />
                <AfterLine label="Qué pasó con los que le tocaban y pasaron a una vendedora" a={s.after.person} t={t} />
                {s.not_theirs > 0 && (
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                        Además, {plural(s.not_theirs, "mensaje no le tocaba", "mensajes no le tocaban")} (un pedido ya trabajado o en ruta, una vendedora conversando con
                        él, lo privado o lo del botón): los atendió la vendedora y no se comparan.
                    </Typography>
                )}
                {s.follow.seller > 0 && (
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                        {plural(s.follow.seller, "cliente no volvió a escribir y pasó a su vendedora", "clientes no volvieron a escribir y pasaron a su vendedora")} para que lo llame.
                    </Typography>
                )}
            </Box>

            <Box sx={{ mt: 2.5 }}>
                <Stack direction="row" justifyContent="space-between" sx={{ fontSize: 14 }}>
                    <Box component="span" sx={{ fontWeight: 600 }}>La IA atiende {board.marked} de {plural(board.topics.length, "tema", "temas")}</Box>
                    <Box component="span" sx={{ color: t.muted }}>{plural(board.ready, "listo para soltar", "listos para soltar")}</Box>
                </Stack>
                <Progress done={board.marked} of={board.topics.length} t={t} label="Temas que atiende la IA" />
            </Box>

            {braked ? (
                <Box sx={{ ...cardSx(t), ...appear, p: 2, mt: 2, borderLeft: `3px solid ${t.red}` }}>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>Lo de ahora · {braked.product ?? "Para todos"}</Typography>
                    <Typography component="h3" sx={{ fontSize: 18, fontWeight: 600, mt: 0.25 }}>Mira «{braked.topic}»: se frenó solo</Typography>
                    <Typography sx={{ fontSize: 13, mt: 0.5, overflowWrap: "anywhere" }}>{braked.brake?.text ?? "Empeoró contra lo medido antes."}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                        Esos mensajes ya volvieron a las vendedoras. Si la respuesta no estaba bien, corrígela en «Manual de atención»; si quieres, suéltalo de nuevo
                        abajo (se vuelve a medir desde cero).
                    </Typography>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
                        <Button variant="contained" disableElevation onClick={() => setParams((p) => { p.set("tab", "manual"); return p; })}
                            sx={{ ...inkSx(t), ...tapSx, textTransform: "none", ...focus }}>
                            Corregir en el manual
                        </Button>
                        <Button variant="outlined" onClick={() => seeBrake(braked)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", ...focus }}>
                            Entendido
                        </Button>
                    </Stack>
                </Box>
            ) : next ? (
                <Box sx={{ ...cardSx(t), ...appear, p: 2, mt: 2 }}>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>Lo de ahora · {next.product ?? "Para todos"}</Typography>
                    <Typography component="h3" sx={{ fontSize: 18, fontWeight: 600, mt: 0.25 }}>Suelta «{next.topic}»</Typography>
                    <Typography sx={{ fontSize: 13, mt: 0.5 }}>
                        Las vendedoras usaron su sugerencia tal cual {next.suggestions.used} de {next.suggestions.used + next.suggestions.edited + next.suggestions.ignored} veces:
                        ya está listo para que la IA lo atienda siempre.
                    </Typography>
                    <Button variant="contained" disableElevation onClick={() => toggle(next)} disabled={saving}
                        sx={{ ...inkSx(t), ...tapSx, mt: 1.5, textTransform: "none", ...focus }}>
                        Que la IA lo atienda siempre
                    </Button>
                </Box>
            ) : (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 2 }}>
                    {board.marked > 0 && board.topics.every((x) => x.state === "on")
                        ? "¡La IA atiende todos tus temas! Si aprueban más en el manual, aparecen aquí."
                        : `Ningún tema está listo para soltar todavía: cada uno llega cuando las vendedoras usan su sugerencia tal cual ${board.goal.uses} veces con el ${board.goal.rate} % (pestaña «Sugerencias»).`}
                </Typography>
            )}

            {board.topics.length === 0 ? (
                <Box sx={{ ...cardSx(t), p: 2, mt: 3 }}>
                    <Typography sx={{ fontSize: 14, color: t.muted }}>
                        Todavía no hay temas aprobados de «Lo que más preguntan» o «Lo que frena la compra». Apruébalos en «Manual de atención» y vuelve aquí.
                    </Typography>
                </Box>
            ) : GROUPS.map((g) => {
                const list = board.topics.filter((x) => x.state === g.state);
                return list.length === 0 ? null : (
                    <Section key={g.state} name={g.name} hint={`${list.length} · ${g.hint}`} mt={3}>
                        <Box component="ul" sx={{ p: 0, m: 0 }}>
                            {list.map((x) => (
                                <TopicRow key={x.id} x={x} t={t} goal={board.goal} rules={r} busy={saving} confirming={asking === x.id}
                                    onToggle={toggle} onAsk={(y) => setAsking(y?.id ?? null)} />
                            ))}
                        </Box>
                    </Section>
                );
            })}

            {s.reasons.length > 0 && (
                <Section name="Por qué pasaron a una vendedora" hint={`últimos ${board.days} días`} mt={3}>
                    <ReasonList reasons={s.reasons} t={t} />
                </Section>
            )}
            {s.not_theirs_reasons.length > 0 && (
                <Section name="Lo que no le tocaba" hint="no se compara" mt={3}>
                    <ReasonList reasons={s.not_theirs_reasons} t={t} />
                </Section>
            )}

            {board.brakes.length > 0 && (
                <Section name="Los frenos" hint={`últimos ${board.days} días`} mt={3}>
                    <Box component="ul" sx={{ p: 0, m: 0 }}>
                        {board.brakes.map((b) => (
                            <Box component="li" key={b.id} sx={{ listStyle: "none", py: 0.75, borderTop: `1px solid ${t.line}`, fontSize: 13 }}>
                                <Stack direction="row" spacing={0.75} alignItems="flex-start">
                                    <Box sx={{ pt: "5px" }}><Dot color={t.red} size={8} /></Box>
                                    <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                                        {b.text} <Box component="span" sx={{ color: t.muted, whiteSpace: "nowrap" }}>· {dateTime(b.at)}</Box>
                                    </Box>
                                </Stack>
                            </Box>
                        ))}
                    </Box>
                </Section>
            )}

            {board.recent.length > 0 && (
                <Section name="Lo último" hint="hora de Venezuela" mt={3}>
                    <Box component="ul" sx={{ p: 0, m: 0 }}>
                        {board.recent.map((x) => (
                            <Box component="li" key={x.id} sx={{ listStyle: "none", py: 0.75, borderTop: `1px solid ${t.line}`, fontSize: 13 }}>
                                <Stack direction="row" justifyContent="space-between" spacing={1}>
                                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                                        <Dot color={x.status === "sent" ? t.green : t.amber} size={8} />
                                        <span>{x.status === "sent" ? "Respondida sola" : "Pasó a una vendedora"}{x.order ? ` · ${x.order}` : ""}{x.order_status ? ` (${x.order_status})` : ""}</span>
                                    </Stack>
                                    <Box component="span" sx={{ color: t.muted, whiteSpace: "nowrap" }}>{dateTime(x.at)}</Box>
                                </Stack>
                                <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>
                                    {x.status === "sent" ? `Le mandó: «${x.text ?? ""}»${x.example ? " (ejemplo)" : ""}` : x.reason}
                                    {x.follow === "seller" ? " · No volvió a escribir: pasó a su vendedora." : x.follow === "replied" ? " · Volvió a escribir." : ""}
                                </Typography>
                            </Box>
                        ))}
                    </Box>
                </Section>
            )}

            <Box sx={{ mt: 3 }}>
                <TextAction onClick={() => setShowRules((v) => !v)} aria-expanded={showRules} sx={{ fontSize: 13 }}>
                    {showRules ? "Ocultar cómo frena" : "¿Cómo frena?"}
                </TextAction>
                {showRules && (
                    <Box sx={{ fontSize: 12, color: t.muted, mt: 1 }}>
                        <div>
                            Cuando sueltas un tema, el sistema guarda cómo iba antes: de las respuestas a ese tema (las de las vendedoras con la sugerencia, solo en pedidos
                            todavía sin trabajar como los que contesta la IA, y las de la IA de noche, de los últimos {board.days} días), cuántos pedidos se cayeron, cuántos
                            clientes se quejaron y cuántos pidieron una persona después. Con poco de ese tema usa lo de todos los temas (o los pedidos de todas las
                            vendedoras); sin nada medido, 5 % de quejas y 40 % de pedir una persona.
                        </div>
                        <div style={{ marginTop: 6 }}>
                            Cada 10 minutos lo compara con todas las respuestas de la IA con ese tema (de día y de noche) de los últimos {r.days} días. Se apaga solo si: se
                            cayeron {r.lost_points} puntos más de pedidos (con al menos {r.min_closed} pedidos cerrados, de respuestas de {r.settle_days} días o más); hubo
                            {" "}{r.complaint_points} puntos más de quejas (con al menos {r.min_answers} respuestas y quejas de {r.complaint_min} clientes distintos); o
                            {" "}{r.handoff_points} puntos más de clientes pidieron una persona (con al menos {r.min_answers} respuestas). Cada mensaje del cliente cuenta una
                            sola vez. Al apagarse, también deja de contestarlo sola de noche. Nunca lo vuelve a soltar solo: eso lo decides tú.
                        </div>
                    </Box>
                )}
            </Box>
        </>
    );
};
