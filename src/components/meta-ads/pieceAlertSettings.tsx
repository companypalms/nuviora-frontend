// src/components/meta-ads/pieceAlertSettings.tsx
// Los avisos que salen solos de cada creativo, para el dueño (PLAN-CALIDAD-DE-CREATIVOS, pasos 17 a 20): encender cada parte, ver cuánto
// acierta cada aviso y decidir cuáles le salen al editor. Nada se enciende ni se apaga solo.
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Box, ButtonBase, Collapse, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import { api } from "./metaAds";
import { plural, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";

type Show = "off" | "leader" | "all";
type By = "measured" | "ai" | "purpose" | "compare";
type Row = { code: string; name: string; by: By; level: "grave" | "amber"; show: Show; red: boolean; hits: number; wrong: number; pct: number | null; heard: boolean; advice: "off" | "red" | null };
type Data = { alerts: Row[]; judged: Record<By, number>; trial: number; cases: number; installed: boolean; voice: boolean; ai_problem: string | null; ai_month: { usd: number; max: number; files: number }; files: Record<string, number>; stage?: { hits: number; wrong: number }; purpose?: { hits: number; wrong: number; trial: number } | null };

const SHOW: [Show, string][] = [["off", "Apagado"], ["leader", "En prueba"], ["all", "Al editor"]];

export const PieceAlertSettings: React.FC<{ values: Record<string, unknown>; onSave: (k: string, v: boolean) => Promise<boolean> }> = ({ values, onSave }) => {
    const t = useTokens();
    const [data, setData] = useState<Data | null>(null);
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const load = useCallback(() => { api<Data>("/meta/piece-alerts").then((d) => { setData(d); setFailed(false); }).catch(() => setFailed(true)); }, []);
    useEffect(() => { load(); }, [load]);
    if (!data && failed) return <Typography role="alert" sx={{ fontSize: 14, color: t.red, mt: 1 }}>No se pudieron cargar los avisos. <TextAction onClick={() => { setFailed(false); load(); }} sx={{ fontSize: 14 }}>Prueba otra vez</TextAction></Typography>;
    if (!data) return <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>Cargando…</Typography>;
    const on = { measure: !!values.piece_measure, ai: !!values.piece_ai, editor: !!values.piece_ai_editor };
    const set = async (code: string, body: Partial<Pick<Row, "show" | "red">>) => {
        setBusy(code);
        try { setData(await api<Data>(`/meta/piece-alerts/${code}`, "PUT", body)); toast.success("Guardado"); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
    };
    const toggle = (k: string, v: boolean, problem: string | null, label: string, help: string) => (
        <Box>
            <FormControlLabel control={<Switch checked={v} disabled={!v && !!problem} onChange={(e) => onSave(k, e.target.checked)} />} label={`${label}: ${v ? "encendido" : "apagado"}`} />
            <Typography sx={{ fontSize: 13, color: t.muted, pl: { sm: 6 } }}>{!v && problem ? problem : help}</Typography>
        </Box>
    );
    const left = (by: By) => Math.max(0, data.trial - data.judged[by]);
    const list = (by: By, title: string) => (
        <Box component="section" aria-label={title} sx={{ mt: 2 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{title}</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted }}>
                {left(by) > 0 ? `Para mostrárselos al editor ${left(by) === 1 ? "falta 1 video" : `faltan ${left(by)} videos`} por juzgar. Al revisar, el líder y tú tocan «Acertó» o «Se equivocó».` : "Ya hay videos juzgados de sobra: puedes mostrarle al editor los que acierten."}
            </Typography>
            {data.alerts.filter((a) => a.by === by && !a.heard).map((a) => {
                const n = a.hits + a.wrong;
                return (
                    <Stack key={a.code} direction={{ xs: "column", sm: "row" }} columnGap={2} rowGap={0.75} alignItems={{ sm: "center" }} sx={{ py: 1.25, borderTop: `1px solid ${t.line}`, mt: 0.5 }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 0.75 }}><Dot color={a.level === "grave" || a.red ? t.red : t.amber} size={8} />{a.name}</Typography>
                            <Typography sx={{ fontSize: 13, color: t.muted }}>
                                {n === 0 ? "Todavía sin juzgar" : `Acertó ${a.hits} de ${n} (${a.pct} %)`}
                                {a.advice === "off" && " · Se equivoca mucho: conviene apagarlo"}{a.advice === "red" && " · Acierta casi siempre: ya puede ir en rojo"}
                            </Typography>
                        </Box>
                        {(a.advice === "red" || a.red) && <FormControlLabel control={<Switch size="small" checked={a.red} disabled={busy === a.code} onChange={(e) => set(a.code, { red: e.target.checked })} />} label="En rojo" sx={{ "& .MuiFormControlLabel-label": { fontSize: 14 } }} />}
                        <Stack direction="row" role="group" aria-label={`Qué hace: ${a.name}`} sx={{ border: `1px solid ${t.line}`, borderRadius: "10px", overflow: "hidden", alignSelf: { xs: "stretch", sm: "center" } }}>
                            {SHOW.map(([k, label]) => (
                                <ButtonBase key={k} aria-pressed={a.show === k} disabled={busy === a.code} onClick={() => a.show !== k && set(a.code, { show: k })}
                                    sx={{ flex: { xs: 1, sm: "none" }, px: 1.5, minHeight: { xs: 44, sm: 36 }, fontSize: 13, bgcolor: a.show === k ? t.ink : "transparent", color: a.show === k ? t.onInk : t.ink, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: -2 } }}>{label}</ButtonBase>
                            ))}
                        </Stack>
                    </Stack>
                );
            })}
        </Box>
    );
    const files = data.files;
    const stageSeen = (data.stage?.hits ?? 0) + (data.stage?.wrong ?? 0);
    const purposeSeen = (data.purpose?.hits ?? 0) + (data.purpose?.wrong ?? 0);
    return (
        <Box sx={{ mt: 1 }}>
            <Stack spacing={0.75}>
                {toggle("piece_measure", on.measure, data.installed ? null : "Todavía no se puede encender: faltan los programas que miden los videos en el servidor.", "Medir cada video",
                    `Las tomas, los espacios sin voz, la música y si cambió lo que tenía que cambiar.${data.installed && !data.voice ? " Falta el programa que reconoce la voz: un espacio con música de fondo no se nota." : ""}`)}
                {toggle("piece_ai", on.ai, data.ai_problem, "Que la IA mire cada creativo", `Este mes: $${data.ai_month.usd.toFixed(2).replace(".", ",")} de $${data.ai_month.max} en ${plural(data.ai_month.files, "archivo", "archivos")}.`)}
                {toggle("piece_ai_editor", on.editor, data.ai_problem ?? (on.ai ? null : "Primero enciende la de arriba."), "Que lo de la IA le llegue al editor", "Solo los avisos que pongas abajo en «Al editor». Lee un texto fijo, nunca lo que escribió la IA.")}
                {data.stage && toggle("piece_ai_stage", !!values.piece_ai_stage, data.ai_problem ?? (on.ai ? null : "Primero enciende «Que la IA mire cada creativo»."), "Que la IA diga si es TOFU, MOFU o BOFU",
                    `Si dijeron TOFU o MOFU y ella ve BOFU, le pregunta al líder.${stageSeen > 0 ? ` Con las BOFU que vio, acertó ${data.stage.hits} de ${stageSeen}.` : ""}`)}
                {data.purpose && toggle("piece_ai_purpose", !!values.piece_ai_purpose, data.ai_problem ?? (on.ai ? null : "Primero enciende «Que la IA mire cada creativo»."), "Que la IA diga si cumple lo que se pidió",
                    `Compara cada creativo con su referencia o su original. Está en prueba hasta juzgar ${data.purpose.trial}: solo lo ven el líder y tú, y no frena nada.${purposeSeen > 0 ? ` Acertó ${data.purpose.hits} de ${purposeSeen}.` : ""}`)}
            </Stack>
            {Object.keys(files).length > 0 && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>En 30 días: {plural(files.done ?? 0, "video medido", "videos medidos")}{files.failed ? ` · ${files.failed} no se pudieron` : ""}{files.skipped ? ` · ${files.skipped} muy largos` : ""}{files.pending ? ` · ${files.pending} en espera` : ""}.</Typography>}
            <Box sx={{ mt: 1, fontSize: 14 }}><TextAction onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Ocultar los avisos" : "Ver cada aviso y cuánto acierta"}</TextAction></Box>
            <Collapse in={open} unmountOnExit>{data.purpose && list("purpose", "Si cumple lo que se pidió")}{data.purpose && list("compare", "Los que salen al comparar con la referencia o el original")}{list("measured", "Los que mide la computadora")}{list("ai", "Los que mira la IA")}</Collapse>
        </Box>
    );
};
