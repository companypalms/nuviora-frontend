// src/components/inventory/alarms/SecurityAlarmsDialog.tsx
// S8 · Las alarmas de robo (estudios/ESTUDIO-SEGURIDAD-INVENTARIO-MOTORIZADOS-14-12-2026.md, parte 4; dueño, 15/12/2026:
// «Primero quiero que hagamos todo lo que acabas de decir… Entonces vamos a hacerlo ya»). La abre «Tu día» con «Decidir aquí»
// («Seguridad del inventario: N por decidir»), sin cambiar de página: cada alarma con su prueba, «Es real» o «Falsa alarma»
// y, si es de un pedido, «Ver el pedido». La pregunta de la ventana: «¿Es real o es una falsa alarma?». Cerrar no cambia
// nada: lo que no marcaste sigue ahí. Nunca mueve stock ni cobra.
// Cierre de la .229: la tarea de «Tu día» también suma las posibles ventas no reportadas (S5, se deciden en «Piezas en la
// calle»); por eso aquí arriba dice «alarmas de robo»: su número es solo el de las alarmas.
import React, { useCallback, useEffect, useId, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, Skeleton, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { CheckCircleRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { countsApi, type AlarmsState, type WatchAlert } from "../counts/countsApi";
import { notifyCalendarChanged } from "../../calendar/calendar";
import { OrderDialog } from "../../orders/OrderDialog";


type Data = { state: AlarmsState; open: WatchAlert[] };

/** Una alarma con su prueba y sus dos botones. */
const AlarmCard = ({ alert: a, busy, onDecide, onOrder }: { alert: WatchAlert; busy: boolean; onDecide: (status: "real" | "false_alarm") => void; onOrder: (id: number) => void }) => {
    const t = useTokens();
    const grave = a.score >= 80;
    return (
        <Box component="li" sx={{ ...cardSx(t), p: 2, mb: 1, listStyle: "none" }}>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                <Dot color={grave ? t.red : t.amber} size={8} />
                <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{grave ? "Grave" : "Revisar"} · {a.kind_label} · {a.when}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 15, fontWeight: 600, mt: 0.5, overflowWrap: "anywhere" }}>{a.title}</Typography>
            {a.evidence.quote && <Typography sx={{ fontSize: 14, mt: 0.5, fontStyle: "italic", overflowWrap: "anywhere" }}>«{a.evidence.quote}»</Typography>}
            {a.evidence.lines.map((l, i) => <Typography key={i} sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{l}</Typography>)}
            {a.learned && <Typography sx={{ fontSize: 12, mt: 0.5 }}>Lo que decidiste antes: {a.learned}</Typography>}
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ mt: 1.25 }}>
                <Button variant="contained" disableElevation disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }} onClick={() => onDecide("real")}>Es real</Button>
                <Button variant="outlined" disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }} onClick={() => onDecide("false_alarm")}>Falsa alarma</Button>
                {a.order_id && <TextAction sx={{ fontSize: 14, ml: { sm: "auto" }, minHeight: { xs: 48, sm: 0 } }} onClick={() => onOrder(a.order_id as number)}>Ver el pedido</TextAction>}
            </Stack>
        </Box>
    );
};

export const SecurityAlarmsDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
    const t = useTokens();
    const navigate = useNavigate();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const [data, setData] = useState<Data | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState<number | null>(null);
    const [done, setDone] = useState({ real: 0, falsa: 0 });
    const [order, setOrder] = useState<number | null>(null);
    const titleId = useId(); // revisión: la ventana se anuncia con su pregunta (regla 42 de diseño)
    // Revisión: la ventana trae hasta 50; si decides esas y en el servidor quedan más, vuelve a pedirlas (antes decía «Decidiste todas»)
    const [sinceLoad, setSinceLoad] = useState(0);

    const load = useCallback(async () => {
        setError(null);
        setSinceLoad(0);
        const res = await countsApi.alarms();
        if (res.ok && res.data) setData(res.data);
        else setError(res.message ?? "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.");
    }, []);
    useEffect(() => {
        if (!open) return;
        setData(null);
        setDone({ real: 0, falsa: 0 });
        load();
    }, [open, load]);

    const decide = async (a: WatchAlert, status: "real" | "false_alarm") => {
        setBusy(a.id);
        const res = await countsApi.decideAlert(a.id, status);
        setBusy(null);
        if (!res.ok) {
            toast.error(`No se guardó: ${res.message ?? "inténtalo otra vez."}`);
            return;
        }
        toast.success(res.message ?? "Anotado.");
        const decidedNow = sinceLoad + 1;
        setSinceLoad(decidedNow);
        const rest = (data?.open ?? []).filter((x) => x.id !== a.id);
        setDone((s) => (status === "real" ? { ...s, real: s.real + 1 } : { ...s, falsa: s.falsa + 1 }));
        notifyCalendarChanged();
        if (rest.length === 0 && data && data.state.open > decidedNow) {
            setData(null); // quedan más en el servidor: las trae
            load();
            return;
        }
        setData((d) => (d ? { ...d, open: d.open.filter((x) => x.id !== a.id) } : d));
    };

    const left = data?.open.length ?? 0;
    const pending = data ? Math.max(left, data.state.open - sinceLoad) : 0; // las que quedan en el servidor (la ventana trae hasta 50)
    const decided = done.real + done.falsa;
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
    } else if (!data) {
        body = (
            <DialogContent sx={{ pt: 3 }} aria-busy="true" aria-label="Cargando">
                <Skeleton variant="text" width="50%" height={32} />
                {[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={130} sx={{ mt: 1.5 }} />)}
            </DialogContent>
        );
    } else if (left === 0) {
        body = (
            <>
                <DialogContent sx={{ textAlign: "center", pt: 4 }}>
                    <CheckCircleRounded sx={{ fontSize: 40, color: t.green }} />
                    <Typography id={titleId} component="h2" role="status" sx={{ fontSize: 18, fontWeight: 600, mt: 1 }}>{decided > 0 ? "Decidiste todas las alarmas" : "No hay alarmas por decidir"}</Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                        {decided > 0 ? [done.real ? plural(done.real, "real", "reales") : "", done.falsa ? plural(done.falsa, "falsa alarma", "falsas alarmas") : ""].filter(Boolean).join(" y ") + ". Las ves en «Conteos de las agencias» › Vigilante."
                            : data.state.on ? "Cuando el sistema vea algo raro, aparece aquí." : "Las alarmas de robo están apagadas: se encienden en «Piezas en la calle» o en «Conteos de las agencias»."}
                    </Typography>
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
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Seguridad del inventario · alarmas de robo · {plural(pending, "por decidir", "por decidir")}{decided ? ` · decidiste ${decided}` : ""}</Typography>
                    <Typography id={titleId} component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>¿Es real o es una falsa alarma?</Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 1.5 }}>
                        Mira la prueba de cada una (y el pedido, si hace falta). Marcar no mueve stock, no cobra y no le dice nada a la agencia ni al cliente.
                    </Typography>
                    <Box component="ul" sx={{ m: 0, p: 0 }}>
                        {data.open.map((a) => <AlarmCard key={a.id} alert={a} busy={busy === a.id} onDecide={(s) => decide(a, s)} onOrder={setOrder} />)}
                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 2, justifyContent: "space-between" }}>
                    <TextAction sx={{ fontSize: 14, minHeight: { xs: 48, sm: 0 } }} onClick={() => navigate("/conteos-agencias")}>Ir al vigilante</TextAction>
                    <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cerrar</Button>
                </DialogActions>
            </>
        );
    }

    return (
        <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth maxWidth={error || (data && left === 0) ? "xs" : "sm"}
            {...(data && !error ? { "aria-labelledby": titleId } : { "aria-label": "Seguridad del inventario" })}
            PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            {body}
            {order !== null && <OrderDialog id={order} open setOpen={(v) => { if (!v) setOrder(null); }} />}
        </Dialog>
    );
};
