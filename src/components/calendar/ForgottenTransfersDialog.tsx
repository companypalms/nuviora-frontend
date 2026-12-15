// src/components/calendar/ForgottenTransfersDialog.tsx
// Plan «.238» (inventario-12; dueño, 14/12/2026; secciones/inventario › regla 99): «Traslados olvidados», ahí mismo desde «Tu
// día» («Resolver aquí»), con el diseño nuevo y pantalla completa en el celular. Cada traslado olvidado (más de 2 días «En
// tránsito» o más de 3 «Pendiente», también los de una compra cancelada) con su botón:
// - «Recibido»: el que va en tránsito entra al destino; el pendiente hacia otro almacén sale y llega de una vez.
// - «Salió» (pregunta 2 del dueño, la recomendada): el pendiente hacia una agencia sale; ella lo cuenta al llegar.
// - «Cancelar», con un motivo (si ya salió, la mercancía vuelve al origen).
// Cada botón confirma ahí mismo antes de mover nada. Si algo no se puede (un almacén apagado, una compra cancelada), el botón
// sale apagado con su porqué. Lo que se resuelve se va de la lista y «Tu día» se pone al día solo.
import React, { useCallback, useEffect, useId, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, Skeleton, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { CheckCircleRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { request } from "../../common/request";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { notifyAngleDecided, notifyCalendarChanged } from "./calendar";

type Forgotten = {
    id: number;
    status: "in_transit" | "pending" | "preparing";
    status_label: string;
    from: string;
    to: string;
    units: number;
    lines: string;
    since: string;
    days: number;
    action: "receive" | "dispatch";
    can_act: boolean;
    act_why: string | null;
    counts_on_arrival: boolean;
    can_cancel: boolean;
    cancel_why: string | null;
};

const QUICK = ["No se va a hacer", "Se movió con otro traslado", "Se creó por error"];

const call = async (url: string, method: "GET" | "POST", body?: unknown): Promise<{ ok: boolean; data?: unknown; message?: string }> => {
    try {
        const { status, response } = await request(url, method, body);
        const json = await response.json?.().catch(() => ({})) ?? {};
        const firstError = json.errors ? Object.values(json.errors as Record<string, string[]>)[0]?.[0] : undefined;
        const ok = status >= 200 && status < 300 && json.success !== false && json.status !== false;

        return { ok, data: json.data, message: firstError ?? json.message };
    } catch {
        return { ok: false, message: "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar." };
    }
};

/** Lo que dice el botón principal y su confirmación. */
const primaryOf = (r: Forgotten) => {
    if (r.action === "dispatch") {
        return {
            label: "Salió", yes: "Sí, salió",
            ask: `¿Ya salió de ${r.from}? Va en camino a ${r.to}.` + (r.counts_on_arrival ? " La agencia lo cuenta y lo firma al llegar." : " Cuando llegue, márcalo «Recibido» en «En camino»."),
        };
    }
    return r.status === "in_transit"
        ? { label: "Recibido", yes: "Sí, llegó", ask: `¿Llegó a ${r.to}? Entran ${plural(r.units, "pieza", "piezas")} a la venta ahí.` }
        : { label: "Recibido", yes: "Sí, llegó", ask: `Se marca que salió de ${r.from} y que llegó a ${r.to}, de una vez.` };
};

const TransferCard: React.FC<{ row: Forgotten; onDone: (id: number, message: string) => void }> = ({ row: r, onDone }) => {
    const t = useTokens();
    const [mode, setMode] = useState<"idle" | "act" | "cancel">("idle");
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const primary = primaryOf(r);
    const reasonOk = reason.trim().length >= 3;

    const run = async (kind: "act" | "cancel") => {
        setBusy(true);
        setError(null);
        const res = kind === "cancel"
            ? await call(`/inventory-transfers/${r.id}/cancel`, "POST", { reason: reason.trim() })
            : r.action === "dispatch"
                ? await call(`/inventory-transfers/${r.id}/send`, "POST", {})
                : await call(`/inventory-transfers/${r.id}/receive`, "POST", r.status === "in_transit" ? {} : { dispatch_too: true });
        setBusy(false);
        if (!res.ok) {
            setError(res.message ?? "inténtalo otra vez.");
            return;
        }
        onDone(r.id, res.message ?? "Listo.");
    };

    return (
        <Box component="li" sx={{ ...cardSx(t), p: 2, mb: 1, listStyle: "none" }}>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                <Dot color={t.amber} size={8} />
                <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>
                    {r.status_label} desde el {r.since} · {plural(r.days, "día", "días")}
                </Typography>
            </Stack>
            <Typography sx={{ fontSize: 15, fontWeight: 600, mt: 0.5, overflowWrap: "anywhere" }}>#{r.id} · {r.from} → {r.to}</Typography>
            {r.lines && <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{r.lines}</Typography>}

            {mode === "idle" && (
                <>
                    <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ mt: 1.25 }}>
                        <Button variant="contained" disableElevation disabled={!r.can_act} onClick={() => { setMode("act"); setError(null); }}
                            sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>{primary.label}</Button>
                        <Button variant="outlined" disabled={!r.can_cancel} onClick={() => { setMode("cancel"); setError(null); }}
                            sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                    </Stack>
                    {!r.can_act && r.act_why && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75, overflowWrap: "anywhere" }}>{r.act_why}</Typography>}
                    {!r.can_cancel && r.cancel_why && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75, overflowWrap: "anywhere" }}>{r.cancel_why}</Typography>}
                </>
            )}

            {mode === "act" && (
                <Box sx={{ mt: 1.25, p: 1.5, borderRadius: "10px", bgcolor: t.soft }}>
                    <Typography sx={{ fontSize: 14 }}>{primary.ask}</Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ mt: 1 }}>
                        <Button variant="contained" disableElevation disabled={busy} onClick={() => run("act")}
                            sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>{busy ? "Guardando…" : primary.yes}</Button>
                        <TextAction sx={{ fontSize: 14, minHeight: { xs: 48, sm: 0 } }} onClick={() => setMode("idle")}>Volver</TextAction>
                    </Stack>
                </Box>
            )}

            {mode === "cancel" && (
                <Box sx={{ mt: 1.25, p: 1.5, borderRadius: "10px", bgcolor: t.soft }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>¿Por qué se cancela?</Typography>
                    <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 0.75 }}>
                        {QUICK.map((q) => (
                            <Button key={q} size="small" variant={reason === q ? "contained" : "outlined"} disableElevation onClick={() => setReason(q)}
                                sx={{ ...(reason === q ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", fontSize: 13 }}>{q}</Button>
                        ))}
                    </Stack>
                    <TextField size="small" fullWidth label="U otro motivo" value={QUICK.includes(reason) ? "" : reason} onChange={(e) => setReason(e.target.value)}
                        inputProps={{ maxLength: 500 }} sx={{ mt: 1, bgcolor: t.card }} />
                    {r.status === "in_transit" && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>La mercancía vuelve a {r.from}.</Typography>}
                    <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ mt: 1 }}>
                        <Button variant="contained" disableElevation disabled={busy || !reasonOk} onClick={() => run("cancel")}
                            sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>{busy ? "Guardando…" : "Cancelar el traslado"}</Button>
                        <TextAction sx={{ fontSize: 14, minHeight: { xs: 48, sm: 0 } }} onClick={() => setMode("idle")}>Volver</TextAction>
                    </Stack>
                </Box>
            )}

            {error && (
                <Stack direction="row" spacing={0.75} alignItems="flex-start" role="alert" sx={{ mt: 1 }}>
                    <Box sx={{ pt: "6px" }}><Dot color={t.red} size={8} /></Box>
                    <Typography sx={{ fontSize: 14, color: t.red, overflowWrap: "anywhere" }}>No se guardó: {error}</Typography>
                </Stack>
            )}
        </Box>
    );
};

export const ForgottenTransfersDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
    const t = useTokens();
    const navigate = useNavigate();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const titleId = useId();
    const [rows, setRows] = useState<Forgotten[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [solved, setSolved] = useState(0);

    const load = useCallback(async () => {
        setError(null);
        setRows(null);
        const res = await call("/inventory-transfers/forgotten", "GET");
        if (res.ok && Array.isArray(res.data)) setRows(res.data as Forgotten[]);
        else setError(res.message ?? "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.");
    }, []);
    useEffect(() => {
        if (!open) return;
        setSolved(0);
        load();
    }, [open, load]);

    const done = (id: number, message: string) => {
        toast.success(message);
        setSolved((n) => n + 1);
        setRows((r) => (r ? r.filter((x) => x.id !== id) : r));
        notifyAngleDecided();
        notifyCalendarChanged();
    };

    let body: React.ReactNode;
    if (error) {
        body = (
            <DialogContent sx={{ pt: 3 }}>
                <Typography role="alert" sx={{ fontSize: 15 }}>No se pudo abrir: {error}</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                    <Button variant="outlined" onClick={load} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Intentar de nuevo</Button>
                    <Button onClick={onClose} sx={{ color: t.muted, ...tapSx, textTransform: "none" }}>Cerrar</Button>
                </Stack>
            </DialogContent>
        );
    } else if (!rows) {
        body = (
            <DialogContent sx={{ pt: 3 }} aria-busy="true" aria-label="Cargando">
                <Skeleton variant="text" width="50%" height={32} />
                {[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={120} sx={{ mt: 1.5 }} />)}
            </DialogContent>
        );
    } else if (rows.length === 0) {
        body = (
            <>
                <DialogContent sx={{ textAlign: "center", pt: 4 }}>
                    <CheckCircleRounded sx={{ fontSize: 40, color: t.green }} />
                    <Typography id={titleId} component="h2" role="status" sx={{ fontSize: 18, fontWeight: 600, mt: 1, color: t.green }}>
                        Listo: no queda ningún traslado olvidado.
                    </Typography>
                    {solved > 0 && <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Resolviste {plural(solved, "traslado", "traslados")}.</Typography>}
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button variant="contained" disableElevation onClick={onClose} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", flex: { xs: 1, sm: "none" } }}>Cerrar</Button>
                </DialogActions>
            </>
        );
    } else {
        body = (
            <>
                <DialogContent sx={{ pt: 2.5 }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{plural(rows.length, "por resolver", "por resolver")}{solved ? ` · resolviste ${solved}` : ""}</Typography>
                    <Typography id={titleId} component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>Traslados olvidados</Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 1.5 }}>
                        Márcalo «Recibido» si ya llegó o «Cancelar» si no se va a hacer. Los que van a una agencia se marcan «Salió»: ella los cuenta al llegar.
                    </Typography>
                    <Box component="ul" sx={{ m: 0, p: 0 }}>
                        {rows.map((r) => <TransferCard key={r.id} row={r} onDone={done} />)}
                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 2, justifyContent: "space-between" }}>
                    <TextAction sx={{ fontSize: 14, minHeight: { xs: 48, sm: 0 } }} onClick={() => navigate("/inventory/in-transit")}>Ir a En camino</TextAction>
                    <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cerrar</Button>
                </DialogActions>
            </>
        );
    }

    return (
        <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth maxWidth={error || (rows && rows.length === 0) ? "xs" : "sm"}
            {...(rows && !error ? { "aria-labelledby": titleId } : { "aria-label": "Traslados olvidados" })}
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            {body}
        </Dialog>
    );
};
