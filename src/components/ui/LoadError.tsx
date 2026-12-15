// src/components/ui/LoadError.tsx
// diseno-3: el aviso «No se pudo cargar» con «Reintentar» (secciones/diseno › regla 32): qué pasó, el motivo en una línea
// chica aparte y «Reintentar», avisado a los lectores de pantalla. Es una pieza nueva dentro de pantallas de antes
// («Órdenes», la vista simple, «Inventario Global»), así que va con el diseño nuevo (regla 3): tinta y grises, sin color.
// El motivo sale de common/loadError.ts (siempre en español).
import React from "react";
import { Box, Typography } from "@mui/material";
import { geist, useTokens } from "./design";
import { TextAction } from "./designParts";

type Props = {
    /** Qué pasó: «No se pudo cargar esta columna.» */
    title: string;
    /** Por qué y qué hacer, en una línea chica aparte. */
    detail?: string | null;
    onRetry: () => void;
    /** En una sola línea, debajo de lo que ya estaba cargado («No se pudo actualizar.»). */
    compact?: boolean;
};

export const LoadError: React.FC<Props> = ({ title, detail, onRetry, compact = false }) => {
    const t = useTokens();
    const retry = (
        <TextAction onClick={onRetry} sx={{ minHeight: compact ? undefined : { xs: 48, sm: 32 }, px: 0.5, flex: "none" }}>
            Reintentar
        </TextAction>
    );

    if (compact) {
        return (
            <Box role="alert" sx={{ ...geist, py: 1, px: 0.5 }}>
                <Typography sx={{ fontSize: 13, color: t.muted }}>
                    {title} {retry}
                </Typography>
                {detail && <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.25 }}>{detail}</Typography>}
            </Box>
        );
    }

    return (
        <Box role="alert" sx={{ ...geist, py: 3, px: 1, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 0.5 }}>
            <Typography sx={{ fontSize: 13, color: t.ink, fontWeight: 600 }}>{title}</Typography>
            {detail && <Typography sx={{ fontSize: 12, color: t.muted, maxWidth: 320 }}>{detail}</Typography>}
            <Box sx={{ fontSize: 13 }}>{retry}</Box>
        </Box>
    );
};
