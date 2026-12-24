// src/components/meta-ads/pieceFunnel.tsx
// ¿Para quién es cada pieza? TOFU, MOFU o BOFU (dueño, 24/12/2026; PieceFunnel del servidor). Quien la hace elige una, con para quién es
// y un ejemplo a la vista. Una BOFU le sale al líder enseguida: la acepta, o dice por qué no. Quien revisa lee aquí también el porqué de
// «Una idea distinta».
import React, { useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Stack, TextField, Typography } from "@mui/material";
import { CheckRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { BofuAnswer, BofuWaiting, Delivery, FUNNEL, Funnel, REASON_MIN } from "./editorShared";
import { inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";

/** Lo que sale debajo de la BOFU elegida: si espera, si la aceptó o si no. */
const bofuNote = (value: Funnel | "", bofu: BofuAnswer | null, own: boolean): { text: string; color: "amber" | "green" } | null => {
    if (own) return null;
    if (value === "bofu") return bofu?.state === "accepted" ? { text: `${bofu.by ?? "Tu líder"} aceptó que sea BOFU.`, color: "green" } : { text: "Tu líder ya lo sabe y te dice si la acepta. Puedes seguir y entregarla.", color: "amber" };
    if (value === "" && bofu?.state === "rejected") return { text: `${bofu.by ?? "Tu líder"} prefiere que no sea BOFU${bofu.reason ? `: «${bofu.reason}»` : ""}. Elige otra.`, color: "amber" };
    return null;
};

export const FunnelPicker: React.FC<{ value: Funnel | ""; fixed: boolean; bofu: BofuAnswer | null; own: boolean; tried: boolean; onChange: (v: Funnel) => void }> = ({ value, fixed, bofu, own, tried, onChange }) => {
    const t = useTokens();
    const missing = tried && !value && !fixed;
    const note = bofuNote(value, bofu, own);
    if (fixed) {
        return (
            <Box sx={{ mt: 1.5, p: "10px 12px", borderRadius: "10px", bgcolor: t.soft }}>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{FUNNEL.tofu.name} · {FUNNEL.tofu.who}</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted }}>Lo marcó el sistema, porque así es este encargo.</Typography>
            </Box>
        );
    }
    return (
        <Box data-field="funnel" data-guide="entregar-etapa" sx={{ mt: 2 }}>
            <Typography id="para-quien" sx={{ fontSize: 14, fontWeight: 500, mb: 0.75, color: missing ? t.red : t.ink }}>¿Para quién es este creativo?</Typography>
            <Stack gap={1} role="group" aria-labelledby="para-quien">
                {(Object.keys(FUNNEL) as Funnel[]).map((k) => {
                    const on = value === k;
                    return (
                        <ButtonBase key={k} onClick={() => onChange(k)} aria-pressed={on}
                            sx={{ display: "flex", alignItems: "flex-start", justifyContent: "flex-start", gap: 1, textAlign: "left", width: "100%", minHeight: 48, p: "10px 12px", borderRadius: "10px",
                                border: `1px solid ${on ? t.ink : missing ? t.red : t.line}`, boxShadow: on ? `inset 0 0 0 1px ${t.ink}` : "none", "&:hover": { bgcolor: t.soft }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography component="span" sx={{ display: "block", fontSize: 14 }}><b style={{ fontWeight: 600 }}>{FUNNEL[k].name}</b> · {FUNNEL[k].who}</Typography>
                                <Typography component="span" sx={{ display: "block", fontSize: 13, color: t.muted }}>«{FUNNEL[k].example}»</Typography>
                            </Box>
                            {on && <CheckRounded sx={{ fontSize: 20, flex: "none" }} />}
                        </ButtonBase>
                    );
                })}
            </Stack>
            {missing && <Typography role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.75 }}>Toca para quién es.</Typography>}
            {note && (
                <Stack role="status" direction="row" spacing={0.75} alignItems="baseline" sx={{ mt: 0.75 }}>
                    <Box sx={{ flex: "none" }}><Dot color={t[note.color]} size={8} /></Box>
                    <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{note.text}</Typography>
                </Stack>
            )}
        </Box>
    );
};

type Answered = { piece: { id: number; funnel: Funnel | null; bofu: BofuAnswer | null }; bofu: BofuWaiting[] };

/** «Sí, lo acepto» o «No, que lo cambie», con su porqué. */
export const BofuButtons: React.FC<{ pieceId: number; onAnswered: (r: Answered) => void }> = ({ pieceId, onAnswered }) => {
    const t = useTokens();
    const [no, setNo] = useState(false);
    const [reason, setReason] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const say = async (accept: boolean) => {
        if (!accept && reason.trim().length < REASON_MIN) { setError(`Cuéntalo en ${REASON_MIN} letras o más: lo lee quien la hace.`); return; }
        setBusy(true);
        try { onAnswered(await api<Answered>(`/editor/pieces/${pieceId}/bofu`, "POST", { accept, reason: accept ? null : reason.trim() })); }
        catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    if (no) {
        return (
            <Box sx={{ mt: 1 }}>
                <TextField autoFocus label="¿Por qué no?" placeholder="Necesitamos gente nueva en este ángulo" value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} fullWidth multiline disabled={busy}
                    error={!!error} helperText={error ?? "Lo lee quien la hace, para saber qué cambiar."} inputProps={{ maxLength: 300 }} InputLabelProps={{ shrink: true }} />
                <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
                    <Button variant="contained" disableElevation onClick={() => say(false)} disabled={busy} sx={{ ...inkSx(t), ...tapSx }} startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : undefined}>Que lo cambie</Button>
                    <Button onClick={() => { setNo(false); setError(null); }} disabled={busy} sx={{ color: t.muted, ...tapSx }}>Volver</Button>
                </Stack>
            </Box>
        );
    }
    return (
        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
            <Button variant="outlined" onClick={() => say(true)} disabled={busy} sx={{ ...lineSx(t), ...tapSx, bgcolor: t.card, "&:hover": { borderColor: t.faint, bgcolor: t.card } }} startIcon={busy ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : <CheckRounded sx={{ color: t.green }} />}>Sí, lo acepto</Button>
            <Button variant="outlined" onClick={() => setNo(true)} disabled={busy} sx={{ ...lineSx(t), ...tapSx, bgcolor: t.card, "&:hover": { borderColor: t.faint, bgcolor: t.card } }}>No, que lo cambie</Button>
        </Stack>
    );
};

/** El líder: las BOFU que esperan su respuesta, arriba de «Encargos del equipo». */
export const BofuList: React.FC<{ list?: BofuWaiting[]; onAnswered: (r: Answered) => void }> = ({ list, onAnswered }) => {
    const t = useTokens();
    if (!list?.length) return null;
    return (
        <Box component="section" aria-label="Creativos BOFU por aceptar" sx={{ mt: 2, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
            {list.map((x, i) => (
                <Box key={x.piece_id} sx={i > 0 ? { mt: 1.5, pt: 1.5, borderTop: `1px solid ${t.line}` } : {}}>
                    <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{x.code} es BOFU. ¿Lo aceptas?</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{[x.product, x.angle, x.batch, x.editor && `lo hace ${x.editor}`].filter(Boolean).join(" · ")}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{FUNNEL.bofu.who}.</Typography>
                    <BofuButtons pieceId={x.piece_id} onAnswered={onAnswered} />
                </Box>
            ))}
        </Box>
    );
};

/** Al revisar: para quién es y, si es BOFU, lo que falta decidir o lo que se dijo. "decide": le toca contestar a quien mira. */
export const FunnelCheck: React.FC<{ p: Delivery["pieces"][number]; decide: boolean; onAnswered: (r: Answered) => void }> = ({ p, decide, onAnswered }) => {
    const t = useTokens();
    const [again, setAgain] = useState(false);
    if (!p.funnel) return null;
    const state = p.funnel === "bofu" ? p.bofu?.state ?? null : null;
    const asking = decide && (state === "pending" || again);
    const said = state === "accepted" ? `La aceptó ${p.bofu?.by ?? "el líder"}.` : state === "rejected" ? `No la aceptó ${p.bofu?.by ?? "el líder"}: «${p.bofu?.reason ?? ""}». Se devuelve.` : state === "pending" && !decide ? "El líder todavía no dijo si la acepta." : null;
    return (
        <Box data-guide="revisar-etapa" data-funnel={asking ? "pending" : "done"} sx={{ mt: 1.25, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft, ...(state === "pending" || state === "rejected" ? { borderLeft: `3px solid ${t.amber}` } : {}) }}>
            <Typography sx={{ fontSize: 14, fontWeight: asking ? 600 : 500 }}>{asking ? `${p.code ?? "Esta pieza"} es BOFU. ¿Lo aceptas?` : FUNNEL[p.funnel].name}{!asking && <Box component="span" sx={{ fontWeight: 400, color: t.muted }}> · {FUNNEL[p.funnel].who}</Box>}</Typography>
            {asking && <Typography sx={{ fontSize: 13, color: t.muted }}>{FUNNEL.bofu.who}.</Typography>}
            {said && <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{said}</Typography>}
            {asking ? <BofuButtons pieceId={p.piece_id} onAnswered={(r) => { setAgain(false); onAnswered(r); }} /> : decide && state && <TextAction onClick={() => setAgain(true)} sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Cambiar la respuesta</TextAction>}
        </Box>
    );
};

/** «Una idea distinta»: su porqué, para leerlo antes de ver el video. */
export const IdeaWhy: React.FC<{ p: Delivery["pieces"][number] }> = ({ p }) => {
    const t = useTokens();
    if (p.source !== "idea" || !p.idea_why) return null;
    const refs = [p.reference, ...(p.idea_references ?? [])].filter((r) => !!r).map((r) => r?.code);
    return (
        <Box data-guide="revisar-idea" sx={{ mb: 1.5, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>Una idea distinta · por qué puede funcionar</Typography>
            <Typography sx={{ fontSize: 15, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{p.idea_why}</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{refs.length === 1 ? "Su referencia" : "Sus referencias"}: {refs.join(", ")}</Typography>
        </Box>
    );
};
