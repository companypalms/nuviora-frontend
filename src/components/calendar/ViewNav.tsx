// src/components/calendar/ViewNav.tsx
// Lo que comparten la semana y el mes (24/12/2026): el título con sus flechas para ir y volver, y qué quiere decir cada color.
import React, { FC } from "react";
import { Box, Button, IconButton, Stack, Typography } from "@mui/material";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import { lineSx, tapSx, useTokens } from "../ui/design";
import { PRIORITIES, stageColor, stageOf } from "./calendar";

/** home: el botón para volver («Esta semana»), si no se está ahí. onStep 0: volver. */
export const ViewNav: FC<{ title: string; sub: string; what: "Semana" | "Mes"; home?: string; onStep: (step: -1 | 0 | 1) => void }> = ({ title, sub, what, home, onStep }) => {
    const t = useTokens();
    const arrow = { width: { xs: 48, sm: 40 }, height: { xs: 48, sm: 40 }, border: `1px solid ${t.line}`, borderRadius: "10px", color: t.ink } as const;
    return (
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
            <Box sx={{ minWidth: 0, flex: "1 1 170px" }}>
                <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>{title}</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted }}>{sub}</Typography>
            </Box>
            <Stack data-guide={what === "Semana" ? "semana-flechas" : undefined} direction="row" gap={1} sx={{ flex: "none" }}>
                {home && <Button variant="outlined" onClick={() => onStep(0)} sx={{ ...lineSx(t), ...tapSx }}>{home}</Button>}
                <IconButton onClick={() => onStep(-1)} aria-label={`${what} anterior`} sx={arrow}><ChevronLeftRounded /></IconButton>
                <IconButton onClick={() => onStep(1)} aria-label={`${what} siguiente`} sx={arrow}><ChevronRightRounded /></IconButton>
            </Stack>
        </Stack>
    );
};

export const ColorKey: FC = () => {
    const t = useTokens();
    return (
        <Stack data-guide="mes-colores" direction="row" flexWrap="wrap" columnGap={2.25} rowGap={0.5} sx={{ mt: 1.25 }}>
            {PRIORITIES.map((p) => (
                <Typography key={p.key} sx={{ fontSize: 12, color: t.muted, display: "flex", alignItems: "center", gap: 0.75 }}>
                    <Box component="span" aria-hidden sx={{ width: 10, height: 10, borderRadius: "3px", bgcolor: stageColor(stageOf(p.key), t) }} />{p.key === "baja" ? "Baja, hecha o de todos los días" : p.label}
                </Typography>
            ))}
        </Stack>
    );
};
