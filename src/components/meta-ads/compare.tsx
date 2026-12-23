// src/components/meta-ads/compare.tsx
// .93 (dueño: "del lado izquierdo la referencia que se utilizó en el video y del lado derecho el video que acaba de hacer el
// editor. De esta manera puede comparar el uno con el otro"): los dos lado a lado, también en el celular (más chicos, con
// "Agrandar"). "Ver los dos juntos" los arranca a la vez desde el principio (la referencia sin sonido) y "Marcar este
// segundo" toma el momento del video entregado para la nota. Lo usan Revisar (el líder y el dueño) y Entregar (el editor
// se compara antes de mandar). `.219` (dueño, 11/12/2026: "marcar segundos de los videos para poder decirle, mira, en este
// segundo o de este segundo a este segundo pasó X"): al revisar el dueño, «Marcar desde aquí» y después «Hasta aquí» o «Solo
// este segundo»; y tocar un segundo marcado lleva el video ahí ("seek").
// Paso 8 de PLAN-CALIDAD-DE-CREATIVOS: «Ver solo lo que cambia» pone esa parte de los dos ("part"), y a la izquierda se puede elegir
// contra qué se compara ("left" con varios: la referencia, lo de la vez pasada).
import React, { useEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, Link, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { BookmarkAddRounded, DownloadRounded, OpenInNewRounded, PlayArrowRounded } from "@mui/icons-material";
import { CompareSide, VideoParts, clock } from "./editorShared";
import type { Watch } from "./watch";
import { fmtSize } from "../internal-chat/chat/chatFiles";
import { inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";

const media = { display: "block", width: "100%", height: "100%", objectFit: "contain" } as const;

/** Un lado: su título, el video (o la foto, la miniatura o por qué no hay), cómo bajarlo o abrir el original y sus líneas. */
const Pane: React.FC<{
    side: CompareSide; big: boolean; videoRef: React.RefObject<HTMLVideoElement | null>; onBig?: () => void; bigLabel: string;
    /** Para contar cuánto se vio, o para parar donde termina lo que cambia. */
    events?: Watch["video"]; onTime?: (v: HTMLVideoElement) => void;
}> = ({ side, big, videoRef, onBig, bigLabel, events, onTime }) => {
    const t = useTokens();
    const f = side.file;
    const dark = !!(f?.url || side.thumbnail);
    return (
        <Box sx={{ flex: 1, minWidth: 0 }}>
            {/* En una línea, para que los dos videos queden a la misma altura */}
            <Typography noWrap title={side.label} sx={{ fontSize: 13, fontWeight: 600, mb: 0.5 }}>{side.label}</Typography>
            <Box sx={{ bgcolor: dark ? "common.black" : t.soft, borderRadius: "10px", overflow: "hidden", display: "flex", justifyContent: "center", alignItems: "center",
                height: big ? "min(62vh, 560px)" : { xs: "min(40vh, 340px)", sm: "min(56vh, 540px)" } }}>
                {f?.url && f.type === "video" ? (
                    <video ref={videoRef} key={f.id} src={f.url} controls preload="metadata" playsInline aria-label={`Video ${f.name}`} style={media}
                        {...events} onTimeUpdate={(e) => { events?.onTimeUpdate?.(e); onTime?.(e.currentTarget); }} />
                ) : f?.url && f.type === "image" ? (
                    <img src={f.url} alt={f.name} style={media} />
                ) : side.thumbnail ? (
                    <img src={side.thumbnail} alt={`Miniatura de ${side.label}`} style={media} />
                ) : (
                    <Typography sx={{ fontSize: 13, color: t.muted, p: 2, textAlign: "center" }}>{side.empty ?? "Sin video"}</Typography>
                )}
            </Box>
            {(f || side.link || onBig) && (
                <Typography component="div" sx={{ fontSize: 12, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>
                    {[
                        f && <span key="n">{f.name} · {fmtSize(f.size)}</span>,
                        f?.download_url && <Link key="d" href={f.download_url} underline="hover" sx={{ color: t.muted }}>bajar <DownloadRounded sx={{ fontSize: 12, verticalAlign: "middle" }} /></Link>,
                        side.link && <Link key="o" href={side.link.href} target="_blank" rel="noopener noreferrer" underline="hover" sx={{ color: t.muted }}>{side.link.label} <OpenInNewRounded sx={{ fontSize: 12, verticalAlign: "middle" }} /></Link>,
                        onBig && <TextAction key="b" onClick={onBig} sx={{ fontSize: 13, color: t.ink }}>{bigLabel}</TextAction>,
                    ].filter(Boolean).flatMap((x, i) => (i ? [" · ", x] : [x]))}
                </Typography>
            )}
            {side.lines.map((x, i) => (
                <Typography key={i} sx={{ fontSize: 13, color: i === 0 ? t.ink : t.muted, mt: 0.25, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{x}</Typography>
            ))}
        </Box>
    );
};

/** De qué segundo a qué segundo va la parte que tenía que cambiar. "close": dónde empieza el cierre; sin marca, el último 20 %. */
const partRange = (part: string, total: number, close?: number | null): [number, number] => {
    const hook = Math.min(3, total);
    const end = close && close > 0 && close < total ? close : total * 0.8;
    if (part === "hook") return [0, hook];
    if (part === "after_hook") return [hook, total];
    if (part === "middle") return [hook, Math.max(hook, end)];
    return [end, total];
};
const PARTS = ["hook", "after_hook", "middle", "close"];

/**
 * La referencia a la izquierda y lo entregado a la derecha. "onMark": con "Marcar este segundo" (al revisar). "onRange"
 * (.219): con "Marcar desde aquí" → "Hasta aquí" o "Solo este segundo". "seek" (.219): cada vez que cambia "n", el video
 * entregado va a ese segundo.
 */
export const CompareMedia: React.FC<{
    left: CompareSide | CompareSide[]; right: CompareSide; onMark?: (seconds: number) => void;
    onRange?: (from: number, to: number | null) => void; seek?: { at: number; n: number } | null;
    /** Para preguntar en qué segundo va el video entregado (null: no empezó, ya terminó o no es un video). */
    timeRef?: React.RefObject<(() => number | null) | null>;
    /** La parte que tenía que cambiar (PieceOrder.part), y dónde empieza el cierre de cada uno. */
    part?: string | null; closes?: { left?: number | null; right?: number | null };
    /** Cuánto se vio de lo entregado (watch.ts). */
    watch?: Watch;
    /** Dónde empieza cada parte de lo entregado: un toque lleva ahí. */
    parts?: VideoParts | null;
}> = ({ left: lefts, right, onMark, onRange, seek, timeRef, part, closes, watch, parts }) => {
    const options = Array.isArray(lefts) ? lefts : [lefts];
    const [side, setSide] = useState(0);
    const left = options[side] ?? options[0];
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const leftRef = useRef<HTMLVideoElement | null>(null);
    const rightRef = useRef<HTMLVideoElement | null>(null);
    const [big, setBig] = useState<"left" | "right" | null>(null);
    const [from, setFrom] = useState<number | null>(null);
    const both = left.file?.type === "video" && right.file?.type === "video" && !!left.file.url && !!right.file.url;
    const video = right.file?.type === "video" && !!right.file.url;
    const markable = !!onMark && !onRange && video;
    const rangeable = !!onRange && video;

    // .219: tocar un segundo marcado lleva el video ahí
    const jump = (at: number) => {
        const go = () => {
            const v = rightRef.current;
            if (!v) return;
            v.currentTime = at;
            v.play().catch(() => undefined);
        };
        // Con el otro agrandado (teléfono), este no está en la pantalla: vuelve y después salta
        if (rightRef.current) { go(); return; }
        setBig(null);
        window.setTimeout(go, 50);
    };
    useEffect(() => { if (seek) jump(seek.at); }, [seek]);
    useEffect(() => {
        if (!timeRef) return;
        timeRef.current = () => {
            const v = rightRef.current;
            return !v || v.ended || v.currentTime <= 0 ? null : Math.round(v.currentTime * 10) / 10;
        };
        return () => { timeRef.current = null; };
    }, [timeRef]);
    const at = () => {
        const v = rightRef.current;
        if (!v) return null;
        v.pause();
        return Math.round(v.currentTime * 10) / 10;
    };
    const startRange = () => setFrom(at());
    const endRange = (only: boolean) => {
        const now = at();
        if (from === null || now === null || !onRange) return;
        onRange(from, only || now <= from ? null : now);
        setFrom(null);
    };

    /** Hasta dónde se reproduce cada uno con «Ver solo lo que cambia» (null: hasta el final). */
    const until = useRef<{ left: number | null; right: number | null }>({ left: null, right: null });
    const stopAt = (s: "left" | "right") => (v: HTMLVideoElement) => {
        const end = until.current[s];
        if (end === null) return;
        if (v.currentTime >= end && v.currentTime < end + 1) v.pause();
        if (v.currentTime >= end) until.current[s] = null;
    };
    const changes = !!part && PARTS.includes(part) && video;

    const playBoth = (only = false) => {
        setBig(null);
        // Si uno estaba agrandado, el otro vuelve a aparecer: se arrancan cuando ya están los dos
        window.setTimeout(() => {
            ([["left", leftRef.current, true], ["right", rightRef.current, false]] as const).forEach(([s, v, muted]) => {
                until.current[s] = null;
                if (!v) return;
                const range = only && part && Number.isFinite(v.duration) ? partRange(part, v.duration, closes?.[s]) : null;
                v.currentTime = range?.[0] ?? 0;
                if (range) until.current[s] = range[1];
                v.muted = muted;
                v.play().catch(() => undefined);
            });
        }, 0);
    };
    const mark = () => {
        const v = rightRef.current;
        if (!v || !onMark) return;
        v.pause();
        onMark(v.currentTime);
    };
    const pane = (s: "left" | "right") => (
        <Pane side={s === "left" ? left : right} videoRef={s === "left" ? leftRef : rightRef} big={phone && big === s}
            onBig={phone ? () => setBig(big ? null : s) : undefined} bigLabel={big ? "Volver a comparar" : "Agrandar"}
            events={s === "right" ? watch?.video : undefined} onTime={stopAt(s)} />
    );

    return (
        <Box data-guide={changes || both ? "revisar-comparar" : undefined}>
            {options.length > 1 && (
                <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" role="group" aria-label="Con qué se compara" sx={{ mb: 1 }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>A la izquierda:</Typography>
                    {options.map((o, i) => (
                        <ButtonBase key={o.label} aria-pressed={i === side} onClick={() => setSide(i)}
                            sx={{ px: 1.5, minHeight: { xs: 44, sm: 36 }, borderRadius: "999px", fontSize: 13, border: `1px solid ${i === side ? t.ink : t.line}`, bgcolor: i === side ? t.ink : "transparent", color: i === side ? t.onInk : t.ink,
                                "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{o.short ?? o.label}</ButtonBase>
                    ))}
                </Stack>
            )}
            <Stack direction="row" spacing={{ xs: 1, sm: 2 }} alignItems="flex-start">
                {(!phone || big !== "right") && pane("left")}
                {(!phone || big !== "left") && pane("right")}
            </Stack>
            {video && parts && parts.parts.length > 1 && (
                <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" role="group" aria-label="Las partes del video" sx={{ mt: 1 }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Ir a:</Typography>
                    {parts.parts.map((x) => (
                        <ButtonBase key={x.key} onClick={() => jump(x.at)}
                            sx={{ px: 1.25, minHeight: { xs: 44, sm: 32 }, borderRadius: "999px", fontSize: 13, border: `1px solid ${t.line}`, fontFeatureSettings: '"tnum"', "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{x.label} {clock(x.at)}</ButtonBase>
                    ))}
                </Stack>
            )}
            {(both || markable || rangeable || changes) && (
                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
                    {changes && from === null && (
                        <Button variant="outlined" startIcon={<PlayArrowRounded />} onClick={() => playBoth(true)} sx={{ ...lineSx(t), ...tapSx, flex: { xs: "1 0 100%", sm: "none" } }}>Ver solo lo que cambia</Button>
                    )}
                    {both && from === null && (
                        <Button variant="outlined" startIcon={<PlayArrowRounded />} onClick={() => playBoth()} sx={{ ...lineSx(t), ...tapSx, flex: { xs: 1, sm: "none" } }}>
                            {phone ? "Los dos juntos" : "Ver los dos juntos"}
                        </Button>
                    )}
                    {markable && (
                        <Button variant="outlined" startIcon={<BookmarkAddRounded />} onClick={mark} sx={{ ...lineSx(t), ...tapSx, flex: { xs: 1, sm: "none" } }}>
                            {phone ? "Marcar segundo" : "Marcar este segundo"}
                        </Button>
                    )}
                    {rangeable && from === null && (
                        <Button variant="outlined" startIcon={<BookmarkAddRounded />} onClick={startRange} sx={{ ...lineSx(t), ...tapSx, flex: { xs: 1, sm: "none" } }}>
                            Marcar desde aquí
                        </Button>
                    )}
                    {rangeable && from !== null && (
                        <>
                            <Typography role="status" sx={{ fontSize: 13, color: t.muted, width: "100%" }}>
                                Desde {clock(from)}. Dale play y toca «Hasta aquí» donde termina, o «Solo este segundo».
                            </Typography>
                            <Button variant="contained" disableElevation onClick={() => endRange(false)} sx={{ ...inkSx(t), ...tapSx, flex: { xs: 1, sm: "none" } }}>
                                Hasta aquí
                            </Button>
                            <Button variant="outlined" onClick={() => endRange(true)} sx={{ ...lineSx(t), ...tapSx, flex: { xs: 1, sm: "none" } }}>Solo este segundo</Button>
                            <Button onClick={() => setFrom(null)} sx={{ color: t.muted, ...tapSx }}>Cancelar</Button>
                        </>
                    )}
                </Stack>
            )}
        </Box>
    );
};
