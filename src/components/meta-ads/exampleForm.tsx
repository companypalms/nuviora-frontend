// src/components/meta-ads/exampleForm.tsx
// «Usar como ejemplo» (PLAN-CALIDAD-DE-CREATIVOS, paso 13): un pedazo de una pieza de verdad reemplaza al dibujo. Al revisar, lo que marca el
// líder espera el sí del dueño. En los ajustes, el dueño ve todos, dice que sí a los del líder y sube los suyos.
import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Collapse, LinearProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { UploadFileRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { ExampleClip, PointExample, fieldErrors } from "./editorShared";
import { ACCEPT, StoredFile, fileProblem, openWithKeys, sendFile } from "./fileUpload";
import { Choice } from "./references";
import { ExamplePair } from "./pointExamples";
import { lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";

type Side = "good" | "bad";
const num = (v: string) => v.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6);
const one = (n: number) => String(Math.round(n * 10) / 10);

/** Qué enseña, de qué segundo a qué segundo, y si está bien o mal. */
const Form: React.FC<{
    points: { key: string; name: string }[]; video: boolean; time?: () => number | null; fixed?: { point: string; side: Side }; send: (d: { point: string; side: Side; from: number | null; to: number | null; caption: string | null }) => Promise<void>; onCancel: () => void;
}> = ({ points, video, time, fixed, send, onCancel }) => {
    const t = useTokens();
    const [side, setSide] = useState<Side>(fixed?.side ?? "good");
    const [point, setPoint] = useState(fixed?.point ?? "");
    const [from, setFrom] = useState(() => one(time?.() ?? 0));
    const [to, setTo] = useState(() => one((time?.() ?? 0) + 5));
    const [caption, setCaption] = useState("");
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const save = async () => {
        if (!point) { setErrors({ point: "Elige qué enseña." }); return; }
        setBusy(true);
        try { await send({ point, side, from: video ? Number(from) || 0 : null, to: video ? Number(to) || 0 : null, caption: caption.trim() || null }); }
        catch (e) { const errs = fieldErrors(e); if (errs) setErrors(errs); else toast.error((e as Error).message); } finally { setBusy(false); }
    };
    const at = (label: string, value: string, set: (v: string) => void, error?: string) => (
        <Box sx={{ flex: 1 }}>
            <TextField label={label} size="small" value={value} onChange={(e) => { set(num(e.target.value)); setErrors({}); }} fullWidth error={!!error} inputProps={{ inputMode: "decimal" }} InputLabelProps={{ shrink: true }} />
            {time && <TextAction onClick={() => { const now = time(); if (now !== null) { set(one(now)); setErrors({}); } }} sx={{ fontSize: 13, color: t.muted, minHeight: 32 }}>Usar este segundo</TextAction>}
        </Box>
    );
    return (
        <Box sx={{ mt: 1, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft }}>
            {!fixed && (
                <>
                    <Stack direction="row" gap={1} role="group" aria-label="Es un ejemplo de lo que está bien o de lo que está mal">
                        <Choice selected={side === "good"} onClick={() => setSide("good")}>Así sí</Choice>
                        <Choice selected={side === "bad"} onClick={() => setSide("bad")}>Así no</Choice>
                    </Stack>
                    <TextField select size="small" label="¿Qué enseña?" value={point} onChange={(e) => { setPoint(e.target.value); setErrors({}); }} fullWidth sx={{ mt: 1.5 }} error={!!errors.point} helperText={errors.point}>
                        {points.map((p) => <MenuItem key={p.key} value={p.key}>{p.name}</MenuItem>)}
                    </TextField>
                </>
            )}
            {video && <Stack direction="row" spacing={1.25} sx={{ mt: 1.5 }}>{at("Desde el segundo", from, setFrom)}{at("Hasta el segundo", to, setTo, errors.to)}</Stack>}
            {(errors.to || errors.file_id) && <Typography role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.5 }}>{errors.to ?? errors.file_id}</Typography>}
            <TextField size="small" label="Una línea (opcional)" placeholder="Qué mirar" value={caption} onChange={(e) => setCaption(e.target.value)} fullWidth sx={{ mt: 1.25 }} inputProps={{ maxLength: 160 }} InputLabelProps={{ shrink: true }} />
            <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
                <Button variant="outlined" onClick={save} disabled={busy} sx={{ ...lineSx(t), ...tapSx }} startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : undefined}>Guardar</Button>
                <Button onClick={onCancel} disabled={busy} sx={{ color: t.muted, ...tapSx }}>Cancelar</Button>
            </Stack>
        </Box>
    );
};

/** Al revisar una pieza. base: "/editor" (el líder lo propone) o "/meta" (el dueño lo deja puesto). */
export const UseAsExample: React.FC<{ base: string; batchId: number; file?: StoredFile | null; points: { key: string; name: string }[]; time?: () => number | null }> = ({ base, batchId, file, points, time }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    if (!file || points.length === 0) return null;
    return (
        <Box sx={{ mt: 1.5, fontSize: 14 }}>
            <TextAction onClick={() => setOpen(!open)} aria-expanded={open} sx={{ color: t.muted }}>Usar como ejemplo</TextAction>
            <Collapse in={open} unmountOnExit>
                <Form points={points} video={file.type === "video"} time={time} onCancel={() => setOpen(false)} send={async (d) => {
                    const r = await api<{ waiting: boolean }>(`${base}/queue/${batchId}/example`, "POST", { ...d, file_id: file.id });
                    toast.success(r.waiting ? "Guardado. Se ve cuando el dueño diga que sí." : "Listo: ya les sale a los editores.");
                    setOpen(false);
                }} />
            </Collapse>
        </Box>
    );
};

/** «Los ejemplos de cada punto», plegado: se piden al abrirlo. */
export const ExamplesToggle: React.FC = () => {
    const [open, setOpen] = useState(false);
    return (
        <Box sx={{ mt: 1, fontSize: 14 }}>
            <TextAction onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Ocultar los ejemplos" : "Ver los ejemplos de cada punto"}</TextAction>
            <Collapse in={open} unmountOnExit><ExamplesPanel /></Collapse>
        </Box>
    );
};

type Waiting = { id: number; name: string; kind: string; side: Side; caption: string; clip: ExampleClip | null; by: string | null; point: string };
type All = { waiting: Waiting[]; points: (PointExample & { ids: Record<Side, number | null> })[] };

/** En los ajustes: los que esperan el sí del dueño y lo que tiene puesto cada punto. */
const ExamplesPanel: React.FC = () => {
    const t = useTokens();
    const [data, setData] = useState<All | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [open, setOpen] = useState<string | null>(null);
    const [progress, setProgress] = useState<number | null>(null);
    const [placing, setPlacing] = useState<{ file: StoredFile; point: string; side: Side } | null>(null);
    const load = useCallback(() => { api<All>("/meta/examples").then((d) => { setData(d); setError(null); }).catch((e) => setError((e as Error).message)); }, []);
    useEffect(load, [load]);
    const run = (path: string, method: "POST" | "DELETE") => api<All>(path, method, method === "POST" ? {} : undefined).then(setData).catch((e) => toast.error((e as Error).message));
    const upload = async (f: File | undefined, point: string, side: Side) => {
        if (!f) return;
        const problem = fileProblem("piece", f)?.replace("de la pieza", "del ejemplo");
        if (problem) { toast.error(problem); return; }
        setProgress(0);
        try { setPlacing({ file: (await sendFile<{ file: StoredFile }>("/meta/examples/upload", {}, f, (id) => `/meta/examples/files/${id}/confirm`, setProgress)).file, point, side }); }
        catch (e) { toast.error((e as Error).message); } finally { setProgress(null); }
    };
    if (error) return <Typography sx={{ fontSize: 13, color: t.red, mt: 1 }}>No se pudieron abrir los ejemplos: {error} <TextAction onClick={load}>Reintentar</TextAction></Typography>;
    if (!data) return <LinearProgress sx={{ mt: 1.5 }} aria-label="Cargando los ejemplos" />;
    return (
        <Box sx={{ mt: 1.5 }}>
            {data.waiting.map((w) => (
                <Box key={w.id} sx={{ mb: 1.5, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{w.by ?? "El líder"} propone un «{w.side === "good" ? "Así sí" : "Así no"}» de {w.name}</Typography>
                    <Box sx={{ mt: 1 }}><ExamplePair e={{ point: w.point, name: w.name, kind: w.kind, good: { caption: w.caption, clip: null }, bad: { caption: w.caption, clip: null }, ...{ [w.side]: { caption: w.caption, clip: w.clip } } }} /></Box>
                    <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                        <Button variant="outlined" onClick={() => run(`/meta/examples/${w.id}/approve`, "POST")} sx={{ ...lineSx(t), ...tapSx }}>Que lo vean</Button>
                        <Button onClick={() => run(`/meta/examples/${w.id}`, "DELETE")} sx={{ color: t.muted, ...tapSx }}>No usarlo</Button>
                    </Stack>
                </Box>
            ))}
            {(["video", "image"] as const).map((kind) => (
                <Box key={kind} sx={{ mb: 1.5 }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 600, color: t.muted }}>{kind === "video" ? "De un video" : "De una imagen"}</Typography>
                    {data.points.filter((p) => p.kind === kind).map((p) => {
                        const key = `${kind}:${p.point}`;
                        const real = (["good", "bad"] as Side[]).filter((s) => p[s].clip).length;
                        return (
                            <Box key={key} sx={{ borderTop: `1px solid ${t.line}` }}>
                                <ButtonBase onClick={() => { setOpen(open === key ? null : key); setPlacing(null); }} aria-expanded={open === key} sx={{ width: "100%", minHeight: 44, justifyContent: "space-between", fontSize: 14, textAlign: "left", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                                    <span>{p.name}</span><Box component="span" sx={{ fontSize: 13, color: t.muted }}>{real === 2 ? "Con videos de verdad" : real === 1 ? "Uno de verdad y un dibujo" : "Con dibujos"}</Box>
                                </ButtonBase>
                                <Collapse in={open === key} unmountOnExit>
                                    <Box sx={{ pb: 1.5 }}>
                                        <ExamplePair e={p} />
                                        {progress !== null ? <Typography role="status" sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Subiendo… {progress} %</Typography> : placing?.point === p.point ? (
                                            <Form points={[]} video={placing.file.type === "video"} fixed={placing} onCancel={() => setPlacing(null)} send={async (d) => { setData(await api<All>("/meta/examples", "POST", { ...d, file_id: placing.file.id })); setPlacing(null); toast.success("Listo: ya les sale a los editores."); }} />
                                        ) : (
                                            <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
                                                {(["good", "bad"] as Side[]).map((s) => (
                                                    <Stack key={s} direction="row" gap={1.5} flexWrap="wrap" sx={{ flex: 1, fontSize: 13 }}>
                                                        <ButtonBase component="label" role="button" tabIndex={0} onKeyDown={openWithKeys} sx={{ fontSize: 13, minHeight: 36, gap: 0.5, textDecoration: "underline", textUnderlineOffset: 3, "&:focus-within, &.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                                                            <UploadFileRounded sx={{ fontSize: 16 }} />Subir uno
                                                            <input hidden type="file" accept={ACCEPT.piece} onChange={(e) => { upload(e.target.files?.[0], p.point, s); e.target.value = ""; }} />
                                                        </ButtonBase>
                                                        {p.ids[s] && <TextAction onClick={() => run(`/meta/examples/${p.ids[s]}`, "DELETE")} sx={{ fontSize: 13, color: t.muted }}>Volver al dibujo</TextAction>}
                                                    </Stack>
                                                ))}
                                            </Stack>
                                        )}
                                    </Box>
                                </Collapse>
                            </Box>
                        );
                    })}
                </Box>
            ))}
        </Box>
    );
};
