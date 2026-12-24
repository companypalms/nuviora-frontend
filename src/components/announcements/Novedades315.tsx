// src/components/announcements/Novedades315.tsx
// .315 «Novedades» para las agencias (dueño, 24/12/2026: «se le debería preguntar a cada agencia: ¿la mercancía llegó buena o llegó
// mala?… A juro debe responderse»): los dos botones de «Por recibir» y dónde se guarda la mala. El texto lo aprueba el dueño (diseño ›
// regla 55). No dice a dónde van las piezas ni quién revisa a quién. El dibujito copia ConditionPicker (solo dibujo).
import type { FC } from "react";
import { Box, Stack, Typography } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import PhotoCameraOutlined from "@mui/icons-material/PhotoCameraOutlined";
import { cardSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

/** Una pieza de «Por recibir» con sus dos botones; con «bad», ya contestada y con su foto por tomar. */
export const ConditionPicture: FC<{ bad?: boolean }> = ({ bad = false }) => {
    const t = useTokens();
    const button = (label: string, on: boolean) => (
        <Box component="span" sx={{ flex: 1, height: 36, display: "grid", placeItems: "center", borderRadius: "8px", border: `1px solid ${on ? t.ink : t.line}`,
            bgcolor: on ? t.ink : "transparent", color: on ? t.onInk : t.ink, fontSize: 13, fontWeight: 600 }}>{on ? `✓ ${label}` : label}</Box>
    );
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>#1240 · Ana</Typography>
            <Typography sx={{ fontSize: 14, mt: 0.75 }}>Wake Easy</Typography>
            <Typography sx={{ fontSize: 12, color: t.muted, mb: 0.5 }}>¿Cómo llegó?</Typography>
            <Stack direction="row" spacing={1}>{button("Está buena", false)}{button("Está mala", bad)}</Stack>
            {bad && (
                <Box component="span" sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0.75, height: 36, mt: 1, borderRadius: "8px", border: `1px solid ${t.line}`, fontSize: 13, fontWeight: 600 }}>
                    <PhotoCameraOutlined sx={{ fontSize: 16 }} /> Tomar la foto
                </Box>
            )}
        </Box>
    );
};

const AsidePicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5, bgcolor: t.soft }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: t.muted }} noWrap>#1240 · Ana</Typography>
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: t.muted, fontSize: 12, flexShrink: 0 }}><Dot color={t.gray} size={8} /><span>Se la lleva el chofer</span></Stack>
            </Stack>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75 }}>Wake Easy</Typography>
            <Typography sx={{ fontSize: 12, color: t.muted }}>Está mala (con foto)</Typography>
        </Box>
    );
};

export const Novedades315: FC = () => (
    <>
        <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Di si la pieza está buena o está mala, con un toque</AnnouncementTitle>
        <AnnouncementIntro>
            Decidimos hacer este cambio para ayudarte como agencia: que las piezas malas no se te mezclen con las buenas ni se te queden
            guardadas en la bodega.
        </AnnouncementIntro>
        <AnnouncementSteps
            label="Los cambios"
            steps={[
                {
                    title: "Revisa cada pieza que vuelve y contesta",
                    text: "En «Por recibir», cada pieza tiene dos botones: «Está buena» y «Está mala». Mírala y toca el que es. Hay que contestar para poder confirmar.",
                    picture: <ConditionPicture />,
                },
                {
                    title: "Si está mala, tómale una foto",
                    text: "Al tocar «Está mala» te sale «Tomar la foto». Con la foto lista, confirma como siempre. La pieza de un cambio también lleva foto, aunque esté buena.",
                    picture: <ConditionPicture bad />,
                },
                {
                    title: "Guarda las malas aparte",
                    text: "Ponlas en una bolsa o una caja, lejos de las buenas. Cuando pase el chofer te las va a pedir y se las lleva. Si él ve que una está buena, te sale la pregunta en tu pantalla: míralas juntos y contesta.",
                    picture: <AsidePicture />,
                },
            ]}
        />
        <AnnouncementFootnote>
            Mientras el chofer pasa, esas piezas salen al final de «Por recibir», en gris. No tienes que hacer nada más con ellas.
        </AnnouncementFootnote>
    </>
);
