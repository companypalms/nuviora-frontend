// src/components/meta-ads/ApproveOff.tsx
// .191 (dueño, 2026-11-29: "si apruebo, entonces directamente modifica en meta"): en una misión que apaga algo (los
// anuncios de unos creativos, los que se podan, la campaña entera o el gasto mínimo de unos batches), el botón para que el
// sistema lo haga solo. Primero muestra la lista exacta, leída en Meta en ese momento (lo que ya está apagado se salta), y
// lo que lo impide; al aprobar, lo apaga uno por uno, lo confirma y, si la misión solo apagaba, queda hecha.
import React, { useContext, useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { PowerSettingsNewRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api, fmt } from "./metaAds";
import { cardSx, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { ActionRow, ActionsContext, TurnOffTarget } from "./approveBudgetState";
import { ActionStatus } from "./ApproveBudget";

type Target = { id: string; name: string | null; adset: string | null; level: "ad" | "adset" | "campaign"; todo: boolean; note: string | null; min: number | null };
type Plan = {
    on: boolean;
    simulated: boolean;
    type: TurnOffTarget["type"];
    where: string | null;
    title: string | null;
    targets: Target[];
    problems: string[];
    ready: boolean;
};

/** El verbo de cada tipo, para el botón y la ventana. */
const VERB: Record<TurnOffTarget["type"], { button: string; title: string; does: (n: number) => string }> = {
    creatives: { button: "Aprobar y apagar en Meta", title: "Aprobar y apagar en Meta", does: (n) => `Se ${n === 1 ? "apaga" : "apagan"} ${plural(n, "anuncio", "anuncios")}` },
    ads: { button: "Aprobar y apagar en Meta", title: "Aprobar y apagar en Meta", does: (n) => `Se ${n === 1 ? "apaga" : "apagan"} ${plural(n, "anuncio", "anuncios")}` },
    campaign: { button: "Aprobar y pausar en Meta", title: "Aprobar y pausar la campaña en Meta", does: () => "Se pausa la campaña" },
    min_spend: { button: "Aprobar y quitar en Meta", title: "Aprobar y quitar el gasto mínimo en Meta", does: (n) => `Se quita el gasto mínimo de ${plural(n, "conjunto", "conjuntos")}` },
};

/** En la misión: el botón o, si ya se aprobó, cómo terminó (con "Volver a intentar" si faltó algo). */
export const ApproveOff: React.FC<{ itemKey: string; turnOff?: TurnOffTarget | null; done?: boolean }> = ({ itemKey, turnOff, done }) => {
    const t = useTokens();
    const { on, analysisId, actions, refresh } = useContext(ActionsContext);
    const [dialog, setDialog] = useState(false);
    if (!turnOff || analysisId === null) return null;
    const mine = actions.find((a) => a.key === itemKey);
    const canApprove = on && !done && (!mine || mine.can_retry);
    if (!mine && !canApprove) return null;
    const verb = VERB[turnOff.type];

    return (
        <Box sx={{ mt: 1.5 }}>
            {mine && <ActionStatus a={mine} />}
            {canApprove && (
                <Button variant="contained" disableElevation startIcon={<PowerSettingsNewRounded />} onClick={() => setDialog(true)} sx={{ ...inkSx(t), ...tapSx, mt: mine ? 1 : 0 }}>
                    {mine ? "Volver a intentar" : verb.button}
                </Button>
            )}
            {dialog && <ApproveDialog analysisId={analysisId} itemKey={itemKey} type={turnOff.type} onClose={() => setDialog(false)} onDone={() => { setDialog(false); refresh(); }} />}
        </Box>
    );
};

/** La lista exacta, leída en Meta ahora; "Aprobar" solo si nada lo impide. */
const ApproveDialog: React.FC<{ analysisId: number; itemKey: string; type: TurnOffTarget["type"]; onClose: () => void; onDone: () => void }> = ({ analysisId, itemKey, type, onClose, onDone }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [plan, setPlan] = useState<Plan | null>(null);
    const [error, setError] = useState<string[] | null>(null);
    const [sending, setSending] = useState(false);
    const verb = VERB[type];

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

    const todo = plan?.targets.filter((x) => x.todo) ?? [];
    return (
        <Dialog open onClose={sending ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={phone} aria-labelledby="aprobar-apagar">
            <DialogTitle id="aprobar-apagar" sx={{ fontWeight: 600 }}>{verb.title}</DialogTitle>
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
                            {plan.where && <Typography sx={{ fontSize: 13, color: t.muted }}>{plan.where}</Typography>}
                            <Typography sx={{ fontSize: 17, fontWeight: 600, mt: 0.25 }}>{todo.length ? verb.does(todo.length) : "No queda nada por hacer"}</Typography>
                            <Stack spacing={0.75} sx={{ mt: 1.25 }}>
                                {plan.targets.map((x) => (
                                    <Stack key={x.id} direction="row" spacing={1} alignItems="flex-start">
                                        <Box sx={{ mt: "6px", display: "flex" }}><Dot color={x.todo ? t.ink : t.gray} size={7} /></Box>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 14, color: x.todo ? t.ink : t.faint, overflowWrap: "anywhere" }}>
                                                {x.name ?? x.id}{x.level === "ad" && x.adset ? <Box component="span" sx={{ color: t.muted }}> · {x.adset}</Box> : null}
                                                {x.min != null ? <Box component="span" sx={{ color: t.muted }}> · mínimo {fmt.money(x.min)} por día</Box> : null}
                                            </Typography>
                                            {x.note && <Typography sx={{ fontSize: 13, color: t.muted }}>{x.note}: no se toca.</Typography>}
                                        </Box>
                                    </Stack>
                                ))}
                            </Stack>
                        </Box>
                        {plan.problems.length > 0 && (
                            <Box role="alert" sx={{ mb: 1.5 }}>
                                <Typography sx={{ fontSize: 13, fontWeight: 600, color: t.red }}>Así no se puede:</Typography>
                                {plan.problems.map((m, i) => <Typography key={i} sx={{ fontSize: 13, color: t.red, overflowWrap: "anywhere" }}>• {m}</Typography>)}
                            </Box>
                        )}
                        {plan.simulated && <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 1 }}>SIMULADO: en esta PC no se toca Meta.</Typography>}
                        <Typography sx={{ fontSize: 13, color: t.muted }}>
                            Solo apaga: nunca borra nada. Lo que ya está apagado se salta, y lo que entró después del análisis no se toca. Después lo lee otra vez para confirmarlo.
                        </Typography>
                    </>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: "wrap" }}>
                <Button onClick={onClose} disabled={sending} variant="outlined" sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button onClick={approve} disabled={!plan?.ready || sending} variant="contained" disableElevation
                    startIcon={sending ? <CircularProgress size={16} sx={{ color: "inherit" }} /> : <PowerSettingsNewRounded />} sx={{ ...inkSx(t), ...tapSx }}>
                    {sending ? "Haciéndolo…" : "Aprobar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
