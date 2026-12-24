// src/components/meta-ads/pieceSource.tsx
// Entregar: de dónde salió la pieza (PLAN-CALIDAD-DE-CREATIVOS, pasos 11 y 12). Siempre sale de una referencia, con su prueba; o es «Una idea
// distinta», con su porqué y de 1 a 3 referencias (dueño, 24/12/2026: ya no hay ideas propias sin referencia). Si el
// hook es de otro video, se dice cuál. En una variación el creativo lo pone el sistema: solo se contesta de dónde salió el hook nuevo, y
// si el original no está en el sistema se sube una sola vez.
import React, { useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, LinearProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { CheckCircleRounded, UploadFileRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { IDEA_REFS_MAX, IDEA_WHY_MIN, Iteration, ReferenceItem, ReferenceSource, referenceOption, unproven } from "./editorShared";
import { ACCEPT, StoredFile, fileProblem, openWithKeys, sendFile } from "./fileUpload";
import { Choice } from "./references";
import { ProofForm, ProofState, Proven } from "./referenceProof";
import { lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";

export type SourceChoice = { source: ReferenceSource | ""; ref: number | null; hookRef: number | null; /** Dijo que el hook es de otro video (y todavía puede faltar cuál). */ hookOther: boolean;
    /** «Una idea distinta»: por qué puede funcionar, y sus otras referencias (0: falta elegirla). */ why: string; more: number[] };
/** Cómo va la biblioteca: sin ella no se puede elegir, y no es lo mismo que esté vacía. */
export type LibraryState = "loading" | "error" | "ready";

const RefPicker: React.FC<{ label: string; field: string; library: ReferenceItem[]; state: LibraryState; value: string; own?: boolean; /** También se puede elegir «Una idea distinta». */ idea?: boolean; error?: string; onPick: (v: string) => void; onProven: (r: Proven) => void }> = ({ label, field, library, state, value, own, idea, error, onPick, onProven }) => {
    const t = useTokens();
    const [editing, setEditing] = useState(false);
    const r = library.find((x) => `ref:${x.id}` === value);
    return (
        <Box data-field={field}>
            <TextField select label={label} fullWidth sx={{ mt: 1.5 }} value={r || value === "own" || (idea && value === "idea") ? value : ""} onChange={(e) => { setEditing(false); onPick(e.target.value); }} error={!!error} helperText={error}>
                {own && <MenuItem value="own">Idea propia</MenuItem>}
                {library.map((x) => <MenuItem key={x.id} value={`ref:${x.id}`} sx={{ whiteSpace: "normal" }}>{referenceOption(x)}</MenuItem>)}
                {library.length === 0 && <MenuItem disabled value="">{state === "loading" ? "Cargando las referencias…" : state === "error" ? "No se pudieron cargar" : "Todavía no hay referencias: sube la primera"}</MenuItem>}
                {idea && <MenuItem value="idea">Una idea distinta</MenuItem>}
            </TextField>
            {r?.proof && (unproven(r) || editing ? <ProofForm key={r.id} r={r} base="/editor" onSaved={(x) => { setEditing(false); onProven(x); }} onCancel={editing ? () => setEditing(false) : undefined} /> : (
                <Box sx={{ mt: 0.75 }}>
                    <ProofState p={r.proof} />
                    {r.proof.editable && r.proof.hint && <TextAction onClick={() => setEditing(true)} sx={{ fontSize: 13, color: t.muted }}>Cambiar lo que puse</TextAction>}
                </Box>
            ))}
        </Box>
    );
};

export const PieceSource: React.FC<{
    value: SourceChoice; /** Las de este producto. */ library: ReferenceItem[]; /** Todas: las que puede llevar «Una idea distinta». */ everything: ReferenceItem[]; state: LibraryState; onRetry: () => void; image: boolean; iterationOf?: string | null;
    /** Una variación de hook: dice de dónde sacó el hook nuevo. */
    asksHook: boolean;
    /** El sistema ya guarda de dónde salió el hook (si no, no se pregunta). */
    canHook: boolean;
    /** El servidor ya guarda «Una idea distinta». */
    canIdea: boolean;
    /** Ya se había entregado como idea propia, antes de que un video saliera siempre de una referencia. */
    wasOwn: boolean; tried: boolean; canUpload: boolean;
    onChange: (v: SourceChoice) => void; onProven: (r: Proven) => void; onUpload: (forHook: boolean) => void;
}> = ({ value, library, everything, state, onRetry, image, iterationOf, asksHook, canHook, canIdea, wasOwn, tried, canUpload, onChange, onProven, onUpload }) => {
    const t = useTokens();
    const other = value.hookOther;
    const upload = (hook: boolean) => canUpload && <TextAction onClick={() => onUpload(hook)} sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>¿No está en la biblioteca? Súbela</TextAction>;
    const hookPicker = (label: string, need: string) => (
        <>
            <RefPicker label={label} field="hook_reference" state={state} library={library.filter((r) => r.format !== "image")} value={value.hookRef ? `ref:${value.hookRef}` : ""} error={tried && !value.hookRef ? need : undefined}
                onPick={(v) => onChange({ ...value, hookRef: Number(v.slice(4)) || null })} onProven={onProven} />
            {upload(true)}
        </>
    );
    const why = value.why.trim().length;
    const ideas = [value.ref ?? 0, ...value.more];
    const setIdeas = (ids: number[]) => onChange({ ...value, ref: ids[0] || null, more: ids.slice(1) });
    const ideaBox = (
        <Box sx={{ mt: 1.25, p: "12px 14px", borderRadius: "10px", border: `1px solid ${t.line}` }}>
            <TextField data-field="idea_why" label="¿Por qué puede funcionar, y con qué datos?" placeholder="Este formato tiene 8 copias en otro nicho y lleva 45 días activo" value={value.why} fullWidth multiline minRows={2}
                onChange={(e) => onChange({ ...value, why: e.target.value })} error={tried && why < IDEA_WHY_MIN} inputProps={{ maxLength: 500 }} InputLabelProps={{ shrink: true }}
                helperText={why >= IDEA_WHY_MIN ? "Se lee antes de ver tu video." : why > 0 ? `Cuenta un poco más: ${why} de ${IDEA_WHY_MIN} letras.` : `Se lee antes de ver tu video. ${IDEA_WHY_MIN} letras o más.`} />
            {ideas.map((id, i) => (
                <Box key={i}>
                    <RefPicker label={i === 0 ? "Un video de referencia" : `Referencia ${i + 1}`} field={i === 0 ? "idea_reference" : `idea_reference_${i + 1}`} state={state} library={everything.filter((r) => r.id === id || !ideas.includes(r.id))}
                        value={id ? `ref:${id}` : ""} error={tried && !id ? "Elige la referencia." : undefined} onPick={(v) => setIdeas(ideas.map((x, j) => (j === i ? Number(v.slice(4)) || 0 : x)))} onProven={onProven} />
                    {i > 0 && <TextAction onClick={() => setIdeas(ideas.filter((_, j) => j !== i))} sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>Quitar esta referencia</TextAction>}
                </Box>
            ))}
            <Stack direction="row" columnGap={2} rowGap={0.5} flexWrap="wrap" sx={{ mt: 0.75 }}>
                {ideas.every((x) => x > 0) && ideas.length < IDEA_REFS_MAX && <TextAction onClick={() => setIdeas([...ideas, 0])} sx={{ fontSize: 13, color: t.muted }}>Agregar otra referencia</TextAction>}
                {upload(false)}
            </Stack>
        </Box>
    );
    return (
        <Box data-guide="entregar-origen">
            {state === "error" && (
                <Typography role="alert" sx={{ fontSize: 14, color: t.red, mt: 1.5 }}>No se pudieron cargar las referencias. Revisa tu internet y <TextAction onClick={onRetry} sx={{ fontSize: 14 }}>prueba otra vez</TextAction>.</Typography>
            )}
            {iterationOf ? (
                <Box sx={{ mt: 1.5, p: "10px 12px", borderRadius: "10px", bgcolor: t.soft }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>¿De dónde salió?</Typography>
                    <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>Variación de {iterationOf}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{asksHook ? "Lo marcó el sistema. Solo dinos de dónde sacaste el hook nuevo." : "Lo marcó el sistema: no tienes que elegir nada."}</Typography>
                </Box>
            ) : (
                <>
                    <RefPicker label="¿De dónde salió?" field="source" state={state} library={library} idea={canIdea} own={wasOwn || (!canIdea && (image || !canHook))} value={value.source === "reference" && value.ref ? `ref:${value.ref}` : value.source}
                        error={tried && (!value.source || (value.source === "reference" && !value.ref)) ? "Elige la referencia de la que salió." : undefined}
                        onPick={(v) => onChange(v.startsWith("ref:") ? { ...value, source: "reference", ref: Number(v.slice(4)) }
                            // La referencia que ya había elegido queda como la primera de su idea
                            : v === "idea" ? { ...value, source: "idea", hookRef: null, hookOther: false } : { ...value, source: "own", ref: null, hookRef: null, hookOther: false })} onProven={onProven} />
                    {value.source !== "idea" && upload(false)}
                    {value.source === "idea" && ideaBox}
                </>
            )}
            {asksHook && !image && hookPicker("¿De dónde sacaste el hook nuevo?", "Elige el video de donde salió el hook.")}
            {!asksHook && canHook && !image && !iterationOf && value.source === "reference" && value.ref && (
                <Box sx={{ mt: 1.5 }}>
                    <Typography sx={{ fontSize: 14, mb: 0.75 }}>¿El hook también sale de este video?</Typography>
                    <Stack direction="row" gap={1} role="group" aria-label="El hook también sale de este video">
                        <Choice selected={!other} onClick={() => onChange({ ...value, hookRef: null, hookOther: false })}>Sí</Choice>
                        <Choice selected={other} onClick={() => onChange({ ...value, hookOther: true })}>No, de otro</Choice>
                    </Stack>
                    {other && hookPicker("¿De qué video sale el hook?", "Elige de qué video sale, o toca «Sí».")}
                </Box>
            )}
        </Box>
    );
};

/** El video original que se varía no está en el sistema: se sube una sola vez, o se dice por qué no aparece. */
export const OriginalBox: React.FC<{ iteration: Iteration; batchId: number; tried: boolean; onUploaded: (f: StoredFile) => void; onMissing: (reason: string) => void }> = ({ iteration, batchId, tried, onUploaded, onMissing }) => {
    const t = useTokens();
    const [progress, setProgress] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [lost, setLost] = useState(false);
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const upload = async (f?: File) => {
        if (!f) return;
        const problem = fileProblem("piece", f)?.replace("de la pieza", "del original");
        if (problem) { setError(problem); return; }
        setError(null);
        setProgress(0);
        try {
            onUploaded((await sendFile<{ file: StoredFile }>(`/editor/creatives/${iteration.creative_id}/original`, {}, f, (id) => `/editor/files/${id}/confirm`, setProgress)).file);
            toast.success("Listo: el original queda guardado para todos");
        } catch (e) { setError((e as Error).message); } finally { setProgress(null); }
    };
    const say = async () => {
        if (reason.trim().length < 10) { setError("Cuéntalo en una línea (10 letras o más)."); return; }
        setBusy(true);
        try { await api(`/editor/queue/${batchId}/original-missing`, "POST", { reason: reason.trim() }); onMissing(reason.trim()); }
        catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    };
    if (iteration.missing) {
        return <Typography sx={{ fontSize: 13, color: t.muted, mb: 1.5 }}><CheckCircleRounded sx={{ fontSize: 16, verticalAlign: "text-bottom", mr: 0.5 }} />Dijiste que no encontraste el original: «{iteration.missing}».</Typography>;
    }
    return (
        <Box data-field="original" sx={{ mb: 1.5, p: "12px 14px", borderRadius: "10px", border: `1px solid ${error || tried ? t.red : t.line}` }}>
            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>Sube el original, una sola vez</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Es el video que estás variando. Así se ve al lado del tuyo, y nadie lo vuelve a buscar.</Typography>
            {iteration.video_note && <Typography sx={{ fontSize: 13, mt: 0.75, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{iteration.video_note}</Typography>}
            {progress !== null ? (
                <Box sx={{ mt: 1.25 }}>
                    <LinearProgress variant="determinate" value={progress} sx={{ height: 6, borderRadius: 3, "& .MuiLinearProgress-bar": { bgcolor: t.ink } }} />
                    <Typography role="status" sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>Subiendo… {progress} %</Typography>
                </Box>
            ) : lost ? (
                <Box sx={{ mt: 1.25 }}>
                    <TextField autoFocus label="¿Por qué no aparece?" value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} fullWidth multiline inputProps={{ maxLength: 300 }} helperText="Lo lee tu líder. Puedes entregar igual." disabled={busy} />
                    <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                        <Button variant="outlined" onClick={say} disabled={busy} sx={{ ...lineSx(t), ...tapSx }} startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : undefined}>Guardar</Button>
                        <Button onClick={() => { setLost(false); setError(null); }} disabled={busy} sx={{ color: t.muted, ...tapSx }}>Volver</Button>
                    </Stack>
                </Box>
            ) : (
                <Stack direction="row" gap={1.5} alignItems="center" flexWrap="wrap" sx={{ mt: 1.25 }}>
                    <ButtonBase component="label" role="button" tabIndex={0} onKeyDown={openWithKeys} sx={{ px: 2, minHeight: 44, borderRadius: "8px", border: `1px solid ${t.line}`, fontSize: 14, fontWeight: 500, gap: 1, "&:hover": { bgcolor: t.soft }, "&:focus-within, &.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                        <UploadFileRounded sx={{ fontSize: 18 }} />Subir el original
                        <input hidden type="file" accept={ACCEPT.piece} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
                    </ButtonBase>
                    <TextAction onClick={() => setLost(true)} sx={{ fontSize: 14, color: t.muted }}>No lo encuentro</TextAction>
                </Stack>
            )}
            {error && <Typography role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.75 }}>{error}</Typography>}
        </Box>
    );
};
