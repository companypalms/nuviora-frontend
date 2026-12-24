// src/components/meta-ads/referenceProof.tsx
// Por qué se dice que una referencia es un ganador (PLAN-CALIDAD-DE-CREATIVOS, paso 11). Quien la eligió pone lo que vio y el sistema dice
// el color al momento (lo calcula el servidor: ReferenceProof). Se contesta una vez por referencia. Quien revisa abre el original una
// vez y dice si es verdad.
import React, { useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { CheckRounded, CloseRounded, OpenInNewRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, dateTime } from "./metaAds";
import { ProofResult, ReferenceProofData, fieldErrors } from "./editorShared";
import { Choice } from "./references";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";

type Provable = { id: number; code: string; link: string | null; proof?: ReferenceProofData; uses?: number };
/** Lo que devuelve el servidor al guardar o comprobar: la referencia como sale en la biblioteca. */
export type Proven = Provable & { proof: ReferenceProofData };

const ORIGINS: [string, string][] = [["library", "Biblioteca de anuncios"], ["tiktok", "TikTok"], ["instagram", "Instagram"], ["minea", "Minea"], ["other", "Otro"]];
const EXAMPLES: Record<string, string> = { library: "https://www.facebook.com/ads/library/?id=…", tiktok: "https://www.tiktok.com/@…", instagram: "https://www.instagram.com/reel/…", minea: "https://app.minea.com/…", other: "https://…" };
const whole = (v: string) => v.replace(/\D/g, "").slice(0, 12);
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** El color con su palabra, y qué falta para que quede probada. */
export const ProofState: React.FC<{ p: Pick<ReferenceProofData, "level" | "title" | "hint" | "facts"> & { state?: string; reason?: string | null } }> = ({ p }) => {
    const t = useTokens();
    const color = p.state === "blocked" ? t.red : p.level ? { green: t.green, amber: t.amber, red: t.red }[p.level] : t.gray;
    if (!p.title) return null;
    return (
        <Box>
            <Stack direction="row" spacing={0.75} alignItems="baseline">
                <Box sx={{ flex: "none" }}><Dot color={color} size={8} /></Box>
                <Typography sx={{ fontSize: 14, fontWeight: 500, overflowWrap: "anywhere" }}>
                    {p.title}{p.level && p.facts ? <Box component="span" sx={{ fontWeight: 400, color: t.muted }}> · {p.facts}</Box> : null}
                </Typography>
            </Stack>
            {p.hint && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{p.hint}</Typography>}
            {p.reason && <Typography sx={{ fontSize: 13, mt: 0.25, overflowWrap: "anywhere" }}>Por qué la usa: {p.reason}</Typography>}
        </Box>
    );
};

const SHOWN = ["origin", "link", "started_on", "copies", "views", "proof", "reason"];

/** Las dos preguntas: de dónde lo sacó y por qué dice que es un ganador. Se guarda con su botón y queda para siempre. */
export const ProofForm: React.FC<{ r: Provable; base: string; onSaved: (r: Proven) => void; onCancel?: () => void }> = ({ r, base, onSaved, onCancel }) => {
    const t = useTokens();
    const was = r.proof;
    const [form, setForm] = useState({ origin: was?.origin ?? (/\/ads\/library/.test(r.link ?? "") ? "library" : /tiktok\.com/.test(r.link ?? "") ? "tiktok" : /instagram\.com/.test(r.link ?? "") ? "instagram" : /minea\.com/.test(r.link ?? "") ? "minea" : ""),
        started_on: was?.started_on ?? "", copies: was?.copies ? String(was.copies) : "", views: was?.views ? String(was.views) : "", reason: was?.reason ?? "", link: r.link ?? "" });
    const [result, setResult] = useState<ProofResult | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const askLink = !r.link || was?.verified === "dead" || was?.verified === "no";
    const numbers = { started_on: form.started_on || null, copies: form.copies ? Number(form.copies) : null, views: form.views ? Number(form.views) : null };
    const key = JSON.stringify(numbers);
    // El color, mientras escribe
    useEffect(() => {
        let alive = true;
        const timer = setTimeout(() => {
            api<{ result: ProofResult | null }>(`${base}/references/${r.id}/proof`, "POST", { ...JSON.parse(key), preview: true }).then((x) => { if (alive) setResult(x.result); }).catch(() => undefined);
        }, 350);
        return () => { alive = false; clearTimeout(timer); };
    }, [key, base, r.id]);
    const edit = (patch: Partial<typeof form>) => { setForm((f) => ({ ...f, ...patch })); setErrors({}); };
    const save = async () => {
        setBusy(true);
        try {
            const x = await api<{ reference: Proven }>(`${base}/references/${r.id}/proof`, "POST", { origin: form.origin || null, ...numbers, reason: form.reason.trim() || null, link: form.link.trim() || null });
            onSaved(x.reference);
        } catch (e) {
            const errs = fieldErrors(e);
            if (errs) setErrors(errs);
            // Lo que no tiene su casilla a la vista también se dice
            if (!errs || !Object.keys(errs).some((k) => SHOWN.includes(k))) toast.error((e as Error).message);
        } finally { setBusy(false); }
    };
    const fail = (text?: string) => (text ? <Typography role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.5 }}>{text}</Typography> : null);
    return (
        <Box data-field="proof" sx={{ mt: 1.25, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft }}>
            <Typography component="h4" sx={{ fontSize: 15, fontWeight: 600 }}>¿Por qué {r.code} es un ganador?</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                {was?.state === "blocked" ? "Lo que decía no coincide con el original. Ábrelo y corrígelo, o elige otra." : "Lo pones una sola vez: después sirve para todos."}
            </Typography>
            <Typography sx={{ fontSize: 14, mt: 1.25, mb: 0.75 }}>¿De dónde lo sacaste?</Typography>
            <Stack direction="row" gap={1} flexWrap="wrap" role="group" aria-label="De dónde lo sacaste">
                {ORIGINS.map(([k, label]) => <Choice key={k} selected={form.origin === k} onClick={() => edit({ origin: k })} disabled={busy}>{label}</Choice>)}
            </Stack>
            {fail(errors.origin)}
            {askLink ? (
                <TextField label="Link del original" placeholder={EXAMPLES[form.origin || "library"]} value={form.link} onChange={(e) => edit({ link: e.target.value })} fullWidth sx={{ mt: 1.5 }} disabled={busy}
                    error={!!errors.link} helperText={errors.link} inputProps={{ maxLength: 1000, inputMode: "url" }} InputLabelProps={{ shrink: true }} />
            ) : (
                <>
                    <Box component="a" href={r.link ?? undefined} target="_blank" rel="noopener noreferrer" sx={{ fontSize: 14, color: t.ink, display: "inline-flex", alignItems: "center", gap: 0.5, mt: 1, minHeight: 32 }}>
                        Abrir el original <OpenInNewRounded sx={{ fontSize: 14 }} />
                    </Box>
                    {fail(errors.link)}
                </>
            )}
            <Typography sx={{ fontSize: 14, mt: 1.25 }}>¿Qué viste ahí? Lo que más dice es desde cuándo está activo.</Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mt: 1.25 }}>
                <TextField type="date" label="Activo desde" value={form.started_on} onChange={(e) => edit({ started_on: e.target.value })} disabled={busy} fullWidth InputLabelProps={{ shrink: true }}
                    inputProps={{ max: localToday() }} error={!!errors.started_on} />
                <TextField label="Cuántos anuncios" placeholder="8" value={form.copies} onChange={(e) => edit({ copies: whole(e.target.value) })} disabled={busy} fullWidth InputLabelProps={{ shrink: true }} inputProps={{ inputMode: "numeric" }} error={!!errors.copies} />
                <TextField label="Vistas" placeholder="600000" value={form.views} onChange={(e) => edit({ views: whole(e.target.value) })} disabled={busy} fullWidth InputLabelProps={{ shrink: true }} inputProps={{ inputMode: "numeric" }} error={!!errors.views} />
            </Stack>
            {fail(errors.started_on ?? errors.copies ?? errors.views ?? errors.proof)}
            {result && <Box role="status" sx={{ mt: 1.25 }}><ProofState p={result} /></Box>}
            {(result?.level === "red" || errors.reason) && (
                <TextField label="¿Por qué usas este?" value={form.reason} onChange={(e) => edit({ reason: e.target.value })} fullWidth multiline disabled={busy} sx={{ mt: 1.25 }} error={!!errors.reason}
                    helperText={errors.reason || "Lo lee quien revisa."} inputProps={{ maxLength: 300 }} />
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
                <Button variant="contained" disableElevation onClick={save} disabled={busy} sx={{ ...inkSx(t), ...tapSx }} startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : undefined}>Guardar</Button>
                {onCancel && <Button onClick={onCancel} disabled={busy} sx={{ color: t.muted, ...tapSx }}>Cancelar</Button>}
            </Stack>
        </Box>
    );
};

/** La prueba de una referencia en su propia ventana (desde la biblioteca). */
export const ProofDialog: React.FC<{ r: Provable | null; base: string; onSaved: (r: Proven) => void; onClose: () => void }> = ({ r, base, onSaved, onClose }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    return (
        <Dialog open={!!r} onClose={onClose} fullScreen={phone} fullWidth maxWidth="sm" PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogTitle sx={{ pr: 7, position: "relative", fontSize: 20, fontWeight: 600 }}>
                {r?.code}
                <IconButton aria-label="Cerrar" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8, width: 44, height: 44, color: t.muted }}><CloseRounded /></IconButton>
            </DialogTitle>
            <DialogContent>{r && <ProofForm r={r} base={base} onSaved={(x) => { onSaved(x); onClose(); }} />}</DialogContent>
        </Dialog>
    );
};

/** Al revisar: lo que dice quien la eligió, abrir el original, y si es verdad. Se comprueba una vez y vale para siempre. */
export const ProofCheck: React.FC<{ r: Provable; base: string; hook?: boolean; onChecked: (r: Proven) => void }> = ({ r, base, hook, onChecked }) => {
    const t = useTokens();
    const [busy, setBusy] = useState<string | null>(null);
    const [again, setAgain] = useState(false);
    const p = r.proof;
    if (!p) return null;
    const say = async (verdict: string) => {
        setBusy(verdict);
        try { onChecked((await api<{ reference: Proven }>(`${base}/references/${r.id}/verify`, "POST", { verdict })).reference); setAgain(false); }
        catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
    };
    const asking = p.check || again;
    return (
        <Box data-guide="revisar-origen" data-check={asking ? "pending" : "done"} sx={{ mt: 1.25, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft, ...(p.state === "blocked" ? { borderLeft: `3px solid ${t.red}` } : {}) }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" flexWrap="wrap" columnGap={1}>
                <Typography component="h4" sx={{ fontSize: 13, color: t.muted }}>{hook ? "De dónde salió el hook" : "De dónde salió"} · {r.code}</Typography>
                {!!r.uses && <Typography sx={{ fontSize: 13, color: t.muted }}>Usada en {plural(r.uses, "pieza", "piezas")}</Typography>}
            </Stack>
            <Box sx={{ mt: 0.25 }}>
                {p.state === "missing" ? <Typography sx={{ fontSize: 14, color: t.muted }}>Es de antes: no dice por qué es un ganador.</Typography> : <ProofState p={p} />}
            </Box>
            {p.verified && !again && (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                    {p.verified === "yes" ? "Comprobado" : p.verified === "no" ? "No es verdad: se devuelve" : "El link no abre"}{p.verified_by ? ` · lo dijo ${p.verified_by}` : ""}{p.verified !== "yes" && p.at ? ` · la prueba es del ${dateTime(p.at)}` : ""}
                </Typography>
            )}
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ mt: 1 }}>
                {r.link && (
                    <Button component="a" href={r.link} target="_blank" rel="noopener noreferrer" variant="outlined" endIcon={<OpenInNewRounded sx={{ fontSize: "16px !important" }} />} sx={{ ...lineSx(t), ...tapSx }}>Abrir el original</Button>
                )}
                {asking ? ([["yes", "Es verdad"], ["no", "No es verdad"], ["dead", "El link no abre"]] as const).map(([k, label]) => (
                    <Button key={k} variant="outlined" onClick={() => say(k)} disabled={busy !== null} sx={{ ...lineSx(t), ...tapSx }}
                        startIcon={busy === k ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : k === "yes" ? <CheckRounded sx={{ color: t.green }} /> : undefined}>{label}</Button>
                )) : p.verified && <TextAction onClick={() => setAgain(true)} sx={{ fontSize: 14, color: t.muted }}>Cambiar la respuesta</TextAction>}
            </Stack>
        </Box>
    );
};
