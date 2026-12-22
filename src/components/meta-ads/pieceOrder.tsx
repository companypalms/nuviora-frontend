// src/components/meta-ads/pieceOrder.tsx
// La orden de cada pieza en una frase (PieceOrder del servidor): qué se pidió, por qué y qué parte del video cambia. La leen
// igual el editor (en su encargo y al entregar), el líder y el dueño (al revisar). La barra marca en tinta lo que cambia y en
// gris lo que queda igual: es un dibujo de las partes, no la medida del video.
import React from "react";
import { Box, Stack, Typography } from "@mui/material";
import { ordersAreSame, PieceOrder } from "./editorShared";
import { useTokens } from "../ui/design";

const FORMATS: Record<string, string> = { video: "video", image: "imagen", mixed: "video e imagen" };

/** Las partes del video (hook, medio, cierre) y cuáles cambian en cada orden. */
const SEGMENTS = [["hook", 14], ["middle", 62], ["close", 24]] as const;
const CHANGES: Record<string, string[]> = { hook: ["hook"], after_hook: ["middle", "close"], middle: ["middle"], close: ["close"] };

/** Una orden: la frase, el porqué, lo que escribió el dueño y la parte que cambia. */
export const OrderView: React.FC<{ o: PieceOrder }> = ({ o }) => {
    const t = useTokens();
    const changes = o.part ? CHANGES[o.part] : undefined;
    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600, lineHeight: 1.4, overflowWrap: "anywhere" }}>{o.title}</Typography>
            {o.note && <Typography sx={{ fontSize: 14, lineHeight: 1.5, mt: 0.25, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{o.note}</Typography>}
            {o.why && <Typography sx={{ fontSize: 13, lineHeight: 1.5, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>{o.why}</Typography>}
            {changes && (
                <Stack direction="row" spacing="3px" aria-hidden sx={{ mt: 1 }}>
                    {SEGMENTS.map(([k, w]) => <Box key={k} sx={{ flex: `${w} 0 0`, height: 6, borderRadius: "3px", bgcolor: changes.includes(k) ? t.ink : t.gray }} />)}
                </Stack>
            )}
            {o.part_label && <Typography sx={{ fontSize: 13, mt: changes ? 0.5 : 0.25, color: changes ? t.ink : t.muted }}>{o.part_label}.</Typography>}
        </Box>
    );
};

type OrderPiece = { id?: number; code?: string | null; format?: string | null; order?: PieceOrder | null };

/** Las órdenes de un encargo: una sola vez si todas las piezas piden lo mismo; si no, la de cada una con su código. */
export const OrderList: React.FC<{ pieces: OrderPiece[]; format?: string | null; mt?: number }> = ({ pieces, format, mt = 1.25 }) => {
    const t = useTokens();
    if (pieces.length === 0 || pieces.some((p) => !p.order)) return null;
    const other = (p: OrderPiece) => (p.format && p.format !== format ? FORMATS[p.format] ?? null : null);
    const once = ordersAreSame(pieces) && new Set(pieces.map(other)).size === 1;
    return (
        <Box component="section" aria-label="Lo que se pide" sx={{ mt, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft }}>
            <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.5 }}>
                {pieces.length === 1 ? "Lo que se pide" : once ? `Lo que se pide en las ${pieces.length} piezas` : "Lo que se pide en cada pieza"}
            </Typography>
            {once ? <OrderView o={pieces[0].order as PieceOrder} /> : pieces.map((p, i) => (
                <Box key={p.id ?? i} sx={i > 0 ? { mt: 1.25, pt: 1.25, borderTop: `1px solid ${t.line}` } : undefined}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{p.code ?? `Pieza ${i + 1}`}{other(p) ? ` · ${other(p)}` : ""}</Typography>
                    <OrderView o={p.order as PieceOrder} />
                </Box>
            ))}
        </Box>
    );
};
