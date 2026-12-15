// src/components/store-chat/ChatKnowledge.tsx
// .159 (dueño, 2026-11-18: "una parte donde yo pueda colocar más detalles sobre el producto… que la inteligencia artificial
// tenga más de dónde agarrar información"): los "Más detalles" de cada producto, que solo lee el chat de la tienda y valen
// igual que la ficha. Se cambian en "Chat de la tienda › Lo que sabe el chat" (con la ficha a la vista) y en la ficha del
// producto (Integraciones › Meta Ads › Ficha del producto): es el mismo texto.
// Chat en las landings (15/12/2026): también «Cómo se pide hoy» (lo mismo que ofrece el formulario) y lo que leyó de la
// landing elegida (sin precios), con «Volver a leer».
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Link, MenuItem, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { toast } from "react-toastify";
import { api, dateTime } from "../meta-ads/metaAds";
import { cardSx, inkSx, lineSx, plural, tapSx, Tokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { ChatKnowledge, defaultLanding, StoreChatProduct } from "./storeChat";

const fichaLink = (id: number) => `/admin/integraciones?seccion=meta&tab=profile&producto=${id}`;

/** El recuadro de los "Más detalles", con su contador y "Guardar" (con t, el botón de tinta de las pantallas rehechas). */
const DetailsBox: React.FC<{ k: ChatKnowledge; onSaved: (details: string) => void; t?: Tokens }> = ({ k, onSaved, t }) => {
    const [text, setText] = useState(k.details);
    const [saving, setSaving] = useState(false);
    useEffect(() => setText(k.details), [k.details, k.product_id]);
    const changed = text.trim() !== k.details.trim();

    if (!k.has_profile) {
        return <Alert severity="info">Guarda primero la ficha de {k.name} (Qué es, Para qué sirve y Cómo funciona): después le agregas los detalles.</Alert>;
    }
    const save = async () => {
        setSaving(true);
        try {
            const res = await api<{ message: string }>(`/store-chat/products/${k.product_id}/details`, "PUT", { details: text });
            toast.success(res.message);
            onSaved(text.trim());
        } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
    };
    return (
        <Box>
            <TextField label="Más detalles" value={text} onChange={(e) => setText(e.target.value)} fullWidth multiline minRows={6} maxRows={24}
                placeholder="Pega aquí todo lo que quieras que el chat sepa: preguntas frecuentes, cómo se usa, tallas, materiales, resultados, lo que dicen tus clientes…"
                slotProps={{ htmlInput: { maxLength: k.max } }}
                helperText={`${text.length.toLocaleString("es-VE")} de ${k.max.toLocaleString("es-VE")} letras. El chat lo da por cierto, igual que la ficha. Los editores no lo ven.`} />
            <Button variant="contained" disableElevation onClick={save} disabled={saving || !changed} sx={{ mt: 1, ...tapSx, ...(t ? inkSx(t) : { borderRadius: "10px" }) }}>
                {saving ? "Guardando…" : "Guardar los detalles"}
            </Button>
        </Box>
    );
};

const useKnowledge = (productId: number | null, url = "") => {
    const [k, setK] = useState<ChatKnowledge | null>(null);
    const [error, setError] = useState<string | null>(null);
    const load = useCallback(() => {
        if (!productId) return;
        setError(null);
        const query = url ? `?url=${encodeURIComponent(url)}` : "";
        api<ChatKnowledge>(`/store-chat/products/${productId}/knowledge${query}`).then(setK).catch((e) => setError((e as Error).message));
    }, [productId, url]);
    useEffect(() => { setK(null); load(); }, [load]);

    return { k, error, setK };
};

/** Para la ficha del producto: solo el recuadro de los detalles. */
export const ChatDetailsEditor: React.FC<{ productId: number }> = ({ productId }) => {
    const { k, error, setK } = useKnowledge(productId);
    if (error) return <Alert severity="error">No se pudieron abrir los detalles: {error}</Alert>;
    if (!k) return <Skeleton variant="rounded" height={160} />;

    return <DetailsBox k={k} onSaved={(details) => setK({ ...k, details })} />;
};

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600, mt: 2 }}>{children}</Typography>
);

const Lines: React.FC<{ lines: string[]; t: Tokens }> = ({ lines, t }) => (
    <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.25, color: t.ink }}>
        {lines.map((l) => <Typography component="li" key={l} sx={{ fontSize: 14, overflowWrap: "anywhere", mb: 0.25 }}>{l}</Typography>)}
    </Box>
);

/**
 * Chat en las landings (15/12/2026, pregunta 3): lo que el chat leyó de la landing (sin precios), con el día y «Volver a
 * leer»; si no la pudo leer, por qué (y el chat sigue con la ficha).
 */
const LandingBox: React.FC<{ k: ChatKnowledge; url: string; t: Tokens; onReread: (k: ChatKnowledge) => void }> = ({ k, url, t, onReread }) => {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const read = k.landing;
    const reread = async () => {
        setBusy(true);
        try {
            const res = await api<{ message: string; knowledge: ChatKnowledge }>(`/store-chat/products/${k.product_id}/landing/reread`, "POST", { url });
            (res.knowledge.landing?.ok ? toast.success : toast.warning)(res.message);
            onReread(res.knowledge);
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    if (!read) {
        return <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Este producto todavía no tiene landings: salen solas cuando un anuncio lleva a una. Mientras tanto, el chat responde con la ficha.</Typography>;
    }
    const long = read.text.split("\n").length > 6;
    return (
        <Box sx={{ mt: 0.5 }}>
            {read.ok ? (
                <>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        Leída {dateTime(read.at)}. Se vuelve a leer sola cada {k.landing_hours} horas. Sin precios ni descuentos: esos los da el formulario. Si dice distinto que la ficha, vale la ficha.
                    </Typography>
                    <Box sx={{ mt: 0.75, bgcolor: t.soft, borderRadius: "10px", px: 1.5, py: 1, fontSize: 13, whiteSpace: "pre-line", overflowWrap: "anywhere",
                        maxHeight: open ? "none" : 132, overflow: "hidden" }}>
                        {read.text}
                    </Box>
                    {long && <TextAction onClick={() => setOpen(!open)} aria-expanded={open} sx={{ mt: 0.5, fontSize: 13 }}>{open ? "Ver menos" : "Ver todo"}</TextAction>}
                </>
            ) : (
                <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13 }}>
                    <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={8} /></Box>
                    <span>No la pudo leer: {read.error} El chat sigue respondiendo con la ficha.</span>
                </Stack>
            )}
            <Button variant="outlined" onClick={reread} disabled={busy} sx={{ ...lineSx(t), ...tapSx, mt: 1 }}>{busy ? "Leyendo…" : "Volver a leer"}</Button>
        </Box>
    );
};

/** "Chat de la tienda › Lo que sabe el chat": la ficha a la vista y los detalles, por producto; cómo se pide hoy y lo que dice su landing. */
export const ChatKnowledgeSection: React.FC<{ products: StoreChatProduct[]; t: Tokens }> = ({ products, t }) => {
    const [productId, setProductId] = useState<number | null>(products[0]?.id ?? null);
    const landings = products.find((p) => p.id === productId)?.landings ?? [];
    const [url, setUrl] = useState(defaultLanding(landings));
    const { k, error, setK } = useKnowledge(productId, url);
    if (products.length === 0) return null;

    const pick = (id: number) => {
        setProductId(id);
        setUrl(defaultLanding(products.find((p) => p.id === id)?.landings));
    };
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 } }}>
            <TextField select size="small" label="Producto" value={productId ?? ""} onChange={(e) => pick(Number(e.target.value))} fullWidth>
                {products.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
            {error && <Alert severity="error" sx={{ mt: 1.5 }}>No se pudo abrir: {error}</Alert>}
            {!k && !error && <Skeleton variant="rounded" height={220} sx={{ mt: 1.5 }} />}
            {k && (
                <>
                    <Heading>Su ficha</Heading>
                    <Stack spacing={0.75} sx={{ mt: 0.5 }}>
                        {Object.entries(k.labels).map(([key, label]) => (
                            <Typography key={key} sx={{ fontSize: 14, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                                <Box component="span" sx={{ color: t.muted }}>{label}: </Box>{k.ficha[key]?.trim() || "—"}
                            </Typography>
                        ))}
                    </Stack>
                    <Link component={RouterLink} to={fichaLink(k.product_id)} sx={{ display: "inline-block", mt: 0.75, fontSize: 13, color: t.ink, textUnderlineOffset: 3 }}>
                        Cambiar la ficha
                    </Link>

                    <Heading>Cómo se pide hoy</Heading>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Lo mismo que ofrece hoy tu formulario: dónde se paga al recibir (con agencia y stock), las encomiendas y las ofertas.</Typography>
                    <Lines lines={k.how} t={t} />
                    {k.offers.length > 0 && (
                        <>
                            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>Ofertas de hoy</Typography>
                            <Lines lines={k.offers} t={t} />
                        </>
                    )}
                    {(k.sizes.on.length > 0 || k.sizes.out.length > 0) && (
                        <Typography sx={{ fontSize: 14, mt: 0.5 }}>
                            <Box component="span" sx={{ color: t.muted }}>Tallas: </Box>{k.sizes.on.join(", ") || "todas agotadas"}
                            {k.sizes.on.length > 0 && k.sizes.out.length > 0 && <Box component="span" sx={{ color: t.muted }}> · agotadas hoy: {k.sizes.out.join(", ")}</Box>}
                        </Typography>
                    )}
                    {!k.form_on && (
                        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 0.75, fontSize: 13 }}>
                            <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={8} /></Box>
                            <span>Tu formulario no está prendido en este producto: el chat solo va a salir en las landings donde está tu formulario.</span>
                        </Stack>
                    )}

                    <Heading>Lo que leyó de tu landing</Heading>
                    {!k.landing_on ? (
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Apagado: el chat no lee tu landing y responde solo con la ficha. Lo prendes en «Ajustes» (Leer lo que dice tu landing).</Typography>
                    ) : (
                        <>
                            {k.landings.length > 1 && (
                                <TextField select size="small" label="¿Qué landing?" value={url} onChange={(e) => setUrl(e.target.value)} fullWidth sx={{ mt: 1 }}>
                                    {k.landings.map((l) => (
                                        <MenuItem key={l.url} value={l.url}>{l.label} · {plural(l.visits, "visita", "visitas")} en 30 días{l.readable ? "" : " · no está en tus direcciones"}</MenuItem>
                                    ))}
                                </TextField>
                            )}
                            <LandingBox k={k} url={url || k.landing?.url || ""} t={t} onReread={setK} />
                        </>
                    )}

                    <Heading>Más detalles (solo para el chat)</Heading>
                    <Box sx={{ mt: 1 }}><DetailsBox k={k} onSaved={(details) => setK({ ...k, details })} t={t} /></Box>
                </>
            )}
        </Box>
    );
};
