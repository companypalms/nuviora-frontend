// src/components/ui/LoadError.tsx
// diseno-3: el aviso «No se pudo cargar» con «Reintentar» (secciones/diseno › regla 32): qué pasó, el motivo en una línea
// chica aparte y «Reintentar», avisado a los lectores de pantalla. Es una pieza nueva dentro de pantallas de antes
// («Órdenes», la vista simple, «Inventario Global»), así que va con el diseño nuevo (regla 3): tinta y grises, sin color.
// El motivo sale de common/loadError.ts (siempre en español). «Reintentar» mide 40 px de alto en la computadora y 48 en el
// celular (regla 37), también en el aviso chico; mientras se vuelve a pedir dice «Reintentando…», así se ve que el toque
// hizo algo.
import React from "react";
import { Box, Typography } from "@mui/material";
import { geist, tapSx, useTokens } from "./design";
import { TextAction } from "./designParts";

type Props = {
    /** Qué pasó: «No se pudo cargar esta columna.» */
    title: string;
    /** Por qué y qué hacer, en una línea chica aparte. */
    detail?: string | null;
    onRetry: () => void;
    /** En una sola línea, debajo de lo que ya estaba cargado («No se pudo actualizar.»). */
    compact?: boolean;
    /** Se está volviendo a pedir: «Reintentando…» en lugar de «Reintentar» (para quien no ve otra señal de carga). */
    retrying?: boolean;
};

export const LoadError: React.FC<Props> = ({ title, detail, onRetry, compact = false, retrying = false }) => {
    const t = useTokens();
    const retry = (
        <TextAction onClick={onRetry} disabled={retrying} aria-busy={retrying || undefined} sx={{ ...tapSx, px: 0.5, flex: "none" }}>
            {retrying ? "Reintentando…" : "Reintentar"}
        </TextAction>
    );

    if (compact) {
        return (
            <Box role="alert" sx={{ ...geist, py: 0.5, px: 0.5 }}>
                <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 0.5, fontSize: 13 }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{title}</Typography>
                    {retry}
                </Box>
                {detail && <Typography sx={{ fontSize: 12, color: t.faint }}>{detail}</Typography>}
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
