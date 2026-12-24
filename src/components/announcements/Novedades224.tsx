// src/components/announcements/Novedades224.tsx
// .225 «Novedades» para las agencias (dueño, 15/12/2026: «que sea un lenguaje de decidimos hacer estos cambios para ayudarte
// como agencia a hacer tu trabajo un poco más fácil… y explicas por qué esto es necesario y por qué lo haría más fácil y lo
// haría más ordenado»; y antes: «sin darle información de más que me pueda perjudicar a mí»). Lo de la .224, en palabras de la
// agencia: el motorizado de cada salida, «Por recibir» y la barra de arriba. El texto es el aprobado por el dueño: no agregar
// nada sobre controles, clientes, IA, montos ni descuentos. Los dibujitos copian cómo se ve cada cosa (solo dibujo: no hacen nada).
import type { FC, ReactNode } from "react";
import { Box, Stack, Typography, alpha, useTheme } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import { cardSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

/** Una ficha del cuadro «¿Qué motorizado lo lleva?»: elegida (tinta), otra (borde) o «+ Otro» (borde punteado). */
const RiderChip: FC<{ kind: "on" | "off" | "add"; children: ReactNode }> = ({ kind, children }) => {
    const t = useTokens();
    const look = kind === "on" ? { bgcolor: t.ink, color: t.onInk, border: `1px solid ${t.ink}`, fontWeight: 600 }
        : kind === "off" ? { bgcolor: t.card, color: t.ink, border: `1px solid ${t.line}` }
            : { color: t.muted, border: `1px dashed ${t.faint}` };
    return (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 32, px: 1.5, borderRadius: "10px", fontSize: 13, fontWeight: 500, ...look }}>
            {children}
        </Box>
    );
};

// Revisión de la .225: igual que el cuadro de verdad (las fichas de los que ya usaste y el campo para escribir otro)
const RiderPicture = () => (
    <>
        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>¿Qué motorizado lo lleva?</Typography>
        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
            <RiderChip kind="on">Pedro</RiderChip>
            <RiderChip kind="off">María</RiderChip>
            <RiderChip kind="add">U otro: escribe su nombre</RiderChip>
        </Stack>
    </>
);

/** La tarjeta de «Por recibir». */
const ReturnPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>#1240 · Rechazado en la puerta</Typography>
            <Typography sx={{ fontSize: 13, mt: 0.25 }}>Lo tiene: <b>Pedro</b> · Wake Easy × 1</Typography>
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 30, px: 1.5, mt: 1.25, borderRadius: "8px", bgcolor: t.ink, color: t.onInk,
                fontSize: 12, fontWeight: 600 }}>
                Confirmar lo que llegó
            </Box>
        </Box>
    );
};

/** La barra de arriba, en ámbar (en plazo). */
const BarPicture = () => {
    const t = useTokens();
    const dark = useTheme().palette.mode === "dark";
    return (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.25, rowGap: 0.25, minHeight: 40, px: 1.25, py: 0.75, borderRadius: "10px",
            border: `1px solid ${t.amber}`, borderLeft: `5px solid ${t.amber}`, bgcolor: alpha(t.amber, dark ? 0.16 : 0.12) }}>
            <Stack component="span" direction="row" alignItems="center" spacing={0.75} sx={{ fontSize: 12, fontWeight: 600 }}>
                <Dot color={t.amber} size={8} />
                <span>Te deben 1 · en plazo</span>
            </Stack>
            <Box component="span" sx={{ fontSize: 13, fontWeight: 500 }}>Pedro no ha devuelto 1 pieza</Box>
        </Box>
    );
};

export const Novedades224: FC = () => (
    <>
        <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Hicimos estos cambios para facilitarte el trabajo</AnnouncementTitle>
        <AnnouncementIntro>
            Decidimos hacer estos cambios para ayudarte como agencia: que siempre sepas dónde está cada pieza, sin llevar cuentas de memoria ni en
            papel, y que el cierre de cada semana cuadre sin discusiones.
        </AnnouncementIntro>
        <AnnouncementSteps
            label="Los cambios"
            steps={[
                {
                    title: "Al despachar, elige el motorizado",
                    text: "Cuando pases un pedido a «Asignado a repartidor» o «En ruta», toca el nombre de quien lo lleva o escríbelo. Así queda claro quién tiene cada pedido y no tienes que recordarlo tú.",
                    picture: <RiderPicture />,
                },
                {
                    title: "Lo que vuelve, confírmalo en «Por recibir»",
                    text: "Si un pedido no se entrega, la pieza vuelve a la agencia ese mismo día. Cuando la tengas en la mano, di en «Por recibir», la primera columna de tus órdenes, si está buena o está mala. Así tu inventario queda al día y esa pieza vuelve a estar lista para venderse.",
                    picture: <ReturnPicture />,
                },
                {
                    title: "La barra de arriba te recuerda lo pendiente",
                    text: "Arriba de tu pantalla verás qué motorizado tiene una pieza por devolver y qué pedidos siguen en la calle después del cierre. Es tu lista de pendientes: se quita sola cuando confirmas la pieza, así nada se te olvida.",
                    picture: <BarPicture />,
                },
            ]}
        />
        <AnnouncementFootnote>
            Al día siguiente, al abrir el sistema, te recordará las piezas que no confirmaste. Con todo esto, el cierre de la semana cuadra solo: lo
            que vuelve queda confirmado y lo que falta queda claro.
        </AnnouncementFootnote>
    </>
);
