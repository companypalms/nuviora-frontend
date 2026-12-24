// src/components/meta-ads/pieceFunnel.tsx
// ¿Para quién es cada pieza? TOFU, MOFU o BOFU (dueño, 24/12/2026; PieceFunnel del servidor). Quien la hace elige una, con para quién es
// y un ejemplo a la vista. Una BOFU le sale al líder enseguida: la acepta, o dice por qué no. Quien revisa lee aquí también el porqué de
// «Una idea distinta».
// La IA lo comprueba en cada archivo (PieceStage): si ve BOFU y no lo dijeron, le sale igual al líder, con lo que vio. Al líder, en lo suyo,
// se le pregunta si está seguro.
import React, { useRef, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Stack, TextField, Typography } from "@mui/material";
import { CheckRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { AiStage, BofuAnswer, BofuWaiting, Delivery, FUNNEL, Funnel, REASON_MIN } from "./editorShared";
import { inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { FileView } from "./fileView";
import { Spans } from "./pieceWatch";

/** Lo que sale debajo de la BOFU elegida: si espera, si la aceptó o si no. */
const bofuNote = (value: Funnel | "", bofu: BofuAnswer | null, own: boolean): { text: string; color: "amber" | "green" } | null => {
    if (own) return null;
    if (bofu?.ai && bofu.state === "rejected") return { text: `Se ve como BOFU, y ${bofu.by ?? "tu líder"} prefiere que no${bofu.reason ? `: «${bofu.reason}»` : ""}. Cámbialo y súbelo otra vez.`, color: "amber" };
    if (value === "bofu") return bofu?.state === "accepted" ? { text: `${bofu.by ?? "Tu líder"} aceptó que sea BOFU.`, color: "green" } : { text: "Tu líder ya lo sabe y te dice si la acepta. Puedes seguir y entregarla.", color: "amber" };
    if (value === "" && bofu?.state === "rejected") return { text: `${bofu.by ?? "Tu líder"} prefiere que no sea BOFU${bofu.reason ? `: «${bofu.reason}»` : ""}. Elige otra.`, color: "amber" };
    return null;
};

const SURE = "¿Seguro que quieres montar un contenido BOFU?";
const USUAL = "Lo que usualmente sirve es TOFU o MOFU.";

/** Lo que vio la IA, y en qué segundo. "lead": lo que se dice antes. */
const Seen: React.FC<{ ai: AiStage; lead: string; onSeek?: (at: number) => void }> = ({ ai, lead, onSeek }) => (
    <>
        <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{ai.evidence ? `${lead}: «${ai.evidence.replace(/[.\s]+$/, "")}».` : `${lead}.`}</Typography>
        {ai.from !== null && <Spans spans={[{ from: ai.from, to: ai.to ?? ai.from }]} onSeek={onSeek} />}
    </>
);

export const FunnelPicker: React.FC<{ value: Funnel | ""; fixed: boolean; bofu: BofuAnswer | null; own: boolean; tried: boolean; onChange: (v: Funnel) => void }> = ({ value, fixed, bofu, own, tried, onChange }) => {
    const t = useTokens();
    // El líder, en lo suyo: antes de marcar BOFU se le pregunta si está seguro
    const [sure, setSure] = useState(false);
    const missing = tried && !value && !fixed;
    const note = bofuNote(value, bofu, own);
    if (fixed) {
        return (
            <Box sx={{ mt: 1.5, p: "10px 12px", borderRadius: "10px", bgcolor: t.soft }}>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{FUNNEL.tofu.name} · {FUNNEL.tofu.who}</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted }}>Lo marcó el sistema, porque así es este encargo.</Typography>
                {bofu?.ai && note && <Typography role="status" sx={{ fontSize: 14, mt: 0.5, overflowWrap: "anywhere" }}>{note.text}</Typography>}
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
                        <ButtonBase key={k} onClick={() => { const ask = own && k === "bofu" && !on; setSure(ask); if (!ask) onChange(k); }} aria-pressed={on}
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
            {sure && (
                <Box role="group" aria-label={SURE} sx={{ mt: 1, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${t.amber}` }}>
                    <Typography role="alert" sx={{ fontSize: 15, fontWeight: 600 }}>{SURE}</Typography>
                    <Typography sx={{ fontSize: 14 }}>{USUAL}</Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
                        <Button autoFocus variant="contained" disableElevation onClick={() => setSure(false)} sx={{ ...inkSx(t), ...tapSx }}>Elegir otra</Button>
                        <Button variant="outlined" onClick={() => { setSure(false); onChange("bofu"); }} sx={{ ...lineSx(t), ...tapSx, bgcolor: t.card, "&:hover": { borderColor: t.faint, bgcolor: t.card } }}>Sí, es BOFU</Button>
                    </Stack>
                </Box>
            )}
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

/** El líder, en lo suyo: dijo TOFU o MOFU y la IA lo ve BOFU. No lo frena: decide él. */
export const OwnBofu: React.FC<{ pieceId: number; ai: AiStage; tried: boolean; onSeek?: (at: number) => void; onAnswered: (answer: "yes" | "no" | "wrong", list: BofuWaiting[]) => void }> = ({ pieceId, ai, tried, onSeek, onAnswered }) => {
    const t = useTokens();
    const [again, setAgain] = useState(false);
    const [busy, setBusy] = useState(false);
    const say = async (answer: "yes" | "no" | "wrong") => {
        setBusy(true);
        try { const r = await api<Answered>(`/editor/pieces/${pieceId}/bofu`, "POST", { accept: answer === "yes", wrong: answer === "wrong" }); setAgain(false); onAnswered(answer, r.bofu); }
        catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };
    const said = again ? null : ai.answer;
    const plain = { ...lineSx(t), ...tapSx, bgcolor: t.card, "&:hover": { borderColor: t.faint, bgcolor: t.card } };
    return (
        <Box data-field="bofu" sx={{ mt: 1.5, p: "12px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${said === "wrong" || said === "yes" ? t.line : tried && !said ? t.red : t.amber}` }}>
            {said ? (
                <Typography sx={{ fontSize: 14 }}>{said === "no" ? "La vas a cambiar: sube el archivo cambiado." : said === "yes" ? "Dijiste que sí: queda como BOFU." : "Dijiste que la IA se equivocó: queda como la marcaste."} <TextAction onClick={() => setAgain(true)} sx={{ fontSize: 14 }}>Cambiar la respuesta</TextAction></Typography>
            ) : (
                <>
                    <Typography role="status" sx={{ fontSize: 15, fontWeight: 600 }}>La IA lo ve como BOFU. {SURE}</Typography>
                    <Typography sx={{ fontSize: 14 }}>{USUAL}</Typography>
                    <Box sx={{ mt: 0.5 }}><Seen ai={ai} lead="Lo que vio" onSeek={onSeek} /></Box>
                    <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
                        <Button variant="outlined" onClick={() => say("no")} disabled={busy} sx={plain}>Lo voy a cambiar</Button>
                        <Button variant="outlined" onClick={() => say("yes")} disabled={busy} sx={plain}>Sí, es BOFU</Button>
                        <Button onClick={() => say("wrong")} disabled={busy} sx={{ color: t.muted, ...tapSx }}>La IA se equivocó</Button>
                    </Stack>
                </>
            )}
        </Box>
    );
};

/** «Sí, lo acepto» o «No, que lo cambie», con su porqué. "ai": la vio la IA, y puede haberse equivocado. */
export const BofuButtons: React.FC<{ pieceId: number; ai?: boolean; onAnswered: (r: Answered) => void }> = ({ pieceId, ai, onAnswered }) => {
    const t = useTokens();
    const [no, setNo] = useState(false);
    const [reason, setReason] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const say = async (accept: boolean, wrong = false) => {
        if (!accept && !wrong && reason.trim().length < REASON_MIN) { setError(`Cuéntalo en ${REASON_MIN} letras o más: lo lee quien la hace.`); return; }
        setBusy(true);
        try { onAnswered(await api<Answered>(`/editor/pieces/${pieceId}/bofu`, "POST", { accept, wrong, reason: accept || wrong ? null : reason.trim() })); }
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
            {ai && <Button onClick={() => say(false, true)} disabled={busy} sx={{ color: t.muted, ...tapSx }}>La IA se equivocó</Button>}
        </Stack>
    );
};

/** Lo que dijo quien la hace y lo que vio la IA, si no es lo mismo. */
const Versus: React.FC<{ who?: string | null; said?: Funnel | null; ai?: AiStage | null; onSeek?: (at: number) => void }> = ({ who, said, ai, onSeek }) => (!ai ? null : (
    <Seen ai={ai} lead={`${said ? `${who ?? "Quien la hizo"} dijo ${FUNNEL[said].name}. ` : ""}La IA ve ${FUNNEL[ai.stage].name}`} onSeek={onSeek} />
));

/** Una BOFU que espera, con el video a mano. */
const Waiting: React.FC<{ x: BofuWaiting; onAnswered: (r: Answered) => void }> = ({ x, onAnswered }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const video = useRef<HTMLDivElement | null>(null);
    const differs = !!x.ai && (!!x.said || x.ai.stage !== "bofu");
    const seek = x.file?.url && x.file.type === "video" ? (at: number) => {
        setOpen(true);
        window.setTimeout(() => { const v = video.current?.querySelector("video"); if (v) { v.currentTime = at; void v.play().catch(() => undefined); } }, 60);
    } : undefined;
    return (
        <>
            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{x.code} {x.said ? "parece" : "es"} BOFU. ¿Lo aceptas?</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{[x.product, x.angle, x.batch, x.editor && `lo hace ${x.editor}`].filter(Boolean).join(" · ")}</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted }}>{FUNNEL.bofu.who}.</Typography>
            {differs && <Versus who={x.editor} said={x.said} ai={x.ai} onSeek={seek} />}
            {x.file?.url && (open || !differs || x.ai?.from === null) && <Box sx={{ mt: 0.5, fontSize: 14 }}><TextAction onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Ocultar" : x.file.type === "image" ? "Ver la imagen" : "Ver el video"}</TextAction></Box>}
            {open && x.file && <Box ref={video} sx={{ mt: 1 }}><FileView file={x.file} height={320} /></Box>}
            <BofuButtons pieceId={x.piece_id} ai={!!x.said} onAnswered={onAnswered} />
        </>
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
                    <Waiting x={x} onAnswered={onAnswered} />
                </Box>
            ))}
        </Box>
    );
};

/** Al revisar: para quién es y, si es BOFU, lo que falta decidir o lo que se dijo. "decide": le toca contestar a quien mira. */
export const FunnelCheck: React.FC<{ p: Delivery["pieces"][number]; decide: boolean; onAnswered: (r: Answered) => void; onSeek?: (at: number) => void }> = ({ p, decide, onAnswered, onSeek }) => {
    const t = useTokens();
    const [again, setAgain] = useState(false);
    if (!p.funnel) return null;
    const ai = !!p.bofu?.ai;
    const state = ai || p.funnel === "bofu" ? p.bofu?.state ?? null : null;
    const asking = decide && (state === "pending" || again);
    const said = state === "wrong" ? `La IA lo vio BOFU. ${p.bofu?.by ?? "El líder"} dijo que se equivocó.` : state === "accepted" ? `La aceptó ${p.bofu?.by ?? "el líder"}.` : state === "rejected" ? `No la aceptó ${p.bofu?.by ?? "el líder"}${p.bofu?.reason ? `: «${p.bofu.reason}»` : ""}. Se devuelve.` : state === "pending" && !decide ? "El líder todavía no dijo si la acepta." : null;
    return (
        <Box data-guide="revisar-etapa" data-funnel={asking ? "pending" : "done"} sx={{ mt: 1.25, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft, ...(state === "pending" || state === "rejected" ? { borderLeft: `3px solid ${t.amber}` } : {}) }}>
            <Typography sx={{ fontSize: 14, fontWeight: asking ? 600 : 500 }}>{asking ? `${p.code ?? "Esta pieza"} ${ai ? "parece" : "es"} BOFU. ¿Lo aceptas?` : FUNNEL[p.funnel].name}{!asking && <Box component="span" sx={{ fontWeight: 400, color: t.muted }}> · {FUNNEL[p.funnel].who}</Box>}</Typography>
            {asking && <Typography sx={{ fontSize: 13, color: t.muted }}>{FUNNEL.bofu.who}.</Typography>}
            {/* Lo que ve la IA, si no es lo que dijeron; ya contestada, no hace falta */}
            {p.ai_stage && (asking || !state || state === "pending" ? ai || p.ai_stage.stage !== p.funnel : false) && <Versus said={ai && p.funnel !== "bofu" ? p.funnel : null} ai={p.ai_stage} onSeek={onSeek} />}
            {said && !asking && <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{said}</Typography>}
            {asking ? <BofuButtons pieceId={p.piece_id} ai={ai} onAnswered={(r) => { setAgain(false); onAnswered(r); }} /> : decide && state && <TextAction onClick={() => setAgain(true)} sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Cambiar la respuesta</TextAction>}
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
