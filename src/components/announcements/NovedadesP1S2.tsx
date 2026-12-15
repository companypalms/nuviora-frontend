// src/components/announcements/NovedadesP1S2.tsx
// P1S2 «Novedades» para las agencias, con el tono que pidió el dueño (15/12/2026: «que sea un lenguaje de decidimos hacer estos
// cambios para ayudarte como agencia a hacer tu trabajo un poco más fácil… y explicas por qué esto es necesario»; y «sin darle
// información de más que me pueda perjudicar a mí»). Lo de la S2, en palabras de la agencia: la pieza que vuelve dañada (y la
// que se retira en un cambio) se confirma con una foto, y lo que llegó dañado o se perdió en la calle queda en gris en «Por
// recibir» hasta que se resuelva. Nada sobre controles, clientes, IA, montos ni descuentos. Los dibujitos copian cómo se ve
// cada cosa en ReturnsColumn (solo dibujo: no hacen nada).
// Revisión de la P1S2 (fidelidad 9, lo aprueba el dueño: regla 55 de diseño): el título dice lo que gana la agencia, la nota
// final ya no habla de «prueba» (suena a control) y se dice que la ventana de la mañana también pide la foto.
import type { FC } from "react";
import { Box, Stack, Typography } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import PhotoCameraOutlined from "@mui/icons-material/PhotoCameraOutlined";
import { cardSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

/** Una pieza de «Por recibir» marcada «llegó dañada» (dos toques), con su botón «Tomar foto» (ReturnsColumn: ReturnCard). */
const PhotoPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>#1240 · Ana</Typography>
            <Typography sx={{ fontSize: 13, mt: 0.25 }}>Lo tiene: <b>Pedro</b></Typography>
            <Box sx={{ display: "flex", gap: 1.25, alignItems: "flex-start", mt: 1, pt: 1, borderTop: `1px solid ${t.line}` }}>
                <Box component="span" sx={{ width: 20, height: 20, borderRadius: "5px", flex: "none", bgcolor: t.amber, color: t.onInk, fontSize: 13,
                    lineHeight: "20px", textAlign: "center" }}>✓</Box>
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14 }}>Wake Easy</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>Llegó dañada: tómale una foto. Lo decide el dueño.</Typography>
                </Box>
            </Box>
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, height: 32, px: 1.25, mt: 1, ml: 4, borderRadius: "8px",
                border: `1px solid ${t.line}`, fontSize: 12, fontWeight: 600 }}>
                <PhotoCameraOutlined sx={{ fontSize: 16 }} /> Tomar foto
            </Box>
        </Box>
    );
};

/** La tarjeta gris «Lo decide el dueño» al final de «Por recibir» (ReturnsColumn: OwnerCard). */
const GrayPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5, bgcolor: t.soft }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: t.muted }} noWrap>#1240 · Ana</Typography>
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: t.muted, fontSize: 12, flexShrink: 0 }}>
                    <Dot color={t.gray} size={8} />
                    <span>Lo decide el dueño</span>
                </Stack>
            </Stack>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75 }}>Wake Easy</Typography>
            <Typography sx={{ fontSize: 12, color: t.muted }}>Llegó dañada (con foto)</Typography>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>No tienes que hacer nada: sale de aquí cuando el dueño decida.</Typography>
        </Box>
    );
};

export const NovedadesP1S2: FC = () => (
    <>
        <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Una foto y la pieza dañada queda clara, sin discusiones</AnnouncementTitle>
        <AnnouncementIntro>
            Decidimos hacer este cambio para ayudarte como agencia: que cuando una pieza vuelva dañada quede clarísimo cómo llegó, sin
            discusiones y sin que tengas que explicarlo de memoria.
        </AnnouncementIntro>
        <AnnouncementSteps
            label="Los cambios"
            steps={[
                {
                    title: "Si una pieza vuelve dañada, tómale una foto",
                    text: "En «Por recibir», toca la pieza dos veces (llegó dañada) y toca «Tomar foto». Con la foto lista, confirma como siempre. La pieza que el motorizado retira en un cambio también se confirma con su foto, aunque llegue bien. Si te preguntamos por la pieza al abrir el sistema al día siguiente, la foto se toma ahí mismo.",
                    picture: <PhotoPicture />,
                },
                {
                    title: "Lo que no te toca resolver queda en gris",
                    text: "Las piezas que llegaron dañadas y las que dijiste que se perdieron en la calle quedan al final de «Por recibir», en gris, con «Lo decide el dueño». No tienes que hacer nada: salen solas cuando se resuelvan.",
                    picture: <GrayPicture />,
                },
            ]}
        />
        <AnnouncementFootnote>
            Así no tienes que explicar de memoria cómo llegó cada pieza, y tu «Por recibir» siempre dice lo que de verdad está pendiente.
        </AnnouncementFootnote>
    </>
);
