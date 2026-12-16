// src/components/store-chat/ChatWhatsapp.tsx
// El chat en las landings, paso 3 (dueño, 15/12/2026, pregunta 2, la A: «Guarda el WhatsApp del cliente… y el sistema le
// escribe solo con una plantilla de Meta; lo atiende la vendedora del turno en «WhatsApp CRM»»): en «Ajustes», el interruptor
// «Escribirle solo por WhatsApp» (nace apagado; el servidor no lo deja prender sin la plantilla «Activa» en Meta y lo anota en
// la auditoría), su tope de mensajes por día y la plantilla duda_del_chat con su texto para crearla en Meta. Lo de cada cliente
// sale en «Por contactar» (StoreChatPage). Nunca un monto: son mensajes.
import React, { useEffect, useState } from "react";
import { Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import { ContentCopyRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "../meta-ads/metaAds";
import { cardSx, inkSx, plural, tapSx, Tokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { Callback, ChatWhatsappState } from "./storeChat";

type Saved = { message: string; whatsapp: ChatWhatsappState; callbacks: Callback[] };

/** Cómo crear la plantilla en Meta, paso a paso (lo hace el dueño: el sistema nunca entra a Meta a crearla). */
const metaSteps = (w: ChatWhatsappState) => [
    "En WhatsApp Manager, entra a «Plantillas de mensajes» y toca «Crear plantilla».",
    `Categoría «${w.template.category}», nombre «${w.template.name}» e idioma «${w.template.language}». Sin encabezado, sin pie y sin botones.`,
    "En el cuerpo, pega el texto de abajo tal cual (con el {{1}}).",
    `En el ejemplo de {{1}} escribe «${w.template.examples[0] ?? "Solo Brillo"}» y envíala a revisión.`,
    "Cuando Meta diga «Activa», vuelve aquí y prende «Escribirle solo por WhatsApp».",
];

export const ChatWhatsappCard: React.FC<{ w: ChatWhatsappState; t: Tokens; onSaved: (w: ChatWhatsappState, callbacks: Callback[]) => void }> = ({ w, t, onSaved }) => {
    const [daily, setDaily] = useState(String(w.daily));
    const [busy, setBusy] = useState(false);
    useEffect(() => { setDaily(String(w.daily)); }, [w.daily]);
    const dailyNumber = Number(daily);
    const dailyOk = Number.isInteger(dailyNumber) && dailyNumber >= 1 && dailyNumber <= w.daily_max;
    const changed = daily !== String(w.daily);

    const save = async (on: boolean, cap: number) => {
        setBusy(true);
        try {
            const res = await api<Saved>("/store-chat/whatsapp", "PUT", { on, daily: cap });
            toast.success(res.message);
            onSaved(res.whatsapp, res.callbacks);
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(w.template.text);
            toast.success("Texto copiado.");
        } catch {
            toast.error("No se pudo copiar: selecciona el texto y cópialo a mano.");
        }
    };

    // la línea de cómo está: lo único que importa ahora. Si Meta no contesta, los clientes esperan (se vuelve a preguntar al
    // minuto); solo con la plantilla de verdad no «Activa» te salen a ti
    const tpl = w.template;
    const [color, text] = w.on && tpl.unreachable
        ? [t.amber, `Prendido, pero Meta no contesta ahora: los clientes esperan y se vuelve a intentar al minuto. Si en 3 días no sale, te llegan a ti en «Por contactar». ${tpl.status}`]
        : w.on && !tpl.active
        ? [t.red, `Prendido, pero la plantilla no está «Activa» en Meta: no se le escribe a nadie y te salen a ti en «Por contactar». ${tpl.status}`]
        : w.on ? [t.green, `Prendido. Hoy van ${plural(w.today, "mensaje", "mensajes")} de ${w.daily}.`
            + (w.waiting > 0 ? ` ${plural(w.waiting, "cliente espera", "clientes esperan")} a que abra la tienda.` : "")]
            : tpl.active ? [t.gray, "Apagado. La plantilla ya está «Activa» en Meta: cuando quieras, préndelo."]
                : [t.amber, `Apagado. ${tpl.status}${tpl.unreachable ? "" : " Créala con los pasos de abajo."}`];

    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, mt: 1 }}>
            <FormControlLabel sx={{ m: 0, gap: 1, minHeight: 44 }} label={<Typography sx={{ fontSize: 15, fontWeight: 600 }}>Escribirle solo por WhatsApp</Typography>}
                control={<Switch checked={w.on} disabled={busy || (!w.on && !tpl.active)} onChange={(e) => save(e.target.checked, w.daily)} />} />
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                Prendido, al cliente que deja su WhatsApp porque el chat no supo responderle le escribe el sistema, una sola vez, con la plantilla
                «{tpl.name}» (solo dice el producto, nunca lo que escribió), de lunes a sábado de 8:00 a. m. a 7:00 p. m. (hora de Venezuela) y nunca un
                feriado. Cuando contesta, lo atiende la vendedora del turno en «WhatsApp CRM», con su duda a la vista. Si tiene un pedido abierto, la duda
                le llega a la vendedora de ese pedido (sin vendedora, a ti). A ti te salen solo los que no se pudieron escribir. Apagado, te avisa a ti, como antes.
            </Typography>
            <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 1.25, fontSize: 14 }} role="status">
                <Box sx={{ pt: "6px" }}><Dot color={color} size={8} /></Box>
                <span>{text}</span>
            </Stack>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "flex-start" }} sx={{ mt: 2 }}>
                <TextField size="small" type="number" label="Mensajes por día (tope)" value={daily} onChange={(e) => setDaily(e.target.value)}
                    error={!dailyOk} helperText={`De 1 a ${w.daily_max}. Al llegar, los demás te salen a ti.`} slotProps={{ htmlInput: { min: 1, max: w.daily_max } }} />
                {changed && (
                    <Button variant="contained" disableElevation disabled={busy || !dailyOk} onClick={() => save(w.on, dailyNumber)} sx={{ ...inkSx(t), ...tapSx }}>
                        {busy ? "Guardando…" : "Guardar el tope"}
                    </Button>
                )}
            </Stack>

            {!tpl.active && (
                <Box sx={{ mt: 2 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>La plantilla para Meta</Typography>
                    <Box component="ol" sx={{ m: 0, mt: 0.5, pl: 2.5, fontSize: 13, color: t.muted, "& li": { py: 0.25 } }}>
                        {metaSteps(w).map((s) => <li key={s}>{s}</li>)}
                    </Box>
                    <Box component="pre" sx={{ mt: 1, p: 1.5, bgcolor: t.soft, borderRadius: "8px", fontSize: 13, whiteSpace: "pre-wrap", overflowWrap: "anywhere", userSelect: "all", m: 0, fontFamily: "inherit" }}>
                        {tpl.text}
                    </Box>
                    <TextAction onClick={copy} sx={{ mt: 0.75, fontSize: 13, display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                        <ContentCopyRounded sx={{ fontSize: 15 }} /> Copiar el texto
                    </TextAction>
                </Box>
            )}
        </Box>
    );
};
