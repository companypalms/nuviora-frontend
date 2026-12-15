// src/components/clients/ClientSwitchesCard.tsx
// CLIENTE (S4 y S9 del estudio de la seguridad del inventario; dueño, 15/12/2026): los dos interruptores de lo que el sistema le
// escribe al cliente, arriba de «Piezas en la calle». Revisión 2 (dueño: «dame la versión ya con los interruptores encendidos»):
// al publicar quedan encendidos. Encendidos, si Meta todavía no aprueba la plantilla («Activa»), no se manda nada y aquí se dice,
// con el estado de cada plantilla. Con el flujo viejo de n8n, la pregunta no sale (al cliente le llega «cancelado_basico»).
import { useCallback, useEffect, useState } from "react";
import { Box, Button, Dialog, Skeleton, Stack, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { cardSx, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { clientsApi, type ClientSwitch } from "./clientsApi";

/** Qué hace cada interruptor, en palabras simples (lo que se le explica al dueño antes de encender). */
const ABOUT: Record<ClientSwitch["key"], { what: string; confirm: string[] }> = {
    question: {
        what: "1 a 3 horas después de que la vendedora cancela (o se rechaza) un pedido que salió con el motorizado, el cliente recibe «¿Te lo entregaron?» con 3 botones. Si toca «Sí, me lo entregaron», te llega a ti y a la líder de vendedoras.",
        confirm: [
            // CLIENTE (revisión 2): con el flujo viejo de n8n, al cliente le llega «cancelado_basico» y la pregunta no sale (nunca los dos)
            "Sale cuando tu n8n tiene el flujo nuevo, el que no le manda «cancelado_basico» a estos pedidos. Con el viejo, al cliente le llega «cancelado_basico» y la pregunta no sale: nunca le llegan los dos.",
            "Sale solo con la tienda abierta, a una hora al azar, una vez por salida. Nunca en encomiendas.",
            "Solo el botón «Sí, me lo entregaron» de esa pregunta dispara «gracias_por_avisarnos» y la alarma. Lo que el cliente escriba lo lee una persona.",
            "La agencia nunca se entera de lo que respondió el cliente.",
        ],
    },
    pay: {
        what: "Cuando un pedido que paga por pago móvil pasa a «En ruta», el cliente recibe la cuenta de la tienda y el monto en bolívares, con la nota de pagar solo a esa cuenta.",
        confirm: [
            "Nunca le dice el monto en dólares, la tasa ni el BCV: el monto va en bolívares, calculado por el sistema al mandarlo.",
            "Una vez por pedido; si le cambias la cuenta, le llega otra vez con la nueva.",
            "No va a encomiendas ni a quien ya pagó por adelantado.",
        ],
    },
};

const since = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)} a las ${s.slice(11, 16)}` : null);

const SwitchRow = ({ state, onChanged, first }: { state: ClientSwitch; onChanged: () => void; first: boolean }) => {
    const t = useTokens();
    const [confirm, setConfirm] = useState<boolean | null>(null);
    const [busy, setBusy] = useState(false);
    const waiting = state.on && !state.ready;
    const color = !state.on ? t.gray : waiting ? t.amber : t.green;
    const save = async () => {
        setBusy(true);
        const res = await clientsApi.toggle(state.key, !!confirm);
        setBusy(false);
        if (res.ok) {
            toast.success(res.message ?? "Listo.");
            setConfirm(null);
            onChanged();
        } else {
            toast.error(res.message ?? "No se pudo cambiar.");
        }
    };

    return (
        <Box sx={{ px: 2, py: 1.75, borderTop: first ? "none" : `1px solid ${t.line}` }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Dot color={color} />
                        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                            «{state.label}» {state.on ? (waiting ? "encendido, esperando a Meta" : `encendido${since(state.since) ? ` desde el ${since(state.since)}` : ""}`) : "apagado"}
                        </Typography>
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{ABOUT[state.key].what}</Typography>
                    {/* El estado de cada plantilla en Meta: sin «Activa», no manda nada */}
                    <Stack spacing={0.25} sx={{ mt: 0.75 }}>
                        {state.templates.map((tp) => (
                            <Stack key={tp.name} direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 12, color: t.ink, minWidth: 0 }}>
                                <Dot color={tp.active ? t.green : t.amber} size={8} />
                                <Box component="span" sx={{ overflowWrap: "anywhere" }}>{tp.name}: {tp.active ? "«Activa» en Meta" : tp.status}</Box>
                            </Stack>
                        ))}
                    </Stack>
                    {waiting && (
                        <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                            Mientras la plantilla no esté «Activa», no se le manda nada al cliente.
                        </Typography>
                    )}
                    {/* Revisión 2: la pregunta no sale mientras n8n tenga el flujo viejo (al cliente le llega «cancelado_basico») */}
                    {state.on && (state.n8n_old ?? 0) > 0 && (
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.5 }}>
                            <Dot color={t.amber} size={8} />
                            <Typography sx={{ fontSize: 12, color: t.ink }}>
                                {state.n8n_old === 1 ? "1 pregunta no salió" : `${state.n8n_old} preguntas no salieron`} en los últimos 7 días porque tu n8n todavía tiene el flujo viejo (al cliente le llegó «cancelado_basico»). Importa el flujo nuevo.
                            </Typography>
                        </Stack>
                    )}
                </Box>
                <Button variant={state.on ? "outlined" : "contained"} disableElevation onClick={() => setConfirm(!state.on)}
                    sx={{ ...(state.on ? lineSx(t) : inkSx(t)), ...tapSx, textTransform: "none", flexShrink: 0 }}>
                    {state.on ? "Apagar" : "Encender"}
                </Button>
            </Stack>
            <Dialog open={confirm !== null} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { p: 2.5, borderRadius: "14px" } }}>
                <Typography sx={{ fontSize: 18, fontWeight: 600 }}>{confirm ? `¿Encender «${state.label}»?` : `¿Apagar «${state.label}»?`}</Typography>
                {confirm ? (
                    <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, fontSize: 14, color: t.ink, "& li": { mt: 0.5 } }}>
                        {ABOUT[state.key].confirm.map((line) => <li key={line}>{line}</li>)}
                    </Box>
                ) : (
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>No se le manda nada más al cliente. Lo que ya se mandó queda en su chat.</Typography>
                )}
                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
                    <Button onClick={() => setConfirm(null)} disabled={busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                    <Button onClick={save} disabled={busy} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                        {busy ? "Guardando…" : confirm ? "Encender" : "Apagar"}
                    </Button>
                </Stack>
            </Dialog>
        </Box>
    );
};

export const ClientSwitchesCard = () => {
    const t = useTokens();
    const [data, setData] = useState<{ question: ClientSwitch; pay: ClientSwitch } | null>(null);
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
        const res = await clientsApi.switches();
        if (res.ok && res.data) {
            setData(res.data);
            setFailed(false);
        } else {
            setFailed(true);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    if (failed && !data) {
        return (
            <Box role="alert" sx={{ ...cardSx(t), p: 2, mt: 2 }}>
                <Typography sx={{ fontSize: 14 }}>No pude leer los interruptores de los mensajes al cliente.</Typography>
                <Button onClick={load} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none", mt: 1 }}>Reintentar</Button>
            </Box>
        );
    }
    if (!data) return <Skeleton variant="rounded" height={120} sx={{ mt: 2 }} />;

    return (
        <Box sx={{ ...cardSx(t), mt: 2 }} aria-label="Mensajes al cliente">
            <SwitchRow state={data.question} onChanged={load} first />
            <SwitchRow state={data.pay} onChanged={load} first={false} />
        </Box>
    );
};
