// src/components/announcements/EnsenaALaIa.tsx
// La tarea del editor líder desde el lunes 28/12/2026 (dueño, 24/12/2026: «quiero que le coloques la tarea al editor líder en algún lado para
// que él también pueda entrenar a la IA»): qué contestar, dónde y cómo. Mismo molde que «Novedades» (guias/secciones/diseno › regla 55).
import type { FC, ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import CheckRounded from "@mui/icons-material/CheckRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import { cardSx, useTokens } from "../ui/design";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

const Pill: FC<{ on?: boolean; children: ReactNode }> = ({ on, children }) => {
    const t = useTokens();
    return (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 30, px: 1.25, borderRadius: "999px", fontSize: 12, bgcolor: on ? t.ink : t.card, color: on ? t.onInk : t.ink,
            border: `1px solid ${on ? t.ink : t.line}`, "& svg": { fontSize: 16 } }}>{children}</Box>
    );
};
const Card: FC<{ label: string; children: ReactNode }> = ({ label, children }) => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{label}</Typography>
            <Box sx={{ mt: 0.75, display: "flex", gap: 0.75, flexWrap: "wrap" }}>{children}</Box>
        </Box>
    );
};

export const EnsenaALaIa: FC = () => (
    <>
        <AnnouncementEyebrow icon={<SchoolOutlined />}>Tu tarea desde hoy · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Enséñale a la IA a mirar los videos como tú</AnnouncementTitle>
        <AnnouncementIntro>
            La IA ya mira cada video que te entregan y dice qué ve. Todavía está aprendiendo: con lo que tú le contestes, sabremos cuándo creerle.
        </AnnouncementIntro>
        <AnnouncementSteps label="Cómo se hace" steps={[
            { title: "Abre el video y míralo primero tú", text: "En «Encargos del equipo», la tarjeta «Enséñale a la IA» te lleva al primero que falta." },
            { title: "Lee lo que dijo la IA y contéstale", text: "Lo primero es si cumple lo que se pidió. Más abajo salen los demás avisos: contesta también esos.",
                picture: <Card label="No cumple lo que se pidió"><Pill on><CheckRounded />Acertó</Pill><Pill>Se equivocó</Pill></Card> },
            { title: "«Acertó» es que tiene razón", text: "Si lo que dijo es verdad en ese video, toca «Acertó». Si no es verdad, «Se equivocó». Que diga «cumple» también se contesta." },
        ]} />
        <AnnouncementFootnote>
            No frena nada y los editores no lo ven. Aprobar o devolver lo sigues decidiendo tú. Con 30 videos contestados, esta tarea se termina.
        </AnnouncementFootnote>
    </>
);
