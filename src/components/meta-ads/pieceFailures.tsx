// src/components/meta-ads/pieceFailures.tsx
// Devolver con los mismos puntos de la checklist (PLAN-CALIDAD-DE-CREATIVOS, paso 5): quien revisa toca lo que no cumple y se
// guarda en qué segundo; el editor ve qué pasó, dónde y cómo se hace bien. Las frases las manda el servidor (PieceCatalog::asks):
// aquí no se copian.
import React, { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Collapse, Link, Stack, TextField, Typography } from "@mui/material";
import { CheckRounded, CloseRounded, PlayArrowRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { AskGroup, AskItem, Failure, FailureInput, OTHER_ASK, OwnerMark, ReturnedPiece, clock, markLabel } from "./editorShared";
import { Tokens, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";

/** Lo que tocó en una pieza: en el orden en que lo tocó. */
export type Touched = Omit<FailureInput, "piece_id">[];

/** Como en el servidor (PieceFailures::MARKS_MAX). */
const MARKS_MAX = 10;

const chipSx = (t: Tokens, on: boolean) => ({
    px: 1.5, minHeight: { xs: 44, sm: 36 }, borderRadius: "999px", fontSize: 14, gap: 0.5, border: `1px solid ${on ? t.ink : t.line}`, bgcolor: on ? t.ink : "transparent", color: on ? t.onInk : t.ink,
    "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 },
});

const Seconds: React.FC<{ children: React.ReactNode; onClick: () => void; label: string }> = ({ children, onClick, label }) => {
    const t = useTokens();
    return (
        <ButtonBase onClick={onClick} aria-label={label} sx={{ px: 1.25, minHeight: { xs: 40, sm: 32 }, borderRadius: "999px", fontSize: 13, gap: 0.25, border: `1px solid ${t.line}`, bgcolor: t.card, color: t.ink,
            fontFeatureSettings: '"tnum"', "& svg": { fontSize: 16 }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{children}</ButtonBase>
    );
};

/**
 * Para quien revisa: «toca lo que no cumple». "time": en qué segundo va el video entregado (null: no empezó, ya terminó o no es un
 * video); "held": lo que marcó antes de decir qué pasa ahí, para lo próximo que toque. "plain": sin una nota en cada punto (el dueño
 * escribe una sola por pieza, con para quién es).
 */
export const FailurePicker: React.FC<{
    groups: AskGroup[]; touched: Touched; code: string; video: boolean; time: () => number | null; held: OwnerMark[]; plain?: boolean; onSeek: (at: number) => void; onChange: (t: Touched, usedHeld?: boolean) => void;
}> = ({ groups, touched, code, video, time, held, plain = false, onSeek, onChange }) => {
    const t = useTokens();
    const [openAsk, setOpenAsk] = useState<string | null>(null);
    const [noteFor, setNoteFor] = useState<string[]>([]);
    const has = (key: string) => touched.some((x) => x.ask === key);
    const change = (key: string, patch: Partial<Touched[number]>) => onChange(touched.map((x) => (x.ask === key ? { ...x, ...patch } : x)));
    const toggle = (key: string) => {
        if (has(key)) { onChange(touched.filter((x) => x.ask !== key)); return; }
        const at = held.length ? null : time();
        onChange([...touched, { ask: key, note: "", marks: at === null ? held.slice(0, MARKS_MAX) : [{ from: at, to: null }] }], held.length > 0);
    };
    /** Suma a ese punto el segundo donde va el video. Para cambiar uno: se quita y se agrega el bueno. */
    const addMark = (x: Touched[number]) => {
        const at = time();
        if (at === null) { toast.info("Pausa el video donde está el problema y vuelve a tocar.", { toastId: "sin-segundo" }); return; }
        if (!x.marks.some((m) => markLabel(m) === clock(at))) change(x.ask, { marks: [...x.marks, { from: at, to: null }] });
    };
    const find = (key: string): { label: string; text: string | null; grave: boolean } => {
        for (const a of groups.flatMap((g) => g.asks)) {
            if (a.key === key) return a;
            const o = a.options.find((x) => x.key === key);
            if (o) return { label: o.text, text: null, grave: a.grave };
        }
        return { label: key, text: null, grave: false };
    };
    /** " · 0:07": el segundo guardado, en el mismo botón, sin bajar a la lista. */
    const at = (key: string) => {
        const marks = touched.find((x) => x.ask === key)?.marks ?? [];
        return marks.length ? ` · ${marks.map(markLabel).join(", ")}` : "";
    };
    const chip = (a: AskItem) => {
        const inside = a.options.filter((o) => has(o.key)).length;
        const on = a.options.length ? inside > 0 : has(a.key);
        return (
            <ButtonBase key={a.key} onClick={() => (a.options.length ? setOpenAsk(openAsk === a.key ? null : a.key) : toggle(a.key))}
                {...(a.options.length ? { "aria-expanded": openAsk === a.key } : { "aria-pressed": on })} sx={chipSx(t, on)}>
                {on ? <CheckRounded sx={{ fontSize: 16 }} /> : a.grave ? <Dot color={t.red} size={8} /> : null}{a.label}{a.options.length ? "…" : at(a.key)}
            </ButtonBase>
        );
    };
    return (
        <Box component="section" aria-label={`Lo que no cumple ${code}`} sx={{ mt: 2 }}>
            <Box data-guide="revisar-puntos">
                <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Toca solo lo que no cumple</Typography>
                <Typography role="status" sx={{ fontSize: 13, color: t.muted }}>{held.length > 0 ? `Marcaste ${held.map(markLabel).join(", ")}. Toca qué pasa ahí.` : "Pausa el video donde está el problema: el segundo se guarda solo."}</Typography>
                {groups.some((g) => g.asks.some((a) => a.grave)) && <Stack direction="row" spacing={0.75} alignItems="center"><Dot color={t.red} size={8} /><Typography sx={{ fontSize: 13, color: t.muted }}>Lo más grave</Typography></Stack>}
            </Box>
            {groups.map((g, i) => (
                <Box key={g.title ?? i} role="group" aria-label={g.title ?? "Otra cosa"} sx={{ mt: 1.5 }}>
                    {g.title && <Typography component="h4" sx={{ fontSize: 13, fontWeight: 600, color: t.muted, mb: 0.75 }}>{g.title}</Typography>}
                    <Stack direction="row" flexWrap="wrap" useFlexGap gap={1}>{g.asks.map(chip)}</Stack>
                    {g.asks.filter((a) => a.options.length > 0).map((a) => (
                        <Collapse key={a.key} in={openAsk === a.key} unmountOnExit>
                            <Stack role="group" aria-label={a.label} direction="row" flexWrap="wrap" useFlexGap gap={1} alignItems="center" sx={{ mt: 1, p: 1, borderRadius: "10px", bgcolor: t.soft }}>
                                <Typography sx={{ fontSize: 13, color: t.muted }}>¿Cuál?</Typography>
                                {a.options.map((o) => (
                                    <ButtonBase key={o.key} onClick={() => toggle(o.key)} aria-pressed={has(o.key)} sx={{ ...chipSx(t, has(o.key)), ...(has(o.key) ? {} : { bgcolor: t.card }) }}>
                                        {has(o.key) && <CheckRounded sx={{ fontSize: 16 }} />}{o.label}{at(o.key)}
                                    </ButtonBase>
                                ))}
                            </Stack>
                        </Collapse>
                    ))}
                </Box>
            ))}
            {touched.length > 0 && (
                <Box component="section" aria-label={`Para corregir en ${code}`} sx={{ mt: 2 }}>
                    <Typography component="h4" sx={{ fontSize: 13, fontWeight: 600, color: t.muted }}>{plain ? "Para corregir" : "Lo que va a leer el editor"}</Typography>
                    {touched.map((x) => {
                        const a = find(x.ask);
                        const other = x.ask === OTHER_ASK;
                        const writing = other || x.note !== "" || noteFor.includes(x.ask);
                        return (
                            <Box key={x.ask} data-ask={x.ask} sx={{ py: 1.25, borderTop: `1px solid ${t.line}`, "&:first-of-type": { borderTop: 0 } }}>
                                <Stack direction="row" spacing={1} alignItems="flex-start" justifyContent="space-between">
                                    <Typography sx={{ fontSize: 15, lineHeight: 1.45, overflowWrap: "anywhere" }}>{a.text ?? a.label}</Typography>
                                    <ButtonBase onClick={() => toggle(x.ask)} aria-label={`Quitar «${a.label}»`} sx={{ flex: "none", width: { xs: 44, sm: 40 }, height: { xs: 44, sm: 32 }, borderRadius: "8px", color: t.muted, "& svg": { fontSize: 18 }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}><CloseRounded /></ButtonBase>
                                </Stack>
                                <Stack direction="row" columnGap={1} rowGap={0.5} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
                                    {x.marks.map((m, i) => (
                                        <Stack key={i} direction="row" alignItems="center">
                                            <Seconds onClick={() => onSeek(m.from)} label={`Ir al segundo ${markLabel(m)}`}><PlayArrowRounded />{markLabel(m)}</Seconds>
                                            <ButtonBase onClick={() => change(x.ask, { marks: x.marks.filter((_, j) => j !== i) })} aria-label={`Quitar el segundo ${markLabel(m)}`}
                                                sx={{ width: { xs: 44, sm: 32 }, height: { xs: 40, sm: 32 }, borderRadius: "8px", color: t.muted, "& svg": { fontSize: 16 }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}><CloseRounded /></ButtonBase>
                                        </Stack>
                                    ))}
                                    {video && x.marks.length < MARKS_MAX && (
                                        <TextAction onClick={() => addMark(x)} sx={{ fontSize: 13, color: t.muted, minHeight: 32 }}>{x.marks.length ? "Agregar otro segundo" : "Agregar el segundo"}</TextAction>
                                    )}
                                    {!writing && !plain && <TextAction onClick={() => setNoteFor([...noteFor, x.ask])} sx={{ fontSize: 13, color: t.muted, minHeight: 32 }}>Agregar una nota</TextAction>}
                                </Stack>
                                {writing && (
                                    <TextField autoFocus={x.note === ""} label={other ? "¿Qué hay que corregir?" : "Nota (opcional)"} value={x.note} onChange={(e) => change(x.ask, { note: e.target.value })} fullWidth multiline sx={{ mt: 1 }}
                                        inputProps={{ maxLength: 600 }} InputLabelProps={{ shrink: true }} />
                                )}
                            </Box>
                        );
                    })}
                </Box>
            )}
        </Box>
    );
};

/** Un punto que no cumplió: qué pasó, en qué segundo, la nota y cómo se hace bien. */
export const FailureRow: React.FC<{ f: Failure; own: boolean; onSeek?: (at: number) => void }> = ({ f, own, onSeek }) => {
    const t = useTokens();
    const [help, setHelp] = useState(false);
    return (
        <Box sx={{ py: 1, borderTop: `1px solid ${t.line}`, "&:first-of-type": { borderTop: 0, pt: 0.5 } }}>
            {f.text && <Typography sx={{ fontSize: 15, fontWeight: 600, lineHeight: 1.45, overflowWrap: "anywhere" }}>{f.text}</Typography>}
            {f.note && <Typography sx={{ fontSize: f.text ? 14 : 15, lineHeight: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{f.note}</Typography>}
            {/* Lo que vio la IA no lo había avisado nadie */}
            {f.said && f.ask !== "etapa_video" && <Typography sx={{ fontSize: 13, color: t.muted }}>{own ? (f.said === "ok" ? "Habías dicho que cumplía" : "Lo habías avisado") : (f.said === "ok" ? "Había dicho que cumplía" : "Lo había avisado")}</Typography>}
            <Stack direction="row" columnGap={1} rowGap={0.5} alignItems="center" flexWrap="wrap" sx={{ mt: f.marks.length || f.help ? 0.5 : 0 }}>
                {f.marks.map((m, i) => (onSeek
                    ? <Seconds key={i} onClick={() => onSeek(m.from)} label={`Ver el segundo ${markLabel(m)}`}><PlayArrowRounded />{markLabel(m)}</Seconds>
                    : <Typography key={i} sx={{ fontSize: 13, fontFeatureSettings: '"tnum"' }}>{markLabel(m)}</Typography>))}
                {f.help && <TextAction onClick={() => setHelp(!help)} aria-expanded={help} sx={{ fontSize: 13, color: t.muted, minHeight: 32 }}>¿Cómo se hace bien?</TextAction>}
            </Stack>
            {f.help && <Collapse in={help} unmountOnExit><Typography sx={{ fontSize: 14, lineHeight: 1.5, color: t.muted, mt: 0.25 }}>{f.help}</Typography></Collapse>}
        </Box>
    );
};

/** El video que devolvieron, abierto en el segundo que tocó. */
const At: React.FC<{ url: string; name: string; at: { s: number; n: number }; onClose: () => void }> = ({ url, name, at, onClose }) => {
    const t = useTokens();
    const ref = useRef<HTMLVideoElement | null>(null);
    useEffect(() => {
        const v = ref.current;
        if (!v) return;
        v.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        const go = () => { v.currentTime = at.s; v.play().catch(() => undefined); };
        if (v.readyState >= 1) { go(); return; }
        v.addEventListener("loadedmetadata", go, { once: true });
        return () => v.removeEventListener("loadedmetadata", go);
    }, [at]);
    return (
        <Box sx={{ mt: 1 }}>
            <Box component="video" ref={ref} src={url} controls playsInline preload="metadata" aria-label={`Lo que entregaste: ${name}`}
                sx={{ display: "block", width: "100%", maxHeight: 360, bgcolor: "common.black", borderRadius: "10px", objectFit: "contain" }} />
            <TextAction onClick={onClose} sx={{ fontSize: 13, color: t.muted, minHeight: 32 }}>Ocultar el video</TextAction>
        </Box>
    );
};

/** Lo que devolvieron de una pieza. "own": lo mira quien la corrige; "guide": lo señala la guía de «Entregar»; "extra": lo que además dejó el dueño (su nota y su voz). */
export const ReturnedPieceView: React.FC<{ p: ReturnedPiece; own: boolean; guide?: boolean; title?: string; extra?: React.ReactNode }> = ({ p, own, guide, title, extra }) => {
    const t = useTokens();
    const [at, setAt] = useState<{ s: number; n: number } | null>(null);
    const video = p.file?.type === "video" ? p.file.url : null;
    return (
        <Box component="section" aria-label={`Qué corregir en ${p.code}`} data-guide={guide ? "entregar-corregir" : undefined}
            sx={{ mt: 1.25, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${p.items.some((f) => f.grave) ? t.red : t.amber}` }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>{title ?? `Qué corregir en ${p.code}`}</Typography>
            <Box>{p.items.map((f) => <FailureRow key={f.ask} f={f} own={own} onSeek={video ? (s) => setAt({ s, n: Date.now() }) : undefined} />)}</Box>
            {extra}
            {!p.file && p.link && p.items.some((f) => f.marks.length > 0) && <Link href={p.link} target="_blank" rel="noopener noreferrer" sx={{ fontSize: 13, color: t.ink }}>Abrir lo que entregaste en Drive</Link>}
            {video && at && <At url={video} name={p.file?.name ?? p.code} at={at} onClose={() => setAt(null)} />}
        </Box>
    );
};
