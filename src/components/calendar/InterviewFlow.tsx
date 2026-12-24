// src/components/calendar/InterviewFlow.tsx
// «Tu entrevista de la mañana» (dueño, 24/12/2026: «quiero sentirme motivado, ordenado y con la mente concentrada al ver mi calendario»):
// responde una sola pregunta, «¿qué hago hoy para acercarme a mis metas?». Una pregunta por pantalla, con todo lo demás del día
// escondido; se puede dejar a medias y volver atrás. Al final propone el día con sus horas, y nada cambia hasta «Ponerlo en mi día».
// Las reglas viven en el servidor (Services\Calendar\Interview); la IA separa y opina, y sin ella se hace igual.
import React, { FC, ReactNode, useEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, MenuItem, Skeleton, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import CheckRounded from "@mui/icons-material/CheckRounded";
import { appear, cardSx, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { cap, minutesText } from "./calendar";
import { DAY_END, STEP, hourText } from "./hours";
import { ChoiceButton } from "./PlanMenu";
import { Speak } from "./Speak";
import { InterviewGroup, InterviewState, InterviewStep, InterviewTask, NUMBER, TaskPatch, beginInterview, goStep, patchTask, saveGoals, saveInterview, sendAnswers, sendSaid, sendTop } from "./interview";

/** «1 h 30 min» sin partirse entre dos líneas. */
const span = (m: number) => minutesText(m).replace(/ /g, "\u00a0");
const total = (list: InterviewTask[]) => list.reduce((n, x) => n + x.minutes, 0);
const TIMES = [30, 60, 90, 120, 180];
const GROUPS: { key: InterviewGroup; label: string }[] = [{ key: "suma", label: "Suma a tus metas" }, { key: "debe", label: "No suma, pero hay que hacerlo" }, { key: "no", label: "Hoy no suma" }];

type Frame = {
    step: InterviewStep; title: string; sub?: ReactNode; children?: ReactNode; notice?: string | null; error: string | null;
    /** El botón principal, lo que dice mientras trabaja y qué está haciendo. */
    next: string; working?: string; waiting?: string; busy: boolean; off?: boolean;
    /** Está hablando: se espera a que termine. */
    hold?: boolean;
    onNext: () => void; onBack?: () => void; onLater: () => void; extra?: ReactNode;
};

/** El marco de cada pregunta: en cuál va, la pregunta en grande y, siempre a la vista, el botón que sigue. */
const Question: FC<Frame> = ({ step, title, sub, children, notice, error, next, working, waiting, busy, off, hold, onNext, onBack, onLater, extra }) => {
    const t = useTokens();
    const n = NUMBER[step];
    const head = useRef<HTMLHeadingElement>(null);
    useEffect(() => { if (document.activeElement?.tagName !== "TEXTAREA") head.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [step]);
    return (
        <Box component="section" aria-label="Tu entrevista de hoy" sx={{ ...cardSx(t), maxWidth: 720, mx: "auto", mt: { xs: 1, sm: 2.5 } }}>
            <Box sx={{ px: { xs: 2, sm: 3.5 }, pt: { xs: 1.5, sm: 2.5 } }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Pregunta {n} de 5</Typography>
                    <TextAction onClick={onLater} disabled={busy || hold} sx={{ fontSize: 13, color: t.muted, minHeight: 44 }}>Seguir después</TextAction>
                </Stack>
                <Stack direction="row" spacing={0.625} role="progressbar" aria-label="Tu entrevista" aria-valuemin={0} aria-valuemax={5} aria-valuenow={n} aria-valuetext={`Pregunta ${n} de 5`}>
                    {[1, 2, 3, 4, 5].map((i) => <Box key={i} sx={{ height: 4, flex: 1, borderRadius: 2, bgcolor: i <= n ? t.ink : t.line, transition: "background-color 200ms" }} />)}
                </Stack>
            </Box>
            <Box key={step} sx={{ px: { xs: 2, sm: 3.5 }, pt: { xs: 3, sm: 4 }, pb: 3, ...appear }}>
                <Typography ref={head} tabIndex={-1} component="h2" sx={{ fontSize: { xs: 22, sm: 26 }, fontWeight: 600, lineHeight: 1.25, letterSpacing: "-0.015em", textWrap: "balance", outline: "none" }}>{title}</Typography>
                {sub && <Typography component="div" sx={{ fontSize: 15, color: t.muted, mt: 0.75, maxWidth: "58ch", textWrap: "pretty" }}>{sub}</Typography>}
                {notice && !busy && (
                    <Typography role="status" sx={{ fontSize: 14, mt: 2, p: "10px 14px", borderRadius: "8px", bgcolor: t.soft }}>
                        <Box component="span" aria-hidden sx={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", bgcolor: t.amber, mr: 1, verticalAlign: "1px" }} />{notice}
                    </Typography>
                )}
                {busy && waiting ? (
                    <Box aria-busy sx={{ mt: 3 }}>
                        <Typography role="status" sx={{ fontSize: 15, mb: 2 }}>{waiting}</Typography>
                        {[68, 52, 60].map((w) => <Box key={w} sx={{ borderTop: `1px solid ${t.line}`, py: 1.5 }}><Skeleton width={`${w}%`} height={22} /><Skeleton width={`${w - 18}%`} height={18} /></Box>)}
                    </Box>
                ) : children}
            </Box>
            {/* Siempre a la vista, al alcance del pulgar */}
            <Box sx={{ position: "sticky", bottom: 0, zIndex: 2, bgcolor: t.card, borderTop: `1px solid ${t.line}`, borderRadius: "0 0 10px 10px", px: { xs: 2, sm: 3.5 }, py: 1.5 }}>
                {error && <Typography role="alert" sx={{ fontSize: 14, color: t.red, mb: 1 }}>{error}</Typography>}
                <Stack direction="row" alignItems="center" spacing={1}>
                    {onBack && <Button variant="outlined" onClick={onBack} disabled={busy || hold} sx={{ ...lineSx(t), ...tapSx }}>Atrás</Button>}
                    {extra}
                    <Box sx={{ flex: 1 }} />
                    <Button variant="contained" disableElevation onClick={onNext} disabled={busy || off || hold} sx={{ ...inkSx(t), ...tapSx, minWidth: { xs: 148, sm: 132 }, "&.Mui-disabled": { bgcolor: t.soft, color: t.muted } }}>{busy ? working ?? "Un momento…" : next}</Button>
                </Stack>
            </Box>
        </Box>
    );
};

/** Lo mismo que acepta el servidor. */
const MAX_SAID = 5000;
const DRAFT = "tudia.entrevista.borrador";
const readDraft = () => { try { return sessionStorage.getItem(DRAFT) ?? ""; } catch { return ""; } };
const writeDraft = (text: string) => { try { if (text) sessionStorage.setItem(DRAFT, text); else sessionStorage.removeItem(DRAFT); } catch { /* sin almacenamiento: solo por esta vez */ } };

export const Interview: FC<{ onClose: () => void; onSaved: () => void }> = ({ onClose, onSaved }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm")); // en el teléfono el teclado taparía la pregunta
    const [state, setState] = useState<InterviewState | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [saving, setSaving] = useState(false); // un cambio chico se está guardando: el botón principal espera
    const [said, setSaid] = useState("");
    const [goals, setGoals] = useState<string[]>([]);
    const [hold, setHold] = useState(false); // está hablando
    const saidNow = useRef(said);
    saidNow.current = said;
    const box = useRef<HTMLTextAreaElement>(null);
    const [answers, setAnswers] = useState<Record<string, number | boolean>>({});
    const seq = useRef(0);

    const take = (s: InterviewState) => {
        setState(s);
        setSaid(s.said || readDraft());
        setGoals([0, 1, 2].map((i) => s.goals.own[i] ?? ""));
        setAnswers(Object.fromEntries(s.questions.filter((q) => q.answer !== null).map((q) => [q.id, q.answer as number | boolean])));
    };
    /** Un paso: espera la respuesta. */
    const run = async (call: () => Promise<InterviewState>) => {
        setBusy(true);
        setError(null);
        try { seq.current++; take(await call()); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    };
    const started = useRef(false);
    useEffect(() => { if (!started.current) { started.current = true; void run(beginInterview); } });

    /** Un cambio chico: se ve al momento; el servidor contesta con las horas nuevas. Si llegan dos respuestas, vale la última. */
    const change = async (task: InterviewTask, patch: TaskPatch) => {
        if (!state) return;
        const mine = ++seq.current;
        const before = state;
        const { adds, ...rest } = patch;
        setError(null);
        setSaving(true);
        setState({ ...state, tasks: state.tasks.map((x) => (x.id === task.id ? { ...x, ...rest, start: rest.start === undefined ? x.start : rest.start, ...(adds === undefined ? {} : { group: adds ? "suma" as const : "debe" as const }) } : x)) });
        try { const s = await patchTask(task.id, patch); if (mine === seq.current) setState(s); }
        catch (e) { if (mine === seq.current) setState(before); setError(`No se guardó: ${(e as Error).message}`); }
        finally { if (mine === seq.current) setSaving(false); }
    };
    /** Lo que dijo se suma a lo que ya estaba escrito. */
    const spoken = (text: string) => {
        const all = saidNow.current.trim() ? `${saidNow.current.trimEnd()}\n${text}` : text;
        if (all.length > MAX_SAID) toast.warning("No cupo todo lo que dijiste. Revisa el final.");
        setSaid(all.slice(0, MAX_SAID));
        writeDraft(all.slice(0, MAX_SAID));
        requestAnimationFrame(() => {
            const el = box.current;
            if (!el) return;
            if (!phone) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); }
            el.scrollTop = el.scrollHeight;
        });
    };
    const finish = async () => {
        setBusy(true);
        setError(null);
        try { await saveInterview(); writeDraft(""); onSaved(); } catch (e) { setError((e as Error).message); setBusy(false); }
    };

    if (!state) {
        return (
            <Box sx={{ ...cardSx(t), maxWidth: 720, mx: "auto", p: { xs: 2, sm: 3.5 } }}>
                {error ? (
                    <Box role="alert">
                        <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir tu entrevista</Typography>
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>{error}</Typography>
                        <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                            <Button variant="contained" disableElevation disabled={busy} onClick={() => void run(beginInterview)} sx={{ ...inkSx(t), ...tapSx }}>{busy ? "Reintentando…" : "Reintentar"}</Button>
                            <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx }}>Ver mi día</Button>
                        </Stack>
                    </Box>
                ) : <Box aria-busy aria-label="Abriendo tu entrevista"><Skeleton height={8} /><Skeleton width="70%" height={44} sx={{ mt: 3 }} /><Skeleton variant="rounded" height={140} sx={{ mt: 2 }} /></Box>}
            </Box>
        );
    }

    const { step, tasks } = state;
    const field = { "& .MuiInputBase-root": { borderRadius: "8px", minHeight: 48 }, "& .MuiInputBase-input": { fontSize: 16 }, "& .MuiOutlinedInput-notchedOutline": { borderColor: t.line }, "& .Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: `${t.ink} !important` } } as const;
    const back = (to: InterviewStep) => () => void run(() => goStep(to));
    const frame = { step, busy, hold, error, notice: state.notice, onLater: onClose };
    const next = cap(state.next);

    if (step === "metas") {
        return (
            <Question {...frame} title="¿Cuáles son tus metas ahora?" sub="Hasta tres, con tus palabras. Con ellas te digo qué suma y qué no. Te las vuelvo a preguntar al empezar cada mes." next="Seguir"
                onNext={() => void run(() => saveGoals(goals))} onBack={state.said || !state.goals.due ? back("todo") : undefined}>
                <Stack spacing={2} sx={{ mt: 3 }}>
                    {[0, 1, 2].map((i) => (
                        <Box key={i}>
                            <Typography component="label" htmlFor={`meta-${i}`} sx={{ display: "block", fontSize: 14, fontWeight: 500, mb: 0.75 }}>Meta {i + 1}{i > 0 && <Box component="span" sx={{ color: t.muted, fontWeight: 400 }}> (si quieres)</Box>}</Typography>
                            <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
                            <TextField id={`meta-${i}`} size="small" value={goals[i] ?? ""} placeholder={["Ej.: Vender más este mes", "Ej.: Hacer mejores sistemas", ""][i]} inputProps={{ maxLength: 120 }}
                                onChange={(e) => setGoals([0, 1, 2].map((k) => (k === i ? e.target.value : goals[k] ?? "")))} sx={{ ...field, flex: 1, minWidth: 0 }} />
                                {state.voice && <Speak target="meta" icon label={`Decir la meta ${i + 1}`} hint="Dila en una frase corta. Nuviora no guarda tu voz, solo lo escrito." disabled={hold} onHold={setHold}
                                    onText={(text) => setGoals((g) => [0, 1, 2].map((k) => (k === i ? text : g[k] ?? "")))} />}
                            </Stack>
                        </Box>
                    ))}
                </Stack>
                {state.goals.month.length > 0 && <Typography sx={{ fontSize: 14, color: t.muted, mt: 2 }}>También cuento las del Panel del dueño: {state.goals.month.map((g) => g.name + (g.pace ? ` (${g.pace})` : "")).join(", ")}.</Typography>}
            </Question>
        );
    }

    if (step === "todo") {
        const names = [...state.goals.own, ...state.goals.month.map((g) => g.name)];
        return (
            <Question {...frame} title="¿Qué tienes en la cabeza para hoy?" sub={state.ai ? `${state.voice ? "Dilo o escríbelo" : "Escríbelo"} todo, sin orden. Yo lo separo en tareas.` : `${state.voice ? "Dilo o escríbelo" : "Escríbelo"} todo: una cosa por renglón, o separadas por comas.`} next="Seguir" off={!said.trim()}
                working="Separando…" waiting={said.trim() && said.trim() !== state.said ? "Estoy separando lo que me contaste en tareas." : undefined}
                onNext={() => void run(() => sendSaid(said))}>
                <TextField inputRef={box} fullWidth multiline minRows={5} maxRows={14} autoFocus={!phone} value={said} placeholder="Ej.: montar el producto nuevo, hablar con el editor…" inputProps={{ maxLength: MAX_SAID, "aria-label": "Lo que quieres hacer hoy" }} onChange={(e) => { setSaid(e.target.value); writeDraft(e.target.value); }}
                    sx={{ ...field, mt: 3, "& .MuiInputBase-input": { fontSize: 16, lineHeight: 1.6 } }} />
                {state.voice && <Speak target="todo" label={said.trim() ? "Seguir hablando" : "Contestar hablando"} onHold={setHold} onText={spoken}
                    hint={`${state.ai ? "Habla con calma, aunque sea en desorden." : "Di una cosa, haz una pausa y di la otra."} Después lo ves escrito y lo corriges. Nuviora no guarda tu voz.`} />}
                {!said.trim() && !hold && tasks.length > 0 && <Box sx={{ mt: 0.5 }}><TextAction onClick={() => void run(() => sendSaid(""))} sx={{ fontSize: 14, color: t.muted, minHeight: 44 }}>Hoy, solo lo que ya está en mi día ({tasks.length})</TextAction></Box>}
                <Typography component="div" sx={{ fontSize: 14, color: t.muted, mt: 2 }}>
                    {names.length > 0 ? <>Tus metas: <Box component="span" sx={{ color: t.ink }}>{names.join(" · ")}</Box>. </> : "Todavía no has puesto tus metas. "}
                    <TextAction onClick={back("metas")} sx={{ color: t.muted, minHeight: 32 }}>{state.goals.own.length ? "Cambiarlas" : "Ponerlas"}</TextAction>
                </Typography>
            </Question>
        );
    }

    if (step === "top") {
        const own = tasks.filter((x) => x.mine);
        const list = [...own.filter((x) => x.said), ...own.filter((x) => !x.said), ...(own.length ? [] : tasks)].slice(0, 12);
        const top = tasks.find((x) => x.top);
        return (
            <Question {...frame} title="Si hoy solo terminaras una, ¿cuál te dejaría en paz?" sub="Esa va primero, justo después de lo urgente." next="Seguir" off={!top}
                working={state.ai ? "Pensando…" : undefined} waiting={state.ai ? "Estoy mirando qué falta por aclarar y qué suma a tus metas." : undefined}
                onNext={() => void run(() => sendTop(top!.id))} onBack={back("todo")}>
                <Stack role="group" aria-label="Tus tareas" spacing={1} sx={{ mt: 3 }}>
                    {list.map((x) => (
                        <ButtonBase key={x.id} aria-pressed={x.top} onClick={() => setState({ ...state, tasks: tasks.map((y) => ({ ...y, top: y.id === x.id })) })}
                            sx={{ justifyContent: "space-between", textAlign: "left", gap: 1.5, minHeight: 52, px: 2, py: 1, borderRadius: "10px", border: `1px solid ${x.top ? t.ink : t.line}`, boxShadow: x.top ? `inset 0 0 0 1px ${t.ink}` : "none",
                                fontSize: 16, fontWeight: x.top ? 600 : 400, transition: "border-color 100ms, box-shadow 100ms", "&:hover": { borderColor: t.ink }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{x.title}</Box>
                            <CheckRounded aria-hidden sx={{ fontSize: 20, flex: "none", opacity: x.top ? 1 : 0 }} />
                        </ButtonBase>
                    ))}
                </Stack>
            </Question>
        );
    }

    if (step === "falta") {
        const set = (id: string, v: number | boolean) => setAnswers({ ...answers, [id]: v });
        const one = state.questions.length === 1 ? state.questions[0] : null;
        const ask = (q: InterviewState["questions"][number]) => (q.kind === "tiempo" ? `¿Cuánto te toma «${q.title}»?` : `¿Alguien en Venezuela tiene que contestarte para «${q.title}»?`);
        return (
            <Question {...frame} title={one ? ask(one) : "Dos cosas para no adivinar"} sub={one ? "Así le guardo el tiempo que necesita." : undefined} next="Seguir" off={state.questions.some((q) => answers[q.id] === undefined)}
                working={state.ai ? "Pensando…" : undefined} waiting={state.ai ? "Estoy mirando qué suma a tus metas y qué puede esperar. Puede tardar medio minuto." : undefined}
                onNext={() => void run(() => sendAnswers(answers))} onBack={back("top")}>
                {state.questions.map((q) => (
                    <Box key={q.id} role="group" aria-label={ask(q)} sx={{ mt: 3 }}>
                        {!one && <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600, mb: 1.25, overflowWrap: "anywhere" }}>{ask(q)}</Typography>}
                        <Box sx={{ display: "grid", gridTemplateColumns: q.kind === "tiempo" ? { xs: "repeat(2, 1fr)", sm: "repeat(3, 1fr)" } : "1fr 1fr", gap: 1 }}>
                            {q.kind === "tiempo" ? (
                                <>
                                    {TIMES.map((m) => <ChoiceButton key={m} on={answers[q.id] === m} onClick={() => set(q.id, m)} sx={{ minHeight: 52, fontSize: 15 }}>{minutesText(m)}</ChoiceButton>)}
                                    <ChoiceButton on={answers[q.id] === 0} onClick={() => set(q.id, 0)} sx={{ minHeight: 52, fontSize: 15 }}>No sé</ChoiceButton>
                                </>
                            ) : (
                                <>
                                    <ChoiceButton on={answers[q.id] === true} onClick={() => set(q.id, true)} sx={{ minHeight: 52, fontSize: 15 }}>Sí</ChoiceButton>
                                    <ChoiceButton on={answers[q.id] === false} onClick={() => set(q.id, false)} sx={{ minHeight: 52, fontSize: 15 }}>No, depende de mí</ChoiceButton>
                                </>
                            )}
                        </Box>
                        {q.kind === "tiempo" && q.minutes && <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>Si no sabes, le pongo {span(q.minutes)}.</Typography>}
                    </Box>
                ))}
            </Question>
        );
    }

    const today = tasks.filter((x) => x.when === "today");
    const adds = today.filter((x) => x.group === "suma");

    if (step === "suma") {
        const fixed = tasks.filter((x) => x.fixed);
        return (
            <Question {...frame} title={state.judged ? "Esto es lo que suma y lo que no" : "¿Qué te acerca a tus metas?"}
                sub={state.judged ? "Es mi opinión. Tú decides qué va hoy." : <>Marca lo que suma{state.goals.own.length ? <> a <Box component="span" sx={{ color: t.ink }}>{state.goals.own.join(" · ")}</Box></> : ""}. Lo demás puede ir hoy, otro día o no ir.</>}
                next="Armar mi día" off={saving} onNext={() => void run(() => goStep("dia"))} onBack={back(state.questions.length ? "falta" : "top")}>
                {(state.judged ? GROUPS : [{ key: null, label: "" }]).map((g) => {
                    const own = tasks.filter((x) => x.mine && (g.key === null || x.group === g.key));
                    const also = fixed.filter((x) => (g.key === null || x.group === g.key));
                    if (own.length + also.length === 0) return null;
                    return (
                        <Box key={g.key ?? "todas"} component="section" sx={{ mt: 3.5 }}>
                            {g.label && <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600, mb: 1 }}>{g.label}</Typography>}
                            {own.map((x) => <Verdict key={x.id} task={x} judged={state.judged} next={next} onChange={(p) => void change(x, p)} />)}
                            {also.length > 0 && <Fixed tasks={also} />}
                        </Box>
                    );
                })}
            </Question>
        );
    }

    /* 5. Así quedaría su día */
    const timed = today.filter((x) => x.start !== null).sort((a, b) => a.start! - b.start!);
    const out = today.filter((x) => x.start === null);
    const first = today.find((x) => x.top);
    const later = tasks.filter((x) => x.when === "other");
    const split = state.from < state.opens && timed.some((x) => x.start! >= state.opens) && timed.some((x) => x.start! < state.opens);
    const row = (x: InterviewTask) => <Hour key={x.id} task={x} tasks={timed} from={state.from} opens={state.opens} next={next} onChange={(p) => void change(x, p)} />;
    return (
        <Question {...frame} title="Así quedaría tu día" sub="Cambia la hora de lo que quieras y lo demás se acomoda. Todavía no he tocado nada." next="Ponerlo en mi día" working="Guardando…" off={saving}
            onNext={() => void finish()} onBack={back("suma")}>
            <Box sx={{ mt: 2.5, p: "14px 16px", borderRadius: "10px", bgcolor: t.soft }}>
                <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{adds.length ? `${span(total(adds))} de ${span(total(today))} suman a tus metas` : `${plural(today.length, "tarea", "tareas")} · ${span(total(today))}`}</Typography>
                {adds.length > 0 && <Box aria-hidden sx={{ height: 6, borderRadius: 3, bgcolor: t.line, overflow: "hidden", mt: 1 }}><Box sx={{ height: 1, width: `${(total(adds) / Math.max(1, total(today))) * 100}%`, bgcolor: t.ink, borderRadius: 3, transition: "width 200ms" }} /></Box>}
                {timed[0] && <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>Empiezas a las {hourText(timed[0].start!)} con «{timed[0].title}».{first && first.id !== timed[0].id && first.start !== null && ` Lo más importante va a las ${hourText(first.start)}.`}</Typography>}
            </Box>
            {split ? (
                <>
                    <Mark title="Por tu cuenta" text="en Venezuela todavía no han abierto" />
                    {timed.filter((x) => x.start! < state.opens).map(row)}
                    <Mark title={`Desde las ${hourText(state.opens)}`} text="ya son las 8:00 en Venezuela" />
                    {timed.filter((x) => x.start! >= state.opens).map(row)}
                </>
            ) : <Box sx={{ mt: 2 }}>{timed.map(row)}</Box>}
            {out.length > 0 && <><Mark title="No caben hoy" text="antes de las 19:00: quedan sin hora" warn />{out.map(row)}</>}
            {later.length > 0 && (
                <>
                    <Mark title={`Para ${state.next}`} text="quedan anotadas" />
                    {later.map((x) => (
                        <Stack key={x.id} direction="row" justifyContent="space-between" alignItems="center" spacing={1.5} sx={{ py: 0.5 }}>
                            <Typography sx={{ fontSize: 15, minWidth: 0, overflowWrap: "anywhere" }}>{x.title}</Typography>
                            <TextAction onClick={() => void change(x, { when: "today" })} aria-label={`Traer a hoy: ${x.title}`} sx={{ fontSize: 14, color: t.muted, minHeight: 44, flex: "none" }}>Traer a hoy</TextAction>
                        </Stack>
                    ))}
                </>
            )}
        </Question>
    );
};

/** Una línea que separa las partes del día. */
const Mark: FC<{ title: string; text: string; warn?: boolean }> = ({ title, text, warn }) => {
    const t = useTokens();
    return (
        <Typography component="h3" sx={{ fontSize: 14, color: t.muted, mt: 3, mb: 0.5 }}>
            {warn && <Box component="span" aria-hidden sx={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", bgcolor: t.amber, mr: 1, verticalAlign: "1px" }} />}
            <Box component="span" sx={{ color: t.ink, fontWeight: 600 }}>{title}</Box> · {text}
        </Typography>
    );
};

/** Paso 4: una tarea suya, por qué suma o no, y qué hacer con ella. */
const Verdict: FC<{ task: InterviewTask; judged: boolean; next: string; onChange: (p: TaskPatch) => void }> = ({ task, judged, next, onChange }) => {
    const t = useTokens();
    const adds = task.group === "suma";
    const choice = (when: InterviewTask["when"], label: string) => (
        <ChoiceButton on={task.when === when} onClick={() => { if (task.when !== when) onChange({ when }); }} label={`${label}: ${task.title}`} sx={{ minHeight: { xs: 48, sm: 40 }, flex: { xs: 1, sm: "none" }, px: 1.25, whiteSpace: "nowrap" }}>{label}</ChoiceButton>
    );
    return (
        <Box sx={{ borderTop: `1px solid ${t.line}`, py: 2 }}>
            <Typography sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.35, overflowWrap: "anywhere" }}>{task.title} <Box component="span" sx={{ fontWeight: 400, fontSize: 14, color: t.muted, whiteSpace: "nowrap" }}>{span(task.minutes)}</Box></Typography>
            {judged && <Typography sx={{ fontSize: 15, color: t.muted, mt: 0.25, maxWidth: "60ch" }}>{task.why}</Typography>}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between" sx={{ mt: 1.25 }}>
                <Stack direction="row" spacing={0.75} role="group" aria-label={`Qué hacer con ${task.title}`}>
                    {choice("today", "Hoy")}{task.once && choice("other", next)}{choice("drop", "No va")}
                </Stack>
                {judged ? <TextAction onClick={() => onChange({ adds: !adds })} sx={{ fontSize: 14, color: t.muted, minHeight: { xs: 44, sm: 32 } }}>{adds ? "Para mí no suma" : "Para mí sí suma"}</TextAction>
                    : <ChoiceButton on={adds} onClick={() => onChange({ adds: !adds })} label={`Suma a mis metas: ${task.title}`} sx={{ minHeight: { xs: 48, sm: 40 } }}>{adds ? "✓ Suma a mis metas" : "Suma a mis metas"}</ChoiceButton>}
            </Stack>
        </Box>
    );
};

/** Lo del sistema y los pagos: van hoy sí o sí. Juntos en una línea, para que no tapen lo que sí se decide. */
const Fixed: FC<{ tasks: InterviewTask[] }> = ({ tasks }) => {
    const t = useTokens();
    const [all, setAll] = useState(false);
    const shown = all ? tasks : tasks.slice(0, 3);
    return (
        <Box sx={{ borderTop: `1px solid ${t.line}`, py: 1.75 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Fijo de hoy <Box component="span" sx={{ fontWeight: 400, fontSize: 14, color: t.muted }}>{span(total(tasks))}</Box></Typography>
            <Typography component="div" sx={{ fontSize: 15, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>
                {shown.map((x) => x.title).join(", ")}{tasks.length > 3 && !all ? "… " : ". "}
                {tasks.length > 3 && <TextAction onClick={() => setAll(!all)} aria-expanded={all} sx={{ fontSize: 14, color: t.muted, minHeight: 32 }}>{all ? "Ver menos" : `Ver ${tasks.length - 3} más`}</TextAction>}
            </Typography>
        </Box>
    );
};

/** Paso 5: una tarea en su hora. */
const Hour: FC<{ task: InterviewTask; tasks: InterviewTask[]; from: number; opens: number; next: string; onChange: (p: TaskPatch) => void }> = ({ task, tasks, from, opens, next, onChange }) => {
    const t = useTokens();
    // Donde ya hay algo con su hora puesta no se ofrece
    const taken = (m: number) => tasks.some((x) => x.id !== task.id && x.held && m < x.start! + x.minutes && m + task.minutes > x.start!);
    const options: number[] = [];
    for (let m = Math.max(from, task.earliest ?? 0); m + task.minutes <= DAY_END; m += STEP) if (m === task.start || !taken(m)) options.push(m);
    if (task.start !== null && !options.includes(task.start)) options.unshift(task.start);
    const early = task.venezuela && task.start !== null && task.start < opens;
    const chip = { minHeight: { xs: 44, sm: 36 }, fontSize: 13, px: 1.25, fontWeight: 400, whiteSpace: "nowrap" } as const;
    return (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "88px minmax(0, 1fr)", sm: "96px minmax(0, 1fr)" }, columnGap: { xs: 1.5, sm: 2 }, alignItems: "start", borderTop: `1px solid ${t.line}`, py: 1.25 }}>
            <TextField select size="small" value={task.start ?? ""} onChange={(e) => onChange({ start: Number(e.target.value) })} inputProps={{ "aria-label": `Hora de ${task.title}` }}
                SelectProps={{ displayEmpty: true, renderValue: (v) => (v === "" ? "Poner" : hourText(Number(v))), MenuProps: { slotProps: { paper: { sx: { maxHeight: 320 } } } } }}
                sx={{ "& .MuiInputBase-root": { minHeight: { xs: 48, sm: 40 }, fontSize: 15, fontWeight: 600, borderRadius: "8px" }, "& .MuiOutlinedInput-notchedOutline": { borderColor: t.line } }}>
                {options.length === 0 && <MenuItem value="" disabled>No cabe hoy</MenuItem>}
                {options.map((m) => <MenuItem key={m} value={m}>{hourText(m)}</MenuItem>)}
            </TextField>
            <Box sx={{ minWidth: 0, pt: { xs: 0.5, sm: 0 } }}>
                <Typography sx={{ fontSize: 15, fontWeight: task.top || task.group === "suma" ? 600 : 400, lineHeight: 1.4, overflowWrap: "anywhere" }}>{task.title}</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted }}>{[span(task.minutes), task.top ? "lo más importante" : null, task.group === "suma" ? (task.goal ? `suma a «${task.goal}»` : "suma a tus metas") : null].filter(Boolean).join(" · ")}</Typography>
                {early && (
                    <Typography role="status" sx={{ fontSize: 13, mt: 0.5 }}>
                        <Box component="span" aria-hidden sx={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", bgcolor: t.amber, mr: 0.875, verticalAlign: "1px" }} />A esa hora en Venezuela son las {hourText((task.start! - opens + 480 + 1440) % 1440)}. Puede que no te contesten.
                    </Typography>
                )}
                {task.mine && (
                    <Stack direction="row" useFlexGap flexWrap="wrap" spacing={0.75} sx={{ mt: 0.75 }}>
                        <ButtonBase aria-pressed={task.venezuela} aria-label={`Espera a Venezuela: ${task.title}`} onClick={() => onChange({ venezuela: !task.venezuela })}
                            sx={{ ...chip, borderRadius: "8px", border: `1px solid ${task.venezuela ? t.gray : t.line}`, bgcolor: task.venezuela ? t.soft : "transparent", color: task.venezuela ? t.ink : t.muted, "&:hover": { borderColor: t.ink }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            {task.venezuela && <CheckRounded aria-hidden sx={{ fontSize: 15, mr: 0.5 }} />}Espera a Venezuela
                        </ButtonBase>
                        {task.once && <ButtonBase aria-label={`Pasar a ${next.toLowerCase()}: ${task.title}`} onClick={() => onChange({ when: "other" })} sx={{ ...chip, borderRadius: "8px", border: `1px solid ${t.line}`, color: t.muted, "&:hover": { borderColor: t.ink }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{next}</ButtonBase>}
                    </Stack>
                )}
            </Box>
        </Box>
    );
};
