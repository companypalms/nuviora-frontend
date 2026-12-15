// src/components/inventory/alarms/TheftAlarmsCard.tsx
// S8 · Las alarmas de robo (estudios/ESTUDIO-SEGURIDAD-INVENTARIO-MOTORIZADOS-14-12-2026.md, parte 4; el dueño lo aprobó el
// 15/12/2026: «Primero quiero que hagamos todo lo que acabas de decir porque me parece excelente todo lo que falta por hacer.
// Entonces vamos a hacerlo ya»). Su propio interruptor, sin el punto cero: quedan encendidas al publicar (cierre de la S8,
// dueño, 15/12/2026: «dame la versión ya con los interruptores encendidos») y el dueño las apaga o enciende aquí. La misma
// tarjeta va en «Piezas en la calle» (debajo de «Por devolver», con «Decidir aquí», que abre la misma ventana que «Tu día») y
// en «Conteos de las agencias» › «Vigilante» (ahí las alertas van debajo). Las reglas, en el servidor (app/Services/Inventory/Watch/TheftAlarms.php).
// La pregunta de la tarjeta: «¿Están encendidas las alarmas de robo?».
import { useId, useState } from "react";
import { Box, Button, Dialog, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { SecurityAlarmsDialog } from "./SecurityAlarmsDialog";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { countsApi, type AlarmsState } from "../counts/countsApi";

/** «15/12 a las 10:20 a. m. (hora de Venezuela)»: la hora que guarda el servidor, que es la de Venezuela (revisión: antes en 24 horas y sin decirlo). */
const sinceText = (since: string | null) => {
    if (!since) return null;
    const h = Number(since.slice(11, 13));
    return `${since.slice(8, 10)}/${since.slice(5, 7)} a las ${h % 12 || 12}:${since.slice(14, 16)} ${h < 12 ? "a. m." : "p. m."} (hora de Venezuela)`;
};

export const TheftAlarmsCard = ({ state, onChanged, link = false, mt = 2 }: { state: AlarmsState; onChanged: () => void; link?: boolean; mt?: number }) => {
    const t = useTokens();
    const [deciding, setDeciding] = useState(false);
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const [confirm, setConfirm] = useState<"on" | "off" | null>(null);
    const [busy, setBusy] = useState(false);
    const since = sinceText(state.since);
    const titleId = useId(); // revisión: la ventana de confirmar se anuncia con su pregunta (regla 42 de diseño)

    const save = async () => {
        setBusy(true);
        const res = await countsApi.setAlarms(confirm === "on");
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
        <Box sx={{ ...cardSx(t), p: 2, mt }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Dot color={state.on ? t.green : t.gray} />
                        <Typography sx={{ fontSize: 16, fontWeight: 600 }}>
                            {state.on ? `Alarmas de robo encendidas${since ? ` desde el ${since}` : ""}` : "Las alarmas de robo están apagadas"}
                        </Typography>
                    </Stack>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                        {state.on
                            ? "Cada día a las 4:30 a. m. (hora de Venezuela) comparan cada motorizado con los demás de su agencia y cada agencia con lo normal suyo o con las otras de su ciudad. Te llegan en «Tu día»: «Seguridad del inventario»."
                            : "Avisan cuando un motorizado o una agencia hace algo distinto de los demás: pedidos sin entregar, piezas que no vuelven, un pago a otra cuenta. Nunca mueven stock ni cobran."}
                    </Typography>
                    {state.on && !state.returns_on && (
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.75 }}>
                            <Dot color={t.amber} size={8} />
                            <Typography sx={{ fontSize: 13 }}>«Por devolver» está apagado: las que miran lo que vuelve de la calle no encuentran nada.</Typography>
                        </Stack>
                    )}
                    {state.open > 0 && (
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.75 }}>
                            <Dot color={t.red} size={8} />
                            <Typography sx={{ fontSize: 13 }}>{plural(state.open, "alarma por decidir", "alarmas por decidir")}</Typography>
                            {link && <TextAction sx={{ fontSize: 13 }} onClick={() => setDeciding(true)}>Decidir aquí</TextAction>}
                        </Stack>
                    )}
                </Box>
                <Button variant={state.on ? "outlined" : "contained"} disableElevation onClick={() => setConfirm(state.on ? "off" : "on")}
                    sx={{ ...(state.on ? lineSx(t) : inkSx(t)), ...tapSx, textTransform: "none", flexShrink: 0 }}>
                    {state.on ? "Apagar las alarmas" : "Encender las alarmas"}
                </Button>
            </Stack>
            <Dialog open={confirm !== null} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth fullScreen={phone} aria-labelledby={titleId}
                PaperProps={{ sx: { ...geist, p: 2.5, borderRadius: phone ? 0 : "14px" } }}>
                <Typography id={titleId} component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>{confirm === "on" ? "¿Encender las alarmas de robo?" : "¿Apagar las alarmas de robo?"}</Typography>
                {confirm === "on" ? (
                    <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, fontSize: 14, color: t.ink, "& li": { mt: 0.5 } }}>
                        <li>Cada día a las 4:30 a. m. (hora de Venezuela) comparan cada motorizado con los demás de su agencia (si no hay, con los de su ciudad) y cada agencia con lo normal suyo o con las otras de su ciudad: pedidos sin entregar, piezas que no vuelven (también las «Por confirmar»), «Llegó» raros, pedidos quietos, lo que llega corto al recibir, pagos a otra cuenta o que no se ven y el teléfono del cliente que cambió.</li>
                        <li>{state.ai
                            ? `La IA lee lo que escribió el cliente después de un rechazo o una cancelación (hasta ${state.ai_daily} por día), con su nombre, su dirección, sus teléfonos y el motorizado tapados.`
                            : "Sin la clave de la IA no se leen los mensajes del cliente: solo los números."}</li>
                        <li>Te llegan en «Tu día», en una sola tarea: «Seguridad del inventario: N por decidir». Cada una se marca «Es real» o «Falsa alarma».</li>
                        <li>Nunca mueven stock, ni cobran, ni le dicen nada al cliente ni a la agencia.</li>
                    </Box>
                ) : (
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>
                        Dejan de revisar cada día. Las que ya salieron siguen en «Tu día» hasta que las marques.
                    </Typography>
                )}
                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
                    <Button onClick={() => setConfirm(null)} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }} variant="outlined">Cancelar</Button>
                    <Button onClick={save} disabled={busy} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                        {busy ? "Guardando…" : confirm === "on" ? "Encender" : "Apagar"}
                    </Button>
                </Stack>
            </Dialog>
            {deciding && <SecurityAlarmsDialog open={deciding} onClose={() => { setDeciding(false); onChanged(); }} />}
        </Box>
    );
};
