// src/components/announcements/Novedades226.tsx
// .226 «Novedades» para las agencias, con el tono que pidió el dueño (15/12/2026: «que sea un lenguaje de decidimos hacer estos
// cambios para ayudarte como agencia a hacer tu trabajo un poco más fácil… y explicas por qué esto es necesario»; y «sin darle
// información de más que me pueda perjudicar a mí»). Lo de la S1, en palabras de la agencia: «Por confirmar», la pregunta antes de
// volver a salir y que una novedad se reporta (no se pospone). Nada sobre controles, clientes, IA, montos ni descuentos. Los
// dibujitos copian cómo se ve cada cosa (solo dibujo: no hacen nada).
import type { FC } from "react";
import { Box, Typography } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import { cardSx, useTokens } from "../ui/design";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

/** La tarjeta «Por confirmar» de «Por recibir». */
const HoldPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: t.muted, textTransform: "uppercase", letterSpacing: "0.04em" }}>Por confirmar</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 0.5 }}>#1240 · No atendió</Typography>
            <Typography sx={{ fontSize: 13, mt: 0.25 }}>Lo tiene: <b>Pedro</b> · Wake Easy × 1</Typography>
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 30, px: 1.5, mt: 1.25, borderRadius: "8px", bgcolor: t.ink, color: t.onInk,
                fontSize: 12, fontWeight: 600 }}>
                Confirmar lo que llegó
            </Box>
        </Box>
    );
};

/** La pregunta antes de volver a salir. */
const AskPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Antes de salir: ¿está aquí la Wake Easy del #1240?</Typography>
            <Box sx={{ display: "flex", gap: 1, mt: 1.25, flexWrap: "wrap" }}>
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 30, px: 1.5, borderRadius: "8px", bgcolor: t.ink, color: t.onInk,
                    fontSize: 12, fontWeight: 600 }}>Sí, está aquí</Box>
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 30, px: 1.5, borderRadius: "8px", border: `1px solid ${t.line}`,
                    fontSize: 12, fontWeight: 600 }}>No ha vuelto</Box>
            </Box>
        </Box>
    );
};

/** El estado «Novedades», como en la tarjeta del pedido. */
const NoveltyPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography sx={{ fontSize: 13 }}>#1240 · Cliente pide otro día</Typography>
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 26, px: 1.25, borderRadius: "8px", border: `1px solid ${t.line}`, bgcolor: t.card,
                fontSize: 12, fontWeight: 600 }}>Novedades</Box>
        </Box>
    );
};

export const Novedades226: FC = () => (
    <>
        <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Un paso más para que todo cuadre solo</AnnouncementTitle>
        <AnnouncementIntro>
            Decidimos hacer este cambio para ayudarte como agencia: que siempre sepas qué tiene cada motorizado y qué está en tu estante, sin tener
            que acordarte ni anotarlo aparte.
        </AnnouncementIntro>
        <AnnouncementSteps
            label="Los cambios"
            steps={[
                {
                    title: "Cuando un pedido vuelve sin entregarse, confírmalo",
                    text: "Si un pedido pasa a «Novedades» o se reprograma, te aparece en «Por recibir» una tarjeta «Por confirmar». Cuando el motorizado te devuelva la pieza, toca «Está buena» o «Está mala» y confirma.",
                    picture: <HoldPicture />,
                },
                {
                    title: "Si vuelve a salir otro día, te preguntamos primero",
                    text: "Antes de despacharlo, el sistema te pregunta si la pieza está en tu bodega. Así nunca sale una pieza que no tienes y no hay confusiones con el motorizado.",
                    picture: <AskPicture />,
                },
                {
                    title: "Si el cliente pide otro día, márcalo en «Novedades»",
                    text: "Cuando el cliente no atiende o pide otro día, pasa el pedido a «Novedades» con lo que pasó. La vendedora habla con el cliente y lo reprograma.",
                    picture: <NoveltyPicture />,
                },
            ]}
        />
        <AnnouncementFootnote>
            Así tu barra de arriba y tu «Por recibir» siempre dicen la verdad, y el cierre de la semana cuadra solo.
        </AnnouncementFootnote>
    </>
);
