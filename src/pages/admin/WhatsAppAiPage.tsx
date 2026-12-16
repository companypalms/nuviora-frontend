// src/pages/admin/WhatsAppAiPage.tsx
// «IA en WhatsApp» (/ia-whatsapp), solo el Admin. Proyecto 4, etapa A, el «Manual de atención» (dueño, 15/12/2026: que el
// primer contacto sea con el sistema y la IA, por pasos y sin perder ventas).
// La pregunta de la pantalla: «¿Cómo atienden mis vendedoras, y qué apruebo para que lo use la IA?»
// La IA lee conversaciones de las vendedoras con los datos de los clientes tapados y arma temas; el dueño aprueba, corrige o
// quita cada uno. Nada de esto le escribe a nadie ni toca un pedido. El juego: «Revisados N de M» hasta «¡Manual listo!».
// La pestaña «Sugerencias» (etapa C, WhatsAppAiSuggestions.tsx): el interruptor de las sugerencias a las vendedoras y cuánto
// las usan. La pestaña «Atiende sola» (etapa D, WhatsAppAiAlone.tsx): de noche y en lo simple, la IA contesta sola con los
// temas que marca el dueño. La pestaña «Atiende a todos» (etapa E, WhatsAppAiAlways.tsx): también en horario, la IA atiende los
// temas que el dueño suelta, con su freno por tema. Las pestañas van en ?tab= (manual | sugerencias | sola | todos).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Box, Button, ButtonBase, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { CheckRounded, ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { api, dateTime } from "../../components/meta-ads/metaAds";
import { appear, cardSx, geist, inkSx, lineSx, plural, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { Dot, Scoreboard, Section, TextAction } from "../../components/ui/designParts";
import { SuggestionsPanel } from "./WhatsAppAiSuggestions";
import { AlonePanel } from "./WhatsAppAiAlone";
import { AlwaysPanel } from "./WhatsAppAiAlways";

/**
 * Las cuatro pestañas: el manual (etapa A), las sugerencias a las vendedoras (etapa C), la IA que atiende sola de noche (etapa D)
 * y la IA que atiende a todos los temas que el dueño suelta (etapa E).
 */
const TABS = [{ key: "manual", name: "Manual de atención" }, { key: "sugerencias", name: "Sugerencias" }, { key: "sola", name: "Atiende sola" },
    { key: "todos", name: "Atiende a todos" }] as const;

type Kind = "question" | "objection" | "closing" | "call";
type ItemStatus = "pending" | "approved" | "corrected" | "removed";
type Item = {
    id: number; kind: Kind; product_id: number | null; product: string | null; topic: string; client_says: string | null; answer: string | null;
    owner_text: string | null; seen: number; seen_delivered: number; seen_cancelled: number; warnings: string[]; unknown_numbers: string[];
    status: ItemStatus; removed_reason: string | null; example: boolean; decided_at: string | null;
};
type Run = {
    id: number; status: "queued" | "reading" | "done" | "example" | "failed"; example: boolean; wanted: number; read: number; skipped: number;
    delivered: number; cancelled: number; note: string | null; error: string | null; at: string | null; finished_at: string | null;
};
type Score = { read: number; delivered: number; cancelled: number; pending: number; approved: number; removed: number; total: number };
type Board = {
    mode: "ai" | "example" | "off"; daily: number; today: number; wanted: number; reasons: string[]; current: Run | null; runs: Run[];
    score: Score; products: { id: number; name: string }[]; items: Item[];
};
type Action = "approve" | "correct" | "remove" | "undo";

/** Los 4 grupos del manual, en su orden. */
const GROUPS: { kind: Kind; name: string; hint: string }[] = [
    { kind: "question", name: "Lo que más preguntan", hint: "y cómo se responde" },
    { kind: "objection", name: "Lo que frena la compra", hint: "y cómo lo resuelven" },
    { kind: "closing", name: "Cómo cierran la venta", hint: "lo que hacen las que venden" },
    { kind: "call", name: "Cuándo pasan a una llamada", hint: "y por qué" },
];

const STATUS_WORD: Record<Run["status"], string> = { queued: "En fila", reading: "Leyendo", done: "Terminó", example: "Ejemplo", failed: "No terminó" };

/** La barra del juego: cuánto del manual ya revisaste. */
const Progress: React.FC<{ done: number; of: number; t: Tokens; label: string; color?: string }> = ({ done, of, t, label, color }) => (
    <Box role="progressbar" aria-label={label} aria-valuenow={done} aria-valuemin={0} aria-valuemax={of}
        sx={{ mt: 0.75, height: 8, borderRadius: 4, bgcolor: t.soft, overflow: "hidden" }}>
        <Box sx={{ height: "100%", width: `${of > 0 ? Math.min(100, (done / of) * 100) : 0}%`, bgcolor: color ?? t.ink, transition: "width 200ms",
            "@media (prefers-reduced-motion: reduce)": { transition: "none" } }} />
    </Box>
);

/** Una línea con su punto de color y su palabra (el color nunca va solo). */
const Signal: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.5 }}>
        <Box sx={{ pt: "5px" }}><Dot color={color} size={8} /></Box>
        <span>{children}</span>
    </Stack>
);

/** «Leer 30 conversaciones», lo que está leyendo y cómo terminó la última lectura. */
const ReadCard: React.FC<{ board: Board; t: Tokens; reading: boolean; onRead: () => void }> = ({ board, t, reading, onRead }) => {
    const current = board.current;
    const last = board.runs.find((r) => r.status !== "queued" && r.status !== "reading") ?? null;
    const full = board.today >= board.daily;
    const blocked = board.mode === "off" || !!current || full;
    const why = board.mode === "off" ? "La IA no está configurada en este servidor: no se puede leer."
        : current ? "Espera a que termine la lectura de ahora."
            : full ? `Ya van ${board.daily} lecturas hoy. Vuelve a leer mañana.`
                : `Hoy: ${board.today} de ${board.daily} lecturas. Lee las de los últimos 60 días que todavía no leyó.`;
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, mt: 2 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between">
                <Box sx={{ minWidth: 0 }}>
                    <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>Manual de atención</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{why}</Typography>
                </Box>
                <Button variant="contained" disableElevation onClick={onRead} disabled={blocked || reading}
                    sx={{ ...inkSx(t), ...tapSx, flex: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    {reading || current ? "Leyendo…" : `Leer ${board.wanted} conversaciones`}
                </Button>
            </Stack>

            {board.mode === "example" && (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 1.25 }}>
                    En esta PC no hay IA: los temas son de ejemplo, armados con las conversaciones de prueba. No se gasta nada.
                </Typography>
            )}
            {board.mode === "off" && (
                <Box role="alert" sx={{ mt: 1.25 }}><Signal color={t.red}>La IA no está configurada en este servidor.</Signal></Box>
            )}

            <Box aria-live="polite">
                {current && (
                    <Box sx={{ ...appear, mt: 1.5 }}>
                        <Stack direction="row" justifyContent="space-between" sx={{ fontSize: 13 }}>
                            <span>{current.status === "queued" ? "En fila: empieza en un minuto…" : `Leyendo… ${Math.min(current.read + current.skipped + 1, current.wanted)} de ${current.wanted}`}</span>
                            <Box component="span" sx={{ color: t.muted }}>Se pone al día sola</Box>
                        </Stack>
                        <Progress done={current.read + current.skipped} of={current.wanted} t={t} label="Avance de la lectura" />
                    </Box>
                )}
                {!current && last && (
                    <Box sx={{ mt: 1.5 }}>
                        {last.status === "failed" ? (
                            <Signal color={t.red}>{last.error ?? "La lectura no terminó."} {dateTime(last.at)}</Signal>
                        ) : (
                            <Signal color={t.green}>{last.note ?? `Leí ${last.read}.`} <Box component="span" sx={{ color: t.muted }}>{dateTime(last.finished_at)}</Box></Signal>
                        )}
                    </Box>
                )}
            </Box>
        </Box>
    );
};

/** Un tema del manual, con «Aprobar», «Corregir» y «Quitar» (o lo que decidiste, con «Deshacer»). */
const TopicCard: React.FC<{ item: Item; t: Tokens; reasons: string[]; onDecide: (item: Item, action: Action, extra?: { text?: string; reason?: string }) => Promise<boolean> }> = ({ item, t, reasons, onDecide }) => {
    const [mode, setMode] = useState<"view" | "correct" | "remove">("view");
    const [text, setText] = useState(item.owner_text ?? item.answer ?? "");
    const [saving, setSaving] = useState(false);
    const decided = item.status !== "pending";
    const answer = item.status === "corrected" ? item.owner_text : item.answer;

    const correct = async () => {
        setSaving(true);
        const ok = await onDecide(item, "correct", { text });
        setSaving(false);
        if (ok) setMode("view");
    };
    const remove = async (reason: string) => {
        setMode("view");
        await onDecide(item, "remove", { reason });
    };

    return (
        <Box component="li" sx={{ ...cardSx(t), ...appear, listStyle: "none", p: "12px 14px", mb: 1, opacity: item.status === "removed" ? 0.75 : 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{item.topic}</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted, whiteSpace: "nowrap" }}>{item.example ? "Ejemplo" : "Escrito por la IA"}</Typography>
            </Stack>
            <Stack direction="row" columnGap={1.25} rowGap={0.25} flexWrap="wrap" sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                <span>{item.product ?? "Para todos"}</span>
                <span>En {plural(item.seen, "conversación", "conversaciones")}</span>
                <span>{item.seen_delivered} terminaron en entrega</span>
            </Stack>
            {item.client_says && (
                <Typography sx={{ fontSize: 14, mt: 0.75, overflowWrap: "anywhere" }}>
                    <Box component="span" sx={{ color: t.muted }}>Lo dice así: </Box>{item.client_says}
                </Typography>
            )}

            {mode === "correct" ? (
                <Box sx={{ mt: 1 }}>
                    <TextField label="Tu respuesta" value={text} onChange={(e) => setText(e.target.value)} fullWidth multiline minRows={3} maxRows={10} autoFocus
                        slotProps={{ htmlInput: { maxLength: 2000 } }} disabled={saving}
                        helperText="Cambia solo lo que haga falta. El precio va como [precio de hoy en Bs]: nunca dólares ni la tasa." />
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                        <Button variant="contained" disableElevation onClick={correct} disabled={saving || !text.trim()} sx={{ ...inkSx(t), ...tapSx }}>
                            {saving ? "Guardando…" : "Guardar mi respuesta"}
                        </Button>
                        <Button variant="outlined" onClick={() => { setMode("view"); setText(item.owner_text ?? item.answer ?? ""); }} disabled={saving} sx={{ ...lineSx(t), ...tapSx }}>
                            Cancelar
                        </Button>
                    </Stack>
                </Box>
            ) : answer ? (
                <Box sx={{ mt: 0.75, bgcolor: t.soft, borderRadius: "8px", px: 1.25, py: 1 }}>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>{item.status === "corrected" ? "Tu respuesta" : item.kind === "question" || item.kind === "objection" ? "Respuesta propuesta" : "Qué hacer"}</Typography>
                    <Typography sx={{ fontSize: 14, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{answer}</Typography>
                    {item.status === "corrected" && item.answer && (
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.5, overflowWrap: "anywhere" }}>La IA proponía: «{item.answer}»</Typography>
                    )}
                </Box>
            ) : null}

            {item.warnings.map((w) => <Signal key={w} color={t.amber}>{w}</Signal>)}
            {item.unknown_numbers.length > 0 && (
                <Signal color={t.red}>La IA escribió números que no están en los datos: {item.unknown_numbers.join(", ")}</Signal>
            )}

            {mode === "remove" && (
                <Box sx={{ mt: 1 }} role="group" aria-label="¿Por qué lo quitas?">
                    <Typography sx={{ fontSize: 13, color: t.muted }}>¿Por qué lo quitas?</Typography>
                    <Stack direction="row" columnGap={0.75} rowGap={0.75} flexWrap="wrap" sx={{ mt: 0.75 }}>
                        {reasons.map((r) => (
                            <Button key={r} variant="outlined" onClick={() => remove(r)} sx={{ ...lineSx(t), ...tapSx, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{r}</Button>
                        ))}
                        <TextAction onClick={() => setMode("view")} sx={{ color: t.muted, alignSelf: "center", px: 0.5 }}>Cancelar</TextAction>
                    </Stack>
                </Box>
            )}

            {mode === "view" && (decided ? (
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1, fontSize: 13 }}>
                    {item.status === "removed" ? <Dot color={t.gray} size={8} /> : <CheckRounded sx={{ fontSize: 18, color: t.green }} aria-hidden />}
                    <span>{item.status === "approved" ? "Aprobado" : item.status === "corrected" ? "Corregido por ti" : `Quitado: ${item.removed_reason ?? ""}`}</span>
                    <TextAction onClick={() => onDecide(item, "undo")} sx={{ color: t.muted }}>Deshacer</TextAction>
                </Stack>
            ) : (
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
                    <Button variant="contained" disableElevation onClick={() => onDecide(item, "approve")}
                        sx={{ ...inkSx(t), ...tapSx, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>Aprobar</Button>
                    {(item.kind === "question" || item.kind === "objection" || item.answer) && (
                        <TextAction onClick={() => setMode("correct")}>Corregir</TextAction>
                    )}
                    <TextAction onClick={() => setMode("remove")}>Quitar</TextAction>
                </Stack>
            ))}
        </Box>
    );
};

export const WhatsAppAiPage: React.FC = () => {
    const t = useTokens();
    const { loadingSession, isValid } = useValidateSession();
    const [board, setBoard] = useState<Board | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [reading, setReading] = useState(false);
    const [product, setProduct] = useState<number | "all">("all");
    const [showRemoved, setShowRemoved] = useState(false);
    const wasReading = useRef(false);
    const [params, setParams] = useSearchParams();
    const tab = TABS.find((x) => x.key === params.get("tab"))?.key ?? "manual";

    const load = useCallback(() => {
        setError(null);
        return api<Board>("/attention/manual").then(setBoard).catch((e) => setError((e as Error).message));
    }, []);
    useEffect(() => { if (isValid) load(); }, [isValid, load]);

    // Mientras lee, pregunta cada 5 segundos; al terminar, lo cuenta en una línea
    const current = board?.current ?? null;
    const readingId = current?.id ?? null;
    useEffect(() => {
        if (readingId === null) return;
        const id = window.setInterval(() => { load(); }, 5000);
        return () => window.clearInterval(id);
    }, [readingId, load]);
    useEffect(() => {
        if (current) { wasReading.current = true; return; }
        if (wasReading.current && board) {
            wasReading.current = false;
            const last = board.runs[0];
            if (last?.status === "failed") toast.error(last.error ?? "La lectura no terminó.");
            else if (last) toast.success(last.note ?? "Listo: terminé de leer.");
        }
    }, [current, board]);

    const read = async () => {
        setReading(true);
        try {
            const res = await api<Board & { message: string }>("/attention/manual/read", "POST");
            setBoard(res);
            if (!res.current) {
                const last = res.runs[0];
                if (last?.status === "failed") toast.error(last.error ?? "La lectura no terminó.");
                else toast.success(last?.note ?? res.message);
            } else toast.info(res.message);
        } catch (e) { toast.error((e as Error).message); } finally { setReading(false); }
    };

    /** Aprobar, corregir, quitar o deshacer: cambia al instante y, si el servidor falla, vuelve como estaba. */
    const decide = async (item: Item, action: Action, extra: { text?: string; reason?: string } = {}): Promise<boolean> => {
        if (!board) return false;
        const before = board;
        const status: ItemStatus = action === "approve" ? "approved" : action === "remove" ? "removed" : action === "undo" ? "pending" : item.status;
        if (action !== "correct") {
            setBoard({ ...board, items: board.items.map((i) => i.id === item.id ? { ...i, status, removed_reason: action === "remove" ? extra.reason ?? null : null } : i) });
        }
        try {
            const res = await api<{ item: Item; score: Score }>(`/attention/manual/items/${item.id}`, "PUT", { action, ...extra });
            setBoard((b) => b && { ...b, score: res.score, items: b.items.map((i) => i.id === item.id ? res.item : i) });
            if (res.score.pending === 0 && res.score.total > 0 && before.score.pending > 0) toast.success("¡Manual listo! Revisaste todos los temas.");
            return true;
        } catch (e) {
            setBoard(before);
            toast.error(`No se guardó: ${(e as Error).message}`);
            return false;
        }
    };

    const items = useMemo(() => (board?.items ?? []).filter((i) => product === "all" || i.product_id === product || i.product_id === null), [board, product]);
    const live = items.filter((i) => i.status !== "removed").sort((a, b) => Number(a.status !== "pending") - Number(b.status !== "pending") || b.seen - a.seen);
    const removed = items.filter((i) => i.status === "removed");
    const s = board?.score;
    const decided = s ? s.approved + s.removed : 0;
    const done = !!s && s.total > 0 && s.pending === 0;

    return (
        <Layout>
            <Box sx={{ ...geist, color: t.ink, maxWidth: 640, mx: "auto", px: { xs: 0, sm: 1 }, py: 2, pb: 6 }}>
                <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>IA en WhatsApp</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                    La IA lee conversaciones de tus vendedoras, con los datos de los clientes tapados, y arma el manual de atención: lo que preguntan, lo que frena
                    la compra y cómo cierran las que venden. Tú apruebas, corriges o quitas cada tema. Cuando lo enciendes, con eso les sugiere la respuesta en
                    el chat; si tú lo enciendes en «Atiende sola», contesta sola de noche lo simple con los temas que marcas; y en «Atiende a todos», también
                    en horario, atiende primero los temas que tú sueltas. Fuera de eso, la IA nunca le escribe sola a un cliente, y nunca toca ningún pedido.
                </Typography>

                <Stack direction="row" gap={1} sx={{ mt: 2, overflowX: "auto" }} role="tablist" aria-label="IA en WhatsApp">
                    {TABS.map((x) => (
                        <Button key={x.key} role="tab" aria-selected={tab === x.key} disableElevation variant={tab === x.key ? "contained" : "outlined"}
                            onClick={() => setParams((p) => { p.set("tab", x.key); return p; })}
                            sx={{ ...(tab === x.key ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", whiteSpace: "nowrap",
                                "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            {x.name}
                        </Button>
                    ))}
                </Stack>

                {tab === "sugerencias" && isValid ? (
                    <SuggestionsPanel />
                ) : tab === "sola" && isValid ? (
                    <AlonePanel />
                ) : tab === "todos" && isValid ? (
                    <AlwaysPanel />
                ) : error && !board ? (
                    <Box role="alert" sx={{ ...cardSx(t), p: 3, mt: 2.5 }}>
                        <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir el manual de atención</Typography></Stack>
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Revisa tu conexión y vuelve a intentar.</Typography>
                        <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={() => load()}>Reintentar</Button>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
                    </Box>
                ) : loadingSession || !board || !s ? (
                    <Box aria-busy="true" aria-label="Cargando el manual de atención">
                        <Skeleton variant="rounded" height={96} sx={{ mt: 2 }} />
                        <Skeleton variant="rounded" height={64} sx={{ mt: 2 }} />
                        {[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={150} sx={{ mt: 1 }} />)}
                    </Box>
                ) : (
                    <>
                        <ReadCard board={board} t={t} reading={reading} onRead={read} />

                        <Scoreboard tiles={[
                            { label: "Leídas", value: s.read,
                                help: s.read > 0 ? `Conversaciones leídas en total: ${s.delivered} terminaron en entrega y ${s.cancelled} se cancelaron. No cuenta las lecturas que no terminaron.`
                                    : "Conversaciones leídas en total. Todavía ninguna: toca «Leer» arriba." },
                            { label: "Por aprobar", value: s.pending, color: s.pending ? t.amber : undefined,
                                help: "Temas que escribió la IA y esperan que los apruebes, los corrijas o los quites. Nada se usa sin tu aprobación." },
                            { label: "Aprobados", value: s.approved, color: s.approved ? t.green : undefined,
                                help: "Temas que aprobaste tal cual o con tu corrección. Los quitados no cuentan." },
                        ]} />

                        {s.total > 0 && (
                            <Box sx={{ mt: 2 }} aria-live="polite">
                                {done ? (
                                    <Box role="status" sx={{ ...appear, p: 1.5, borderRadius: "10px", border: `1px solid ${t.green}`, bgcolor: t.greenSoft }}>
                                        <Typography sx={{ fontSize: 15, fontWeight: 600, color: t.greenInk }}>¡Manual listo!</Typography>
                                        <Typography sx={{ fontSize: 14, mt: 0.25 }}>
                                            Revisaste los {s.total} temas: {plural(s.approved, "aprobado", "aprobados")} y {plural(s.removed, "quitado", "quitados")}. Lo usará la etapa siguiente.
                                        </Typography>
                                    </Box>
                                ) : (
                                    <>
                                        <Stack direction="row" justifyContent="space-between" sx={{ fontSize: 13 }}>
                                            <span>Revisados {decided} de {s.total}</span>
                                            <Box component="span" sx={{ color: t.muted }}>{plural(s.pending, "tema por aprobar", "temas por aprobar")}</Box>
                                        </Stack>
                                        <Progress done={decided} of={s.total} t={t} label="Temas revisados" />
                                    </>
                                )}
                            </Box>
                        )}

                        {board.products.length > 0 && (
                            <Stack direction="row" columnGap={0.75} rowGap={0.75} flexWrap="wrap" sx={{ mt: 2 }} role="group" aria-label="Filtrar por producto">
                                {[{ id: "all" as const, name: "Todos" }, ...board.products].map((p) => {
                                    const on = product === p.id;
                                    return (
                                        <ButtonBase key={p.id} onClick={() => setProduct(p.id)} aria-pressed={on}
                                            sx={{ px: 1.5, minHeight: { xs: 48, sm: 32 }, borderRadius: "999px", fontSize: 13, border: `1px solid ${on ? t.ink : t.line}`,
                                                bgcolor: on ? t.ink : "transparent", color: on ? t.onInk : t.ink, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                            {p.name}
                                        </ButtonBase>
                                    );
                                })}
                            </Stack>
                        )}

                        {board.items.length === 0 ? (
                            <Box sx={{ ...cardSx(t), p: 2, mt: 2 }}>
                                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Todavía no hay manual</Typography>
                                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                                    Toca «Leer {board.wanted} conversaciones»: la IA lee las de los últimos 60 días (unas 20 que se entregaron y 10 que se cancelaron, de
                                    distintas vendedoras y productos) y te deja aquí los temas para que los revises.
                                </Typography>
                            </Box>
                        ) : (
                            GROUPS.map((g) => {
                                const list = live.filter((i) => i.kind === g.kind);
                                if (list.length === 0) return null;
                                const pending = list.filter((i) => i.status === "pending").length;
                                return (
                                    <Section key={g.kind} name={g.name} hint={pending ? `${pending} por aprobar` : g.hint} dot={pending ? t.amber : undefined}>
                                        <Box component="ul" sx={{ p: 0, m: 0 }}>
                                            {list.map((i) => <TopicCard key={i.id} item={i} t={t} reasons={board.reasons} onDecide={decide} />)}
                                        </Box>
                                    </Section>
                                );
                            })
                        )}

                        {removed.length > 0 && (
                            <Box sx={{ mt: 3 }}>
                                <TextAction onClick={() => setShowRemoved((v) => !v)} aria-expanded={showRemoved} sx={{ color: t.muted, fontSize: 13 }}>
                                    {showRemoved ? "Ocultar los quitados" : `Ver los quitados (${removed.length})`}
                                </TextAction>
                                {showRemoved && (
                                    <Box component="ul" sx={{ p: 0, m: 0, mt: 1 }}>
                                        {removed.map((i) => <TopicCard key={i.id} item={i} t={t} reasons={board.reasons} onDecide={decide} />)}
                                    </Box>
                                )}
                            </Box>
                        )}

                        {board.runs.length > 0 && (
                            <Section name="Lecturas" hint="Las últimas 5" mt={4}>
                                <Box component="ul" sx={{ p: 0, m: 0 }}>
                                    {board.runs.map((r) => (
                                        <Box component="li" key={r.id} sx={{ listStyle: "none", py: 0.75, borderTop: `1px solid ${t.line}`, fontSize: 13 }}>
                                            <Stack direction="row" justifyContent="space-between" spacing={1}>
                                                <span>{dateTime(r.at)}</span>
                                                <Box component="span" sx={{ color: r.status === "failed" ? t.red : t.muted, display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                                                    {r.status === "failed" && <Dot color={t.red} size={8} />}{STATUS_WORD[r.status]}
                                                </Box>
                                            </Stack>
                                            <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>
                                                {r.status === "failed" ? r.error : r.note ?? `${r.read + r.skipped} de ${r.wanted}`}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Box>
                            </Section>
                        )}
                    </>
                )}
            </Box>
        </Layout>
    );
};
