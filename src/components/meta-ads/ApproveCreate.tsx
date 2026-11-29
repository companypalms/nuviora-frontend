// src/components/meta-ads/ApproveCreate.tsx
// .192 (dueño, 2026-11-29: "si apruebo, entonces directamente modifica en meta… revivir anuncio"): en "Revive X" y en las
// misiones que duplican un batch de otra ciudad, el botón para que el sistema lo cree solo en Meta. Primero dice paso a paso
// qué va a crear (con el mismo post, en qué conjunto) y lo que lo impide; si algo falla a mitad, lo creado queda apagado y
// lo dice (no se reintenta solo, para no duplicar). La fila va con la clave de la misión + "#create".
import React, { useContext, useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { AddCircleOutlineRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { cardSx, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { ActionRow, ActionsContext } from "./approveBudgetState";
import { ActionStatus } from "./ApproveBudget";

type Plan = { on: boolean; simulated: boolean; type: "revive" | "duplicate"; where: string | null; title: string | null; steps: string[]; problems: string[]; ready: boolean };

const SUFFIX = "#create";

/** En la misión: el botón o, si ya se aprobó, cómo terminó. */
export const ApproveCreate: React.FC<{ itemKey: string; revive?: object | null; duplicate?: object[] | null; done?: boolean }> = ({ itemKey, revive, duplicate, done }) => {
    const t = useTokens();
    const { on, analysisId, actions, refresh } = useContext(ActionsContext);
    const [dialog, setDialog] = useState(false);
    const type = revive ? "revive" : duplicate?.length ? "duplicate" : null;
    if (!type || analysisId === null) return null;
    const key = `${itemKey}${SUFFIX}`;
    const mine = actions.find((a) => a.key === key);
    const canApprove = on && !done && !mine;
    if (!mine && !canApprove) return null;

    return (
        <Box sx={{ mt: 1.5 }}>
            {mine && <ActionStatus a={mine} />}
            {canApprove && (
                <Button variant="contained" disableElevation startIcon={<AddCircleOutlineRounded />} onClick={() => setDialog(true)} sx={{ ...inkSx(t), ...tapSx }}>
                    {type === "revive" ? "Aprobar y revivir en Meta" : "Aprobar y duplicar en Meta"}
                </Button>
            )}
            {dialog && <ApproveDialog analysisId={analysisId} actionKey={key} type={type} onClose={() => setDialog(false)} onDone={() => { setDialog(false); refresh(); }} />}
        </Box>
    );
};

/** Qué se va a crear, paso a paso; "Aprobar" solo si nada lo impide. */
const ApproveDialog: React.FC<{ analysisId: number; actionKey: string; type: "revive" | "duplicate"; onClose: () => void; onDone: () => void }> = ({ analysisId, actionKey, type, onClose, onDone }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [plan, setPlan] = useState<Plan | null>(null);
    const [error, setError] = useState<string[] | null>(null);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        api<Plan>("/meta/actions/plan", "POST", { analysis_id: analysisId, key: actionKey })
            .then(setPlan).catch((e) => setError([(e as Error).message]));
    }, [analysisId, actionKey]);

    const approve = async () => {
        setSending(true);
        setError(null);
        try {
            const r = await api<{ action: ActionRow }>("/meta/actions", "POST", { analysis_id: analysisId, key: actionKey });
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

    return (
        <Dialog open onClose={sending ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={phone} aria-labelledby="aprobar-crear">
            <DialogTitle id="aprobar-crear" sx={{ fontWeight: 600 }}>{type === "revive" ? "Aprobar y revivir en Meta" : "Aprobar y duplicar en Meta"}</DialogTitle>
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
                            <Typography sx={{ fontSize: 17, fontWeight: 600, mt: 0.25, overflowWrap: "anywhere" }}>{plan.title}</Typography>
                            <Box component="ol" sx={{ m: 0, mt: 1, pl: 2.5 }}>
                                {plan.steps.map((s, i) => <Typography key={i} component="li" sx={{ fontSize: 14, mt: 0.5, overflowWrap: "anywhere" }}>{s}</Typography>)}
                            </Box>
                        </Box>
                        {plan.problems.length > 0 && (
                            <Box role="alert" sx={{ mb: 1.5 }}>
                                <Typography sx={{ fontSize: 13, fontWeight: 600, color: t.red }}>Así no se puede:</Typography>
                                {plan.problems.map((m, i) => <Typography key={i} sx={{ fontSize: 13, color: t.red, overflowWrap: "anywhere" }}>• {m}</Typography>)}
                            </Box>
                        )}
                        {plan.simulated && <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 1 }}>SIMULADO: en esta PC no se toca Meta.</Typography>}
                        <Typography sx={{ fontSize: 13, color: t.muted }}>
                            Nunca borra nada. Si algo falla a mitad, lo que alcanzó a crearse queda apagado y te dice qué revisar.
                        </Typography>
                    </>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: "wrap" }}>
                <Button onClick={onClose} disabled={sending} variant="outlined" sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button onClick={approve} disabled={!plan?.ready || sending} variant="contained" disableElevation
                    startIcon={sending ? <CircularProgress size={16} sx={{ color: "inherit" }} /> : <AddCircleOutlineRounded />} sx={{ ...inkSx(t), ...tapSx }}>
                    {sending ? "Creando…" : "Aprobar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
