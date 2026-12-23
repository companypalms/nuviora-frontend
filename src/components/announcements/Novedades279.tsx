// src/components/announcements/Novedades279.tsx
// .279 «Novedades» para los editores (PLAN-CALIDAD-DE-CREATIVOS, pasos 6 a 22): una sola bienvenida por rol con lo que de verdad le cambia.
// Lo demás lo enseña la guía, encima de la pantalla. Los avisos automáticos no se nombran: se encienden después, de a poco.
import type { FC, ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import CheckRounded from "@mui/icons-material/CheckRounded";
import MovieFilterOutlined from "@mui/icons-material/MovieFilterOutlined";
import { cardSx, useTokens } from "../ui/design";
import { AnnouncementEyebrow, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

const Card: FC<{ label: string; children: ReactNode }> = ({ label, children }) => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 12, color: t.muted }}>{label}</Typography>
            <Box sx={{ mt: 0.75 }}>{children}</Box>
        </Box>
    );
};

const Pill: FC<{ strong?: boolean; children: ReactNode }> = ({ strong, children }) => {
    const t = useTokens();
    return (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 30, px: 1.25, borderRadius: "999px", fontSize: 12, bgcolor: strong ? t.ink : t.card, color: strong ? t.onInk : t.ink,
            border: `1px solid ${strong ? t.ink : t.line}`, "& svg": { fontSize: 16 } }}>{children}</Box>
    );
};
const Row: FC<{ children: ReactNode }> = ({ children }) => <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", alignItems: "center" }}>{children}</Box>;

/** La barra de lo que cambia, como en la orden de cada pieza. */
const ChangeBar: FC = () => {
    const t = useTokens();
    return (
        <Box aria-hidden sx={{ display: "flex", gap: "3px" }}>
            {[[1, t.ink], [3, t.line], [1, t.line]].map(([n, color], i) => <Box key={i} sx={{ flex: n as number, height: 6, borderRadius: 3, bgcolor: color as string }} />)}
        </Box>
    );
};

export const Novedades279Editor: FC = () => (
    <>
        <AnnouncementEyebrow icon={<MovieFilterOutlined />}>Novedades al entregar · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Más fácil que te salga a la primera</AnnouncementTitle>
        <AnnouncementIntro>
            Hicimos estos cambios para ayudarte: que veas a tiempo lo que después te pedirían corregir.
        </AnnouncementIntro>
        <AnnouncementSteps label="Lo que cambia" steps={[
            { title: "«Cuida esto», con ejemplos", text: "Las 2 cosas que más te conviene mirar. Toca una y ves cómo se hace bien.",
                picture: <Card label="Cuida esto"><Row><Pill>El ritmo</Pill><Pill>La voz</Pill></Row></Card> },
            { title: "Mira tu video completo ahí mismo", text: "Con sonido. Mientras corre, toca el botón cuando empiece cada parte.",
                picture: <Card label="Cómo se ve"><Row><Pill strong>Aquí empieza el interés</Pill></Row></Card> },
            { title: "Cuenta por qué tu referencia es un ganador", text: "El link y qué viste ahí. Se contesta una sola vez y sirve para todos." },
        ]} />
    </>
);

export const Novedades279Leader: FC = () => (
    <>
        <AnnouncementEyebrow icon={<MovieFilterOutlined />}>Novedades en tus revisiones · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Revisar ahora va paso a paso</AnnouncementTitle>
        <AnnouncementIntro>
            Hicimos estos cambios para ayudarte: que siempre sepas qué estás comprobando, sin buscar nada.
        </AnnouncementIntro>
        <AnnouncementSteps label="Lo que cambia" steps={[
            { title: "Compara solo lo que tenía que cambiar", text: "Los dos videos juntos, justo en esa parte.",
                picture: <Card label="Cambia de 0:00 a 0:03; lo demás queda igual"><ChangeBar /></Card> },
            { title: "El botón te dice qué sigue", text: "Decidir lo grave, terminar de ver el video o comprobar la referencia. Tócalo y te lleva.",
                picture: <Card label="Cómo se ve"><Row><Pill>Te falta ver 0:18</Pill><Pill strong><CheckRounded />Está bien, siguiente pieza</Pill></Row></Card> },
            { title: "Sabes con quién hablar", text: "Si a alguien se le repite lo mismo, te sale su nombre y en qué ayudarle." },
            { title: "La meta suma lo aprobado", text: "El día en que se entregó. Lo que espera tu revisión se ve aparte." },
        ]} />
    </>
);
