// src/components/meta-ads/pieceLook.tsx
// La última mirada (PLAN-CALIDAD-DE-CREATIVOS, paso 10): el editor ve su video completo, con sonido, y mientras corre marca dónde
// empieza cada parte. Encima se dibuja lo que Meta tapa en Reels e Historias: es un consejo, no una regla, y se puede quitar.
import React, { useEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import { AddRounded, CheckRounded, PlayArrowRounded, RemoveRounded } from "@mui/icons-material";
import { LOOK_PARTS, Look, LookPart, LookPartKey, REASON_MIN, clock, lookPartDone } from "./editorShared";
import type { StoredFile } from "./fileUpload";
import { useWatch } from "./watch";
import { inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";

/** Lo que Meta tapa en 9:16 con su texto y su botón. */
const COVER = [["top", "14%"], ["bottom", "35%"]] as const;

const round = (n: number) => Math.round(n * 10) / 10;
/** "1:05" o "65" a segundos; null si no se entiende. */
const seconds = (text: string): number | null => {
    const m = text.trim().match(/^(?:(\d{1,3}):)?(\d{1,3})(?:[.,](\d))?$/);
    return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) + (m[3] ? Number(m[3]) / 10 : 0) : null;
};

const SmallButton: React.FC<{ label: string; onClick: () => void; children: React.ReactNode }> = ({ label, onClick, children }) => {
    const t = useTokens();
    return (
        <ButtonBase onClick={onClick} aria-label={label} sx={{ width: { xs: 44, sm: 36 }, height: { xs: 44, sm: 36 }, borderRadius: "8px", border: `1px solid ${t.line}`, color: t.ink, "& svg": { fontSize: 18 },
            "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{children}</ButtonBase>
    );
};

/** "file": lo que subió (null: se entrega por Drive y los segundos se escriben). "onChange" recibe solo lo que cambia. */
export const PieceLook: React.FC<{ file: StoredFile | null; look: Look; onChange: (l: Partial<Look>) => void; tried: boolean;
    /** Un aviso llevó a ese segundo. */ seek?: { at: number; n: number } | null }> = ({ file, look, onChange, tried, seek }) => {
    const t = useTokens();
    const video = useRef<HTMLVideoElement | null>(null);
    const section = useRef<HTMLElement | null>(null);
    const [playing, setPlaying] = useState(false);
    const [tall, setTall] = useState(false);
    const [cover, setCover] = useState(true);
    const watch = useWatch(file ? file.id : null, (pct) => onChange({ seen_pct: Math.max(pct, look.seen_pct) }));
    const seen = look.seen_by_hand || look.seen_pct >= 95;
    const manual = !file || watch.broken || look.seen_by_hand;
    const aida = look.aida;
    const next = LOOK_PARTS.find((p) => !aida[p.key]);
    const set = (key: LookPartKey, part: LookPart | null) => {
        const all = { ...aida, ...(video.current && Number.isFinite(video.current.duration) ? { total: round(video.current.duration) } : {}) };
        if (part) all[key] = part; else delete all[key];
        onChange({ aida: all });
    };
    // Un toque doble no marca dos partes en el mismo segundo
    const tapped = useRef(0);
    const mark = () => {
        const v = video.current;
        if (!v || !next || Date.now() - tapped.current < 800) return;
        if (v.paused) { v.play().catch(() => undefined); return; }
        tapped.current = Date.now();
        set(next.key, { at: Math.max(0.1, round(v.currentTime)) });
    };
    const go = (at: number) => { const v = video.current; if (v) { v.currentTime = Math.max(0, at - 0.5); v.play().catch(() => undefined); } };
    useEffect(() => {
        const v = video.current;
        // Sin video que mostrar, lleva a donde se explica cómo mirarlo
        if (!seek || !(v ?? section.current)) return;
        (v ?? section.current)?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        if (!v) return;
        v.currentTime = Math.max(0, seek.at - 0.5);
        v.play().catch(() => undefined);
    }, [seek]);
    /** Dos marcas pegadas, fuera de orden, o la última en el segundo final: que lo mire otra vez. */
    const doubt = (() => {
        let last = 0;
        for (const p of LOOK_PARTS) {
            const at = aida[p.key]?.at;
            if (at === undefined) continue;
            if (at <= last) return `«${p.name}» quedó antes que la parte anterior. Ajústala.`;
            if (last > 0 && at - last < 1) return `«${p.name}» empieza casi junto a la parte anterior. ¿Seguro?`;
            if (aida.total && at > aida.total - 1) return `«${p.name}» empieza en el último segundo. ¿Seguro?`;
            last = at;
        }
        return null;
    })();
    const done = seen && LOOK_PARTS.every((p) => lookPartDone(aida[p.key]));

    return (
        <Box component="section" ref={section} aria-label="Mira tu video completo" data-field="look" sx={{ mt: 2.5 }}>
            <Box data-guide="entregar-mirar">
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                    <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Mira tu video completo</Typography>
                    {done && <Typography role="status" sx={{ fontSize: 13, color: t.green, display: "flex", alignItems: "center", gap: 0.5 }}><CheckRounded sx={{ fontSize: 16 }} />Listo</Typography>}
                </Stack>
                <Typography sx={{ fontSize: 13, color: t.muted }}>{manual ? "Míralo con sonido en tu programa y escribe en qué segundo empieza cada parte." : "Con sonido. Mientras corre, toca el botón cuando empiece cada parte."}</Typography>
            </Box>
            {file?.url && !watch.broken && (
                <>
                    <Box sx={{ mt: 1.25, bgcolor: "common.black", borderRadius: "10px", overflow: "hidden", display: "flex", justifyContent: "center" }}>
                        <Box sx={{ position: "relative", display: "flex", height: "min(44vh, 440px)", maxWidth: "100%" }}>
                            <video ref={video} key={file.id} src={file.url} controls preload="metadata" playsInline aria-label={`Tu video ${file.name}`} style={{ display: "block", height: "100%", maxWidth: "100%", objectFit: "contain" }}
                                {...watch.video}
                                onLoadedMetadata={(e) => { watch.video.onLoadedMetadata?.(e); const v = e.currentTarget; setTall(v.videoHeight > 0 && Math.abs(v.videoWidth / v.videoHeight - 9 / 16) < 0.03); }}
                                onPlay={(e) => { watch.video.onPlay?.(e); setPlaying(true); }} onPause={(e) => { watch.video.onPause?.(e); setPlaying(false); }} />
                            {tall && cover && COVER.map(([side, size]) => (
                                <Box key={side} aria-hidden sx={{ position: "absolute", left: 0, right: 0, [side]: 0, height: size, pointerEvents: "none", bgcolor: "rgba(20,23,28,0.38)",
                                    [side === "top" ? "borderBottom" : "borderTop"]: "1.5px dashed rgba(255,255,255,0.75)" }} />
                            ))}
                            {tall && cover && (["left", "right"] as const).map((side) => (
                                <Box key={side} aria-hidden sx={{ position: "absolute", top: "14%", bottom: "35%", [side]: 0, width: "6%", pointerEvents: "none", bgcolor: "rgba(20,23,28,0.38)" }} />
                            ))}
                        </Box>
                    </Box>
                    <Typography role="status" sx={{ fontSize: 13, color: watch.hint ? t.red : seen ? t.green : tried ? t.red : t.muted, mt: 0.75 }}>
                        {watch.hint ?? (seen ? "Lo viste completo." : watch.pct > 0 ? `Viste el ${watch.pct} %. Te faltan ${watch.left} segundos.` : "Todavía no lo has visto completo.")}
                    </Typography>
                    {!seen && !playing && watch.pct > 0 && watch.left > 0 && (
                        <TextAction onClick={() => { const v = video.current; if (v) { v.currentTime = watch.next; v.play().catch(() => undefined); } }} sx={{ fontSize: 14 }}>Ver desde {clock(watch.next)}</TextAction>
                    )}
                    {next && !look.seen_by_hand && (
                        <Box sx={{ mt: 1 }}>
                            <Button fullWidth variant={playing ? "contained" : "outlined"} disableElevation onClick={mark} startIcon={playing ? undefined : <PlayArrowRounded />}
                                sx={{ ...(playing ? inkSx(t) : lineSx(t)), ...tapSx, minHeight: 52, fontSize: 16 }}>{playing ? next.button : "Darle play para marcar las partes"}</Button>
                            <Typography sx={{ fontSize: 14, mt: 0.75 }}>{next.help}</Typography>
                        </Box>
                    )}
                    {tall && (
                        <Box sx={{ mt: 0.5 }}>
                            <FormControlLabel control={<Switch size="small" checked={cover} onChange={(e) => setCover(e.target.checked)} />} label="Ver lo que tapa Meta" sx={{ "& .MuiFormControlLabel-label": { fontSize: 13 } }} />
                            {cover && <Typography sx={{ fontSize: 13, color: t.muted }}>En lo oscuro Meta pone su botón y su texto. Mejor los subtítulos más arriba.</Typography>}
                        </Box>
                    )}
                </>
            )}
            {manual && !look.seen_by_hand && (
                <Box sx={{ mt: 1.25 }}>
                    {file && (
                        <Typography component="div" sx={{ fontSize: 14, mb: 1 }}>
                            El video no abrió. Revisa tu internet y <TextAction onClick={watch.retry} sx={{ fontSize: 14 }}>prueba otra vez</TextAction>. Si llevas horas con esta página abierta, recárgala: lo que hiciste queda guardado. Si sigue igual, expórtalo en mp4 y súbelo de nuevo, o míralo en tu programa.
                        </Typography>
                    )}
                    <Button variant="outlined" startIcon={<CheckRounded />} onClick={() => onChange({ seen_by_hand: true })} sx={{ ...lineSx(t), ...tapSx }}>Lo vi completo en mi programa</Button>
                </Box>
            )}
            <Stack sx={{ mt: 1.5 }}>
                <Row name="Atención" text="0:00" />
                {LOOK_PARTS.map((p) => (
                    <Part key={p.key} name={p.name} help={p.help} part={aida[p.key]} manual={manual} tried={tried} onSet={(x) => set(p.key, x)} onGo={!manual ? go : undefined} />
                ))}
            </Stack>
            {doubt && <Typography role="status" sx={{ fontSize: 14, mt: 1, pl: 1.25, borderLeft: `3px solid ${t.amber}` }}>{doubt}</Typography>}
        </Box>
    );
};

const Row: React.FC<{ name: string; text: string; children?: React.ReactNode }> = ({ name, text, children }) => {
    const t = useTokens();
    return (
        <Stack direction="row" alignItems="center" columnGap={1} rowGap={0.5} flexWrap="wrap" sx={{ py: 0.75, minHeight: 44, borderTop: `1px solid ${t.line}` }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, minWidth: 150 }}>{name}</Typography>
            <Typography sx={{ fontSize: 14, color: t.muted, fontFeatureSettings: '"tnum"' }}>{text}</Typography>
            <Box sx={{ flex: 1 }} />
            {children}
        </Stack>
    );
};

/** Una parte: su segundo (se ajusta de a medio segundo), o por qué no la tiene. */
const Part: React.FC<{ name: string; help: string; part?: LookPart; manual: boolean; tried: boolean; onSet: (p: LookPart | null) => void; onGo?: (at: number) => void }> = ({ name, help, part, manual, tried, onSet, onGo }) => {
    const t = useTokens();
    const [text, setText] = useState(part?.at !== undefined ? clock(part.at) : "");
    const none = !!part?.none;
    const reason = part?.reason ?? "";
    return (
        <Box data-part={name}>
            <Row name={name} text={part?.at !== undefined ? clock(part.at) : none ? "No la tiene" : manual ? "" : "Sin marcar"}>
                {!none && manual && (
                    <TextField size="small" label="Segundo" placeholder="0:12" value={text} inputProps={{ "aria-label": `En qué segundo empieza: ${name}`, inputMode: "text", maxLength: 7 }} InputLabelProps={{ shrink: true }} sx={{ width: 110 }}
                        onChange={(e) => { setText(e.target.value); const at = seconds(e.target.value); onSet(at ? { at } : null); }} error={text !== "" && !seconds(text)} />
                )}
                {part?.at !== undefined && !manual && (
                    <>
                        <SmallButton label={`${name}: medio segundo antes`} onClick={() => onSet({ at: Math.max(0.1, round(part.at! - 0.5)) })}><RemoveRounded /></SmallButton>
                        <SmallButton label={`${name}: medio segundo después`} onClick={() => onSet({ at: round(part.at! + 0.5) })}><AddRounded /></SmallButton>
                        <TextAction onClick={() => onGo?.(part.at!)} sx={{ fontSize: 14, minHeight: 36 }}>Ver</TextAction>
                        <TextAction onClick={() => onSet(null)} sx={{ fontSize: 14, color: t.muted, minHeight: 36 }}>Quitar</TextAction>
                    </>
                )}
                {none ? <TextAction onClick={() => onSet(null)} sx={{ fontSize: 14, color: t.muted, minHeight: 36 }}>Sí la tiene</TextAction>
                    : part?.at === undefined && <TextAction onClick={() => { setText(""); onSet({ none: true, reason: "" }); }} sx={{ fontSize: 14, color: t.muted, minHeight: 36 }}>No tiene esta parte</TextAction>}
            </Row>
            {none && (
                <TextField autoFocus={reason === ""} label={`¿Por qué no tiene ${name.toLowerCase()}?`} value={reason} onChange={(e) => onSet({ none: true, reason: e.target.value })} fullWidth multiline sx={{ mt: 0.5, mb: 1 }}
                    error={tried && reason.trim().length < REASON_MIN} helperText={reason.trim().length < REASON_MIN ? `${help} Cuéntalo en una línea (${REASON_MIN} letras o más).` : "Puedes entregar igual: se lo decimos a quien la revisa."} inputProps={{ maxLength: 300 }} />
            )}
        </Box>
    );
};
