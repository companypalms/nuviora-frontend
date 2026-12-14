// .224 «¿Qué motorizado lo lleva?» (dueño, 14/12/2026, con el motorizado obligatorio para la agencia): la ventana chica que
// sale cuando la agencia pasa un pedido a «Asignado a repartidor» o a «En ruta», desde cualquier pantalla. Arriba, los
// motorizados que esa agencia ya usó (los más recientes primero, de los últimos 90 días: GET /custody/riders); abajo, para
// escribir uno nuevo. Si el pedido ya tenía uno (de «Asignado a repartidor» a «En ruta»), viene puesto y se puede cambiar.
// Sin nombre no se puede seguir. Se monta una sola vez, en App; la abre askRiderName (riderName.ts).
import { useEffect, useMemo, useState } from "react";
import { Box, Button, Dialog, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { custodyApi } from "./custody/custodyApi";
import { useOrdersStore } from "../../store/orders/OrdersStore";
import { ORDER_STATUS } from "../../constants/OrderStatus";
import { cleanRiderName, riderNameProblem, useRiderPrompt } from "./riderName";

const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 } as const;

/** «#1240» si el pedido está en el tablero o abierto; si no, «Este pedido». */
const orderLabel = (orderId: number | string) => {
    const { columns, selectedOrder } = useOrdersStore.getState();
    const id = Number(orderId);
    const order = selectedOrder?.id === id ? selectedOrder : Object.values(columns).flatMap((c) => c.items).find((o) => o?.id === id);
    const name = order?.name ? String(order.name) : null;
    return name ? `#${name.replace(/^#/, "")}` : "Este pedido";
};

export const RiderNamePrompt = () => {
    const t = useTokens();
    const { ask, resolve } = useRiderPrompt();
    const [names, setNames] = useState<string[] | null>(null);
    const [value, setValue] = useState("");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!ask) return;
        let alive = true;
        setNames(null);
        setValue(ask.current ?? "");
        setError(ask.error ?? null);
        custodyApi.riders(ask.orderId).then((res) => {
            if (!alive) return;
            const list = res.ok && res.data ? res.data.names : [];
            setNames(list);
            // De «Asignado a repartidor» a «En ruta», viene puesto el mismo (se puede cambiar). Revisión de la .224: solo
            // entonces (el servidor tampoco lo manda si el pedido no está en «Asignado a repartidor»): el nombre de una salida
            // vieja no viene puesto
            if (!ask.current && ask.status === ORDER_STATUS.EN_RUTA && res.ok && res.data?.current) setValue(res.data.current);
        });
        return () => { alive = false; };
    }, [ask]);

    const clean = cleanRiderName(value);
    // «pedro» y «Pedro» son el mismo: se usa el que ya existe
    const known = useMemo(() => (names ?? []).find((n) => n.toLocaleLowerCase("es") === clean.toLocaleLowerCase("es")) ?? null, [names, clean]);

    const finish = (name: string | null) => {
        useRiderPrompt.setState({ ask: null, resolve: null });
        resolve?.(name);
    };

    const confirm = () => {
        if (!clean) {
            setError("Elige el motorizado que lleva el pedido.");
            return;
        }
        // Revisión de la .224: al menos 2 letras, y no «Sin motorizado anotado» (lo mismo que revisa el servidor)
        const problem = riderNameProblem(clean);
        if (problem) {
            setError(problem);
            return;
        }
        finish(known ?? clean);
    };

    if (!ask) return null;
    const label = orderLabel(ask.orderId);

    return (
        <Dialog open onClose={() => finish(null)} fullWidth maxWidth="xs" aria-labelledby="rider-prompt-title"
            PaperProps={{ sx: { ...geist, borderRadius: "12px", p: { xs: 2, sm: 3 }, m: 2, width: "calc(100% - 32px)" } }}>
            <Typography id="rider-prompt-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>¿Qué motorizado lo lleva?</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                {label} pasa a «{ask.status}». Si no lo entrega, tiene que devolverte las piezas: el aviso de arriba dirá su nombre.
            </Typography>

            {names === null ? (
                <Stack direction="row" spacing={1} sx={{ mt: 2 }} aria-busy="true" aria-label="Cargando motorizados">
                    <Skeleton variant="rounded" width={80} height={40} />
                    <Skeleton variant="rounded" width={96} height={40} />
                </Stack>
            ) : names.length > 0 && (
                <Box sx={{ mt: 2 }}>
                    <Typography sx={{ fontSize: 12, color: t.muted, mb: 0.75 }}>Los que ya usaste</Typography>
                    <Box role="group" aria-label="Motorizados que ya usaste" sx={{ display: "flex", flexWrap: "wrap", gap: 1, maxHeight: 176, overflowY: "auto", p: "2px" }}>
                        {names.map((n) => {
                            const on = known === n;
                            return (
                                <Button key={n} variant={on ? "contained" : "outlined"} disableElevation aria-pressed={on}
                                    onClick={() => { setValue(n); setError(null); }}
                                    sx={{ ...(on ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", fontSize: 14, maxWidth: "100%" }}>
                                    <Box component="span" sx={ellipsis}>{n}</Box>
                                </Button>
                            );
                        })}
                    </Box>
                </Box>
            )}

            <TextField
                fullWidth size="small" sx={{ mt: 2 }}
                autoFocus={names !== null && names.length === 0}
                label={names && names.length > 0 ? "U otro: escribe su nombre" : "Escribe su nombre"}
                value={value}
                onChange={(e) => { setValue(e.target.value); setError(null); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); confirm(); } }}
                inputProps={{ maxLength: 70, autoComplete: "off", "aria-describedby": error ? "rider-prompt-error" : undefined }}
            />
            {error && <Typography id="rider-prompt-error" role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.75 }}>{error}</Typography>}

            <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
                <Button variant="outlined" onClick={() => finish(null)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                <Button variant="contained" disableElevation onClick={confirm} disabled={!clean}
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, minWidth: 0, "&.Mui-disabled": { bgcolor: t.soft, color: t.faint } }}>
                    <Box component="span" sx={ellipsis}>{clean ? `Lo lleva ${known ?? clean}` : "Elige el motorizado"}</Box>
                </Button>
            </Stack>
        </Dialog>
    );
};
