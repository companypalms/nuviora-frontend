// pedidos-8 (dueño, 14/12/2026: «aviso antes de cerrar con cuántos vuelven a «Nuevo» y cuántos se cancelan + botón «Reabrir
// jornada» solo Admin»): la ventana que sale al tocar «Cerrar Jornada» en «Tiendas» › «Gestionar Roster y Caja». Antes era
// un confirm del navegador que solo decía «Esto desasignará vendedores». La pregunta que responde: ¿qué pasa si cierro ahora?
// Los números salen de GET /business/close-preview, que cuenta con los mismos grupos que el cierre (BusinessService::
// closingGroups), así lo que dice aquí es lo que después hace el cierre. Pieza nueva en una pantalla de antes: diseño nuevo
// (secciones/diseno › regla 3).
import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Dialog, Skeleton, Stack, Typography } from "@mui/material";
import { request } from "../../common/request";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, Scoreboard } from "../ui/designParts";
import { NO_ANSWER, readJson, type ClosePreview } from "./businessDay";

export const CloseDayDialog: React.FC<{
    open: boolean;
    shopId: number | null;
    shopName: string;
    isAdmin: boolean;
    closing: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}> = ({ open, shopId, shopName, isAdmin, closing, onCancel, onConfirm }) => {
    const t = useTokens();
    const [preview, setPreview] = useState<ClosePreview | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!shopId) return;
        setPreview(null);
        setError(null);
        const { ok, response } = await request(`/business/close-preview?shop_id=${shopId}`, "GET");
        const body = await readJson<ClosePreview>(response);
        if (ok && body?.data) setPreview(body.data);
        else setError(body?.message ?? NO_ANSWER);
    }, [shopId]);

    useEffect(() => {
        if (open) load();
    }, [open, load]);

    // La revisión del 15/12/2026: también cuenta los programados que sueltan su vendedora (released), que el cierre sí mueve
    const nothing = preview && preview.to_new === 0 && preview.to_cancel === 0 && preview.to_tomorrow === 0 && preview.released === 0;

    return (
        <Dialog open={open} onClose={closing ? undefined : onCancel} fullWidth maxWidth="xs" aria-labelledby="close-day-title" aria-describedby="close-day-help"
            PaperProps={{ sx: { ...geist, borderRadius: "12px", p: { xs: 2, sm: 3 }, m: 2, width: "calc(100% - 32px)" } }}>
            <Typography id="close-day-title" component="h2" sx={{ fontSize: 20, fontWeight: 600, overflowWrap: "anywhere" }}>
                ¿Cerrar la jornada de {shopName}?
            </Typography>
            <Typography id="close-day-help" sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                Las vendedoras de esta tienda dejan de recibir pedidos hasta que se abra otra vez.
            </Typography>

            {error ? (
                <Box role="alert" sx={{ mt: 2 }}>
                    <Typography sx={{ fontSize: 14 }}>No se pudo calcular qué pasa al cerrar.</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>{error}</Typography>
                    <Button onClick={load} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none", mt: 1 }}>Reintentar</Button>
                </Box>
            ) : !preview ? (
                <Box aria-busy="true" aria-label="Calculando qué pasa al cerrar">
                    <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1, mt: 2 }}>
                        <Skeleton variant="rounded" height={58} />
                        <Skeleton variant="rounded" height={58} />
                    </Box>
                    <Skeleton variant="text" sx={{ mt: 1.5 }} />
                </Box>
            ) : (
                <>
                    <Scoreboard tiles={[
                        { label: "Vuelven a «Nuevo»", value: preview.to_new,
                            help: "Los que siguen en Asignado a vendedor, un Llamado, Esperando Ubicacion o Programado para mas tarde: vuelven a «Nuevo» sin vendedora y mañana se reparten de nuevo." },
                        { label: "Se cancelan", value: preview.to_cancel, color: preview.to_cancel > 0 ? t.red : undefined,
                            help: "Los que ya habían llegado a otro cierre sin resolverse y nunca se confirmaron. Los que ya fueron a la agencia y los que ya pagaron por adelantado nunca se cancelan al cerrar." },
                    ]} />
                    {preview.to_cancel > 0 && (
                        <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ mt: 1.5 }}>
                            <Box sx={{ mt: "5px" }}><Dot color={t.red} size={8} /></Box>
                            <Typography sx={{ fontSize: 13, color: t.ink }}>
                                {preview.to_cancel === 1
                                    ? "Se cancela 1 pedido que ya había llegado a un cierre sin resolverse."
                                    : `Se cancelan ${preview.to_cancel} pedidos que ya habían llegado a un cierre sin resolverse.`}
                                {" "}Al cliente no le llega ningún mensaje.
                            </Typography>
                        </Stack>
                    )}
                    {preview.to_tomorrow > 0 && (
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                            {preview.to_tomorrow === 1
                                ? "1 «Reprogramado para hoy» pasa a mañana a las 9:00."
                                : `${preview.to_tomorrow} «Reprogramado para hoy» pasan a mañana a las 9:00.`}
                        </Typography>
                    )}
                    {preview.released > 0 && (
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                            {preview.released === 1
                                ? "1 programado para otro día se queda sin vendedora hasta su día: ese día se reparte de nuevo."
                                : `${preview.released} programados para otro día se quedan sin vendedora hasta su día: ese día se reparten de nuevo.`}
                        </Typography>
                    )}
                    {nothing && (
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Ningún pedido cambia de estado al cerrar.</Typography>
                    )}
                    <Typography sx={{ fontSize: 12, color: t.faint, mt: 1.5 }}>
                        {isAdmin
                            ? "Si la cierras por error, puedes reabrirla hoy con «Reabrir jornada»."
                            : "Si se cierra por error, solo el Admin la puede reabrir hoy."}
                    </Typography>
                </>
            )}

            <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
                <Button onClick={onCancel} disabled={closing} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                    No cerrar
                </Button>
                <Button onClick={onConfirm} disabled={!preview || closing} variant="contained" disableElevation
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                    {closing ? "Cerrando…" : "Cerrar la jornada"}
                </Button>
            </Stack>
        </Dialog>
    );
};
