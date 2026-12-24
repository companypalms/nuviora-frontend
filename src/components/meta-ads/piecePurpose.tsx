// src/components/meta-ads/piecePurpose.tsx
// ¿El creativo cumple lo que pedía su batch? Lo primero que lee quien revisa (dueño, 24/12/2026; PiecePurpose del servidor). Lo contesta la IA
// punto por punto: aquí se lee primero lo que falta, y lo que está bien queda detrás de un toque. En prueba no frena nada, y quien revisa dice
// si acertó.
import React, { useState } from "react";
import { toast } from "react-toastify";
import { Box, Collapse, Typography } from "@mui/material";
import { api } from "./metaAds";
import { Purpose, PurposePoint } from "./editorShared";
import { plural, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { HitPills, Spans } from "./pieceWatch";

const SAYS: Record<Purpose["value"], string> = {
    yes: "La IA dice que cumple lo que se pidió", no: "La IA dice que no cumple lo que se pidió",
    unknown: "La IA no pudo saber si cumple lo que se pidió", pending: "La IA todavía está mirando si cumple lo que se pidió",
};

/** "decided": ya sale abajo como un aviso para decidir; aquí no se repite. */
export const PurposeBox: React.FC<{ p?: Purpose | null; base: "/editor" | "/meta"; decided?: boolean; onSeek?: (at: number) => void }> = ({ p, base, decided, onSeek }) => {
    const t = useTokens();
    // Por archivo: al ir a otra pieza y volver, sigue como se dejó
    const [opened, setOpened] = useState<number | null>(null);
    const [answers, setAnswers] = useState<Record<number, Purpose["answer"]>>({});
    if (!p) return null;
    const open = opened === p.id;
    const said = answers[p.id] !== undefined ? answers[p.id] : p.answer;
    const color = { yes: t.green, no: t.red, unknown: t.gray, pending: t.gray }[p.value];
    const bad = p.points.filter((x) => x.ok === false);
    const good = p.points.filter((x) => x.ok === true);
    const unsure = p.points.filter((x) => x.ok === null);
    const judge = (hit: boolean) => {
        const before = said;
        const set = (a: Purpose["answer"]) => setAnswers((s) => ({ ...s, [p.id]: a }));
        set(hit ? "hit" : "wrong");
        api(`${base}/piece-purpose/${p.id}/judge`, "POST", { hit }).catch((e) => { set(before); toast.error((e as Error).message); });
    };
    const row = (x: PurposePoint, strong: boolean) => (
        <Box key={x.text} sx={{ mt: 1 }}>
            <Typography sx={{ fontSize: 14, fontWeight: strong ? 600 : 500, overflowWrap: "anywhere" }}>{x.text}</Typography>
            {x.evidence && <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>Lo que vio: {x.evidence}</Typography>}
            {x.from !== null && <Spans spans={[{ from: x.from, to: x.to ?? x.from }]} onSeek={onSeek} />}
        </Box>
    );
    return (
        <Box component="section" aria-label="Si cumple lo que se pidió" data-guide="revisar-proposito" data-purpose={p.value} sx={{ mb: 1.5, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${color}` }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600, display: "flex", alignItems: "baseline", gap: 0.75 }}><Box component="span" sx={{ flex: "none" }}><Dot color={color} size={8} /></Box>{SAYS[p.value]}</Typography>
            {p.value === "pending" && <Typography sx={{ fontSize: 13, color: t.muted }}>Puedes seguir. Para ver lo que dijo, vuelve a abrirlo en unos minutos.</Typography>}
            {decided ? <Typography sx={{ fontSize: 13, color: t.muted }}>Lo decides aquí abajo.</Typography> : bad.map((x) => row(x, true))}
            {p.why.map((w) => <Typography key={w} sx={{ fontSize: 14 }}>{w}</Typography>)}
            {unsure.length > 0 && <Typography sx={{ fontSize: 14, mt: p.why.length ? 0 : 1, overflowWrap: "anywhere" }}>Míralo tú: {unsure.map((x) => `¿${x.text}?`).join(" ")}</Typography>}
            {good.length > 0 && (
                <Box sx={{ mt: 0.5 }}>
                    <TextAction onClick={() => setOpened(open ? null : p.id)} aria-expanded={open} sx={{ fontSize: 14 }}>{open ? "Ocultar" : p.value === "yes" ? "Ver por qué" : `Ver lo que sí cumple (${plural(good.length, "cosa", "cosas")})`}</TextAction>
                    <Collapse in={open} unmountOnExit>{good.map((x) => row(x, false))}</Collapse>
                </Box>
            )}
            {p.ask && (
                <Box sx={{ mt: 1.25 }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Está en prueba: no frena nada. ¿Acertó?</Typography>
                    <HitPills value={said === null ? null : said === "hit"} onSay={judge} label="¿Acertó la IA?" />
                </Box>
            )}
        </Box>
    );
};
