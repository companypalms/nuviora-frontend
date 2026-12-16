// src/pages/admin/WhatsAppAiAlone.tsx
// «IA en WhatsApp» › «Atiende sola» (solo el Admin): la etapa D de la IA en WhatsApp. De noche, los domingos y los feriados
// (fuera del horario del equipo), la IA le contesta sola al cliente que escribió, pero solo en lo simple y solo con los temas
// del manual que el dueño marcó aquí. Todo lo demás queda para la vendedora al abrir, sin respuesta inventada.
// La pregunta de la pestaña: «¿Qué contestó sola la IA mientras no había nadie, y qué pasó después con esos pedidos?»
// Nace apagada (el interruptor y cada tema quedan en la auditoría). Lo que le sale al cliente es la respuesta aprobada del tema
// tal cual (con su nombre y el precio de hoy): la IA solo elige cuál. El marcador: respondidas solas, las que le tocaban y
// pasaron a una persona (lo que no le tocaba va aparte y no se compara) y entregados de lo que contestó. Como guía para marcar
// un tema, cuánto usaron las vendedoras su sugerencia tal cual (etapa C).
import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, atWhen, dateTime } from "../../components/meta-ads/metaAds";
import { appear, cardSx, inkSx, lineSx, plural, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { Dot, Scoreboard, Section } from "../../components/ui/designParts";

type Counts = { used: number; edited: number; ignored: number };
type After = { orders: number; delivered: number; lost: number; open: number };
type Reason = { code: string; label: string; n: number };
type Topic = {
    id: number; kind: string; topic: string; product: string | null; answer: string; on: boolean; on_at: string | null;
    suggestions: Counts & { ready: boolean }; sent: number;
    /** etapa E: además la IA lo atiende siempre (también en horario), en «Atiende a todos» */
    always?: boolean;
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
    hours: { from: number; to: number; off_now: boolean };
    marked: number;
    today: { asked: number; sent: number; daily: number; tokens_in: number; tokens_out: number; usd: number | null };
    days: number;
    goal: { uses: number; rate: number };
    score: {
        /** person: le tocaban (un pedido simple de un producto con ficha) y pasaron a una persona; not_theirs: no le tocaban */
        sent: number; person: number; not_theirs: number;
        reasons: Reason[]; not_theirs_reasons: Reason[];
        after: { sent: After; person: After };
        follow: { seller: number; replied: number; attended: number };
    };
    topics: Topic[];
    recent: Recent[];
};

const thousands = (n: number) => n.toLocaleString("es-VE");
/** «7:00 p. m.» */
const hourText = (h: number) => `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? "p. m." : "a. m."}`;

/** Una línea con su punto de color y su palabra (el color nunca va solo). */
const Signal: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.75 }}>
        <Box sx={{ pt: "5px" }}><Dot color={color} size={8} /></Box>
        <span>{children}</span>
    </Stack>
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

/** Un tema del manual: su respuesta aprobada, la guía de la etapa C y «La IA puede contestar sola». */
const TopicRow: React.FC<{ x: Topic; t: Tokens; goal: Board["goal"]; days: number; busy: boolean; onToggle: (x: Topic) => void }> = ({ x, t, goal, days, busy, onToggle }) => {
    const decided = x.suggestions.used + x.suggestions.edited + x.suggestions.ignored;
    return (
        <Box component="li" sx={{ ...cardSx(t), ...appear, listStyle: "none", p: "10px 14px", mb: 1 }}>
            <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="baseline">
                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{x.topic}</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted, whiteSpace: "nowrap" }}>{x.product ?? "Para todos"}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>Contesta: «{x.answer}»</Typography>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                {decided > 0
                    ? `Las vendedoras usaron su sugerencia tal cual ${x.suggestions.used} de ${decided} veces (${Math.round((x.suggestions.used / decided) * 100)} %).`
                    : "Las vendedoras todavía no usaron su sugerencia."}
                {!x.suggestions.ready && ` Meta para soltarlo con confianza: ${goal.uses} con el ${goal.rate} % tal cual.`}
            </Typography>
            {x.suggestions.ready && <Signal color={t.green}>Listo para soltar: las vendedoras ya la usan tal cual.</Signal>}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between" sx={{ mt: 1 }}>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13 }}>
                    <Dot color={x.on ? t.green : t.gray} size={8} />
                    <span>{x.on ? `La contesta sola${x.sent ? ` · ${plural(x.sent, "vez", "veces")} en ${days} días` : ""}` : "No la contesta sola"}</span>
                    {x.always && <Box component="span" sx={{ color: t.muted }}>· la atiende siempre («Atiende a todos»)</Box>}
                </Stack>
                <Button variant="outlined" onClick={() => onToggle(x)} disabled={busy} aria-pressed={x.on}
                    sx={{ ...lineSx(t), ...tapSx, textTransform: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    {x.on ? "Que ya no la conteste" : "Que la conteste sola"}
                </Button>
            </Stack>
        </Box>
    );
};

export const AlonePanel: React.FC = () => {
    const t = useTokens();
    const [board, setBoard] = useState<Board | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [dailyText, setDailyText] = useState("");

    const show = useCallback((b: Board) => { setBoard(b); setDailyText(String(b.settings.daily)); }, []);
    const load = useCallback(() => {
        setError(null);
        return api<Board>("/attention/alone").then(show).catch((e) => setError((e as Error).message));
    }, [show]);
    useEffect(() => { load(); }, [load]);

    /** Lo que falta para que conteste de verdad (la tarjeta lo dice con su punto de color). */
    const missing = (b: Board) => !b.secret || b.mode === "off" || b.marked === 0;

    const save = async (changes: { enabled?: boolean; daily?: number }, done: string) => {
        setSaving(true);
        try {
            const b = await api<Board>("/attention/alone/settings", "PUT", changes);
            show(b);
            if (changes.enabled && missing(b)) toast.info("Encendida, pero todavía no contesta: falta lo que dice la tarjeta.");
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
            show(await api<Board>(`/attention/alone/topics/${x.id}`, "PUT", { on: !x.on }));
            toast.success(x.on ? `«${x.topic}»: ya no la contesta sola.` : `«${x.topic}»: la IA la contesta sola de noche.`);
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
                    <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir «Atiende sola»</Typography></Stack>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Revisa tu conexión y vuelve a intentar.</Typography>
                <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={() => load()}>Reintentar</Button>
                <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
            </Box>
        );
    }
    if (!board) {
        return (
            <Box aria-busy="true" aria-label="Cargando «Atiende sola»">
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
    const { from, to } = board.hours;
    const blocked = missing(board);

    return (
        <>
            <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, mt: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between">
                    <Box sx={{ minWidth: 0 }}>
                        <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>La IA atiende sola de noche</Typography>
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, mt: 0.25, flexWrap: "wrap" }}>
                            <Dot color={on ? (blocked ? t.amber : t.green) : t.gray} size={8} />
                            <span>{on ? (blocked ? "Encendida, pero todavía no contesta (mira abajo)" : "Encendida") : "Apagada"}</span>
                            {board.switched?.at && (
                                <Box component="span" sx={{ color: t.muted }}>
                                    · {board.switched.on ? "la encendió" : "la apagó"} {board.switched.by ?? "alguien"} {atWhen(board.switched.at)} (hora de Venezuela)
                                </Box>
                            )}
                        </Stack>
                    </Box>
                    {on ? (
                        <Button variant="outlined" onClick={() => save({ enabled: false }, "Apagada: todo lo atienden las vendedoras, como antes.")} disabled={saving}
                            sx={{ ...lineSx(t), ...tapSx, flex: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            Apagar: todo a las vendedoras
                        </Button>
                    ) : (
                        <Button variant="contained" disableElevation onClick={() => save({ enabled: true }, "Encendida: de noche contesta sola los temas que marcaste.")} disabled={saving}
                            sx={{ ...inkSx(t), ...tapSx, flex: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            Encender
                        </Button>
                    )}
                </Stack>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>
                    Encendida, cuando no hay nadie (de lunes a sábado antes de las {hourText(from)} y después de las {hourText(to)}, los domingos y los feriados) la IA le
                    contesta sola al cliente que escribió, solo con los temas que marcas abajo y solo si su pedido es simple: a domicilio, paga al recibir y todavía sin
                    trabajar. Lo que le sale al cliente es tu respuesta aprobada del tema, tal cual (con su nombre y el precio de hoy): la IA solo elige cuál, y si lo
                    que pregunta no es exactamente eso, no le contesta. Si pregunta si es un robot, se queja, habla de un pago o pide una persona, tampoco: lo atiende la
                    vendedora al abrir. Cada respuesta queda en el chat como «Respondida sola» y, si el cliente no vuelve a escribir, a la hora de abrir pasa a su
                    vendedora para que lo llame. Nunca dice dólares ni la tasa, nunca dice que es una IA ni una persona, y nunca confirma ni mueve un pedido.
                </Typography>
                <Signal color={board.hours.off_now ? t.green : t.gray}>
                    {board.hours.off_now ? "Ahora es fuera de horario (hora de Venezuela): si está encendida, contesta." : "Ahora es horario del equipo (hora de Venezuela): no contesta, atienden las vendedoras."}
                </Signal>
                {!board.secret && (
                    <Box role="alert">
                        <Signal color={t.red}>
                            Falta la clave secreta de Meta en el servidor (la firma de los mensajes): sin ella no contesta nada, porque no se puede saber si un mensaje viene de
                            verdad del cliente. Se pone al publicar, con la guía.
                        </Signal>
                    </Box>
                )}
                {board.mode === "off" && <Box role="alert"><Signal color={t.red}>La IA no está configurada en este servidor: no contesta nada.</Signal></Box>}
                {board.mode === "example" && (
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 1 }}>
                        En esta PC no hay IA: contesta con el ejemplo (la respuesta del tema que más se parece). No se gasta nada.
                    </Typography>
                )}
                {board.marked === 0 && <Signal color={t.amber}>Todavía no marcaste ningún tema: no contesta nada. Márcalos abajo.</Signal>}

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "flex-start" }} sx={{ mt: 2 }}>
                    <TextField size="small" label="Tope por día" value={dailyText} onChange={(e) => setDailyText(e.target.value.replace(/\D/g, ""))}
                        error={!dailyOk} slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 4, "aria-describedby": "tope-sola-ayuda" } }}
                        sx={{ width: { xs: "100%", sm: 160 } }} />
                    {dailyChanged && (
                        <Button variant="outlined" onClick={() => save({ daily }, `Tope guardado: ${thousands(daily)} por día.`)} disabled={saving || !dailyOk}
                            sx={{ ...lineSx(t), ...tapSx }}>
                            Guardar el tope
                        </Button>
                    )}
                </Stack>
                <Typography id="tope-sola-ayuda" sx={{ fontSize: 12, color: dailyOk ? t.muted : t.red, mt: 0.5 }}>
                    {dailyOk
                        ? `Hoy: ${thousands(board.today.asked)} de ${thousands(board.today.daily)} consultas a la IA, ${thousands(board.today.sent)} salieron`
                            + ` · ${thousands(board.today.tokens_in)} tokens de entrada y ${thousands(board.today.tokens_out)} de salida`
                            + (board.today.usd !== null ? ` · unos $${board.today.usd.toLocaleString("es-VE", { maximumFractionDigits: 4 })}` : "")
                            + ". Al llegar al tope, lo demás queda para la vendedora."
                        : `El tope va de ${thousands(min)} a ${thousands(max)} por día.`}
                </Typography>
            </Box>

            <Scoreboard tiles={[
                { label: "Respondidas solas", value: s.sent, color: s.sent ? t.green : undefined,
                    help: `En los últimos ${board.days} días: los mensajes que la IA contestó sola fuera de horario (en el chat dicen «Respondida sola»).` },
                { label: "Pasaron a una persona", value: s.person, color: s.person ? t.amber : undefined,
                    help: `En los últimos ${board.days} días: los mensajes de fuera de horario que le tocaban a la IA (un pedido simple de un producto con ficha) y no contestó; quedaron para la vendedora al abrir, cada uno con su porqué.` },
                { label: "Entregados de lo que contestó", value: `${s.after.sent.delivered} de ${s.after.sent.orders}`,
                    help: "De los pedidos cuyo cliente recibió una respuesta de la IA sola, cuántos ya se entregaron (cada pedido cuenta una vez)." },
            ]} />
            <Box sx={{ mt: 1.5 }} aria-live="polite">
                <AfterLine label="Qué pasó con los que contestó sola" a={s.after.sent} t={t} />
                <AfterLine label="Qué pasó con los que le tocaban y pasaron a una persona" a={s.after.person} t={t} />
                {s.not_theirs > 0 && (
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                        Además, {plural(s.not_theirs, "mensaje no le tocaba", "mensajes no le tocaban")} (un pedido ya trabajado o en ruta, sin pedido, lo privado o lo
                        del botón): los atendió la vendedora y no se comparan.
                    </Typography>
                )}
                {s.follow.seller > 0 && (
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                        {plural(s.follow.seller, "cliente no volvió a escribir y pasó a su vendedora", "clientes no volvieron a escribir y pasaron a su vendedora")} para que lo llame.
                    </Typography>
                )}
            </Box>

            <Section name="Temas que puede contestar sola" hint={`${board.marked} de ${board.topics.length} marcados`} mt={3}>
                {board.topics.length === 0 ? (
                    <Box sx={{ ...cardSx(t), p: 2 }}>
                        <Typography sx={{ fontSize: 14, color: t.muted }}>
                            Todavía no hay temas aprobados de «Lo que más preguntan» o «Lo que frena la compra». Apruébalos en «Manual de atención» y vuelve aquí.
                        </Typography>
                    </Box>
                ) : (
                    <Box component="ul" sx={{ p: 0, m: 0 }}>
                        {board.topics.map((x) => <TopicRow key={x.id} x={x} t={t} goal={board.goal} days={board.days} busy={saving} onToggle={toggle} />)}
                    </Box>
                )}
            </Section>

            {s.reasons.length > 0 && (
                <Section name="Por qué pasaron a una persona" hint={`últimos ${board.days} días`} mt={3}>
                    <ReasonList reasons={s.reasons} t={t} />
                </Section>
            )}
            {s.not_theirs_reasons.length > 0 && (
                <Section name="Lo que no le tocaba" hint="no se compara" mt={3}>
                    <ReasonList reasons={s.not_theirs_reasons} t={t} />
                </Section>
            )}

            {board.recent.length > 0 && (
                <Section name="Lo último" hint="hora de Venezuela" mt={3}>
                    <Box component="ul" sx={{ p: 0, m: 0 }}>
                        {board.recent.map((r) => (
                            <Box component="li" key={r.id} sx={{ listStyle: "none", py: 0.75, borderTop: `1px solid ${t.line}`, fontSize: 13 }}>
                                <Stack direction="row" justifyContent="space-between" spacing={1}>
                                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                                        <Dot color={r.status === "sent" ? t.green : t.amber} size={8} />
                                        <span>{r.status === "sent" ? "Respondida sola" : "Pasó a una persona"}{r.order ? ` · ${r.order}` : ""}{r.order_status ? ` (${r.order_status})` : ""}</span>
                                    </Stack>
                                    <Box component="span" sx={{ color: t.muted, whiteSpace: "nowrap" }}>{dateTime(r.at)}</Box>
                                </Stack>
                                <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>
                                    {r.status === "sent" ? `Le mandó: «${r.text ?? ""}»${r.example ? " (ejemplo)" : ""}` : r.reason}
                                    {r.follow === "seller" ? " · No volvió a escribir: pasó a su vendedora." : r.follow === "replied" ? " · Volvió a escribir." : ""}
                                </Typography>
                            </Box>
                        ))}
                    </Box>
                </Section>
            )}
        </>
    );
};
