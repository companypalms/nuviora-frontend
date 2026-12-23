// src/components/owner-panel/EditorQuality.tsx
// «¿Está funcionando?» (PLAN-CALIDAD-DE-CREATIVOS, paso 22): en Panel del dueño › Equipo › Editores de video. Cómo salen los creativos
// ahora, comparado con antes de la lista; quién repite la misma falla; lo que se le pasó al líder, y cuánto aciertan y cuestan los avisos.
import React, { FC, useEffect, useState } from "react";
import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import { Panel } from "../ui/surface/Panel";
import { api } from "../meta-ads/metaAds";
import { Dot } from "../ui/designParts";
import { plural, useTokens } from "../ui/design";
import { BoxTitle } from "./parts";
import { Filters } from "./ownerPanel";

type Rate = { ok: number; total: number; pct: number | null };
type Goal = { key: "sample" | "first" | "bank"; label: string; goal: number; better: "higher" | "lower" };
type Data = {
    since: string | null; goals: Goal[];
    windows: { label: string; from: string; to: string; started: boolean; done: boolean; values: Record<Goal["key"], Rate> | null }[];
    alerts: { all: Rate; ai: Rate; month: { usd: number; max: number; files: number } };
    repeats: { name: string; leader: boolean; point: string; times: number; alerts: number; talked: boolean; at: string }[];
    missed: { code: string; points: string[] }[];
};
const day = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;

export const EditorQuality: FC<{ filters: Filters }> = ({ filters }) => {
    const t = useTokens();
    const [data, setData] = useState<Data | null>(null);
    const [error, setError] = useState(false);
    const { preset, from, to } = filters;
    useEffect(() => {
        let on = true;
        const dates = preset === "custom" ? `&from=${from}&to=${to}` : "";
        api<Data>(`/meta/piece-results?preset=${preset}${dates}`).then((d) => { if (on) { setData(d); setError(false); } }).catch(() => { if (on) setError(true); });
        return () => { on = false; };
    }, [preset, from, to]);
    if (error) return <Panel><Typography variant="body2" color="text.secondary">No se pudo cargar si está funcionando. Recarga la página.</Typography></Panel>;
    if (!data) return null;
    const list = (title: string, empty: string, items: React.ReactNode[]) => (
        <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={700}>{title}</Typography>
            {items.length === 0 ? <Typography variant="body2" color="text.secondary">{empty}</Typography> : <Stack component="ul" spacing={0.5} sx={{ m: 0, mt: 0.5, p: 0, listStyle: "none" }}>{items}</Stack>}
        </Box>
    );
    const line = (key: string, text: React.ReactNode) => <Typography key={key} component="li" variant="body2" sx={{ overflowWrap: "anywhere" }}>{text}</Typography>;

    const goalText = (g: Goal) => (g.better === "higher" ? `${g.goal} % o más` : `${g.goal} % o menos`);
    const value = (g: Goal, w: Data["windows"][number], i: number) => {
        const v = w.values?.[g.key];
        if (!w.started) return <Typography variant="caption" color="text.secondary">Desde el {day(w.from)}</Typography>;
        if (v?.pct == null) return <Typography variant="caption" color="text.secondary">{i === 0 && g.key === "sample" ? "No había" : "Sin datos"}</Typography>;
        const good = g.better === "higher" ? v.pct >= g.goal : v.pct <= g.goal;
        return (
            <>
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, fontWeight: 700 }}>{i > 0 && <Dot color={good ? t.green : t.amber} size={8} />}{v.pct} %</Box>
                <Typography component="div" variant="caption" color="text.secondary">{v.ok} de {v.total}{i > 0 && !w.done ? " · en curso" : ""}</Typography>
            </>
        );
    };

    return (
        <Panel sx={{ minWidth: 0 }}>
            <BoxTitle title="¿Está funcionando?" subtitle={data.since ? `Cómo salen los creativos desde el ${day(data.since)}, comparado con las 4 semanas de antes. La primera fila es la que manda: son las que miras tú, elegidas al azar.` : "Se empieza a comparar cuando se publique."} />
            {/* En el teléfono la tabla escondía lo de ahora: va una lista por meta */}
            <Stack spacing={2} sx={{ display: { xs: "flex", sm: "none" } }}>
                {data.windows.length > 0 && data.goals.map((g) => (
                    <Box key={g.key}>
                        <Typography variant="body2" fontWeight={700}>{g.label}</Typography>
                        <Typography variant="caption" color="text.secondary">Meta: {goalText(g)}</Typography>
                        {data.windows.map((w, i) => (
                            <Stack key={w.label} direction="row" justifyContent="space-between" alignItems="center" gap={2} sx={{ py: 0.75, borderTop: `1px solid ${t.line}`, mt: i === 0 ? 0.75 : 0 }}>
                                <Box><Typography variant="body2">{w.label}</Typography><Typography variant="caption" color="text.secondary">{day(w.from)} al {day(w.to)}</Typography></Box>
                                <Box sx={{ textAlign: "right" }}>{value(g, w, i)}</Box>
                            </Stack>
                        ))}
                    </Box>
                ))}
            </Stack>
            {data.windows.length > 0 && (
                <Box sx={{ overflowX: "auto", display: { xs: "none", sm: "block" } }}>
                    <Table size="small" sx={{ minWidth: 560 }}>
                        <TableHead><TableRow><TableCell />{data.windows.map((w) => <TableCell key={w.label} align="right" sx={{ verticalAlign: "bottom" }}>{w.label}<Typography component="div" variant="caption" color="text.secondary">{day(w.from)} al {day(w.to)}</Typography></TableCell>)}<TableCell align="right">Meta</TableCell></TableRow></TableHead>
                        <TableBody>
                            {data.goals.map((g) => (
                                <TableRow key={g.key}>
                                    <TableCell component="th" scope="row">{g.label}</TableCell>
                                    {data.windows.map((w, i) => {
                                        return <TableCell key={w.label} align="right">{value(g, w, i)}</TableCell>;
                                    })}
                                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{goalText(g)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Box>
            )}
            <Stack direction={{ xs: "column", md: "row" }} gap={2.5} sx={{ mt: 2 }}>
                {list("Quién repite la misma falla", "Nadie, en los últimos 60 días.", data.repeats.map((r) => line(`${r.name}-${r.point}`,
                    <><b>{r.name}</b>{r.leader ? " (líder)" : ""}: {r.times} veces «{r.point}»{r.alerts > 1 ? `, y ya le había pasado ${r.alerts === 2 ? "antes" : `${r.alerts - 1} veces antes`}` : ""}{r.leader ? "" : r.talked ? " · el líder ya habló" : " · el líder todavía no habló"}</>)))}
                {list("Se le pasó al líder en este período", "Nada de lo que aprobó tuviste que devolverlo.", data.missed.slice(0, 8).map((m, i) => line(`${m.code}-${i}`, <><b>{m.code}</b>: {m.points.join(", ").toLowerCase()}</>)))}
                {list("Los avisos que salen solos", "", [
                    line("hits", data.alerts.all.pct === null ? "Todavía nadie dijo si acertaron." : `Acertaron ${data.alerts.all.ok} de ${data.alerts.all.total} (${data.alerts.all.pct} %). La meta es 70 %.`),
                    ...(data.alerts.ai.pct === null ? [] : [line("ai", `Los de la IA: ${data.alerts.ai.ok} de ${data.alerts.ai.total} (${data.alerts.ai.pct} %).`)]),
                    line("usd", `La IA gastó este mes $${data.alerts.month.usd.toFixed(2).replace(".", ",")} de $${data.alerts.month.max}, en ${plural(data.alerts.month.files, "archivo", "archivos")}.`),
                ])}
            </Stack>
        </Panel>
    );
};
