// src/components/meta-ads/pointExamples.tsx
// Cómo aprende el editor (PLAN-CALIDAD-DE-CREATIVOS, pasos 13 y 14): cada punto con su «Así sí» y su «Así no». Mientras no haya un pedazo
// de una pieza de verdad, sale un dibujo sencillo; la línea de abajo dice lo mismo con palabras (la manda el servidor: PieceExamples).
import React, { useRef, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Collapse, Stack, Typography } from "@mui/material";
import { CheckRounded, CloseRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { ExampleClip, PointExample, PointLesson } from "./editorShared";
import { Tokens, inkSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";

type C = { line: string; soft: string; ink: string; hot: string };
const bars = (x: number, y: number, hs: number[], fill: string, w = 4, gap = 7) => hs.map((h, i) => (h ? <rect key={`${x}-${y}-${i}`} x={x + i * gap} y={y - h / 2} width={w} height={h} rx={2} fill={fill} /> : null));
const frame = (c: C) => <rect x="44" y="8" width="72" height="80" rx="8" fill={c.soft} stroke={c.line} strokeWidth="1.5" />;
const text = (x: number, y: number, s: string, c: string, size = 11) => <text x={x} y={y} fontSize={size} fontWeight="600" textAnchor="middle" fill={c} fontFamily="inherit">{s}</text>;
const bottle = (x: number, fill: string) => <g fill={fill}><rect x={x + 7} y="24" width="10" height="9" rx="2" /><rect x={x} y="34" width="24" height="38" rx="5" /></g>;
const blocks = (list: [number, string, string?][], c: C, ink: string) => {
    const starts = list.map((_, i) => 12 + list.slice(0, i).reduce((n, b) => n + b[0] + 3, 0));
    return list.map(([w, fill, label], i) => <g key={i}><rect x={starts[i]} y="30" width={w} height="32" rx="5" fill={fill} stroke={c.line} strokeWidth="1" />{label && text(starts[i] + w / 2, 50, label, ink, 12)}</g>);
};

/** punto => [así sí, así no] */
const DRAW: Record<string, [(c: C) => React.ReactNode, (c: C) => React.ReactNode]> = {
    orden: [(c) => blocks([[36, c.hot], [96, c.soft]], c, c.ink), (c) => blocks([[36, c.hot], [45, c.hot], [48, c.hot]], c, c.ink)],
    hook: [(c) => <>{frame(c)}{text(80, 62, "¡!", c.hot, 38)}</>, (c) => <>{frame(c)}{text(80, 52, "Hola…", c.hot, 15)}</>],
    angulo: [(c) => <g stroke={c.line} strokeWidth="2.5" strokeLinecap="round"><path d="M20 22 L70 44 M20 48 L68 48 M20 74 L70 52" /><circle cx="86" cy="48" r="13" fill={c.hot} stroke="none" /></g>,
        (c) => <g stroke={c.line} strokeWidth="2.5" strokeLinecap="round"><path d="M70 42 L34 20 M72 54 L38 78 M86 48 L126 48" /><g fill={c.hot} stroke="none"><circle cx="26" cy="16" r="8" /><circle cx="30" cy="82" r="8" /><circle cx="136" cy="48" r="8" /></g></g>],
    producto: [(c) => <>{bottle(30, c.hot)}{text(80, 58, "=", c.ink, 24)}{bottle(106, c.hot)}</>,
        (c) => <>{bottle(30, c.line)}{text(80, 58, "≠", c.ink, 24)}<rect x="102" y="40" width="34" height="32" rx="14" fill={c.hot} /></>],
    informacion: [(c) => <><rect x="50" y="10" width="60" height="76" rx="6" fill={c.soft} stroke={c.line} strokeWidth="1.5" />{[26, 40, 54].map((y) => <g key={y}><rect x="74" y={y - 2} width="26" height="4" rx="2" fill={c.line} /><path d={`M58 ${y} l4 4 l7 -8`} fill="none" stroke={c.hot} strokeWidth="2.5" strokeLinecap="round" /></g>)}</>,
        (c) => <><rect x="26" y="14" width="108" height="50" rx="12" fill={c.soft} stroke={c.line} strokeWidth="1.5" /><path d="M54 64 l0 16 l16 -16" fill={c.soft} stroke={c.line} strokeWidth="1.5" />{text(80, 46, "¿100 %?", c.hot, 18)}</>],
    convence: [(c) => bars(24, 48, [16, 34, 56, 40, 66, 46, 72, 50, 64, 36, 58, 30, 44, 20, 10], c.hot, 5, 8), (c) => bars(24, 48, [6, 7, 6, 7, 6, 6, 7, 6, 7, 6, 6, 7, 6, 7, 6], c.hot, 5, 8)],
    aida: [(c) => blocks([[32, c.hot, "A"], [32, c.hot, "I"], [32, c.hot, "D"], [32, c.hot, "Ll"]], c, c.soft), (c) => <>{blocks([[32, c.line, "A"], [32, c.line, "I"], [32, c.line, "D"]], c, c.soft)}<rect x="117" y="30" width="32" height="32" rx="5" fill="none" stroke={c.hot} strokeWidth="2" strokeDasharray="4 4" />{text(133, 51, "?", c.hot, 15)}</>],
    ajeno: [(c) => <>{frame(c)}{bottle(68, c.hot)}</>, (c) => <>{frame(c)}{bottle(68, c.line)}<rect x="92" y="13" width="19" height="13" rx="3" fill={c.hot} />{text(101.5, 23, "logo", c.soft, 7)}{text(80, 84, "$19", c.hot, 11)}</>],
    tomas: [(c) => <>{frame(c)}{bottle(58, c.hot)}<path d="M108 74 c-14 -2 -20 -12 -26 -14" stroke={c.ink} strokeWidth="6" strokeLinecap="round" fill="none" /></>, (c) => <>{frame(c)}<circle cx="98" cy="28" r="8" fill={c.hot} /><path d="M46 78 L68 46 L82 64 L94 52 L114 78 Z" fill={c.line} /></>],
    ritmo: [(c) => <>{blocks([[25, c.hot], [25, c.line], [25, c.hot], [25, c.line], [22, c.hot]], c, c.ink)}{text(25, 78, "2 s", c.ink)}</>, (c) => <>{blocks([[100, c.hot], [33, c.line]], c, c.ink)}{text(62, 78, "6 s", c.ink)}</>],
    subtitulos: [(c) => <>{frame(c)}<rect x="54" y="60" width="52" height="7" rx="3" fill={c.hot} /><rect x="60" y="71" width="40" height="7" rx="3" fill={c.hot} /></>, (c) => <>{frame(c)}<rect x="60" y="66" width="82" height="9" rx="4" fill={c.hot} /></>],
    voz: [(c) => bars(24, 48, [24, 40, 30, 46, 34, 44, 28, 42, 34, 46, 30, 40, 26, 38, 22], c.hot, 5, 8), (c) => <>{bars(24, 48, [24, 40, 30, 46, 34, 0, 0, 0, 0, 0, 30, 40, 26, 38, 22], c.line, 5, 8)}<rect x="64" y="26" width="38" height="44" rx="6" fill="none" stroke={c.hot} strokeWidth="2" strokeDasharray="4 4" /></>],
    musica: [(c) => <>{bars(24, 38, [24, 40, 30, 46, 34, 44, 28, 42, 34, 46, 30, 40, 26, 38, 22], c.hot, 5, 8)}{bars(24, 78, [6, 9, 7, 10, 8, 9, 6, 9, 8, 10, 7, 9, 6, 8, 6], c.line, 5, 8)}</>, (c) => <>{bars(24, 22, [6, 9, 7, 10, 8, 9, 6, 9, 8, 10, 7, 9, 6, 8, 6], c.line, 5, 8)}{bars(24, 62, [40, 52, 44, 56, 46, 54, 42, 52, 46, 56, 44, 52, 40, 50, 38], c.hot, 5, 8)}</>],
    legible: [(c) => <>{frame(c)}{text(80, 46, "50 %", c.hot, 24)}<rect x="54" y="58" width="52" height="8" rx="3" fill={c.line} /></>, (c) => <>{frame(c)}{[24, 29, 34, 39, 44, 49, 54].map((y) => <rect key={y} x="56" y={y} width={y % 2 ? 46 : 38} height="2" rx="1" fill={c.hot} />)}</>],
    limpia: [(c) => <>{frame(c)}<circle cx="80" cy="46" r="22" fill="none" stroke={c.hot} strokeWidth="3" /><circle cx="72" cy="41" r="2.5" fill={c.hot} /><circle cx="88" cy="41" r="2.5" fill={c.hot} /><path d="M70 53 q10 9 20 0" fill="none" stroke={c.hot} strokeWidth="3" strokeLinecap="round" /></>,
        (c) => <>{frame(c)}<path d="M60 40 q4 -20 24 -18 q22 6 16 26 q2 22 -20 20 q-26 2 -20 -28" fill="none" stroke={c.hot} strokeWidth="3" /><circle cx="70" cy="38" r="2" fill={c.hot} /><circle cx="90" cy="47" r="4.5" fill={c.hot} /><path d="M66 56 q8 -8 12 2 q6 6 12 -4" fill="none" stroke={c.hot} strokeWidth="3" strokeLinecap="round" /></>],
    origen: [(c) => <>{text(80, 46, "45 días", c.hot, 22)}{text(80, 66, "8 copias", c.ink, 13)}</>, (c) => <>{text(80, 46, "0 días", c.hot, 22)}{text(80, 66, "sin copias", c.ink, 13)}</>],
};

/** El pedazo de una pieza de verdad: solo se ve de un segundo a otro. */
const Clip: React.FC<{ clip: ExampleClip; label: string }> = ({ clip, label }) => {
    const video = useRef<HTMLVideoElement | null>(null);
    const t = useTokens();
    const sx = { display: "block", width: "100%", maxHeight: 220, objectFit: "contain", borderRadius: "8px", bgcolor: t.soft } as const;
    if (clip.type === "image") return <Box component="img" src={clip.url} alt={label} loading="lazy" sx={sx} />;
    const from = clip.from ?? 0;
    return (
        <Box component="video" ref={video} src={`${clip.url}#t=${from}${clip.to ? `,${clip.to}` : ""}`} aria-label={label} controls controlsList="nodownload noremoteplayback" disablePictureInPicture playsInline preload="metadata" sx={sx}
            onContextMenu={(e: React.MouseEvent) => e.preventDefault()} onPlay={() => { const v = video.current; if (v && (v.currentTime < from - 0.2 || (clip.to && v.currentTime >= clip.to - 0.05))) v.currentTime = from; }}
            onTimeUpdate={() => { const v = video.current; if (v && clip.to && v.currentTime >= clip.to) v.pause(); }} />
    );
};

const Side: React.FC<{ e: PointExample; side: "good" | "bad" }> = ({ e, side }) => {
    const t: Tokens = useTokens();
    const good = side === "good";
    const x = e[side];
    const draw = DRAW[e.point]?.[good ? 0 : 1];
    const label = good ? "Así sí" : "Así no";
    return (
        <Box component="figure" sx={{ m: 0, flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 0.5, mb: 0.5, "& svg": { fontSize: 18, color: good ? t.green : t.red } }}>
                {good ? <CheckRounded /> : <CloseRounded />}{label}
            </Typography>
            {x.clip ? <Clip clip={x.clip} label={`${label}: ${x.caption}`} /> : draw && (
                <Box component="svg" viewBox="0 0 160 96" aria-hidden sx={{ display: "block", width: "100%", maxWidth: 240, borderRadius: "8px", border: `1px solid ${t.line}`, bgcolor: t.card }}>
                    {draw({ line: t.faint, soft: t.soft, ink: t.muted, hot: good ? t.green : t.red })}
                </Box>
            )}
            <Typography component="figcaption" sx={{ fontSize: 13, lineHeight: 1.45, mt: 0.75, overflowWrap: "anywhere" }}>{x.caption}</Typography>
        </Box>
    );
};

export const ExamplePair: React.FC<{ e: PointExample }> = ({ e }) => <Stack direction="row" spacing={1.5} alignItems="flex-start"><Side e={e} side="good" /><Side e={e} side="bad" /></Stack>;

/** «Cuida esto»: sus 2 puntos. Al tocar uno, su «Así sí» y su «Así no». */
export const CareBox: React.FC<{ care?: PointExample[] | null; guide?: boolean }> = ({ care, guide }) => {
    const t = useTokens();
    const [open, setOpen] = useState<string | null>(null);
    if (!care?.length) return null;
    const shown = care.find((e) => e.point === open);
    return (
        <Box component="section" aria-label="Cuida esto" data-guide={guide ? "entregar-cuida" : undefined} sx={{ mt: 1.5, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft }}>
            <Typography component="h4" sx={{ fontSize: 13, color: t.muted }}>Cuida esto · toca para ver un ejemplo</Typography>
            <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 0.75 }}>
                {care.map((e) => (
                    <ButtonBase key={e.point} onClick={() => setOpen(open === e.point ? null : e.point)} aria-expanded={open === e.point}
                        sx={{ px: 1.5, minHeight: { xs: 44, sm: 36 }, borderRadius: "999px", fontSize: 14, fontWeight: 500, bgcolor: t.card, border: `1px solid ${open === e.point ? t.ink : t.line}`, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                        {e.name}
                    </ButtonBase>
                ))}
            </Stack>
            <Collapse in={!!shown} unmountOnExit>{shown && <Box sx={{ mt: 1.25 }}><ExamplePair key={shown.point} e={shown} /></Box>}</Collapse>
        </Box>
    );
};

/** Antes de subir el primer archivo: los dos ejemplos de lo que se le repitió. */
export const LessonGate: React.FC<{ lesson: PointLesson; onPassed: () => void }> = ({ lesson, onPassed }) => {
    const t = useTokens();
    const [busy, setBusy] = useState(false);
    const pass = async () => {
        setBusy(true);
        try { await api(`/editor/lessons/${lesson.id}/pass`, "POST", {}); onPassed(); }
        catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    return (
        <Box component="section" aria-label="Antes de empezar" data-lesson>
            <Typography component="h3" sx={{ fontSize: 18, fontWeight: 600 }}>Antes de empezar: {lesson.name.charAt(0).toLowerCase() + lesson.name.slice(1)}</Typography>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 2 }}>Te lo pidieron corregir en tus últimas piezas. Míralo un momento y esta te sale a la primera.</Typography>
            <ExamplePair e={lesson} />
            <Button variant="contained" disableElevation onClick={pass} disabled={busy} sx={{ ...inkSx(t), ...tapSx, mt: 2.5, width: { xs: "100%", sm: "auto" } }} startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : <CheckRounded />}>Listo, lo cuido</Button>
        </Box>
    );
};

/** «Habla con María», para el líder. */
export const TalkList: React.FC<{ talks?: { id: number; name: string; point: string; times: number; nth: number }[]; onTalked: () => void }> = ({ talks, onTalked }) => {
    const t = useTokens();
    const [busy, setBusy] = useState<number | null>(null);
    if (!talks?.length) return null;
    const done = async (id: number) => {
        setBusy(id);
        try { await api(`/editor/lessons/${id}/talked`, "POST", {}); onTalked(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
    };
    return (
        <Box component="section" aria-label="Con quién hablar" sx={{ mt: 2, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
            {talks.map((x, i) => (
                <Stack key={x.id} direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={i > 0 ? { borderTop: `1px solid ${t.line}` } : undefined}>
                    <Box sx={{ minWidth: 0, py: 0.75 }}>
                        <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>Habla con {x.name}: {x.times} veces «{x.point}»{x.nth > 1 ? ` · ${x.nth}.ª vez este mes` : ""}</Typography>
                        <Typography sx={{ fontSize: 13, color: t.muted }}>Ya va a ver un ejemplo antes de su próximo encargo. Pregúntale qué se le hace difícil.</Typography>
                    </Box>
                    <TextAction onClick={() => done(x.id)} disabled={busy !== null} sx={{ fontSize: 14, flex: "none" }}>Ya hablé</TextAction>
                </Stack>
            ))}
        </Box>
    );
};
