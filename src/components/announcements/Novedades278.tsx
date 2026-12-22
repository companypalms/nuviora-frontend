// src/components/announcements/Novedades278.tsx
// .278 «Novedades» para los editores (PLAN-CALIDAD-DE-CREATIVOS, paso 5): devolver con los mismos puntos de la checklist, contado
// a cada rol con las palabras que aprobó el dueño el 22/12/2026. Los dibujitos copian cómo se ve cada cosa (solo dibujo).
import type { FC, ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import CheckRounded from "@mui/icons-material/CheckRounded";
import MovieFilterOutlined from "@mui/icons-material/MovieFilterOutlined";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import { cardSx, useTokens } from "../ui/design";
import { AnnouncementEyebrow, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

const Chip: FC<{ on?: boolean; children: ReactNode }> = ({ on, children }) => {
    const t = useTokens();
    return (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 30, px: 1.25, borderRadius: "999px", fontSize: 12, bgcolor: on ? t.ink : t.card, color: on ? t.onInk : t.ink,
            border: `1px solid ${on ? t.ink : t.line}`, "& svg": { fontSize: 16 } }}>{children}</Box>
    );
};

/** Un punto devuelto, como lo ve el editor. */
const FixPicture: FC = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5, borderLeft: `3px solid ${t.amber}` }}>
            <Typography sx={{ fontSize: 12, color: t.muted }}>Qué corregir en C0161</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 0.25 }}>Hay tomas de más de 3 segundos sin un cambio</Typography>
            <Box sx={{ mt: 0.75 }}><Chip><PlayArrowRounded />0:07</Chip></Box>
        </Box>
    );
};

/** Los puntos que toca quien revisa. */
const TouchPicture: FC = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 12, color: t.muted }}>Cómo se ve</Typography>
            <Box sx={{ display: "flex", gap: 0.75, mt: 0.75, flexWrap: "wrap" }}><Chip on><CheckRounded />Lento · 0:07</Chip><Chip>Tomas de relleno</Chip><Chip>Subtítulos</Chip></Box>
        </Box>
    );
};

export const Novedades278Editor: FC = () => (
    <>
        <AnnouncementEyebrow icon={<MovieFilterOutlined />}>Novedades en tus correcciones · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Ahora sabes exactamente qué corregir</AnnouncementTitle>
        <AnnouncementIntro>
            Hicimos este cambio para ayudarte: que corrijas una sola vez, sin adivinar.
        </AnnouncementIntro>
        <AnnouncementSteps label="Lo que cambia" steps={[
            { title: "Ves qué pasó y en qué segundo", text: "Tócalo y tu video se abre ahí.", picture: <FixPicture /> },
            { title: "Te decimos cómo se hace bien", text: "Con los mismos puntos de tu lista." },
            { title: "Te avisamos en la campanita", text: "Cuando hay algo que corregir y cuando te sale limpia." },
        ]} />
    </>
);

export const Novedades278Leader: FC = () => (
    <>
        <AnnouncementEyebrow icon={<MovieFilterOutlined />}>Novedades en tus revisiones · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Devolver ahora es más rápido</AnnouncementTitle>
        <AnnouncementIntro>
            Hicimos este cambio para ayudarte: que expliques menos y te entiendan a la primera.
        </AnnouncementIntro>
        <AnnouncementSteps label="Lo que cambia" steps={[
            { title: "Toca solo lo que no cumple", text: "Son los mismos puntos que revisó el editor.", picture: <TouchPicture /> },
            { title: "El segundo se guarda solo", text: "Pausa el video donde está el problema y toca el punto." },
            { title: "El mensaje se arma solo", text: "Agrega una nota si hace falta." },
        ]} />
    </>
);
