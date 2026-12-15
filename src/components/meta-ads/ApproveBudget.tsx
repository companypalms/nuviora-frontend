// src/components/meta-ads/ApproveBudget.tsx
// .190 (dueño, 2026-11-29: "que los análisis de meta me den un botón para aprobar, y si apruebo, entonces directamente
// modifica en meta"): en una misión de subir, bajar o devolver el presupuesto, el botón "Aprobar y cambiar en Meta".
// Primero muestra lo que hay en Meta ahora y lo que va a cambiar, lo que el sistema revisa y lo que lo impide; al aprobar,
// el sistema lo cambia, vuelve a leer para confirmarlo y la misión queda hecha. Si no se pudo, lo dice (y "Volver a intentar").
// meta-ads-5 (la versión del botón Aprobar, .238): al bajar al mínimo con gastos mínimos que no caben, la ventana dice cuáles se
// quitan antes, y la misión muestra cómo terminó esa parte (su fila, clave + "#min"; «Volver a intentar» es el del presupuesto).
import React, { useContext, useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { CheckRounded, TuneRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, fmt } from "./metaAds";
import { cardSx, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { ActionRow, ActionsContext, BudgetTarget, MIN_SUFFIX } from "./approveBudgetState";

/** meta-ads-5: un gasto mínimo que se quita antes de bajar, leído en Meta ahora (todo: todavía hay que quitarlo). */
type PlanMin = { id: string; name: string | null; min: number | null; todo: boolean; note: string | null };

type Plan = {
    on: boolean;
    simulated: boolean;
    campaign: { meta_id: string; name: string | null; account: string | null };
    where: string | null;
    title: string | null;
    from: number;
    to: number;
    pct: number;
    live: number | null;
    checks: string[];
    problems: string[];
    ready: boolean;
    /** meta-ads-5: los gastos mínimos que se quitan antes de bajar, y lo que suman los de sus otros conjuntos. */
    mins?: PlanMin[];
    mins_left?: number;
    /** Revisión del botón Aprobar (.238): si los que quedan caben en el presupuesto nuevo (la misma cuenta del "no" del servidor). */
    mins_fit?: boolean;
};

/** En la misión: el botón o, si ya se aprobó, cómo terminó (con "Volver a intentar" si Meta no lo cambió). */
export const ApproveBudget: React.FC<{ itemKey: string; budget?: BudgetTarget | null; done?: boolean }> = ({ itemKey, budget, done }) => {
    const t = useTokens();
    const { on, analysisId, actions, refresh } = useContext(ActionsContext);
    const [dialog, setDialog] = useState(false);
    if (!budget || analysisId === null) return null;
    const mine = actions.find((a) => a.key === itemKey);
    const mins = actions.find((a) => a.key === `${itemKey}${MIN_SUFFIX}`); // meta-ads-5: los gastos mínimos que quitó antes
    const canApprove = on && !done && (!mine || mine.can_retry);
    if (!mine && !mins && !canApprove) return null;

    return (
        <Box sx={{ mt: 1.5 }}>
            {mins && <Box sx={{ mb: mine ? 0.75 : 0 }}><ActionStatus a={mins} /></Box>}
            {mine && <ActionStatus a={mine} />}
            {canApprove && (
                <Button variant="contained" disableElevation startIcon={<TuneRounded />} onClick={() => setDialog(true)} sx={{ ...inkSx(t), ...tapSx, mt: mine ? 1 : 0 }}>
                    {mine ? "Volver a intentar" : "Aprobar y cambiar en Meta"}
                </Button>
            )}
            {dialog && <ApproveDialog analysisId={analysisId} itemKey={itemKey} onClose={() => setDialog(false)} onDone={() => { setDialog(false); refresh(); }} />}
        </Box>
    );
};

/** Cómo terminó lo que el sistema hizo en Meta (también lo usa ApproveOff, .191). */
export const ActionStatus: React.FC<{ a: ActionRow }> = ({ a }) => {
    const t = useTokens();
    const color = a.status === "done" ? t.green : a.status === "failed" ? t.red : a.status === "unknown" || a.status === "partial" ? t.amber : t.faint;
    return (
        <Box role="status" aria-live="polite" sx={{ display: "flex", gap: 1, alignItems: "flex-start", p: "8px 10px", borderRadius: "8px", border: `1px solid ${t.line}` }}>
            <Box sx={{ mt: "5px", display: "flex" }}>
                {a.status === "running" ? <CircularProgress size={10} thickness={6} sx={{ color: t.muted }} aria-hidden /> : <Dot color={color} size={8} />}
            </Box>
            <Typography sx={{ fontSize: 13, color: a.status === "failed" ? t.red : t.muted, overflowWrap: "anywhere", lineHeight: 1.5 }}>{a.text}</Typography>
        </Box>
    );
};

/** Lo que hay en Meta ahora y lo que va a cambiar; "Aprobar y cambiar" solo si nada lo impide. */
const ApproveDialog: React.FC<{ analysisId: number; itemKey: string; onClose: () => void; onDone: () => void }> = ({ analysisId, itemKey, onClose, onDone }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [plan, setPlan] = useState<Plan | null>(null);
    const [error, setError] = useState<string[] | null>(null);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        api<Plan>("/meta/actions/plan", "POST", { analysis_id: analysisId, key: itemKey })
            .then(setPlan).catch((e) => setError([(e as Error).message]));
    }, [analysisId, itemKey]);

    const approve = async () => {
        setSending(true);
        setError(null);
        try {
            const r = await api<{ action: ActionRow }>("/meta/actions", "POST", { analysis_id: analysisId, key: itemKey });
            if (r.action.status === "done") toast.success(r.action.text);
            else toast.error(r.action.text);
            onDone();
        } catch (e) {
            const errs = (e as { errors?: Record<string, string[] | string> }).errors?.budget;
            setError(errs ? ([] as string[]).concat(errs) : [(e as Error).message]);
        } finally {
            setSending(false);
        }
    };

    const up = plan ? plan.to > plan.from : false;
    return (
        <Dialog open onClose={sending ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={phone} aria-labelledby="aprobar-presupuesto">
            <DialogTitle id="aprobar-presupuesto" sx={{ fontWeight: 600 }}>Aprobar y cambiar en Meta</DialogTitle>
            <DialogContent>
                {!plan && !error && <Stack alignItems="center" sx={{ py: 4 }}><CircularProgress size={26} sx={{ color: t.muted }} /></Stack>}
                {error && (
                    <Box role="alert" sx={{ p: "10px 12px", borderRadius: "8px", border: `1px solid ${t.red}`, mb: 2 }}>
                        {error.map((m, i) => <Typography key={i} sx={{ fontSize: 14, color: t.red, overflowWrap: "anywhere" }}>{m}</Typography>)}
                    </Box>
                )}
                {plan && (
                    <>
                        <Box sx={{ ...cardSx(t), p: "14px 16px", mb: 1.5 }}>
                            <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>
                                {[plan.where, plan.campaign.name, plan.campaign.account ? `cuenta ${plan.campaign.account}` : null].filter(Boolean).join(" · ")}
                            </Typography>
                            {/* meta-ads-5: los gastos mínimos que no caben se quitan antes de bajar */}
                            {plan.mins?.length ? (
                                <Box sx={{ mt: 1 }}>
                                    <Typography sx={{ fontSize: 13, color: t.muted }}>Primero se quita el gasto mínimo de:</Typography>
                                    {plan.mins.map((m) => (
                                        <Typography key={m.id} sx={{ fontSize: 14, mt: 0.25, overflowWrap: "anywhere" }}>
                                            «{m.name ?? m.id}» ·{" "}
                                            {m.todo && m.min != null ? `${fmt.money(m.min)} por día`
                                                : <Box component="span" sx={{ color: t.muted }}>{m.note ?? "Ya no tiene gasto mínimo"}</Box>}
                                        </Typography>
                                    ))}
                                    {/* Solo si de verdad caben: si no, el "no" de abajo ya dice cuánto suman */}
                                    {plan.mins_left != null && plan.mins_fit && (
                                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                                            Así los gastos mínimos que quedan ({fmt.money(plan.mins_left)}) caben en {fmt.money(plan.to)}.
                                        </Typography>
                                    )}
                                </Box>
                            ) : null}
                            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Presupuesto diario de la campaña</Typography>
                            <Typography sx={{ fontSize: 22, fontWeight: 600, mt: 0.25 }}>
                                {fmt.money(plan.from)} → {fmt.money(plan.to)}
                                <Box component="span" sx={{ fontSize: 15, fontWeight: 500, color: t.muted, ml: 1 }}>({up ? "+" : "−"}{plan.pct} %)</Box>
                            </Typography>
                            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                                Hoy en Meta: {plan.live != null ? fmt.money(plan.live) : "no se pudo leer"}
                            </Typography>
                        </Box>
                        {plan.problems.length > 0 ? (
                            <Box role="alert" sx={{ mb: 1.5 }}>
                                <Typography sx={{ fontSize: 13, fontWeight: 600, color: t.red }}>Así no se puede cambiar:</Typography>
                                {plan.problems.map((m, i) => <Typography key={i} sx={{ fontSize: 13, color: t.red, overflowWrap: "anywhere" }}>• {m}</Typography>)}
                            </Box>
                        ) : (
                            <Box sx={{ mb: 1.5 }}>
                                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>El sistema ya revisó:</Typography>
                                {plan.checks.map((m, i) => (
                                    <Stack key={i} direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 0.5 }}>
                                        <CheckRounded sx={{ fontSize: 16, color: t.green, mt: "2px" }} aria-hidden />
                                        <Typography sx={{ fontSize: 13, color: t.muted }}>{m}</Typography>
                                    </Stack>
                                ))}
                            </Box>
                        )}
                        {plan.simulated && (
                            <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 1 }}>SIMULADO: en esta PC no se toca Meta.</Typography>
                        )}
                        <Typography sx={{ fontSize: 13, color: t.muted }}>
                            {plan.mins?.length ? "Primero quita los gastos mínimos y, solo si los quitó todos, baja el presupuesto. " : ""}
                            Justo antes de cambiarlo, el sistema vuelve a mirar Meta. Después lo lee otra vez para confirmarlo; si no puede, te lo dice y no lo repite solo.
                        </Typography>
                    </>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: "wrap" }}>
                <Button onClick={onClose} disabled={sending} variant="outlined" sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button onClick={approve} disabled={!plan?.ready || sending} variant="contained" disableElevation
                    startIcon={sending ? <CircularProgress size={16} sx={{ color: "inherit" }} /> : <TuneRounded />} sx={{ ...inkSx(t), ...tapSx }}>
                    {sending ? "Cambiando…" : "Aprobar y cambiar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
