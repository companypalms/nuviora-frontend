// src/components/store-chat/ChatVsNoChat.tsx
// El chat en las landings, paso 2 (dueño, 15/12/2026, pregunta 4, la A): la tarjeta «¿Vende más con el chat?» de un producto.
// Los dos lados uno al lado del otro (secciones/diseno › regla 18), también en el celular: con chat y sin chat, cada uno con
// sus pedidos por cada 100 visitas (lo que decide), sus visitas, sus pedidos y su efectividad (solo para mirar). Arriba, lo que
// dice: «Midiendo» con lo que falta (100 pedidos de cada lado y 14 días), «Vende igual o más», «Va peor» o «Sin muestra».
// Nunca un monto: son pedidos y visitas.
import React from "react";
import { Box, Stack, Typography } from "@mui/material";
import { appear, cardSx, plural, Tokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { ChatCompare, ChatSide, per100 } from "./storeChat";

/** Lo que decide: 100 pedidos de cada lado y al menos 14 días (los mismos del servidor). */
const ORDERS = 100;
const MIN_DAYS = 14;

/** "2026-12-16 06:00:00" (hora de Venezuela) → "16/12". */
const day = (at: string | null) => (at ? `${at.slice(8, 10)}/${at.slice(5, 7)}` : "");

const verdictColor = (t: Tokens, key: ChatCompare["verdict"]["key"]) => ({ measuring: t.gray, better: t.green, worse: t.red, no_sample: t.amber }[key]);

const Side: React.FC<{ label: string; s: ChatSide; t: Tokens }> = ({ label, s, t }) => (
    <Box sx={{ bgcolor: t.soft, borderRadius: "8px", p: "10px 12px", minWidth: 0 }}>
        <Typography sx={{ fontSize: 12, color: t.muted }}>{label}</Typography>
        <Typography component="div" sx={{ fontSize: { xs: 18, sm: 22 }, fontWeight: 600, mt: 0.25, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>
            {per100(s.per100)}
        </Typography>
        <Typography sx={{ fontSize: 12, color: t.muted }}>pedidos por cada 100 visitas</Typography>
        <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1, fontSize: 13, fontVariantNumeric: "tabular-nums", "& li": { py: 0.25 } }}>
            <li>{plural(s.visits, "visita", "visitas")}</li>
            <li>{plural(s.orders, "pedido", "pedidos")} <Box component="span" sx={{ color: t.muted }}>de {ORDERS}</Box></li>
            <li>Efectividad {s.effectiveness === null ? "—" : `${per100(s.effectiveness)} %`}{s.closed > 0 && <Box component="span" sx={{ color: t.muted }}> ({s.delivered} de {s.closed} cerrados)</Box>}</li>
        </Box>
    </Box>
);

export const ChatVsNoChat: React.FC<{ c: ChatCompare; t: Tokens }> = ({ c, t }) => {
    const color = verdictColor(t, c.verdict.key);
    // lo que pasó con la medición (si ya terminó) o a quién se le muestra hoy
    const status = c.decided === "better" ? `Vendía igual o más: pasó solo a todas las visitas el ${day(c.until)}.`
        : c.decided === "worse" ? `Vendía menos: se apagó solo en este producto el ${day(c.until)}. Lo vuelves a prender en «Ajustes» (empieza a medir de nuevo).`
            : c.decided === "owner" ? `Lo pasaste a todas las visitas el ${day(c.until)}: la comparación quedó hasta ahí.`
                : !c.enabled ? "Apagado en este producto: la comparación quedó hasta ahí."
                    : `En la mitad de las visitas desde el ${day(c.since)}.`;
    const measuring = c.decided === null && c.enabled;
    return (
        <Box component="li" sx={{ ...cardSx(t), ...appear, p: { xs: 1.5, sm: 2 }, mb: 1, listStyle: "none" }}>
            <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="baseline">
                <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{c.name}</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted, whiteSpace: "nowrap" }}>{plural(c.days, "día", "días")}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{status}</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1, mt: 1.25 }}>
                <Side label="Con chat" s={c.on} t={t} />
                <Side label="Sin chat" s={c.off} t={t} />
            </Box>
            {measuring && (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 1 }}>
                    Decide con {ORDERS} pedidos de cada lado y al menos {MIN_DAYS} días: van {c.on.orders} con chat y {c.off.orders} sin chat, día {c.days}.
                </Typography>
            )}
            <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 13, mt: 1 }} role="status">
                <Box sx={{ pt: "5px" }}><Dot color={color} size={8} /></Box>
                <span>{c.verdict.text}</span>
            </Stack>
        </Box>
    );
};
