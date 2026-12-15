// src/components/announcements/AnnouncementParts.tsx
// .225 «Novedades»: las piezas con que se escribe cada aviso (la ventana, en AnnouncementGate.tsx). Sistema de diseño
// (design.ts): tinta y grises, Geist, números en círculo de tinta, dibujitos sobre gris suave (solo dibujo: no se leen).
import type { FC, ReactNode } from "react";
import { Box, Stack, Typography } from "@mui/material";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import { useTokens } from "../ui/design";

/** Para los lectores de pantalla: el título y la introducción de la ventana (la ventana los nombra). */
export const ANNOUNCEMENT_TITLE_ID = "announcement-title";
export const ANNOUNCEMENT_INTRO_ID = "announcement-intro";

/** Arriba, chico, con un ícono: «Novedades en tu sistema · 1 minuto». */
export const AnnouncementEyebrow: FC<{ icon: ReactNode; children: ReactNode }> = ({ icon, children }) => {
    const t = useTokens();
    return (
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: t.muted, "& svg": { fontSize: 18 } }}>
            <Box aria-hidden sx={{ display: "flex" }}>{icon}</Box>
            <Typography component="p" sx={{ fontSize: 13, fontWeight: 500 }}>{children}</Typography>
        </Stack>
    );
};

export const AnnouncementTitle: FC<{ children: ReactNode }> = ({ children }) => (
    <Typography id={ANNOUNCEMENT_TITLE_ID} component="h2" sx={{ fontSize: { xs: 20, sm: 22 }, fontWeight: 600, lineHeight: 1.25, letterSpacing: "-0.01em", mt: 1 }}>
        {children}
    </Typography>
);

export const AnnouncementIntro: FC<{ children: ReactNode }> = ({ children }) => {
    const t = useTokens();
    return <Typography id={ANNOUNCEMENT_INTRO_ID} sx={{ fontSize: 14, lineHeight: 1.6, color: t.muted, mt: 1 }}>{children}</Typography>;
};

export type AnnouncementStep = { title: ReactNode; text: ReactNode; picture?: ReactNode };

/** Los pasos: número en círculo de tinta, título, el porqué y, debajo, el dibujito de cómo se ve en la pantalla. */
export const AnnouncementSteps: FC<{ steps: AnnouncementStep[]; label: string }> = ({ steps, label }) => {
    const t = useTokens();
    return (
        <Box component="ol" aria-label={label} sx={{ listStyle: "none", p: 0, m: 0, mt: 3, display: "grid", gap: 2.5 }}>
            {steps.map((s, i) => (
                <Box component="li" key={i} sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
                    <Box aria-hidden sx={{ flex: "none", width: 26, height: 26, borderRadius: "50%", bgcolor: t.ink, color: t.onInk, fontSize: 13, fontWeight: 600,
                        display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, lineHeight: 1.35, mt: "3px", overflowWrap: "anywhere" }}>{s.title}</Typography>
                        <Typography sx={{ fontSize: 14, lineHeight: 1.6, mt: 0.5, overflowWrap: "anywhere" }}>{s.text}</Typography>
                        {s.picture && (
                            <Box aria-hidden sx={{ mt: 1.25, bgcolor: t.soft, borderRadius: "12px", p: 1.5, overflow: "hidden" }}>{s.picture}</Box>
                        )}
                    </Box>
                </Box>
            ))}
        </Box>
    );
};

/** La nota del final, con el ícono de información. */
export const AnnouncementFootnote: FC<{ children: ReactNode }> = ({ children }) => {
    const t = useTokens();
    return (
        <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ mt: 3, p: 1.5, border: `1px solid ${t.line}`, borderRadius: "12px" }}>
            <InfoOutlined aria-hidden sx={{ fontSize: 18, color: t.muted, mt: "2px", flex: "none" }} />
            <Typography sx={{ fontSize: 13, lineHeight: 1.6, color: t.muted }}>{children}</Typography>
        </Stack>
    );
};
