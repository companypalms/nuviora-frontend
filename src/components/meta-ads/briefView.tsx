// src/components/meta-ads/briefView.tsx
// El encargo como lo leen los editores: todo el detalle (BriefDetail, de "Mis encargos" y "Encargos del equipo") y, para
// revisar, lo que se pidió en cada pieza (ReviewOrder): la orden en una frase y, plegado, el resto (.93, dueño: "que se vea en
// ese mismo pop-up la hipótesis que se quiere probar y lo que se le pidió al editor, para que tenga todos los datos claros").
import React, { useState } from "react";
import { Box, Collapse, Link, Stack, Typography } from "@mui/material";
import { OpenInNewRounded } from "@mui/icons-material";
import { EditorBatch, ReferenceBrief, ReviewContext, VideoParts } from "./editorShared";
import { OrderList, OrderView } from "./pieceOrder";
import { PersonaBox, ProductBox } from "./productProfile";
import { FileView } from "./fileView";
import { useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";

const FORMATS: Record<string, string> = { video: "Video", image: "Imagen", mixed: "Video e imagen" };

/** Un bloque del encargo con su título chico (lo que buscamos, lo que funcionó…). El punto de color va siempre con palabra. */
const Block: React.FC<{ title: string; text?: string | null; dot?: string }> = ({ title, text, dot }) => {
    const t = useTokens();
    return text && text.trim() ? (
        <Box sx={{ mt: 1.25 }}>
            <Stack direction="row" spacing={0.75} alignItems="center">
                {dot && <Dot color={dot} size={8} />}
                <Typography sx={{ fontSize: 13, color: t.muted }}>{title}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{text}</Typography>
        </Box>
    ) : null;
};

/** `.94`: la referencia que sugirió el líder al asignar, con su video: de ahí conviene partir. */
export const SuggestedRef: React.FC<{ r: ReferenceBrief }> = ({ r }) => {
    const t = useTokens();
    return (
        <Box sx={{ mt: 1.5, p: "10px 12px", borderRadius: "10px", bgcolor: t.soft }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Parte de esta referencia (te la sugirió el líder)</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{[r.code, r.type_label].filter(Boolean).join(" · ")}</Typography>
            {r.why && <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>Por qué: {r.why}</Typography>}
            {r.file && <Box sx={{ mt: 1 }}><FileView file={r.file} height={240} /></Box>}
            {r.link && (
                <Link href={r.link} target="_blank" rel="noopener noreferrer" underline="hover" sx={{ fontSize: 13, color: t.muted }}>
                    ver el original <OpenInNewRounded sx={{ fontSize: 12, verticalAlign: "middle" }} />
                </Link>
            )}
        </Box>
    );
};

/** Todo el encargo: lo que se pide en cada pieza, la hipótesis y cómo hacerlo, a quién le hablas, el producto y la referencia. "hideOrder": la orden ya está a la vista. */
export const BriefDetail: React.FC<{ b: EditorBatch; hideSuggested?: boolean; hideOrder?: boolean }> = ({ b, hideSuggested = false, hideOrder = false }) => {
    const t = useTokens();
    return (
        <Box sx={{ mt: 0.5 }}>
            {b.suggested_reference && !hideSuggested && <SuggestedRef r={b.suggested_reference} />}
            {!hideOrder && <OrderList pieces={b.pieces} format={b.format} />}
            <Block title="La hipótesis" text={b.task?.hypothesis} />
            <Block title={b.task?.hypothesis ? "Cómo hacerlo" : "Qué es este encargo"} text={b.task?.detail} />
            {/* en un concepto nuevo ya es el porqué de la orden */}
            {!b.pieces.some((p) => p.order?.why && p.order.why === b.test_idea) && <Block title="Qué estamos probando" text={b.test_idea} />}
            <Block title="Lo que buscamos" text={b.goal} />
            <PersonaBox persona={b.persona} />
            <Block title="Lo que funcionó (no lo cambies)" text={b.keep} dot={t.green} />
            <Block title="Lo que hay que mejorar" text={b.improve} dot={t.amber} />
            <Block title="Concepto" text={b.concept} />
            <Block title="Dolor o público" text={b.audience} />
            {(b.format || b.style_label || b.offer) && (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                    {[b.format && FORMATS[b.format], b.style_label && `Estilo: ${b.style_label}`, b.offer].filter(Boolean).join(" · ")}
                </Typography>
            )}
            <ProductBox product={b.product} info={b.product_info} personas={b.personas} angles={b.angles} photos={b.photos} strategy={b.strategy}
                persona={b.persona?.name} angle={b.angle_code} />
            {b.reference && (
                <Box sx={{ mt: 1.5, p: "10px 12px", borderRadius: "10px", bgcolor: t.soft }}>
                    <Stack direction="row" spacing={1.25}>
                        {b.reference_thumbnail && !b.iteration?.file && (
                            <Box component="img" src={b.reference_thumbnail} alt={`Miniatura de ${b.reference}`} loading="lazy"
                                sx={{ width: 72, height: 72, objectFit: "cover", borderRadius: "8px", flexShrink: 0 }} />
                        )}
                        <Box sx={{ minWidth: 0 }}>
                            {/* .98: en el encargo de iterar un ganador, se dice que es eso (no "una referencia") */}
                            <Typography sx={{ fontSize: 13, color: t.muted }}>{b.iteration_of ? "Iteración (variación) de este ganador" : "La referencia"}</Typography>
                            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{b.reference}</Typography>
                            {b.reference_texts.map((x, i) => <Typography key={i} sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>“{x}”</Typography>)}
                            {b.reference_script?.hook && <Typography sx={{ fontSize: 13, mt: 0.5, overflowWrap: "anywhere" }}><b>Hook de su video:</b> «{b.reference_script.hook}»</Typography>}
                            {b.reference_script?.text && <Typography sx={{ fontSize: 13, color: t.muted, whiteSpace: "pre-line", overflowWrap: "anywhere" }}><b>Lo que dice su video:</b> {b.reference_script.text}</Typography>}
                        </Box>
                    </Stack>
                    {/* .98: el video del ganador, si se entregó por el sistema. .104: si no, dónde buscarlo (el Drive antiguo).
                        .150: con dónde está en Meta, un lugar por línea */}
                    {b.iteration?.file && <Box sx={{ mt: 1 }}><FileView file={b.iteration.file} height={240} /></Box>}
                    {!b.iteration?.file && b.iteration?.video_note && (
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 1, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{b.iteration.video_note}</Typography>
                    )}
                </Box>
            )}
            <Block title="Entregables" text={b.deliverables} />
            {b.meta_names.ads.length > 0 && (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.25, overflowWrap: "anywhere" }}>
                    {b.uploads ? <>Los archivos se nombran solos al subirlos: {b.meta_names.ads.join(", ")} (ad set {b.meta_names.adset}).</>
                        : <>Nombra cada archivo de Drive con su código: {b.meta_names.ads.join(", ")} (van en el ad set {b.meta_names.adset}).</>}
                </Typography>
            )}
        </Box>
    );
};

/** `.148`: lo devolvió el dueño desde la banca: lo primero que hay que comprobar, arriba de todo. */
export const OwnerAsk: React.FC<{ note?: string | null }> = ({ note }) => {
    const t = useTokens();
    return note?.trim() ? (
        <Box component="section" aria-label="Lo que pidió el dueño" sx={{ p: "10px 12px", borderRadius: "10px", bgcolor: t.soft, mb: 1.5 }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Lo que pidió el dueño (corregir)</Typography>
            <Typography sx={{ fontSize: 14, lineHeight: 1.45, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{note}</Typography>
        </Box>
    ) : null;
};

/**
 * Lo que se pidió en la pieza que se está mirando: la orden en una frase, el porqué y la parte que tenía que cambiar. El resto
 * (`.93`: la hipótesis, el ángulo, lo que se buscaba), en "Ver todo el encargo", con el detalle completo si la pantalla lo da.
 */
export const ReviewOrder: React.FC<{ c: ReviewContext; pieceId: number; code?: string | null; detail?: React.ReactNode; parts?: VideoParts | null }> = ({ c, pieceId, code, detail, parts }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const asked = c.asked[pieceId];
    const rows = ([
        ["Qué había que hacer", detail ? null : c.task],
        ["La hipótesis", detail && c.fixedHypothesis ? null : c.hypothesis],
        [`Qué probamos en ${code ?? "esta pieza"}`, asked?.hypothesis],
        ["Qué estamos probando", detail || asked?.order?.why === c.testIdea ? null : c.testIdea],
        ["El ángulo", c.angle ? `${c.angle}${c.angleAbout ? `: ${c.angleAbout}` : ""}` : c.angleAbout],
        ["Lo que buscamos", detail ? null : c.goal],
        ["Lo que funcionó (no lo cambies)", detail ? null : c.keep],
        ["Lo que hay que mejorar", detail ? null : c.improve],
    ] as [string, string | null | undefined][]).filter(([, v]) => !!v && v.trim() !== "") as [string, string][];
    return (
        <Box component="section" data-guide="revisar-orden" aria-label={`Lo que se pidió en ${code ?? "esta pieza"}`} sx={{ p: "12px 14px", borderRadius: "10px", bgcolor: t.soft, mb: 1.5 }}>
            <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.25 }}>Lo que se pidió en {code ?? "esta pieza"}</Typography>
            {asked?.order ? <OrderView o={asked.order} parts={parts ?? c.iteration?.parts} />
                : <Typography sx={{ fontSize: 14, lineHeight: 1.45 }}>Este video ya estaba hecho cuando se cargó: no tiene un encargo.</Typography>}
            {(rows.length > 0 || detail) && (
                <>
                    <TextAction onClick={() => setOpen(!open)} aria-expanded={open} sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>
                        {open ? "Ocultar el encargo" : "Ver todo el encargo"}
                    </TextAction>
                    <Collapse in={open} unmountOnExit>
                        {rows.map(([k, v]) => <Block key={k} title={k} text={v} />)}
                        {detail}
                    </Collapse>
                </>
            )}
        </Box>
    );
};
