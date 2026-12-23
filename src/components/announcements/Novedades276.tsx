// src/components/announcements/Novedades276.tsx
// .276 «Novedades» para los editores (PLAN-CALIDAD-DE-CREATIVOS, paso 4): la checklist de cada pieza, contada a cada rol con las
// palabras que aprobó el dueño el 22/12/2026. Los dibujitos copian cómo se ve cada cosa (solo dibujo: no hacen nada).
import type { FC, ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import CheckRounded from "@mui/icons-material/CheckRounded";
import FlagOutlined from "@mui/icons-material/FlagOutlined";
import MovieFilterOutlined from "@mui/icons-material/MovieFilterOutlined";
import { cardSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { AnnouncementEyebrow, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

const Chip: FC<{ icon: ReactNode; green?: boolean; children: ReactNode }> = ({ icon, green, children }) => {
    const t = useTokens();
    return (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 30, px: 1.25, borderRadius: "999px", fontSize: 12, bgcolor: green ? t.greenSoft : t.card,
            color: green ? t.greenInk : t.ink, border: `1px solid ${green ? t.green : t.line}`, "& svg": { fontSize: 16, color: green ? t.green : t.muted } }}>{icon}{children}</Box>
    );
};

/** Un punto de la lista, con sus dos respuestas. */
const PointPicture: FC<{ to: string }> = ({ to }) => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 14 }}>Tiene música y no tapa la voz</Typography>
            <Box sx={{ display: "flex", gap: 1, mt: 1, flexWrap: "wrap" }}><Chip icon={<CheckRounded />} green>Cumple</Chip><Chip icon={<FlagOutlined />}>{to}</Chip></Box>
        </Box>
    );
};

/** Un aviso, como lo ve quien revisa. */
const AlertPicture: FC = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5, borderLeft: `3px solid ${t.red}` }}>
            <Typography sx={{ fontSize: 12, color: t.muted }}>Lo que el editor avisó</Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 0.25 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>El producto</Typography><Dot color={t.red} size={8} /><Typography sx={{ fontSize: 12 }}>Lo más grave</Typography>
            </Box>
            <Typography sx={{ fontSize: 12 }}>En una toma se ve más claro que en la foto.</Typography>
        </Box>
    );
};

export const Novedades276Editor: FC = () => (
    <>
        <AnnouncementEyebrow icon={<MovieFilterOutlined />}>Novedades en tus entregas · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Ahora es más fácil entregar bien a la primera</AnnouncementTitle>
        <AnnouncementIntro>
            Hicimos este cambio para ayudarte: que veas antes de entregar lo que después te podrían devolver, y que no repitas trabajo.
        </AnnouncementIntro>
        <AnnouncementSteps label="Lo que cambia" steps={[
            { title: "Una lista corta por pieza", text: "Toca cada punto cuando lo hayas revisado.", picture: <PointPicture to="Avisarle a mi líder" /> },
            { title: "¿No pudiste cumplir uno?", text: "Avísale a tu líder y cuéntale por qué. Puedes entregar igual." },
            { title: "Todo se guarda solo", text: "Puedes cerrar y seguir después." },
        ]} />
    </>
);

export const Novedades276Leader: FC = () => (
    <>
        <AnnouncementEyebrow icon={<MovieFilterOutlined />}>Novedades en tus revisiones · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Ahora ves lo que el editor te avisa</AnnouncementTitle>
        <AnnouncementIntro>
            Hicimos este cambio para ayudarte: que las piezas te lleguen revisadas y sepas dónde mirar primero.
        </AnnouncementIntro>
        <AnnouncementSteps label="Lo que cambia" steps={[
            { title: "Cada pieza llega con su lista hecha", text: "La llena quien la hizo." },
            { title: "Lo que te avisan sale arriba", text: "Con lo que no se pudo cumplir y por qué.", picture: <AlertPicture /> },
            { title: "Lo tuyo también lleva lista", text: "Así todos entregamos con lo mismo." },
        ]} />
    </>
);
