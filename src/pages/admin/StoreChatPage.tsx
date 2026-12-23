// src/pages/admin/StoreChatPage.tsx
// .158 (dueño, 2026-11-18: "que sepa todo sobre los productos, y pueda responderle a los clientes con IA, sin alucinar ni nada
// parecido, y siempre llevando al cliente a que llene el formulario"): "Chat de la tienda" (/chat-tienda). Responde "¿qué le
// diría el chat a un cliente y en qué productos está?": el chat de prueba (como si fueras un cliente), el examen de cada
// producto (ExamSection), los ajustes, lo que no supo responder y las conversaciones. .161: arriba, "Por contactar" (los
// clientes que dejaron su WhatsApp porque el chat no supo responderles).
// Chat en las landings, paso 1 (15/12/2026): «Pruébalo» en la landing que elijas, lo que cuesta (hoy, cada conversación y el
// máximo de un día) y los textos al día (el botón en tus landings todavía no existe; lo que no sabe pide el WhatsApp).
// Paso 2, el botón «¿Dudas?» en tus landings (15/12/2026, «apruebo todo»): el marcador («Pedidos tras el chat», «Gasto de hoy»,
// «No supo responder»), la línea «En tus landings», «¿Vende más con el chat?» (ChatVsNoChat), «Prendido en tus landings» y
// «A quién» de cada producto en «Ajustes», y «pidió ✓» en las conversaciones.
// Paso 3, lo que no sabe, por WhatsApp (pregunta 2, la A): «Escribirle solo por WhatsApp» en «Ajustes» (ChatWhatsappCard) y,
// en «Por contactar», cómo va el mensaje de cada cliente y, aparte, «Por WhatsApp» (los que el sistema resolvió solo, 7 días).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, ButtonBase, Checkbox, FormControlLabel, Link, MenuItem, Skeleton, Stack, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { ReportProblemRounded } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { api, dateTime } from "../../components/meta-ads/metaAds";
import { appear, cardSx, geist, inkSx, lineSx, plural, tapSx, Tokens, useTokens } from "../../components/ui/design";
import { Dot, Scoreboard, Section, TextAction } from "../../components/ui/designParts";
import { ExamSection } from "../../components/store-chat/ExamSection";
import { ChatKnowledgeSection } from "../../components/store-chat/ChatKnowledge";
import { TypingBubble } from "../../components/store-chat/TypingBubble";
import { ChatVsNoChat } from "../../components/store-chat/ChatVsNoChat";
import { ChatWhatsappCard } from "../../components/store-chat/ChatWhatsapp";
import { atLeast, Callback, ChatCost, ChatMessage as Message, ChatMode, ChatRate, Conversation, defaultLanding, modeOf, StoreChatData as Data, StoreChatProduct, StoreChatSettings as Settings, usd }
    from "../../components/store-chat/storeChat";

const bs = (n: number) => `${n.toLocaleString("es-VE", { maximumFractionDigits: 0 })} Bs`;
const fichaLink = (id: number) => `/admin/integraciones?seccion=meta&tab=profile&producto=${id}`;

/** .162: el precio de hoy de un producto, o por qué no hay. */
const priceText = (p: StoreChatProduct) => ({
    no_price: " · sin precio en el sistema: el chat no puede darlo",
    no_rate: " · sin tasa Binance: el chat no puede dar el precio",
    old_rate: p.price_bs !== null ? ` · hoy ${bs(p.price_bs)} (con la última tasa, que está vieja)` : "",
    none: p.price_bs !== null ? ` · hoy ${bs(p.price_bs)}` : "",
}[p.price_issue ?? "none"]);
const newVisitor = () => `prueba-${Math.random().toString(36).slice(2, 12)}`;

/** Lo que pasó con una respuesta, en palabras: solo se muestra si no fue una respuesta normal. */
const statusText = (m: Pick<Message, "status" | "reason">): string | null => ({
    answered: null,
    unknown: "No lo sabía: le pidió el WhatsApp",
    blocked: `La revisión la paró (${m.reason ?? "algo que no está en los datos"}) y salió la respuesta segura`,
    failed: "La IA falló: el cliente ve «intenta de nuevo»",
    limit: "Se llegó a un tope: salió el mensaje fijo",
    callback: "Dejó su WhatsApp: está en «Por contactar» y en tu calendario",
}[m.status]);

const Bubble: React.FC<{ m: Message; t: Tokens }> = ({ m, t }) => {
    const note = statusText(m);
    return (
        <Box sx={{ ...appear }}>
            <Box sx={{ ml: "auto", maxWidth: "85%", width: "fit-content", bgcolor: t.ink, color: t.onInk, borderRadius: "12px 12px 4px 12px", px: 1.5, py: 1, fontSize: 14, overflowWrap: "anywhere" }}>
                {m.question}
            </Box>
            <Box sx={{ mt: 0.75, maxWidth: "85%", width: "fit-content", bgcolor: t.soft, borderRadius: "12px 12px 12px 4px", px: 1.5, py: 1, fontSize: 14, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                {m.answer}
            </Box>
            {note && (
                <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 0.5, fontSize: 12, color: t.muted }}>
                    <Box sx={{ pt: "4px" }}><Dot color={m.status === "callback" ? t.green : m.status === "unknown" ? t.amber : t.red} size={8} /></Box>
                    <span>{note}</span>
                </Stack>
            )}
            {m.raw && <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.25, overflowWrap: "anywhere" }}>Lo que había escrito la IA: «{m.raw}»</Typography>}
        </Box>
    );
};

/** Lo que el cliente ve abajo de cada respuesta: el texto fijo y el botón del formulario. */
const OrderBox: React.FC<{ note: string; button: string; ready: boolean; t: Tokens }> = ({ note, button, ready, t }) => (
    <Box sx={{ mt: 1.5, p: 1.5, borderRadius: "10px", border: `1px solid ${ready ? t.green : t.line}`, bgcolor: ready ? t.greenSoft : "transparent" }}>
        <Typography sx={{ fontSize: 13 }}>{note}</Typography>
        <Box aria-hidden sx={{ ...inkSx(t), mt: 1, py: 1.25, textAlign: "center", fontSize: 14, fontWeight: 600 }}>{button}</Box>
        <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>
            {ready ? "El cliente se ve decidido: en la tienda este botón se destaca." : "Así lo ve el cliente en la tienda (aquí el botón no hace nada)."}
        </Typography>
    </Box>
);

const TryChat: React.FC<{ data: Data; t: Tokens; onAsked: () => void }> = ({ data, t, onAsked }) => {
    const [productId, setProductId] = useState<number | "">(data.products[0]?.id ?? "");
    // 15/12: la landing donde pregunta "el cliente" (el chat lee lo que dice, sin precios); de entrada, la de más visitas
    const landingsOf = (id: number | "") => data.products.find((p) => p.id === id)?.landings ?? [];
    const [url, setUrl] = useState(() => defaultLanding(landingsOf(data.products[0]?.id ?? "")));
    const [visitor, setVisitor] = useState(newVisitor);
    const [messages, setMessages] = useState<Message[]>([]);
    const [question, setQuestion] = useState("");
    const [asking, setAsking] = useState(false);
    // .160: la pregunta sale enseguida, como en WhatsApp, y debajo "Tu asesora está escribiendo…"
    const [pending, setPending] = useState<string | null>(null);
    const end = useRef<HTMLDivElement>(null);
    useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, pending]);

    const restart = (id: number | "" = productId, landing = id === productId ? url : defaultLanding(landingsOf(id))) => {
        setProductId(id); setUrl(landing); setVisitor(newVisitor()); setMessages([]);
    };
    const landings = landingsOf(productId);
    const send = async () => {
        const q = question.trim();
        if (!q || productId === "" || asking) return;
        setAsking(true);
        setPending(q);
        setQuestion("");
        try {
            const m = await atLeast(1500, api<Message>("/store-chat/test", "POST", { product_id: productId, question: q, visitor, url: url || null }));
            setMessages((list) => [...list, m]);
            onAsked();
        } catch (e) { setQuestion(q); toast.error((e as Error).message); } finally { setAsking(false); setPending(null); }
    };
    const last = messages[messages.length - 1];

    if (data.products.length === 0) {
        return (
            <Box sx={{ ...cardSx(t), p: 2 }}>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Ningún producto tiene ficha</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>El chat solo sabe lo que dice la ficha. Llénala en Integraciones › Meta Ads › Ficha del producto.</Typography>
            </Box>
        );
    }
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
                <TextField select size="small" label="Producto" value={productId} onChange={(e) => restart(Number(e.target.value))} sx={{ flex: 1 }}>
                    {data.products.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                </TextField>
                {messages.length > 0 && <TextAction onClick={() => restart()} sx={{ color: t.muted, alignSelf: { xs: "flex-start", sm: "center" } }}>Empezar de nuevo</TextAction>}
            </Stack>
            {landings.length > 0 ? (
                <TextField select size="small" label="¿En qué landing?" value={url} onChange={(e) => restart(productId, e.target.value)} fullWidth sx={{ mt: 1.5 }}
                    helperText="El chat lee lo que dice esa página (sin sus precios), como si el cliente preguntara ahí.">
                    {landings.map((l) => (
                        <MenuItem key={l.url} value={l.url}>{l.label} · {plural(l.visits, "visita", "visitas")} en 30 días{l.readable ? "" : " · no está en tus direcciones"}</MenuItem>
                    ))}
                </TextField>
            ) : (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 1 }}>Este producto todavía no tiene landings: el chat responde solo con la ficha y lo que ofrece hoy tu formulario.</Typography>
            )}
            {data.mode === "example" && (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 1 }}>En esta PC no hay IA: las respuestas son de ejemplo, armadas con la ficha.</Typography>
            )}
            {data.mode === "unavailable" && (
                <Typography role="alert" sx={{ fontSize: 13, color: t.red, mt: 1 }}>La IA no está disponible en el servidor: el chat no puede responder.</Typography>
            )}

            <Box aria-live="polite" sx={{ mt: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
                {messages.length === 0 && !pending ? (
                    <Typography sx={{ fontSize: 14, color: t.muted }}>
                        Escribe como si fueras un cliente: «¿Cuánto cuesta?», «¿Cuánto es en dólares?», «¿Llega a Mérida?», «¿Sirve para…?». Las pruebas
                        quedan marcadas y no cuentan como clientes.
                    </Typography>
                ) : messages.map((m) => <Bubble key={m.id} m={m} t={t} />)}
                {pending && (
                    <Box>
                        <Box sx={{ ml: "auto", maxWidth: "85%", width: "fit-content", bgcolor: t.ink, color: t.onInk, borderRadius: "12px 12px 4px 12px", px: 1.5, py: 1, fontSize: 14, overflowWrap: "anywhere" }}>
                            {pending}
                        </Box>
                        <Box sx={{ mt: 0.75 }}><TypingBubble t={t} /></Box>
                    </Box>
                )}
                <div ref={end} />
            </Box>
            {last && <OrderBox note={last.note} button={last.button} ready={last.ready} t={t} />}

            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} component="form" onSubmit={(e) => { e.preventDefault(); send(); }}>
                <TextField size="small" fullWidth value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Escribe una pregunta de cliente"
                    slotProps={{ htmlInput: { maxLength: 400, "aria-label": "Pregunta de prueba" } }} disabled={asking} />
                <Button type="submit" variant="contained" disableElevation disabled={asking || !question.trim()} sx={{ ...inkSx(t), ...tapSx, flex: "none" }}>
                    {asking ? "…" : "Enviar"}
                </Button>
            </Stack>
        </Box>
    );
};

/** Un interruptor de «Ajustes» con su explicación debajo (cada cosa nueva con su «apagar»). */
const SwitchLine: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; help: string; t: Tokens }> = ({ checked, onChange, label, help, t }) => (
    <Box>
        <FormControlLabel sx={{ m: 0, gap: 1, minHeight: 44, alignItems: "center" }} label={<Box component="span" sx={{ fontSize: 14 }}>{label}</Box>}
            control={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} />} />
        <Typography sx={{ fontSize: 13, color: t.muted }}>{help}</Typography>
    </Box>
);

/** Paso 2: «A quién» de cada producto, como está guardado (la mitad, si nunca se eligió). */
const savedModes = (s: Settings, ids: number[]): Record<number, ChatMode> => Object.fromEntries(ids.map((id) => [id, modeOf(s, id)]));

const SettingsCard: React.FC<{ data: Data; t: Tokens; onSaved: (d: Settings) => void }> = ({ data, t, onSaved }) => {
    const [form, setForm] = useState<Settings>(data.settings);
    const ids = useMemo(() => data.products.map((p) => p.id), [data.products]);
    const [modes, setModes] = useState<Record<number, ChatMode>>(() => savedModes(data.settings, ids));
    const [saving, setSaving] = useState(false);
    // Al volver a cargar la página (después de cada prueba) no se pierde lo que estás cambiando: solo si lo guardado cambió
    const saved = JSON.stringify(data.settings);
    const idsKey = ids.join(",");
    useEffect(() => {
        const s = JSON.parse(saved) as Settings;
        setForm(s);
        setModes(savedModes(s, idsKey ? idsKey.split(",").map(Number) : []));
    }, [saved, idsKey]);
    const changed = JSON.stringify(form) !== JSON.stringify(data.settings) || JSON.stringify(modes) !== JSON.stringify(savedModes(data.settings, ids));
    // lo marcado desde antes del botón (sin «A quién» guardado) no sale hasta que toques «Guardar»: entonces empieza a medirse
    const waiting = data.landings.waiting ?? [];
    const pending = form.enabled && waiting.some((id) => form.product_ids.includes(id));
    const toggle = (id: number) => setForm((f) => ({ ...f, product_ids: f.product_ids.includes(id) ? f.product_ids.filter((x) => x !== id) : [...f.product_ids, id] }));
    // paso 2: lo que va midiendo cada producto en la mitad de las visitas («38 de 100 pedidos con chat · 41 de 100 sin chat»)
    const progress = (id: number) => {
        const c = data.landings.compare.find((x) => x.product_id === id && x.mode === "half" && x.decided === null);
        return c ? `${c.on.orders} de 100 pedidos con chat · ${c.off.orders} de 100 sin chat` : null;
    };
    const save = async () => {
        setSaving(true);
        try {
            const res = await api<{ message: string; settings: Settings }>("/store-chat/settings", "PUT", { ...form, modes });
            toast.success(res.message);
            onSaved(res.settings);
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };

    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
            <FormControlLabel sx={{ m: 0, gap: 1 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Prendido en tus landings</Typography>}
                control={<Switch checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />} />
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                Prendido, sale el botón «¿Dudas?» en la landing de los productos marcados, donde está tu formulario. Apagado, ningún cliente lo ve:
                en 30 segundos deja de salir, sin publicar nada.
            </Typography>

            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 2 }}>En qué productos</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                Solo aparecen los que tienen ficha. «La mitad»: lo ve la mitad de las visitas hasta juntar 100 pedidos de cada lado; si vende igual o más, pasa
                solo a todas, y si vende 15 % menos, se apaga solo y te avisa.
            </Typography>
            <Stack sx={{ mt: 0.5 }}>
                {data.products.map((p) => {
                    const on = form.product_ids.includes(p.id);
                    const done = progress(p.id);
                    return (
                        <Box key={p.id} sx={{ py: 0.25 }}>
                            <FormControlLabel sx={{ m: 0, minHeight: 44 }} control={<Checkbox checked={on} onChange={() => toggle(p.id)} />}
                                label={<Box component="span" sx={{ fontSize: 14 }}>{p.name}<Box component="span" sx={{ color: t.muted }}>{priceText(p)}</Box></Box>} />
                            {on && (
                                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ pl: { xs: 0, sm: 5.25 }, pb: 0.75 }}>
                                    <ToggleButtonGroup exclusive size="small" value={modes[p.id] ?? "half"} aria-label={`A quién le sale en ${p.name}`}
                                        onChange={(_, v: ChatMode | null) => v && setModes((m) => ({ ...m, [p.id]: v }))}
                                        sx={{ "& .MuiToggleButton-root": { textTransform: "none", px: 1.5, minHeight: { xs: 44, sm: 36 }, fontSize: 13 } }}>
                                        <ToggleButton value="half">La mitad</ToggleButton>
                                        <ToggleButton value="all">Todas las visitas</ToggleButton>
                                    </ToggleButtonGroup>
                                    {(modes[p.id] ?? "half") === "half" && done && <Typography sx={{ fontSize: 12, color: t.muted }}>{done}</Typography>}
                                    {waiting.includes(p.id) && (
                                        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, fontSize: 12, color: t.muted }}>
                                            <Dot color={t.amber} size={8} />Todavía no sale: toca «Guardar» para que empiece
                                        </Box>
                                    )}
                                </Stack>
                            )}
                        </Box>
                    );
                })}
            </Stack>

            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 2 }}>Lo que hace el chat</Typography>
            <Stack sx={{ mt: 0.5 }} spacing={0.5}>
                <SwitchLine checked={form.read_landing} onChange={(v) => setForm({ ...form, read_landing: v })} t={t} label="Leer lo que dice tu landing"
                    help="Una vez al día, sin precios ni reseñas. Si dice distinto que la ficha, vale la ficha. Apagado, responde solo con la ficha." />
                <SwitchLine checked={form.unasked_phone} onChange={(v) => setForm({ ...form, unasked_phone: v })} t={t} label="Guardar el WhatsApp que el cliente escribe sin que se lo pidan"
                    help="Queda en «Por contactar» con su última pregunta y te avisa (hasta 3 por cliente al día). Apagado, solo se guarda cuando el chat se lo pide." />
            </Stack>

            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 2 }}>Atención al cliente</Typography>
            <TextField size="small" label="Teléfono de atención al cliente" value={form.support_phone} sx={{ mt: 1, maxWidth: 320 }} fullWidth
                onChange={(e) => setForm({ ...form, support_phone: e.target.value })} slotProps={{ htmlInput: { maxLength: 30, inputMode: "tel" } }}
                helperText="El chat se lo da a quien ya compró y quiere una devolución, un cambio o saber de su pedido. También lo cambias con tu asistente." />
            {form.support_phone.trim() === "" && (
                <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 0.75, fontSize: 13 }}>
                    <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={8} /></Box>
                    <span>Falta el teléfono: a quien ya compró, el chat le dice que el equipo de atención al cliente lo ayuda, sin darle un número.</span>
                </Stack>
            )}

            <TextField label="Políticas de la tienda" value={form.policies} sx={{ mt: 2 }} fullWidth multiline minRows={5} maxRows={16}
                onChange={(e) => setForm({ ...form, policies: e.target.value })} slotProps={{ htmlInput: { maxLength: 4000 } }}
                helperText="Solo lo que el sistema no sabe (cuándo salen las encomiendas, cambios y devoluciones): dónde se paga al recibir, las encomiendas y las ofertas ya las dice solo, igual que tu formulario. Si choca, vale lo del formulario. El chat lo da por cierto." />

            <TextField size="small" label="Horario de atención" value={form.hours} sx={{ mt: 2, maxWidth: 420 }} fullWidth
                onChange={(e) => setForm({ ...form, hours: e.target.value })} slotProps={{ htmlInput: { maxLength: 120 } }}
                helperText="El chat lo dice cuando pide el WhatsApp de alguien: «una asesora te escribe por WhatsApp en nuestro horario de atención: …»." />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2 }}>
                <TextField size="small" type="number" label="Respuestas por día (todas)" value={form.daily_answers}
                    onChange={(e) => setForm({ ...form, daily_answers: Number(e.target.value) })} helperText={`Para que nadie te gaste la IA. Hoy van ${data.today.answers}.`} slotProps={{ htmlInput: { min: 10, max: 5000 } }} />
                <TextField size="small" type="number" label="Preguntas por cliente al día" value={form.per_visitor}
                    onChange={(e) => setForm({ ...form, per_visitor: Number(e.target.value) })} helperText="Luego le sale el botón del pedido" slotProps={{ htmlInput: { min: 3, max: 100 } }} />
            </Stack>
            <CostLine cost={data.cost} cap={form.daily_answers} t={t} />
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || (!changed && !pending)} sx={{ ...inkSx(t), ...tapSx }}>{saving ? "Guardando…" : "Guardar"}</Button>
                {changed && <Button variant="outlined" onClick={() => { setForm(data.settings); setModes(savedModes(data.settings, ids)); }} disabled={saving}
                    sx={{ ...lineSx(t), ...tapSx }}>Deshacer</Button>}
            </Stack>
        </Box>
    );
};

/**
 * 15/12 (ia-3, la parte del chat): lo que cuesta, con el precio del modelo que está en el servidor. Sin precio, nunca se
 * inventa: solo los tokens.
 */
const CostLine: React.FC<{ cost: ChatCost; cap: number; t: Tokens }> = ({ cost, cap, t }) => {
    const n = (v: number) => v.toLocaleString("es-VE");
    let text: string;
    if (!cost.price) {
        text = cost.tokens
            ? `Sin el precio de ${cost.model} en el servidor: se ven solo los tokens. Cada respuesta usó, en promedio, ${n(cost.tokens.in)} de entrada (${n(cost.tokens.cached)} reutilizados) y ${n(cost.tokens.out)} de salida (${plural(cost.tokens.answers, "respuesta", "respuestas")} en ${cost.days} días).`
            : `Sin el precio de ${cost.model} en el servidor, y todavía no hay respuestas de la IA de verdad (las de esta PC son de ejemplo y no cuestan).`;
    } else {
        const today = cost.today_usd !== null ? `Gasto de hoy ${usd(cost.today_usd)} (con tus pruebas y exámenes).` : "Hoy todavía no gastó.";
        const max = cost.avg_answer_usd !== null ? ` ${n(cap)} respuestas ${usd(cost.avg_answer_usd * cap)} al día como máximo (con lo que costaron las de los últimos ${cost.days} días).` : "";
        text = today + max;
    }
    return (
        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 1.5, fontSize: 13, color: t.muted }}>
            <Box sx={{ pt: "5px" }}><Dot color={t.faint} size={8} /></Box>
            <span>{text}</span>
        </Stack>
    );
};

/** Paso 3: lo que pasó con el mensaje del sistema a un cliente del chat, en palabras y con su color (null: lo atiende el dueño). */
const waLine = (c: Callback, t: Tokens): [string, string] | null => {
    const w = c.whatsapp;
    switch (w?.status) {
        case "waiting": return [t.gray, "El sistema le escribe por WhatsApp en horario (de lunes a sábado, de 8:00 a. m. a 7:00 p. m.): no tienes que hacer nada."];
        case "failed": return [t.amber, `No salió por WhatsApp: ${w.error ?? "Meta no dio el motivo."}`];
        case "sent": return w.replied ? [t.green, "Contestó: lo atiende la vendedora del turno en «WhatsApp CRM»."]
            : [t.green, "Se le escribió ✓ Cuando conteste, lo atiende la vendedora del turno."];
        case "order": return [t.gray, "Tenía un pedido abierto: no se le escribió. A su vendedora le llegó el aviso y la duda quedó en el «Historial» del pedido."];
        case "joined": return [t.gray, "Ese día ya se le había escrito por otra duda: esta quedó en su chat de WhatsApp."];
        default: return null;
    }
};

const WaLine: React.FC<{ c: Callback; t: Tokens }> = ({ c, t }) => {
    const line = waLine(c, t);
    if (!line) return null;
    return (
        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 0.5, fontSize: 13 }}>
            <Box sx={{ pt: "5px" }}><Dot color={line[0]} size={8} /></Box>
            <span>{line[1]}</span>
        </Stack>
    );
};

/** Paso 3, «Por WhatsApp»: los que el sistema resolvió solo en los últimos 7 días (sin botones: no hay nada que hacer). */
const Handled: React.FC<{ list: Callback[]; t: Tokens }> = ({ list, t }) => (
    <Box sx={{ mt: 2 }}>
        <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>Por WhatsApp</Typography>
        <Typography sx={{ fontSize: 13, color: t.muted }}>Los que el sistema atendió solo en los últimos 7 días.</Typography>
        <Box component="ul" sx={{ p: 0, m: 0, mt: 1 }}>
            {list.map((c) => (
                <Box component="li" key={c.id} sx={{ ...cardSx(t), ...appear, p: "12px 14px", mb: 1, listStyle: "none" }}>
                    <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>«{c.question}»</Typography>
                    <Stack direction="row" columnGap={1.25} rowGap={0.25} flexWrap="wrap" sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                        <span>{c.product}</span>
                        <span>{dateTime(c.whatsapp?.at ?? c.at)}</span>
                        <span>WhatsApp {c.phone}</span>
                    </Stack>
                    <WaLine c={c} t={t} />
                </Box>
            ))}
        </Box>
    </Box>
);

/** .161 "Por contactar": cada cliente con lo que preguntó, su WhatsApp y "Ya lo contacté". */
const Callbacks: React.FC<{ list: Callback[]; byWhatsapp: boolean; t: Tokens; onChange: (list: Callback[]) => void }> = ({ list, byWhatsapp, t, onChange }) => {
    const [busy, setBusy] = useState<number | null>(null);
    const done = async (c: Callback) => {
        setBusy(c.id);
        try {
            const res = await api<{ message: string; callbacks: Callback[] }>(`/store-chat/callbacks/${c.id}/done`, "POST");
            toast.success(res.message);
            onChange(res.callbacks);
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
    };
    if (list.length === 0) {
        return (
            <Box sx={{ ...cardSx(t), p: 2 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Nadie está esperando respuesta</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                    {byWhatsapp
                        ? "Cuando el chat no sabe algo, le pide el WhatsApp al cliente y el sistema le escribe. Aquí te salen solo los que no se pudieron escribir (también en tu calendario)."
                        : "Cuando el chat no sabe algo, le pide el WhatsApp al cliente y aquí te sale (también en tu calendario y en la campanita)."}
                </Typography>
            </Box>
        );
    }
    return (
        <Box component="ul" sx={{ p: 0, m: 0 }}>
            {list.map((c) => (
                <Box component="li" key={c.id} sx={{ ...cardSx(t), ...appear, p: "12px 14px", mb: 1, listStyle: "none" }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>«{c.question}»</Typography>
                    <Stack direction="row" columnGap={1.25} rowGap={0.25} flexWrap="wrap" sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                        <span>{c.product}</span>
                        <span>{dateTime(c.at)}</span>
                        {c.test && <span>Prueba tuya</span>}
                    </Stack>
                    <Typography sx={{ fontSize: 14, mt: 0.5 }}>WhatsApp: <Box component="span" sx={{ fontWeight: 600 }}>{c.phone}</Box></Typography>
                    <WaLine c={c} t={t} />
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                        {/* paso 3: si se lo va a escribir el sistema, escribirle a mano no es lo principal (y le llegarían dos) */}
                        <Button component="a" href={c.wa} target="_blank" rel="noopener noreferrer" variant={c.whatsapp?.status === "waiting" ? "outlined" : "contained"}
                            disableElevation sx={{ ...(c.whatsapp?.status === "waiting" ? lineSx(t) : inkSx(t)), ...tapSx }}>
                            Escribirle por WhatsApp
                        </Button>
                        <Button variant="outlined" onClick={() => done(c)} disabled={busy === c.id} sx={{ ...lineSx(t), ...tapSx }}>
                            {busy === c.id ? "Guardando…" : "Ya lo contacté"}
                        </Button>
                    </Stack>
                </Box>
            ))}
        </Box>
    );
};

/** Paso 2: dónde está hoy el botón «¿Dudas?» (prendido, en cuántos productos y a quién; sin IA o con el tope del día, no sale). */
const LandingsLine: React.FC<{ data: Data; t: Tokens }> = ({ data, t }) => {
    const l = data.landings;
    const capped = data.today.answers >= data.today.cap;
    // los marcados desde antes del botón: salen recién al tocar «Guardar»
    const waiting = (l.waiting ?? []).length;
    const [color, text] = !data.settings.enabled ? [t.gray, "En tus landings: apagado. Ningún cliente ve el botón «¿Dudas?». Lo prendes en «Ajustes», abajo."]
        : l.on === 0 && waiting ? [t.amber, "En tus landings: todavía no sale. Toca «Guardar» en «Ajustes» para que empiece en los productos que marcaste."]
            : l.on === 0 ? [t.amber, "En tus landings: prendido, pero en ningún producto. Marca en «Ajustes» dónde sale."]
                : data.mode === "unavailable" ? [t.red, "La IA no está disponible en el servidor: el botón no sale en ninguna landing."]
                    : capped ? [t.amber, `Hoy llegó a su tope (${data.today.cap.toLocaleString("es-VE")} respuestas): el botón vuelve mañana. El tope lo cambias en «Ajustes».`]
                        : [t.green, `En tus landings: prendido en ${plural(l.on, "producto", "productos")}`
                            + (l.half ? ` · ${l.half} en la mitad de las visitas` : "") + (l.all ? ` · ${l.all} en todas` : "")
                            + ". Sale solo donde está prendido tu formulario."
                            + (waiting ? ` ${plural(waiting, "producto marcado", "productos marcados")} todavía no: toca «Guardar» en «Ajustes».` : "")];
    return (
        <Box role="status" sx={{ ...cardSx(t), p: "12px 14px", mt: 2, display: "flex", gap: 1, alignItems: "flex-start" }}>
            <Box sx={{ pt: "6px" }}><Dot color={color} size={8} /></Box>
            <Typography sx={{ fontSize: 14 }}>{text}</Typography>
        </Box>
    );
};

const ConversationRow: React.FC<{ c: Conversation; t: Tokens }> = ({ c, t }) => {
    const [open, setOpen] = useState(false);
    return (
        <Box component="li" sx={{ ...cardSx(t), mb: 1, listStyle: "none", overflow: "hidden" }}>
            <ButtonBase onClick={() => setOpen(!open)} aria-expanded={open} sx={{ width: "100%", textAlign: "left", p: "12px 14px", display: "block", minHeight: 48 }}>
                <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="baseline">
                    <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{c.product}</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted, whiteSpace: "nowrap" }}>{dateTime(c.at)}</Typography>
                </Stack>
                <Stack direction="row" columnGap={1.25} flexWrap="wrap" sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                    <span>{plural(c.questions, "pregunta", "preguntas")}</span>
                    {c.cost !== null && <span>{usd(c.cost)}</span>}
                    {c.test && <span>Prueba tuya</span>}
                    {c.ordered && <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: t.green }}><Dot color={t.green} size={8} />pidió ✓</Box>}
                    {c.unanswered && <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}><Dot color={t.amber} size={8} />algo no supo</Box>}
                    <Box component="span" sx={{ color: t.ink }}>{open ? "Ocultar" : "Leer"}</Box>
                </Stack>
            </ButtonBase>
            {open && (
                <Box sx={{ px: "14px", pb: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
                    {c.messages.map((m) => <Bubble key={m.id} m={m} t={t} />)}
                </Box>
            )}
        </Box>
    );
};

/** Con qué tasa da el chat los precios en bolívares. Con «Otra tienda» en el formulario, una línea por tienda (landing dice cuál). */
const RateLine: React.FC<{ rate: ChatRate; landing: string; t: Tokens }> = ({ rate, landing, t }) => (
    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
        <Box sx={{ pt: "6px" }}><Dot color={rate.used_rate && rate.used_fresh ? t.green : t.amber} size={8} /></Box>
        <Typography sx={{ fontSize: 14 }}>
            {rate.used === null ? `No hay tasa: ni ${landing} mandó la suya ni hay tasa Binance cargada. El chat no da precio en bolívares. Cárgala en Configuración › Tasa y pagos.`
                : rate.used === "saved" && rate.used_rate !== null
                    ? `Precio en bolívares con la tasa de ${landing}, como el formulario: ${rate.used_rate.toLocaleString("es-VE")} Bs, la última que mandó (${dateTime(rate.used_at)}). Al cliente nunca se le dice la tasa.`
                    : rate.fresh && rate.binance !== null
                        ? `Precio en bolívares con la tasa Binance del sistema, ${rate.binance.toLocaleString("es-VE")} Bs (${dateTime(rate.at)}): ${landing} todavía no mandó la suya. Al cliente nunca se le dice la tasa.`
                        : `La tasa Binance es de ${dateTime(rate.at)}: el chat da el precio en bolívares con esa, aunque esté vieja. Actualízala en Configuración › Tasa y pagos.`}
        </Typography>
    </Box>
);

export const StoreChatPage: React.FC = () => {
    const t = useTokens();
    const { loadingSession, isValid } = useValidateSession();
    const [data, setData] = useState<Data | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(() => {
        setError(null);
        api<Data>("/store-chat").then(setData).catch((e) => setError((e as Error).message));
    }, []);
    useEffect(() => { if (isValid) load(); }, [isValid, load]);

    const rate = data?.rate;
    return (
        <Layout>
            <Box sx={{ ...geist, color: t.ink, maxWidth: 640, mx: "auto", px: { xs: 0, sm: 1 }, py: 2, pb: 6 }}>
                <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>Chat de la tienda</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                    El botón «¿Dudas?» de tus landings: la IA responde las dudas de los clientes con la ficha, lo que ofrece hoy tu formulario y lo que
                    dice tu landing; da el precio solo en bolívares y los lleva a hacer su pedido. Nunca dice que es una IA. Lo que no sabe no lo inventa:
                    le pide su WhatsApp y te avisa o, con «Escribirle solo por WhatsApp», le escribe el sistema y lo atiende la vendedora del turno.
                </Typography>

                {error && !data ? (
                    <Box role="alert" sx={{ ...cardSx(t), p: 3, mt: 2.5 }}>
                        <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir el chat de la tienda</Typography></Stack>
                        <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={load}>Reintentar</Button>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
                    </Box>
                ) : loadingSession || !data || !rate ? (
                    <Box aria-busy="true" aria-label="Cargando el chat de la tienda">
                        <Skeleton variant="rounded" height={64} sx={{ mt: 2 }} />
                        {[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={160} sx={{ mt: 1 }} />)}
                    </Box>
                ) : (
                    <>
                        <Scoreboard tiles={[
                            { label: "Pedidos tras el chat", value: data.landings.orders_today, color: data.landings.orders_today ? t.green : undefined,
                                help: "Pedidos de hoy del formulario de clientes que antes hablaron con el chat en ese producto. Tus pruebas no cuentan." },
                            { label: "Gasto de hoy", value: !data.cost.price ? "Falta el precio" : data.cost.today_usd !== null ? usd(data.cost.today_usd) : "$0",
                                help: "Lo que costó hoy la IA del chat, con tus pruebas y exámenes. Sin el precio del modelo en el servidor no se inventa: en «Ajustes» se ven los tokens." },
                            { label: "No supo responder", value: data.unanswered.length, color: data.unanswered.length ? t.amber : undefined,
                                help: "Preguntas de los últimos 30 días que no estaban en la ficha o que la revisión paró. Agrégalas a la ficha y la próxima vez sí sabe." },
                        ]} />
                        <LandingsLine data={data} t={t} />

                        <Box role="status" sx={{ ...cardSx(t), p: "12px 14px", mt: 2, display: "grid", gap: 1 }}>
                            <RateLine rate={rate} landing={data.store_rates?.length ? "tu landing de «Tu tienda»" : "tu landing"} t={t} />
                            {data.store_rates?.map((x) => <RateLine key={x.shop_id} rate={x} landing={`tu landing de ${x.shop ?? "la otra tienda"}`} t={t} />)}
                        </Box>

                        <Section dot={data.callbacks.some((c) => c.whatsapp?.status !== "waiting") ? t.amber : undefined} name="Por contactar" hint="Dejaron su WhatsApp">
                            <Callbacks list={data.callbacks} byWhatsapp={!!data.whatsapp?.on} t={t} onChange={(callbacks) => setData({ ...data, callbacks })} />
                            {(data.handled ?? []).length > 0 && <Handled list={data.handled ?? []} t={t} />}
                        </Section>

                        {data.landings.compare.length > 0 && (
                            <Section name="¿Vende más con el chat?" hint="Con chat y sin chat, lado a lado">
                                <Box component="ul" sx={{ p: 0, m: 0 }}>{data.landings.compare.map((c) => <ChatVsNoChat key={c.product_id} c={c} t={t} />)}</Box>
                            </Section>
                        )}

                        <Section name="Pruébalo" hint="Como si fueras un cliente">
                            <TryChat data={data} t={t} onAsked={load} />
                        </Section>

                        <Section name="Examen del chat" hint="Preguntas difíciles, capciosas y maliciosas">
                            <ExamSection data={data} t={t} onChanged={load} />
                        </Section>

                        <Section name="Lo que sabe el chat" hint="Su ficha, cómo se pide hoy, tu landing y tus «Más detalles»">
                            <ChatKnowledgeSection products={data.products} t={t} />
                        </Section>

                        <Section name="Ajustes">
                            <SettingsCard data={data} t={t} onSaved={(s) => setData({ ...data, settings: s })} />
                            {data.whatsapp && (
                                <ChatWhatsappCard w={data.whatsapp} t={t} onSaved={(whatsapp, callbacks) => setData({ ...data, whatsapp, callbacks })} />
                            )}
                        </Section>

                        <Section dot={data.unanswered.length ? t.amber : undefined} name="Lo que no supo responder" hint="Últimos 30 días">
                            {data.unanswered.length === 0 ? (
                                <Box sx={{ ...cardSx(t), p: 2 }}><Typography sx={{ fontSize: 14, color: t.muted }}>Nada por ahora: todo lo que preguntaron estaba en la ficha.</Typography></Box>
                            ) : (
                                <>
                                    <Typography sx={{ fontSize: 13, color: t.muted, mb: 1 }}>
                                        Agrega la respuesta en «Información clave» de la ficha del producto y la próxima vez sí sabe.
                                    </Typography>
                                    <Box component="ul" sx={{ p: 0, m: 0 }}>
                                        {data.unanswered.map((u) => (
                                            <Box component="li" key={u.id} sx={{ ...cardSx(t), p: "12px 14px", mb: 1, listStyle: "none" }}>
                                                <Typography sx={{ fontSize: 15, overflowWrap: "anywhere" }}>«{u.question}»</Typography>
                                                <Stack direction="row" columnGap={1.25} rowGap={0.25} flexWrap="wrap" sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                                                    <span>{u.product}</span>
                                                    <span>{dateTime(u.at)}</span>
                                                    {u.test && <span>Prueba tuya</span>}
                                                    <span>{u.status === "blocked" ? `La revisión la paró: ${u.reason}` : "No lo sabía"}</span>
                                                </Stack>
                                                {u.product_id !== null && (
                                                    <Link component={RouterLink} to={fichaLink(u.product_id)} sx={{ display: "inline-block", mt: 0.5, fontSize: 13, color: t.ink, textUnderlineOffset: 3 }}>
                                                        Abrir la ficha
                                                    </Link>
                                                )}
                                            </Box>
                                        ))}
                                    </Box>
                                </>
                            )}
                        </Section>

                        <Section name="Conversaciones" hint="Las últimas 30">
                            {data.conversations.length === 0 ? (
                                <Box sx={{ ...cardSx(t), p: 2 }}><Typography sx={{ fontSize: 14, color: t.muted }}>Todavía no hay conversaciones.</Typography></Box>
                            ) : (
                                <Box component="ul" sx={{ p: 0, m: 0 }}>{data.conversations.map((c) => <ConversationRow key={c.id} c={c} t={t} />)}</Box>
                            )}
                        </Section>
                    </>
                )}
            </Box>
        </Layout>
    );
};
