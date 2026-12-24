// src/components/meta-ads/pieceChecklist.tsx
// La checklist de cada pieza (PLAN-CALIDAD-DE-CREATIVOS, paso 4): el editor la llena antes de entregar, punto por punto, y lo que
// avisa le sale a quien revisa. Los puntos y sus textos los manda el servidor (PieceCatalog): aquí no se copian.
import React, { useId, useState } from "react";
import { Box, ButtonBase, Collapse, Stack, TextField, Typography } from "@mui/material";
import { CheckRounded, FlagOutlined } from "@mui/icons-material";
import { AlertGroupKey, CheckGroup, Decision, PieceAlert, PointAnswer, Points, REASON_MIN, pointDone } from "./editorShared";
import type { StoredFile } from "./fileUpload";
import { useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { Spans } from "./pieceWatch";

type PointInfo = CheckGroup["points"][number];

const Answer: React.FC<{ on: boolean; tone: "green" | "amber"; icon: React.ReactNode; onClick: () => void; children: React.ReactNode }> = ({ on, tone, icon, onClick, children }) => {
    const t = useTokens();
    return (
        <ButtonBase onClick={onClick} aria-pressed={on}
            sx={{ px: 1.5, minHeight: { xs: 44, sm: 36 }, borderRadius: "999px", fontSize: 14, gap: 0.5, border: `1px solid ${on ? t[tone] : t.line}`, fontWeight: on ? 600 : 400,
                bgcolor: on ? (tone === "green" ? t.greenSoft : t.soft) : "transparent", color: on && tone === "green" ? t.greenInk : t.ink,
                "& svg": { fontSize: 18, color: on ? t[tone] : t.muted }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
            {icon}{children}
        </ButtonBase>
    );
};

const PointRow: React.FC<{
    p: PointInfo; answer?: PointAnswer; onAnswer: (a: PointAnswer | null) => void; own: boolean; tried: boolean; photos: StoredFile[]; file: StoredFile | null;
    /** Tiene un aviso sin contestar: primero eso. "measured": se midió y está bien. */ blocked: boolean; measured: boolean;
}> = ({ p, answer, onAnswer, own, tried, photos, file, blocked, measured }) => {
    const t = useTokens();
    const id = useId();
    const [help, setHelp] = useState(false);
    const reason = answer?.reason ?? "";
    const short = reason.trim().length < REASON_MIN;
    return (
        <Box data-field={`point:${p.key}`} role="group" aria-labelledby={id} sx={{ py: 1.5, borderTop: `1px solid ${t.line}` }}>
            <Typography id={id} sx={{ fontSize: 15, lineHeight: 1.45, overflowWrap: "anywhere" }}>{p.label}</Typography>
            <Stack direction="row" columnGap={1.5} alignItems="center" flexWrap="wrap">
                {p.grave && <Typography sx={{ fontSize: 13, color: t.muted, display: "inline-flex", alignItems: "center", gap: 0.75 }}><Dot color={t.red} size={8} />Lo más importante</Typography>}
                <TextAction onClick={() => setHelp(!help)} aria-expanded={help} sx={{ fontSize: 13, color: t.muted, minHeight: 32 }}>¿Cómo se hace bien?</TextAction>
                {measured && answer?.state === "ok" && <Typography sx={{ fontSize: 13, color: t.green }}>Se midió y está bien</Typography>}
                {tried && !blocked && !pointDone(answer) && <Typography sx={{ fontSize: 13, color: t.red }}>{answer ? "Falta el porqué" : "Falta contestarlo"}</Typography>}
            </Stack>
            <Collapse in={help} unmountOnExit><Typography sx={{ fontSize: 14, lineHeight: 1.5, color: t.muted, mb: 1 }}>{p.help}</Typography></Collapse>
            {p.key === "producto" && (photos.length > 0 ? (
                <Stack direction="row" spacing={0.75} sx={{ mb: 1, overflowX: "auto" }}>
                    {photos.filter((f) => f.url).slice(0, 6).map((f) => (
                        <Box key={f.id} component="a" href={f.url ?? undefined} target="_blank" rel="noopener noreferrer" aria-label={`Ver en grande la foto ${f.name}`}
                            sx={{ flex: "none", borderRadius: "8px", "&:focus-visible": { outline: `2px solid ${t.ink}` } }}>
                            <Box component="img" src={f.url ?? undefined} alt="" loading="lazy" sx={{ display: "block", width: 84, height: 84, objectFit: "cover", borderRadius: "8px", border: `1px solid ${t.line}` }} />
                        </Box>
                    ))}
                </Stack>
            ) : <Typography sx={{ fontSize: 13, color: t.muted, mb: 1 }}>Este producto todavía no tiene fotos en su ficha.</Typography>)}
            {p.key === "legible" && file?.url && file.type === "image" && (
                <Box component="img" src={file.url} alt="Tu imagen, en el tamaño de un celular" sx={{ display: "block", width: "100%", maxWidth: 320, borderRadius: "8px", border: `1px solid ${t.line}`, mb: 1 }} />
            )}
            {blocked ? <Typography sx={{ fontSize: 14, color: t.muted, display: "flex", alignItems: "center", gap: 0.75 }}><Dot color={t.amber} size={8} />Tiene un aviso arriba. Contéstalo primero.</Typography> : <Stack direction="row" gap={1} flexWrap="wrap">
                <Answer on={answer?.state === "ok"} tone="green" icon={<CheckRounded />} onClick={() => onAnswer(answer?.state === "ok" ? null : { state: "ok" })}>Cumple</Answer>
                <Answer on={answer?.state === "note"} tone="amber" icon={<FlagOutlined />} onClick={() => onAnswer(answer?.state === "note" ? null : { state: "note", reason: "" })}>
                    {own ? "Avisarle al dueño" : "Avisarle a mi líder"}
                </Answer>
            </Stack>}
            {!blocked && answer?.state === "note" && (
                <TextField autoFocus={reason === ""} label="¿Por qué?" value={reason} onChange={(e) => onAnswer({ state: "note", reason: e.target.value })} fullWidth multiline sx={{ mt: 1.5 }}
                    error={tried && short} helperText={short ? `Cuéntalo en una línea (${REASON_MIN} letras o más).` : "Puedes entregar igual."} inputProps={{ maxLength: 300 }} />
            )}
        </Box>
    );
};

/** La lista de una pieza. Cada punto se contesta por separado: no hay «marcar todo». */
export const PieceChecklist: React.FC<{
    groups: CheckGroup[]; points: Points; onAnswer: (key: string, a: PointAnswer | null) => void; own: boolean; tried: boolean; photos: StoredFile[]; file: StoredFile | null; short?: boolean; blocked?: string[]; measured?: string[];
}> = ({ groups, points, onAnswer, own, tried, photos, file, short, blocked = [], measured = [] }) => {
    const t = useTokens();
    const all = groups.flatMap((g) => g.points);
    const done = all.filter((p) => pointDone(points[p.key]) && !blocked.includes(p.key)).length;
    return (
        <Box component="section" aria-label="La lista de esta pieza" sx={{ mt: 2.5 }}>
            <Box data-guide="entregar-checklist">
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                    <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Revísala antes de entregar</Typography>
                    <Typography role="status" sx={{ fontSize: 13, color: done === all.length ? t.green : t.muted, whiteSpace: "nowrap" }}>{done} de {all.length}</Typography>
                </Stack>
                <Typography sx={{ fontSize: 13, color: short ? t.green : t.muted }}>{short ? "Tu lista es más corta: llevas muchas piezas limpias seguidas." : "Toca cada punto cuando lo hayas revisado."}</Typography>
            </Box>
            {groups.map((g, i) => (
                <Box key={g.title ?? i} sx={{ mt: 2 }}>
                    {g.title && <Typography component="h4" sx={{ fontSize: 13, fontWeight: 600, color: t.muted, mb: 0.75 }}>{g.title}</Typography>}
                    {g.points.map((p) => <PointRow key={p.key} p={p} answer={points[p.key]} onAnswer={(a) => onAnswer(p.key, a)} own={own} tried={tried} photos={photos} file={file} blocked={blocked.includes(p.key)} measured={measured.includes(p.key)} />)}
                </Box>
            ))}
        </Box>
    );
};

const GROUP_NAMES: Record<AlertGroupKey, string> = { edicion: "Edición", objetivo: "Referencia y objetivo" };
const DECISIONS: [Decision, string][] = [["ai_wrong", "El aviso se equivocó"], ["keep", "Se queda así"], ["fix", "Que lo corrija"]];

/**
 * Para quien revisa: los puntos que quien la hizo dijo que no pudo cumplir y por qué. "onDecide": qué se hace con cada uno (sin
 * esto, solo se lee: el dueño ve además qué pasó con él). Lo grave va arriba de todo; lo demás, abajo y sin obligación.
 */
export const EditorAlerts: React.FC<{
    alerts?: PieceAlert[] | null; title?: string; guide?: string; decided?: Record<number, Decision>; onDecide?: (a: PieceAlert, d: Decision) => void;
    /** Lleva el video a ese segundo. */ onSeek?: (at: number) => void;
}> = ({ alerts, title: given, guide = "revisar-avisos", decided = {}, onDecide, onSeek }) => {
    const t = useTokens();
    if (!alerts?.length) return null;
    // Lo que avisó una persona, primero; lo que salió solo, en sus dos grupos
    const order = (a: PieceAlert) => (a.group === "edicion" ? 1 : a.group === "objetivo" ? 2 : 0);
    const sorted = [...alerts].sort((a, b) => order(a) - order(b));
    const title = given ?? (alerts.some((a) => a.code) ? "Pasó sin corregirse" : "Lo que el editor avisó");
    return (
        <Box component="section" aria-label={title} data-guide={guide}
            sx={{ mb: 1.5, p: "10px 14px", borderRadius: "10px", bgcolor: t.soft, borderLeft: `3px solid ${alerts.some((a) => a.grave) ? t.red : t.amber}` }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>{title}</Typography>
            {sorted.map((a, i) => {
                const now = decided[a.id] ?? a.verdict;
                const name = a.group && a.group !== sorted[i - 1]?.group ? GROUP_NAMES[a.group] : null;
                return (
                    <Box key={a.id} role="group" aria-label={a.text ?? a.label} sx={{ mt: 0.75 }}>
                        {name && <Typography component="h4" sx={{ fontSize: 13, color: t.muted, mt: i ? 1.5 : 0 }}>{name}</Typography>}
                        <Typography component="div" sx={{ fontSize: 15, fontWeight: 600, display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            {a.text ?? a.label}
                            {a.grave && <Box component="span" sx={{ fontSize: 13, fontWeight: 400, display: "inline-flex", alignItems: "center", gap: 0.75 }}><Dot color={t.red} size={8} />Lo más grave</Box>}
                        </Typography>
                        {a.unchecked && <Typography sx={{ fontSize: 14 }}>El archivo de antes tenía esto. En el nuevo no se pudo comprobar.</Typography>}
                        {a.evidence && <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>Lo que vio la IA: {a.evidence}</Typography>}
                        <Spans spans={a.spans} onSeek={onSeek} />
                        {a.reason && <Typography sx={{ fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere" }}>{a.code ? <>Lo dejó así{a.cause ? `. ${a.cause}` : ""}: «{a.reason}»</> : a.reason}</Typography>}
                        {a.code && !a.reason && a.late && <Typography sx={{ fontSize: 13, color: t.muted }}>Llegó después de que entregara: no lo vio.</Typography>}
                        {!onDecide && a.happened && <Typography sx={{ fontSize: 13, color: t.muted }}>{a.happened}</Typography>}
                        {onDecide && (
                            <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 0.75, mb: 0.5 }}>
                                {DECISIONS.filter(([k]) => k !== "ai_wrong" || a.origin !== "self").map(([k, label]) => (
                                    <ButtonBase key={k} aria-pressed={now === k} onClick={() => onDecide(a, k)}
                                        sx={{ px: 1.5, minHeight: { xs: 44, sm: 36 }, borderRadius: "999px", fontSize: 14, gap: 0.5, border: `1px solid ${now === k ? t.ink : t.line}`, bgcolor: now === k ? t.ink : t.card,
                                            color: now === k ? t.onInk : t.ink, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                        {now === k && <CheckRounded sx={{ fontSize: 16 }} />}{label}
                                    </ButtonBase>
                                ))}
                            </Stack>
                        )}
                    </Box>
                );
            })}
        </Box>
    );
};
