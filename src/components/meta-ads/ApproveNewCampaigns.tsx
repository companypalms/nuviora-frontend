// src/components/meta-ads/ApproveNewCampaigns.tsx
// .193 (dueño, 2026-11-29: "si apruebo, entonces directamente modifica en meta… montar batch, montar campaña"): en "Lanza el
// testeo" de un producto nuevo, el botón para que el sistema monte solo una campaña APAGADA en cada ciudad (en la cuenta que
// elijas) con los batches del testeo. Antes eliges la cuenta de cada ciudad y apruebas el texto, el título y el link de los
// anuncios (el texto lo puede proponer la IA con la ficha). Las campañas las prendes tú cuando estén todos sus batches.
// La fila va con la clave de la misión + "#campaigns"; si una ciudad falla, «Aprobar» otra vez hace solo las que faltan.
import React, { useCallback, useContext, useEffect, useState } from "react";
import {
    Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import { AutoAwesomeRounded, RocketLaunchRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { api } from "./metaAds";
import { cardSx, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { ActionRow, ActionsContext } from "./approveBudgetState";
import { ActionStatus } from "./ApproveBudget";
import { UploadsContext } from "./autoUploadState";
import { UploadLines } from "./AutoUpload";

type City = { city: string; account_id: number | null; name: string; template: { adset: string; campaign: string | null } | null; done: boolean; problems: string[] };
type Plan = {
    on: boolean; upload_on: boolean; simulated: boolean; where: string | null; title: string | null; product: string;
    budget: number | null; min: number | null;
    accounts: { id: number; name: string; connection: string | null }[];
    cities: City[];
    batches: { code: string; adset: string; ads: { code: string | null; name: string | null; file_ok: boolean; file_note: string | null }[] }[];
    link: string | null; steps: string[]; problems: string[]; ready: boolean; action: ActionRow | null;
};

const SUFFIX = "#campaigns";

/** En la misión: el botón o, si ya se aprobó, cómo terminó y cómo van sus subidas. */
export const ApproveNewCampaigns: React.FC<{ itemKey: string; newCampaigns?: object | null; done?: boolean }> = ({ itemKey, newCampaigns, done }) => {
    const t = useTokens();
    const { on, analysisId, actions, refresh } = useContext(ActionsContext);
    const { uploads, refresh: refreshUploads } = useContext(UploadsContext);
    const [dialog, setDialog] = useState(false);
    if (!newCampaigns || analysisId === null) return null;
    const key = `${itemKey}${SUFFIX}`;
    const mine = actions.find((a) => a.key === key);
    const rows = uploads.filter((u) => u.key === key);
    // Se aprueba una vez; si una ciudad falló, otra vez hace solo las que faltan
    const canApprove = on && !done && (!mine || mine.can_retry);
    if (!mine && !canApprove) return null;

    return (
        <Box sx={{ mt: 1.5 }}>
            {mine && <Box sx={{ mb: 0.75 }}><ActionStatus a={mine} /></Box>}
            <UploadLines rows={rows} />
            {canApprove && (
                <Button variant="contained" disableElevation startIcon={<RocketLaunchRounded />} onClick={() => setDialog(true)} sx={{ ...inkSx(t), ...tapSx }}>
                    {mine ? "Aprobar las que faltan" : "Aprobar y montar en Meta"}
                </Button>
            )}
            {dialog && (
                <ApproveDialog analysisId={analysisId} actionKey={key} onClose={() => setDialog(false)}
                    onDone={() => { setDialog(false); refresh(); refreshUploads(); }} />
            )}
        </Box>
    );
};

/** La cuenta de cada ciudad, el texto de los anuncios y lo que se va a crear; "Aprobar" solo si nada lo impide. */
const ApproveDialog: React.FC<{ analysisId: number; actionKey: string; onClose: () => void; onDone: () => void }> = ({ analysisId, actionKey, onClose, onDone }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [plan, setPlan] = useState<Plan | null>(null);
    const [accounts, setAccounts] = useState<Record<string, number>>({});
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [link, setLink] = useState<string | null>(null);
    const [error, setError] = useState<string[] | null>(null);
    const [loading, setLoading] = useState(true);
    const [writing, setWriting] = useState(false);
    const [sending, setSending] = useState(false);

    const load = useCallback((chosen: Record<string, number>) => {
        setLoading(true);
        api<Plan>("/meta/actions/plan", "POST", { analysis_id: analysisId, key: actionKey, accounts: chosen })
            .then((p) => { setPlan(p); setLink((l) => l ?? p.link ?? ""); })
            .catch((e) => setError([(e as Error).message]))
            .finally(() => setLoading(false));
    }, [analysisId, actionKey]);

    useEffect(() => { load({}); }, [load]);

    const choose = (city: string, id: number) => {
        const next = { ...accounts, [city]: id };
        setAccounts(next);
        load(next);
    };

    const propose = async () => {
        setWriting(true);
        try {
            const r = await api<{ title: string; body: string }>("/meta/actions/ad-text", "POST", { analysis_id: analysisId, key: actionKey });
            setTitle(r.title);
            setBody(r.body);
        } catch (e) {
            toast.error((e as Error).message);
        } finally {
            setWriting(false);
        }
    };

    const approve = async () => {
        setSending(true);
        setError(null);
        try {
            const r = await api<{ action: ActionRow }>("/meta/actions", "POST", { analysis_id: analysisId, key: actionKey, accounts, title, body, link });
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

    const missing = [!body.trim() && "el texto del anuncio", !(link ?? "").trim() && "el link de la página"].filter(Boolean) as string[];
    const busy = loading || sending;

    return (
        <Dialog open onClose={sending ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={phone} aria-labelledby="aprobar-campanas">
            <DialogTitle id="aprobar-campanas" sx={{ fontWeight: 600 }}>Aprobar y montar en Meta</DialogTitle>
            <DialogContent>
                {!plan && !error && <Stack alignItems="center" sx={{ py: 4 }}><CircularProgress size={26} sx={{ color: t.muted }} /></Stack>}
                {error && (
                    <Box role="alert" sx={{ p: "10px 12px", borderRadius: "8px", border: `1px solid ${t.red}`, mb: 2 }}>
                        {error.map((m, i) => <Typography key={i} sx={{ fontSize: 14, color: t.red, overflowWrap: "anywhere" }}>{m}</Typography>)}
                    </Box>
                )}
                {plan && (
                    <>
                        <Box sx={{ ...cardSx(t), p: "14px 16px", mb: 2 }}>
                            {plan.where && <Typography sx={{ fontSize: 13, color: t.muted }}>{plan.where}</Typography>}
                            <Typography sx={{ fontSize: 17, fontWeight: 600, mt: 0.25, overflowWrap: "anywhere" }}>{plan.title}</Typography>
                            <Box component="ol" sx={{ m: 0, mt: 1, pl: 2.5 }}>
                                {plan.steps.map((s, i) => <Typography key={i} component="li" sx={{ fontSize: 14, mt: 0.5, overflowWrap: "anywhere" }}>{s}</Typography>)}
                            </Box>
                        </Box>

                        <Section n={1} title="La cuenta de cada ciudad">
                            {plan.cities.map((c) => (
                                <Box key={c.city} sx={{ py: 1, borderBottom: `1px solid ${t.line}`, "&:last-child": { borderBottom: 0 } }}>
                                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between">
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{c.city}</Typography>
                                            <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{c.name}</Typography>
                                        </Box>
                                        {c.done ? (
                                            <Typography sx={{ fontSize: 13, color: t.green, fontWeight: 600, flexShrink: 0 }}>Ya creada</Typography>
                                        ) : (
                                            <TextField select size="small" label="Cuenta" value={c.account_id ?? ""} disabled={busy}
                                                onChange={(e) => choose(c.city, Number(e.target.value))} sx={{ minWidth: 200, flexShrink: 0 }}>
                                                {plan.accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}{a.connection ? ` · ${a.connection}` : ""}</MenuItem>)}
                                            </TextField>
                                        )}
                                    </Stack>
                                    {!c.done && c.template && (
                                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>
                                            Copia la ubicación, el píxel y la página de «{c.template.adset}»{c.template.campaign ? ` (${c.template.campaign})` : ""}.
                                        </Typography>
                                    )}
                                    {c.problems.map((m, i) => <Typography key={i} sx={{ fontSize: 13, color: t.red, mt: 0.5, overflowWrap: "anywhere" }}>• {m}</Typography>)}
                                </Box>
                            ))}
                        </Section>

                        <Section n={2} title="El texto de los anuncios">
                            <Typography sx={{ fontSize: 13, color: t.muted, mb: 1.5 }}>
                                El mismo texto va en todos los anuncios del testeo. Escríbelo tú o pide una propuesta y cámbiala si quieres.
                            </Typography>
                            <Button variant="outlined" onClick={propose} disabled={writing || sending}
                                startIcon={writing ? <CircularProgress size={16} sx={{ color: "inherit" }} /> : <AutoAwesomeRounded />} sx={{ ...lineSx(t), ...tapSx, mb: 2 }}>
                                {writing ? "Escribiendo…" : "Proponer con IA"}
                            </Button>
                            <TextField label="Texto principal" value={body} onChange={(e) => setBody(e.target.value)} multiline minRows={4} fullWidth
                                disabled={sending} inputProps={{ maxLength: 3000 }} sx={{ mb: 2 }} />
                            <TextField label="Título" value={title} onChange={(e) => setTitle(e.target.value)} fullWidth disabled={sending}
                                helperText="Corto: la promesa principal." inputProps={{ maxLength: 255 }} sx={{ mb: 2 }} />
                            <TextField label="Link de la página" value={link ?? ""} onChange={(e) => setLink(e.target.value)} fullWidth disabled={sending}
                                helperText="La página del producto en tu tienda." inputProps={{ maxLength: 1000, inputMode: "url" }} />
                        </Section>

                        <Section n={3} title={`Los batches (${plural(plan.batches.length, "batch", "batches")} en cada campaña)`}>
                            {plan.batches.map((b) => (
                                <Box key={b.code} sx={{ py: 0.75, borderBottom: `1px solid ${t.line}`, "&:last-child": { borderBottom: 0 } }}>
                                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{b.adset}</Typography>
                                    {b.ads.map((a, i) => (
                                        <Typography key={i} sx={{ fontSize: 13, color: a.file_ok ? t.muted : t.red, overflowWrap: "anywhere" }}>
                                            {a.name ?? a.code} · {a.file_ok ? "archivo listo" : a.file_note}
                                        </Typography>
                                    ))}
                                </Box>
                            ))}
                        </Section>

                        {plan.problems.length > 0 && (
                            <Box role="alert" sx={{ mb: 1.5 }}>
                                <Typography sx={{ fontSize: 13, fontWeight: 600, color: t.red }}>Así no se puede:</Typography>
                                {plan.problems.map((m, i) => <Typography key={i} sx={{ fontSize: 13, color: t.red, overflowWrap: "anywhere" }}>• {m}</Typography>)}
                            </Box>
                        )}
                        {plan.simulated && <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 1 }}>SIMULADO: en esta PC no se toca Meta.</Typography>}
                        <Typography sx={{ fontSize: 13, color: t.muted }}>
                            Las campañas se crean APAGADAS: no gastan nada hasta que tú las prendas. Nunca borra nada. Si una ciudad falla, las otras quedan y «Aprobar» otra vez hace solo las que faltan.
                        </Typography>
                    </>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: "wrap" }}>
                {plan?.ready && missing.length > 0 && (
                    <Typography sx={{ fontSize: 13, color: t.muted, mr: "auto" }}>Falta {missing.join(" y ")}.</Typography>
                )}
                <Button onClick={onClose} disabled={sending} variant="outlined" sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button onClick={approve} disabled={!plan?.ready || missing.length > 0 || busy} variant="contained" disableElevation
                    startIcon={sending ? <CircularProgress size={16} sx={{ color: "inherit" }} /> : <RocketLaunchRounded />} sx={{ ...inkSx(t), ...tapSx }}>
                    {sending ? "Montando…" : "Aprobar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

/** Un paso del diálogo, numerado. */
const Section: React.FC<{ n: number; title: string; children: React.ReactNode }> = ({ n, title, children }) => {
    const t = useTokens();
    return (
        <Box component="section" aria-label={title} sx={{ mb: 2.5 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <Box aria-hidden sx={{ width: 22, height: 22, borderRadius: "50%", bgcolor: t.ink, color: t.onInk, fontSize: 12, fontWeight: 600,
                    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{n}</Box>
                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>{title}</Typography>
            </Stack>
            {children}
        </Box>
    );
};
