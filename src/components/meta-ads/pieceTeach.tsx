// src/components/meta-ads/pieceTeach.tsx
// «Enséñale a la IA» (dueño, 24/12/2026: «quiero que le coloques la tarea al editor líder en algún lado para que él también pueda entrenar a la IA»):
// cuántos videos por revisar tienen algo sin contestar y cuántos van. Se contesta al revisar; no frena nada. Con los 30, el servidor deja de mandarla.
import React from "react";
import { Box, Button, LinearProgress, Stack, Typography } from "@mui/material";
import { Teaching } from "./editorShared";
import { cardSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";

export const TeachCard: React.FC<{ teach?: Teaching | null; left: number; first: string | null; onOpen: () => void }> = ({ teach, left, first, onOpen }) => {
    const t = useTokens();
    if (!teach) return null;
    const count = `${teach.done} de ${teach.of}`;
    return (
        <Box component="section" aria-label="Enséñale a la IA" sx={{ ...cardSx(t), p: "14px 16px", mt: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center"><Dot color={left > 0 ? t.amber : t.gray} size={9} /><Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Enséñale a la IA</Typography></Stack>
            <Typography sx={{ fontSize: 15, mt: 1 }}>
                {left > 0 ? <><b style={{ fontWeight: 600 }}>{plural(left, "video", "videos")}</b> por contestar</> : "Nada por contestar ahora"}
            </Typography>
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                {left > 0 ? "Al revisarlo, toca «Acertó» o «Se equivocó» en lo que dijo la IA. No frena nada." : "Cuando te entreguen un video y la IA lo mire, sale aquí."}
            </Typography>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mt: 1.25 }}>
                <LinearProgress variant="determinate" value={(teach.done / teach.of) * 100} aria-label="Videos contestados" aria-valuetext={count}
                    sx={{ flex: 1, height: 6, borderRadius: 3, bgcolor: t.soft, "& .MuiLinearProgress-bar": { bgcolor: t.ink, borderRadius: 3 } }} />
                <Typography sx={{ fontSize: 13, color: t.muted, flex: "none" }}>{count}</Typography>
            </Stack>
            {left > 0 && first && (
                <Button variant="outlined" onClick={onOpen} sx={{ ...lineSx(t), ...tapSx, mt: 1.5, width: { xs: "100%", sm: "auto" } }}>Contestar en {first}</Button>
            )}
        </Box>
    );
};
