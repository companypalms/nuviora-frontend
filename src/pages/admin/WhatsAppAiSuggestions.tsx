// src/pages/admin/WhatsAppAiSuggestions.tsx
// «IA en WhatsApp» › «Sugerencias» (solo el Admin): la etapa C de la IA en WhatsApp, «La IA sugiere, la vendedora decide».
// La pregunta de la pestaña: «¿Mis vendedoras usan lo que sugiere la IA?»
// El interruptor nace apagado (lo prende el dueño; cada cambio queda en la auditoría), el tope del día y el marcador: cuántas
// sugerencias se usaron tal cual, cuántas se cambiaron y cuántas se ignoraron, en total y por tema del manual. Con eso se sabe
// si la etapa D (la IA atiende sola) vale la pena. La IA nunca envía nada sola.
import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, dateTime } from "../../components/meta-ads/metaAds";
import { appear, cardSx, inkSx, lineSx, plural, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { Dot, Scoreboard, Section } from "../../components/ui/designParts";

type Counts = { used: number; edited: number; ignored: number };
type Board = {
    mode: "ai" | "example" | "off";
    settings: { enabled: boolean; daily: number };
    daily_range: [number, number];
    switched: { on: boolean; at: string | null; by: string | null } | null;
    approved_topics: number;
    today: { count: number; daily: number; tokens_in: number; tokens_out: number; usd: number | null };
    days: number;
    score: Counts & { pending: number; blocked: number; none: number; failed: number };
    topics: (Counts & { id: number; topic: string; kind: string; product: string | null })[];
    no_topic: Counts;
    blocked: { id: number; at: string | null; reason: string | null; text: string | null }[];
};

const thousands = (n: number) => n.toLocaleString("es-VE");
const total = (c: Counts) => c.used + c.edited + c.ignored;

/** Una línea con su punto de color y su palabra (el color nunca va solo). */
const Signal: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 0.75 }}>
        <Box sx={{ pt: "5px" }}><Dot color={color} size={8} /></Box>
        <span>{children}</span>
    </Stack>
);

/** «Tal cual X de Y», con su barra. */
const UsedBar: React.FC<{ c: Counts; t: Tokens; label: string }> = ({ c, t, label }) => {
    const of = total(c);
    return (
        <Box sx={{ mt: 0.5 }}>
            <Stack direction="row" justifyContent="space-between" sx={{ fontSize: 13 }}>
                <span>{of > 0 ? `Tal cual ${c.used} de ${of}` : "Todavía no se usó"}</span>
                {of > 0 && <Box component="span" sx={{ color: t.muted }}>{c.edited} cambiadas · {c.ignored} ignoradas</Box>}
            </Stack>
            <Box role="progressbar" aria-label={label} aria-valuenow={c.used} aria-valuemin={0} aria-valuemax={of}
                sx={{ mt: 0.5, height: 6, borderRadius: 3, bgcolor: t.soft, overflow: "hidden" }}>
                <Box sx={{ height: "100%", width: `${of > 0 ? (c.used / of) * 100 : 0}%`, bgcolor: t.green, transition: "width 200ms",
                    "@media (prefers-reduced-motion: reduce)": { transition: "none" } }} />
            </Box>
        </Box>
    );
};

export const SuggestionsPanel: React.FC = () => {
    const t = useTokens();
    const [board, setBoard] = useState<Board | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [dailyText, setDailyText] = useState("");

    const show = useCallback((b: Board) => { setBoard(b); setDailyText(String(b.settings.daily)); }, []);
    const load = useCallback(() => {
        setError(null);
        return api<Board>("/attention/suggestions").then(show).catch((e) => setError((e as Error).message));
    }, [show]);
    useEffect(() => { load(); }, [load]);

    const save = async (changes: { enabled?: boolean; daily?: number }, done: string) => {
        setSaving(true);
        try {
            show(await api<Board>("/attention/suggestions/settings", "PUT", changes));
            toast.success(done);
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
                    <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudieron abrir las sugerencias</Typography></Stack>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Revisa tu conexión y vuelve a intentar.</Typography>
                <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={() => load()}>Reintentar</Button>
                <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
            </Box>
        );
    }
    if (!board) {
        return (
            <Box aria-busy="true" aria-label="Cargando las sugerencias">
                <Skeleton variant="rounded" height={150} sx={{ mt: 2 }} />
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
    const others = [
        s.pending ? plural(s.pending, "esperando que alguien conteste", "esperando que alguien conteste") : null,
        s.blocked ? plural(s.blocked, "frenada por la revisión", "frenadas por la revisión") : null,
        s.none ? plural(s.none, "que la IA no supo (la atendió la vendedora)", "que la IA no supo (las atendió la vendedora)") : null,
        s.failed ? plural(s.failed, "que falló", "que fallaron") : null,
    ].filter(Boolean);
    const used = s.used + s.edited + s.ignored;

    return (
        <>
            <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, mt: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between">
                    <Box sx={{ minWidth: 0 }}>
                        <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>Sugerencias a las vendedoras</Typography>
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, mt: 0.25 }}>
                            <Dot color={on ? t.green : t.gray} size={8} />
                            <span>{on ? "Encendidas" : "Apagadas"}</span>
                            {board.switched?.at && (
                                <Box component="span" sx={{ color: t.muted }}>
                                    · {board.switched.on ? "las encendió" : "las apagó"} {board.switched.by ?? "alguien"} el {dateTime(board.switched.at)}
                                </Box>
                            )}
                        </Stack>
                    </Box>
                    {on ? (
                        <Button variant="outlined" onClick={() => save({ enabled: false }, "Sugerencias apagadas: las vendedoras ya no las ven.")} disabled={saving}
                            sx={{ ...lineSx(t), ...tapSx, flex: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            Apagar
                        </Button>
                    ) : (
                        <Button variant="contained" disableElevation onClick={() => save({ enabled: true }, "Sugerencias encendidas: las vendedoras ya las ven en el chat.")} disabled={saving}
                            sx={{ ...inkSx(t), ...tapSx, flex: "none", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            Encender
                        </Button>
                    )}
                </Stack>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>
                    Encendidas, en «WhatsApp CRM» y en el chat del pedido la vendedora ve, debajo del último mensaje del cliente, la respuesta que daría la IA con
                    el manual que aprobaste, la ficha del producto y los datos del pedido. Ella la usa, la cambia o la ignora: la IA nunca envía nada sola. Lo de
                    «¿Te lo entregaron?» y «Antes de recibir» nunca pasa por la IA. Apagadas, desaparecen y nada más cambia.
                </Typography>
                {board.mode === "example" && (
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 1 }}>
                        En esta PC no hay IA: las sugerencias son de ejemplo, armadas con el manual y la ficha. No se gasta nada.
                    </Typography>
                )}
                {board.mode === "off" && <Box role="alert"><Signal color={t.red}>La IA no está configurada en este servidor: no sale ninguna sugerencia.</Signal></Box>}
                {board.approved_topics === 0 && (
                    <Signal color={t.amber}>Todavía no aprobaste ningún tema del manual: la IA solo usará la ficha y el pedido. Apruébalos en «Manual de atención».</Signal>
                )}

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "flex-start" }} sx={{ mt: 2 }}>
                    <TextField size="small" label="Tope por día" value={dailyText} onChange={(e) => setDailyText(e.target.value.replace(/\D/g, ""))}
                        error={!dailyOk} slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 4, "aria-describedby": "tope-ayuda" } }}
                        sx={{ width: { xs: "100%", sm: 160 } }} />
                    {dailyChanged && (
                        <Button variant="outlined" onClick={() => save({ daily }, `Tope guardado: ${thousands(daily)} por día.`)} disabled={saving || !dailyOk}
                            sx={{ ...lineSx(t), ...tapSx }}>
                            Guardar el tope
                        </Button>
                    )}
                </Stack>
                <Typography id="tope-ayuda" sx={{ fontSize: 12, color: dailyOk ? t.muted : t.red, mt: 0.5 }}>
                    {dailyOk
                        ? `Hoy: ${thousands(board.today.count)} de ${thousands(board.today.daily)} sugerencias · ${thousands(board.today.tokens_in)} tokens de entrada y ${thousands(board.today.tokens_out)} de salida`
                            + (board.today.usd !== null ? ` · unos $${board.today.usd.toLocaleString("es-VE", { maximumFractionDigits: 4 })}` : "")
                            + ". Al llegar al tope, ese día no salen más."
                        : `El tope va de ${thousands(min)} a ${thousands(max)} por día.`}
                </Typography>
            </Box>

            <Scoreboard tiles={[
                { label: "Tal cual", value: s.used, color: s.used ? t.green : undefined,
                    help: `En los últimos ${board.days} días: las que la vendedora mandó sin cambiar nada. Es lo que dice si la IA ya sabe contestar sola.` },
                { label: "Cambiadas", value: s.edited,
                    help: `En los últimos ${board.days} días: las que la vendedora tocó («Usar» o «Editar») y mandó con algún cambio.` },
                { label: "Ignoradas", value: s.ignored, color: s.ignored ? t.amber : undefined,
                    help: `En los últimos ${board.days} días: la vendedora vio la sugerencia y contestó otra cosa (o con una plantilla o un archivo).` },
            ]} />
            <Box sx={{ mt: 1.5 }} aria-live="polite">
                {used > 0 ? <UsedBar c={s} t={t} label="Sugerencias usadas tal cual" /> : (
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        {on ? "Todavía ninguna vendedora contestó con una sugerencia a la vista." : "Enciéndelas para empezar a medir."}
                    </Typography>
                )}
                {others.length > 0 && <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>Además: {others.join(" · ")}.</Typography>}
            </Box>

            <Section name="Por tema del manual" hint={`últimos ${board.days} días`} mt={3}>
                {board.topics.length === 0 && total(board.no_topic) === 0 ? (
                    <Box sx={{ ...cardSx(t), p: 2 }}>
                        <Typography sx={{ fontSize: 14, color: t.muted }}>Cuando apruebes temas del manual y las vendedoras usen sugerencias, aquí ves cuáles funcionan.</Typography>
                    </Box>
                ) : (
                    <Box component="ul" sx={{ p: 0, m: 0 }}>
                        {board.topics.map((x) => (
                            <Box component="li" key={x.id} sx={{ ...cardSx(t), ...appear, listStyle: "none", p: "10px 14px", mb: 1 }}>
                                <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="baseline">
                                    <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{x.topic}</Typography>
                                    <Typography sx={{ fontSize: 12, color: t.muted, whiteSpace: "nowrap" }}>{x.product ?? "Para todos"}</Typography>
                                </Stack>
                                <UsedBar c={x} t={t} label={`Usadas tal cual en ${x.topic}`} />
                            </Box>
                        ))}
                        {total(board.no_topic) > 0 && (
                            <Box component="li" sx={{ ...cardSx(t), listStyle: "none", p: "10px 14px", mb: 1 }}>
                                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>Sin tema del manual</Typography>
                                <Typography sx={{ fontSize: 12, color: t.muted }}>La IA contestó solo con la ficha y el pedido.</Typography>
                                <UsedBar c={board.no_topic} t={t} label="Usadas tal cual sin tema del manual" />
                            </Box>
                        )}
                    </Box>
                )}
            </Section>

            {board.blocked.length > 0 && (
                <Section name="Lo que frenó la revisión" hint="las últimas 5: la vendedora no las vio" mt={3}>
                    <Box component="ul" sx={{ p: 0, m: 0 }}>
                        {board.blocked.map((b) => (
                            <Box component="li" key={b.id} sx={{ listStyle: "none", py: 0.75, borderTop: `1px solid ${t.line}`, fontSize: 13 }}>
                                <Stack direction="row" justifyContent="space-between" spacing={1}>
                                    <Stack direction="row" spacing={0.75} alignItems="center"><Dot color={t.red} size={8} /><span>{b.reason ?? "La revisión la frenó"}</span></Stack>
                                    <Box component="span" sx={{ color: t.muted, whiteSpace: "nowrap" }}>{dateTime(b.at)}</Box>
                                </Stack>
                                {b.text && <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>La IA escribió: «{b.text}»</Typography>}
                            </Box>
                        ))}
                    </Box>
                </Section>
            )}
        </>
    );
};
