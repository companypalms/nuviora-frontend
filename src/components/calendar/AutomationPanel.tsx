// src/components/calendar/AutomationPanel.tsx
// «Qué automatizar», debajo de las horas de «Tu día» (dueño, 24/12/2026: «que la IA me dé recomendaciones de cosas que puedo
// automatizar… ya sea tanto con la IA, como con un sistema o como contratando a una persona… hacer del negocio una máquina más
// automática que dependa menos de mí»). El dibujo aprobado: guias/trabajo/maquetas/que-automatizar.html.
// Una lista corta, primero lo que más tiempo le devuelve; una abierta a la vez, con las tres maneras a la vista. Al lado, cuánto
// depende de él. Solo propone: «Me interesa» queda anotado y nada se enciende. Todo se deshace.
import React, { FC, useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { appear, cardSx, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { Answer, AutomationData, Rec, WAY_LABEL, Way, addIdea, adviseIdea, answerAutomation, fetchAutomation, hoursText, removeIdea } from "./automation";

const BEST: Record<Way, string> = { ia: "la IA", sistema: "un sistema", persona: "una persona" };
const PAIR = { display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "128px minmax(0, 1fr)" }, columnGap: 1.75 } as const;
const small = { fontSize: 13, lineHeight: 1.45 } as const;
const text = { fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere" } as const;

const RecCard: FC<{ rec: Rec; open: boolean; busy: boolean; onToggle: () => void; onAnswer: (a: Answer) => void; onRemove: () => void }> = ({ rec, open, busy, onToggle, onAnswer, onRemove }) => {
    const t = useTokens();
    const ways = (["ia", "sistema", "persona"] as Way[]).sort((a, b) => Number(b === rec.best) - Number(a === rec.best));
    const hours = rec.back ?? rec.total;
    const panel = `auto-${rec.id.replace(/\W/g, "-")}`;
    return (
        <Box sx={{ ...cardSx(t), mb: 1, borderColor: open ? t.ink : t.line }}>
            <ButtonBase id={`${panel}-b`} onClick={onToggle} aria-expanded={open} aria-controls={open ? panel : undefined}
                sx={{ display: "flex", width: "100%", gap: 1.75, textAlign: "left", p: "10px 16px", minHeight: 60, borderRadius: "10px", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography component="span" sx={{ display: "block", fontSize: 15, fontWeight: 600, lineHeight: 1.35, overflowWrap: "anywhere" }}>{rec.title}</Typography>
                    <Typography component="span" sx={{ ...small, color: t.muted }}>
                        {rec.best ? `Conviene: ${BEST[rec.best]}` : "Por resolver"}{rec.source === "idea" ? " · la pediste tú" : ""}
                    </Typography>
                </Box>
                {hours !== null && (
                    <Box sx={{ textAlign: "right", flex: "none" }}>
                        <Typography component="span" sx={{ display: "block", fontSize: 15, fontWeight: 600, lineHeight: 1.35 }}>{hoursText(hours)}</Typography>
                        <Typography component="span" sx={{ ...small, color: t.muted }}>{rec.back !== null ? "te devuelve al mes" : "te quita al mes"}</Typography>
                    </Box>
                )}
            </ButtonBase>
            {open && (
                <Box id={panel} role="region" aria-labelledby={`${panel}-b`} sx={{ px: 2, pb: 2, ...appear }}>
                    {rec.id === "cat:tasa" && (
                        <Typography sx={{ ...text, borderLeft: `3px solid ${t.amber}`, pl: 1.5, mb: 1.5, maxWidth: "75ch" }}>La tasa no se cambia sola. Aquí queda anotada hasta que tú decidas cómo.</Typography>
                    )}
                    <Typography sx={{ ...text, maxWidth: "75ch" }}>
                        {rec.times !== null && rec.total !== null && `Hoy: ${plural(rec.times, "vez", "veces")} al mes, unos ${rec.minutes} minutos cada una (${hoursText(rec.total)}${rec.clock ? ", medido con tu reloj" : ", estimado"}). `}{rec.why}
                    </Typography>
                    <Box sx={{ borderTop: `1px solid ${t.line}`, my: 1.75 }}>
                        {ways.map((w) => (
                            <Box key={w} sx={{ ...PAIR, py: 1.25, borderBottom: `1px solid ${t.line}` }}>
                                <Box>
                                    <Typography sx={{ ...text, fontWeight: w === rec.best ? 600 : 500, color: rec.best && w !== rec.best ? t.muted : t.ink }}>{WAY_LABEL[w]}</Typography>
                                    {w === rec.best && <Typography sx={{ fontSize: 12, fontWeight: 600, color: t.green }}>Lo que conviene</Typography>}
                                </Box>
                                <Typography sx={{ ...text, color: rec.best && w !== rec.best ? t.muted : t.ink }}>{rec[w]}</Typography>
                            </Box>
                        ))}
                    </Box>
                    <Box component="dl" sx={{ m: 0, mb: 2 }}>
                        {([["Qué falta primero", rec.first], ["Qué cuidar", rec.care], ["Qué te queda a ti", rec.you]] as const).map(([label, value]) => (
                            <Box key={label} sx={{ ...PAIR, mb: 1 }}>
                                <Typography component="dt" sx={{ ...text, color: t.muted }}>{label}</Typography>
                                <Typography component="dd" sx={{ ...text, m: 0 }}>{value}</Typography>
                            </Box>
                        ))}
                    </Box>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, "& > :first-of-type": { flexBasis: { xs: "100%", sm: "auto" } }, "& .MuiButton-root": { flexGrow: { xs: 1, sm: 0 } } }}>
                        <Button variant="contained" disableElevation disabled={busy} sx={{ ...inkSx(t), ...tapSx }} onClick={() => onAnswer("yes")}>{rec.best ? "Me interesa" : "Ayúdame a elegir"}</Button>
                        <Button variant="outlined" disabled={busy} sx={{ ...lineSx(t), ...tapSx }} onClick={() => onAnswer("later")}>Todavía no</Button>
                        {rec.source === "idea"
                            ? <Button variant="outlined" disabled={busy} sx={{ ...lineSx(t), ...tapSx }} onClick={onRemove}>Quitar</Button>
                            : <Button variant="outlined" disabled={busy} sx={{ ...lineSx(t), ...tapSx }} onClick={() => onAnswer("mine")}>Esta la hago yo</Button>}
                    </Box>
                </Box>
            )}
        </Box>
    );
};

export const AutomationPanel: FC = () => {
    const t = useTokens();
    const [data, setData] = useState<AutomationData | null>(null);
    const [error, setError] = useState(false);
    const [open, setOpen] = useState<string | null | undefined>(undefined); // undefined: la primera
    const [busy, setBusy] = useState(false);
    const [thinking, setThinking] = useState<string | null>(null);
    const [draft, setDraft] = useState("");
    const [problem, setProblem] = useState<string | null>(null);
    const alive = useRef(true);
    const title = useRef<HTMLHeadingElement>(null);

    const load = useCallback(async () => {
        try { const d = await fetchAutomation(); if (alive.current) { setData(d); setError(false); } } catch { if (alive.current) setError(true); }
    }, []);
    useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, [load]);

    const answer = async (id: string, a: Answer) => {
        setBusy(true);
        try {
            const r = await answerAutomation(id, a);
            const toastId = `automatizar-${id}`;
            const back = async () => { toast.dismiss(toastId); await answer(id, null); };
            if (a === null) toast.success(r.message, { autoClose: 1500 });
            else toast.success(<span>{r.message}<br /><TextAction onClick={back} sx={{ color: "inherit", fontWeight: 600, minHeight: 32 }}>Deshacer</TextAction></span>, { toastId, autoClose: 8000, closeOnClick: false });
            setOpen(a === null ? id : undefined);
            await load();
            // El botón que tocó ya no está: el foco sigue en la sección, no se va al principio de la página
            title.current?.focus({ preventScroll: true });
        } catch (e) { toast.error((e as Error).message); } finally { if (alive.current) setBusy(false); }
    };
    const advise = async (id: string) => {
        setThinking(id);
        try {
            const r = await adviseIdea(id);
            if (r.ok) toast.success(r.message, { autoClose: 2500 }); else toast.info(r.message, { autoClose: 6000 });
            if (r.ok && alive.current) setOpen(id);
        } catch (e) { toast.error((e as Error).message); } finally { if (alive.current) { setThinking(null); await load(); } }
    };
    const add = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy || thinking) return;
        if (draft.trim() === "") { setProblem("Escribe qué quieres dejar de hacer."); return; }
        setBusy(true);
        let id: string | null = null;
        try { id = (await addIdea(draft)).id; setDraft(""); await load(); } catch (err) { setProblem((err as Error).message); } finally { if (alive.current) setBusy(false); }
        if (id) await advise(id);
    };
    const remove = async (id: string) => {
        setBusy(true);
        try { toast.success((await removeIdea(id)).message, { autoClose: 1500 }); await load(); title.current?.focus({ preventScroll: true }); }
        catch (e) { toast.error((e as Error).message); } finally { if (alive.current) setBusy(false); }
    };

    const head = <Typography ref={title} tabIndex={-1} component="h2" sx={{ fontSize: 18, fontWeight: 600, outline: "none" }}>Qué automatizar</Typography>;
    if (!data) {
        return (
            <Box component="section" sx={{ mt: 4 }}>
                {head}
                {error
                    ? <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>No se pudo cargar. <TextAction onClick={() => void load()}>Intentar otra vez</TextAction></Typography>
                    : <Skeleton variant="rounded" height={180} sx={{ mt: 1.5, borderRadius: "10px" }} />}
            </Box>
        );
    }
    const { recs, chosen, waiting, time, mine } = data;
    const opened = open === undefined ? recs[0]?.id ?? null : open;
    const side = { ...cardSx(t), p: 2 } as const;
    const line = { display: "flex", justifyContent: "space-between", gap: 1.25, py: 0.875, borderTop: `1px solid ${t.line}` } as const;

    return (
        <Box component="section" aria-label="Qué automatizar" sx={{ mt: 4 }}>
            {head}
            <Typography sx={{ fontSize: 13, color: t.muted }}>{recs.length > 1 ? "Primero lo que más tiempo te devuelve. " : ""}Sale de lo que haces de verdad. Nada se enciende solo.</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 300px" }, gap: { xs: 2, md: 3 }, alignItems: "start", mt: 2 }}>
                <Box sx={{ minWidth: 0, order: { xs: 2, md: 1 } }}>
                    {!data.ready && (
                        <Box sx={{ ...cardSx(t), p: 2.25, mb: 1 }}>
                            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Todavía estoy contando tu tiempo</Typography>
                            <Typography sx={{ ...text, color: t.muted, mt: 0.5, maxWidth: "62ch" }}>
                                {data.days > 0 ? `${data.days === 1 ? "Va 1 día" : `Van ${data.days} días`} de ${data.needed_days}. ` : ""}Con 2 semanas ya puedo decirte qué te quita más tiempo, sin inventar números. Usa «Empezar» en tus tareas y saldrá más exacto.
                            </Typography>
                        </Box>
                    )}
                    {recs.map((r) => (
                        <RecCard key={r.id} rec={r} open={opened === r.id} busy={busy} onToggle={() => setOpen(opened === r.id ? null : r.id)} onAnswer={(a) => void answer(r.id, a)} onRemove={() => void remove(r.id)} />
                    ))}
                    {data.more > 0 && <Typography sx={{ ...small, color: t.muted }}>{data.more === 1 ? "Hay 1 más" : `Hay ${data.more} más`}: {data.more === 1 ? "sale" : "salen"} cuando contestes estas.</Typography>}
                    {data.ready && recs.length === 0 && (
                        <Box sx={{ ...cardSx(t), p: 2.25 }}>
                            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Nada nuevo por proponerte</Typography>
                            <Typography sx={{ ...text, color: t.muted, mt: 0.5 }}>Sigo contando tu tiempo. Si algo te empieza a quitar más, sale aquí.</Typography>
                        </Box>
                    )}
                    {(chosen.length > 0 || waiting.length > 0) && (
                        <Box sx={{ mt: 3 }}>
                            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>Lo que elegiste ({chosen.length + waiting.length})</Typography>
                            <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1, p: 0 }}>
                                {chosen.map((c) => (
                                    <Box component="li" key={c.id} sx={{ ...line, alignItems: "center" }}>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography sx={text}>{c.title}</Typography>
                                            <Typography sx={{ ...small, color: t.muted }}>{c.best ? `${WAY_LABEL[c.best]}. Sigue: díselo a Claude y te prepara el plan.` : "Sigue: díselo a Claude y te compara las tres maneras."}</Typography>
                                        </Box>
                                        <TextAction disabled={busy} onClick={() => void answer(c.id, null)} aria-label={`Devolver a la lista: ${c.title}`} sx={{ fontSize: 13, color: t.muted, flex: "none", minHeight: { xs: 44, sm: 32 } }}>Devolver</TextAction>
                                    </Box>
                                ))}
                                {waiting.map((w) => (
                                    <Box component="li" key={w.id} sx={{ ...line, alignItems: "center" }}>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography sx={text}>{w.title}</Typography>
                                            <Typography role="status" sx={{ ...small, color: t.muted }}>{thinking === w.id ? "Buscando la manera… puede tardar un minuto." : "La pediste tú. La IA lo intenta otra vez el lunes."}</Typography>
                                        </Box>
                                        {thinking !== w.id && (
                                            <Stack direction="row" spacing={1.5} sx={{ flex: "none" }}>
                                                <TextAction disabled={busy || !!thinking} onClick={() => void advise(w.id)} aria-label={`Buscar ahora: ${w.title}`} sx={{ fontSize: 13, minHeight: { xs: 44, sm: 32 } }}>Buscar ahora</TextAction>
                                                <TextAction disabled={busy} onClick={() => void remove(w.id)} aria-label={`Quitar: ${w.title}`} sx={{ fontSize: 13, color: t.muted, minHeight: { xs: 44, sm: 32 } }}>Quitar</TextAction>
                                            </Stack>
                                        )}
                                    </Box>
                                ))}
                            </Box>
                        </Box>
                    )}
                </Box>

                <Box sx={{ display: { xs: "contents", md: "grid" }, gap: 1.5, order: { md: 2 } }}>
                    {time && (
                        <Box sx={{ ...side, order: { xs: 1, md: 0 } }}>
                            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>Lo que depende de ti</Typography>
                            <Typography sx={{ fontSize: 32, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.15, mt: 0.5 }}>{hoursText(time.total)}</Typography>
                            <Typography sx={{ ...small, color: t.muted }}>
                                al mes en tareas que se repiten{time.estimated ? ", en parte estimado" : ""}.{time.previous !== null ? ` El mes anterior fueron ${hoursText(time.previous)}.` : ""}
                            </Typography>
                            {time.total > 0 && (
                                <>
                                    <Box aria-hidden sx={{ display: "flex", gap: "2px", height: 12, borderRadius: "6px", overflow: "hidden", my: 1.5, bgcolor: t.soft }}>
                                        <Box sx={{ width: `${(time.free / time.total) * 100}%`, bgcolor: t.green }} />
                                        <Box sx={{ flex: 1, bgcolor: t.ink }} />
                                    </Box>
                                    {([["Lo puede hacer otro", time.free, t.green], ["Te queda a ti", time.total - time.free, t.ink]] as const).map(([label, value, color]) => (
                                        <Stack key={label} direction="row" spacing={1} alignItems="center" sx={{ py: 0.375 }}>
                                            <Dot color={color} size={9} /><Typography sx={{ fontSize: 14, flex: 1 }}>{label}</Typography><Typography sx={{ fontSize: 14, fontWeight: 600 }}>{hoursText(value)}</Typography>
                                        </Stack>
                                    ))}
                                </>
                            )}
                        </Box>
                    )}
                    {mine.length > 0 && (
                        <Box sx={{ ...side, order: { xs: 3, md: 0 } }}>
                            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>Esto sigue siendo tuyo</Typography>
                            <Typography sx={{ ...small, color: t.muted }}>Aquí se decide el negocio. No te propongo pasarlo.</Typography>
                            <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1, p: 0 }}>
                                {mine.map((m) => (
                                    <Box component="li" key={m.id ?? m.title} sx={line}>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography sx={text}>{m.title}</Typography>
                                            {m.id && <TextAction disabled={busy} onClick={() => void answer(m.id as string, null)} aria-label={`Devolver a la lista: ${m.title}`} sx={{ fontSize: 13, color: t.muted, minHeight: { xs: 44, sm: 28 } }}>Devolver a la lista</TextAction>}
                                        </Box>
                                        <Typography sx={{ fontSize: 14, color: t.muted, whiteSpace: "nowrap" }}>{hoursText(m.total)}</Typography>
                                    </Box>
                                ))}
                            </Box>
                        </Box>
                    )}
                    <Box component="form" onSubmit={add} noValidate sx={{ ...side, order: { xs: 4, md: 0 } }}>
                        <Typography component="h3" id="auto-idea" sx={{ fontSize: 15, fontWeight: 600 }}>¿Algo que quieras dejar de hacer?</Typography>
                        <Typography sx={{ ...small, color: t.muted, mb: 1.25 }}>Anótalo y la IA te busca la manera.</Typography>
                        <Stack direction="row" spacing={1} alignItems="flex-start">
                            <TextField size="small" fullWidth value={draft} disabled={busy || !!thinking} placeholder="Ej.: hacer las guías" error={!!problem} helperText={problem}
                                onChange={(e) => { setProblem(null); setDraft(e.target.value); }} slotProps={{ htmlInput: { maxLength: data.idea_max, "aria-labelledby": "auto-idea" } }}
                                sx={{ "& .MuiInputBase-root": { minHeight: { xs: 48, sm: 40 }, borderRadius: "10px" }, "& .MuiInputBase-input": { fontSize: { xs: 16, sm: 14 } } }} />
                            <Button type="submit" variant="outlined" disabled={busy || !!thinking} sx={{ ...lineSx(t), ...tapSx, flex: "none" }}>Anotar</Button>
                        </Stack>
                    </Box>
                </Box>
            </Box>
        </Box>
    );
};
