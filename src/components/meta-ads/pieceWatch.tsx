// src/components/meta-ads/pieceWatch.tsx
// Los avisos que salen solos de cada archivo (PLAN-CALIDAD-DE-CREATIVOS, pasos 17 a 20): lo que ve quien lo está por entregar (su video
// toma por toma y cada aviso con su segundo), lo que está en prueba, para quien revisa, y lo que le llega tarde al líder. Los textos de
// los avisos los manda el servidor (PieceAlertCatalog): aquí no se copian.
import React, { useState } from "react";
import { toast } from "react-toastify";
import { Box, Button, ButtonBase, CircularProgress, Stack, TextField, Typography } from "@mui/material";
import { CheckRounded } from "@mui/icons-material";
import { AlertGroup, REASON_MIN, SameAsWinner, Span, Trial, WatchAlert, WatchData, clock } from "./editorShared";
import { FileView } from "./fileView";
import { openWithKeys, type StoredFile } from "./fileUpload";
import { api } from "./metaAds";
import { inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";

const spanText = (s: Span) => (Math.floor(s.to) > Math.floor(s.from) ? `${clock(s.from)}–${clock(s.to)}` : clock(s.from));

/** En qué segundos está: un toque lleva el video ahí. */
export const Spans: React.FC<{ spans?: Span[]; onSeek?: (at: number) => void }> = ({ spans, onSeek }) => {
    const t = useTokens();
    if (!spans?.length) return null;
    return (
        <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 0.5 }}>
            {spans.map((s, i) => onSeek ? (
                <ButtonBase key={i} onClick={() => onSeek(s.from)} aria-label={`Ver el segundo ${clock(s.from)}`}
                    sx={{ px: 1.25, minHeight: { xs: 44, sm: 32 }, fontSize: 13, borderRadius: "999px", border: `1px solid ${t.line}`, bgcolor: t.card, fontFeatureSettings: '"tnum"', "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>▶ {spanText(s)}</ButtonBase>
            ) : <Typography key={i} component="span" sx={{ fontSize: 13, color: t.muted, fontFeatureSettings: '"tnum"' }}>{spanText(s)}</Typography>)}
        </Stack>
    );
};

/** El título de un grupo: «Edición · Bien» o «Edición · 2 cosas por mirar». */
export const GroupTitle: React.FC<{ name: string; count: number }> = ({ name, count }) => {
    const t = useTokens();
    return (
        <Typography component="h4" sx={{ fontSize: 14, fontWeight: 600, mt: 1.5, display: "flex", alignItems: "center", columnGap: 1, flexWrap: "wrap" }}>
            {name}
            <Box component="span" sx={{ fontSize: 13, fontWeight: 400, color: t.muted, display: "inline-flex", alignItems: "center", gap: 0.75 }}><Dot color={count ? t.amber : t.green} size={8} />{count ? `${plural(count, "cosa", "cosas")} por mirar` : "Bien"}</Box>
        </Typography>
    );
};

/** Los avisos en sus dos grupos. Un grupo que no se pudo mirar no sale: no se da por bueno. "open": cuántos faltan de verdad. */
function Grouped<A extends { id: number; group: AlertGroup["key"] }>({ groups, alerts, open = () => true, children }: { groups?: AlertGroup[]; alerts: A[]; open?: (a: A) => boolean; children: (a: A) => React.ReactNode }) {
    return <>{(groups ?? []).map((g) => {
        const mine = alerts.filter((a) => a.group === g.key);
        if (!mine.length && !g.ok) return null;
        return <Box key={g.key} component="section" aria-label={g.name}><GroupTitle name={g.name} count={mine.filter(open).length} />{mine.map(children)}</Box>;
    })}</>;
}

/** «Igual que en el ganador»: lo que no se avisa, para que nadie lo mande a corregir. */
export const SameNote: React.FC<{ same?: SameAsWinner | null }> = ({ same }) => {
    const t = useTokens();
    if (!same?.items.length) return null;
    const list = same.items.length > 1 ? `${same.items.slice(0, -1).join(", ")} y ${same.items[same.items.length - 1]}` : same.items[0];
    return (
        <Typography data-same={same.of} sx={{ fontSize: 14, lineHeight: 1.5, mt: 1.25, pl: 1.25, borderLeft: `3px solid ${t.green}`, overflowWrap: "anywhere" }}>
            <b>{same.of === "original" ? "Igual que en el original" : "Igual que en la referencia"}:</b> {list}. {same.of === "original" ? "Tenía que quedar así." : "Como ya funcionó así, se deja."}
        </Typography>
    );
};

const LEVELS: Record<WatchAlert["level"], { word: string; tone: "red" | "amber" }> = { grave: { word: "Lo más importante", tone: "red" }, red: { word: "Hay que corregirlo", tone: "red" }, amber: { word: "Míralo otra vez", tone: "amber" } };
const CAUSES = [["on_purpose", "Es a propósito"], ["ai_wrong", "El aviso se equivocó"]] as const;

/** Un aviso con sus dos salidas: subir el archivo corregido, o dejarlo así y decir por qué. "ask": ya se entregó (el líder, en lo suyo). */
const AlertRow: React.FC<{ a: WatchAlert; tried: boolean; image: boolean; onSeek?: (at: number) => void; onFile?: (f: File | undefined) => void; accept?: string; onAnswered: (r: Answered) => void; ask?: boolean }> = ({ a, tried, image, onSeek, onFile, accept, onAnswered, ask }) => {
    const t = useTokens();
    const [keeping, setKeeping] = useState(false);
    const [cause, setCause] = useState<string | null>(null);
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const level = LEVELS[a.level];
    const send = async (body: { answer: "kept" | "asked" | null; cause?: string | null; reason?: string }) => {
        setBusy(true);
        try { onAnswered(await api<Answered>(`/editor/alerts/${a.id}/answer`, "POST", body)); setKeeping(false); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    return (
        <Box data-alert={a.answer ? "done" : "open"} role="group" aria-label={a.text} sx={{ py: 1.25, borderTop: `1px solid ${t.line}` }}>
            <Typography sx={{ fontSize: 13, color: t.muted, display: "flex", alignItems: "center", gap: 0.75 }}><Dot color={a.answer ? t.gray : t[level.tone]} size={8} />{a.answer ? "Lo dejaste así" : level.word}</Typography>
            <Typography sx={{ fontSize: 15, fontWeight: 600, lineHeight: 1.45, overflowWrap: "anywhere" }}>{a.text}</Typography>
            {!a.answer && <Typography sx={{ fontSize: 14, lineHeight: 1.5 }}>{a.do}</Typography>}
            <Spans spans={a.spans} onSeek={onSeek} />
            {a.answer ? (
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>{CAUSES.find(([k]) => k === a.cause)?.[1]}: «{a.reason}» · <TextAction disabled={busy} onClick={() => send({ answer: null })} sx={{ fontSize: 14 }}>Cambiar</TextAction></Typography>
            ) : keeping ? (
                <Box sx={{ mt: 1 }}>
                    <Stack direction="row" gap={1} flexWrap="wrap" role="group" aria-label="¿Por qué lo dejas así?">
                        {CAUSES.map(([k, label]) => (
                            <ButtonBase key={k} aria-pressed={cause === k} onClick={() => setCause(k)}
                                sx={{ px: 1.5, minHeight: { xs: 44, sm: 36 }, borderRadius: "999px", fontSize: 14, gap: 0.5, border: `1px solid ${cause === k ? t.ink : t.line}`, bgcolor: cause === k ? t.ink : t.card, color: cause === k ? t.onInk : t.ink, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                {cause === k && <CheckRounded sx={{ fontSize: 16 }} />}{label}
                            </ButtonBase>
                        ))}
                    </Stack>
                    <TextField label="Cuéntalo en una línea" value={reason} onChange={(e) => setReason(e.target.value)} fullWidth multiline sx={{ mt: 1.25 }} inputProps={{ maxLength: 300 }}
                        helperText={reason.trim().length < REASON_MIN ? `${REASON_MIN} letras o más. Lo lee quien la revisa.` : "Lo lee quien la revisa."} />
                    <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                        <Button variant="outlined" disabled={busy || !cause || reason.trim().length < REASON_MIN} onClick={() => send({ answer: "kept", cause, reason })} sx={{ ...lineSx(t), ...tapSx }}>Dejarlo así</Button>
                        <Button onClick={() => setKeeping(false)} sx={{ color: t.muted, ...tapSx }}>Cancelar</Button>
                    </Stack>
                </Box>
            ) : (
                <Stack direction="row" columnGap={1.5} rowGap={0.5} alignItems="center" flexWrap="wrap" sx={{ mt: 1 }}>
                    {ask ? <Button variant="contained" disableElevation disabled={busy} onClick={() => send({ answer: "asked" })} sx={{ ...inkSx(t), ...tapSx }}>Hay que corregirlo</Button> : onFile && (
                        <Button component="label" onKeyDown={openWithKeys} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx }}>
                            {image ? "Subir la imagen corregida" : "Subir el video corregido"}
                            <input hidden type="file" accept={accept} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
                        </Button>
                    )}
                    <TextAction onClick={() => setKeeping(true)} sx={{ fontSize: 14, minHeight: 44, color: tried ? t.ink : t.muted }}>Dejarlo así</TextAction>
                </Stack>
            )}
        </Box>
    );
};

type Answered = { watch: WatchData; late_alerts: LateAlert[] };
export type LateAlert = WatchAlert & { piece: string | null; file: StoredFile | null };

/** El video en una tira: cada toma, en gris y pareja; la que se pasó, en ámbar con su segundo. */
const Shots: React.FC<{ w: WatchData; onSeek?: (at: number) => void }> = ({ w, onSeek }) => {
    const t = useTokens();
    const total = w.seconds ?? 0;
    if (w.shots.length < 2 || total <= 0) return null;
    const long = w.alerts.find((a) => a.code === "toma_larga")?.spans ?? [];
    return (
        <Box sx={{ mt: 1 }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Tu video, toma por toma: {w.shots.length} en {Math.round(total)} segundos</Typography>
            <Stack direction="row" spacing="2px" sx={{ mt: 0.5, height: 20 }}>
                {w.shots.map(([from, to]) => {
                    const bad = long.some((s) => Math.abs(s.from - from) < 0.15);
                    return <ButtonBase key={from} disabled={!onSeek} onClick={() => onSeek?.(from)} tabIndex={bad ? 0 : -1} aria-label={`Toma de ${clock(from)} a ${clock(to)}${bad ? ", muy larga" : ""}`}
                        sx={{ flexGrow: to - from, flexBasis: 0, minWidth: 2, borderRadius: "3px", bgcolor: bad ? t.amber : t.line, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 1 } }} />;
                })}
            </Stack>
        </Box>
    );
};

const NOTES: Record<string, string> = { failed: "No se pudo revisar solo. Míralo tú con calma: con tu lista alcanza.", skipped: "Es muy largo o muy pesado para revisarlo solo. Míralo tú con calma: con tu lista alcanza." };

/** Lo que se encontró en el archivo que acaba de subir. "own": lo entrega el líder. */
export const WatchBox: React.FC<{ w?: WatchData | null; image: boolean; own: boolean; tried: boolean; accept: string; onSeek?: (at: number) => void; onFile: (f: File | undefined) => void; onChange: (w: WatchData) => void }> = ({ w, image, own, tried, accept, onSeek, onFile, onChange }) => {
    const t = useTokens();
    if (!w || w.status === "off") return null;
    const open = w.alerts.filter((a) => !a.answer).length;
    const what = image ? "tu imagen" : "tu video";
    return (
        <Box component="section" aria-label="Lo que encontramos" data-guide="entregar-avisos" data-field="alerts" sx={{ mt: 1.5, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${open ? (w.alerts.some((a) => !a.answer && a.level !== "amber") ? t.red : t.amber) : w.status === "done" ? t.green : t.line}` }}>
            <Typography role="status" component="div" sx={{ fontSize: 14, lineHeight: 1.5, display: "flex", alignItems: "center", gap: 1 }}>
                {w.status === "pending" && w.waiting && <CircularProgress size={14} sx={{ color: t.muted, flex: "none" }} />}
                {open > 0 ? <b>{open === 1 ? "Encontramos algo. Mejor verlo ahora." : `Encontramos ${open} cosas. Mejor verlas ahora.`}</b>
                    : w.status === "pending" ? (w.waiting ? `Revisando ${what}… Mientras tanto puedes seguir llenando lo demás.` : `Seguimos revisando ${what}, pero ya puedes entregar. Si sale algo, lo ve ${own ? "el dueño" : "tu líder"}.`)
                        : NOTES[w.status] ?? (w.alerts.length ? "Ya contestaste todo." : `Sin avisos. La última palabra es tuya y ${own ? "del dueño" : "de tu líder"}.`)}
            </Typography>
            <Shots w={w} onSeek={onSeek} />
            <Grouped groups={w.groups} alerts={w.alerts} open={(a) => !a.answer}>{(a) => <AlertRow key={a.id} a={a} image={image} tried={tried} accept={accept} onSeek={onSeek} onFile={onFile} onAnswered={(r) => onChange(r.watch)} />}</Grouped>
            <SameNote same={w.same} />
        </Box>
    );
};

/** El líder: un aviso que llegó cuando lo suyo ya estaba en la banca. */
export const LateAlerts: React.FC<{ alerts?: LateAlert[]; onChange: (a: LateAlert[]) => void }> = ({ alerts, onChange }) => {
    const t = useTokens();
    const [seek, setSeek] = useState<{ id: number; at: number } | null>(null);
    if (!alerts?.length) return null;
    return (
        <Box component="section" aria-label="Avisos de lo que ya entregaste" sx={{ mt: 2, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Llegó después de entregar: {plural(alerts.length, "aviso", "avisos")} de lo tuyo</Typography>
            {alerts.map((a) => (
                <Box key={a.id}>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>{a.piece}</Typography>
                    <AlertRow a={a} image={a.file?.type === "image"} tried={false} ask onSeek={a.file?.url && a.file.type === "video" ? (at) => setSeek({ id: a.id, at }) : undefined} onAnswered={(r) => onChange(r.late_alerts)} />
                    {a.file && (seek?.id === a.id && a.file.url
                        ? <video key={seek.at} src={`${a.file.url}#t=${seek.at}`} controls autoPlay playsInline aria-label={`El video ${a.piece ?? ""}`} style={{ display: "block", maxHeight: 320, maxWidth: "100%", borderRadius: 8 }} />
                        : a.file.type === "image" && <FileView file={a.file} height={160} />)}
                </Box>
            ))}
        </Box>
    );
};

/** «Acertó» o «Se equivocó»: lo dice quien revisa. */
export const HitPills: React.FC<{ value: boolean | null; onSay: (hit: boolean) => void; label?: string }> = ({ value, onSay, label }) => {
    const t = useTokens();
    return (
        <Stack direction="row" gap={1} flexWrap="wrap" role={label ? "group" : undefined} aria-label={label} sx={{ mt: 0.75 }}>
            {([[true, "Acertó"], [false, "Se equivocó"]] as const).map(([hit, text]) => {
                const on = value === hit;
                return (
                    <ButtonBase key={text} aria-pressed={on} onClick={() => onSay(hit)}
                        sx={{ px: 1.5, minHeight: { xs: 44, sm: 36 }, borderRadius: "999px", fontSize: 14, gap: 0.5, border: `1px solid ${on ? t.ink : t.line}`, bgcolor: on ? t.ink : t.card, color: on ? t.onInk : t.ink, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                        {on && <CheckRounded sx={{ fontSize: 16 }} />}{text}
                    </ButtonBase>
                );
            })}
        </Stack>
    );
};

/** Lo que está en prueba, para quien revisa: ¿acertó? No frena nada y no le salió a quien lo hizo. Sin nada que juzgar, dice qué grupos están bien. */
export const TrialBox: React.FC<{ trial?: Trial | null; base: "/editor" | "/meta"; onSeek?: (at: number) => void }> = ({ trial, base, onSeek }) => {
    const t = useTokens();
    const [said, setSaid] = useState<Record<number, "hit" | "ai_wrong">>({});
    const alerts = trial?.alerts ?? [];
    if (!alerts.length && !trial?.groups.some((g) => g.ok)) return null;
    const say = (id: number, hit: boolean) => {
        const before = said[id];
        setSaid((s) => ({ ...s, [id]: hit ? "hit" : "ai_wrong" }));
        api(base === "/meta" ? `/meta/piece-alerts/${id}/judge` : `/editor/alerts/${id}/judge`, "POST", { hit }).catch((e) => {
            setSaid((s) => { const n = { ...s }; if (before) n[id] = before; else delete n[id]; return n; });
            toast.error((e as Error).message);
        });
    };
    return (
        <Box component="section" aria-label={alerts.length ? "El sistema está aprendiendo" : "Lo que revisó el sistema"} data-guide={alerts.length ? "revisar-prueba" : undefined} sx={{ mt: 2, p: "10px 14px", borderRadius: "10px", border: `1px dashed ${t.faint}` }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{alerts.length ? "El sistema está aprendiendo. ¿Acertó?" : "El sistema no encontró nada"}</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted }}>{alerts.length ? "Esto lo encontró solo. No frena nada y a quien lo hizo no le salió." : "Está aprendiendo y se le puede pasar algo: la última palabra es tuya."}</Typography>
            <Grouped groups={trial?.groups} alerts={alerts}>{(a) => {
                const now = said[a.id] ?? a.verdict;
                return (
                    <Box key={a.id} role="group" aria-label={a.text} sx={{ mt: 1.25 }}>
                        <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{a.text}</Typography>
                        {a.evidence && <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>Lo que vio: {a.evidence}</Typography>}
                        <Spans spans={a.spans} onSeek={onSeek} />
                        <HitPills value={now ? now === "hit" : null} onSay={(hit) => say(a.id, hit)} />
                    </Box>
                );
            }}</Grouped>
        </Box>
    );
};
