// pedidos-8 (dueño, 14/12/2026: «… + botón «Reabrir jornada» solo Admin»): en «Tiendas» › «Gestionar Roster y Caja», con la
// jornada de hoy cerrada, a qué hora se cerró, qué hizo ese cierre y, al Admin, «Reabrir jornada» (POST /business/reopen).
// Lo que pasa con los pedidos al reabrir es la opción recomendada (c), mientras el dueño contesta la pregunta del 15/12/2026:
// cada uno vuelve a su estado y a su vendedora sin escribirle al cliente, también los que el cierre canceló. Después, como
// cada mañana al abrir, se reparte lo pendiente y salen de «Sin Stock» los que recuperaron stock con la tienda cerrada: esos
// sí avisan al cliente, y la caja lo dice con su número (waiting_open; la revisión del 15/12/2026). Con una tienda
// automática que ya pasó su hora de cierre, el servidor manda el porqué (reopen_blocked) y no sale el botón. Pieza nueva en
// una pantalla de antes: diseño nuevo (secciones/diseno › regla 3).
import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { cardSx, geist, inkSx, tapSx, useTokens } from "../ui/design";
import type { BusinessStatus } from "./businessDay";

const pedidos = (n: number) => (n === 1 ? "1 pedido" : `${n} pedidos`);

export const ReopenDayBox: React.FC<{ status: BusinessStatus; isAdmin: boolean; reopening: boolean; onReopen: () => void }> = ({ status, isAdmin, reopening, onReopen }) => {
    const t = useTokens();
    const moved = status.closed_summary?.moved ?? 0;
    const cancelled = status.closed_summary?.cancelled ?? 0;
    const waiting = status.waiting_open ?? 0;
    const did = !status.closed_summary
        ? null
        : moved + cancelled === 0
            ? "Ese cierre no movió ningún pedido."
            : `Ese cierre movió ${pedidos(moved)}${cancelled > 0 ? ` y canceló ${cancelled}` : ""}.`;

    return (
        <Box sx={{ ...geist, ...cardSx(t), bgcolor: t.soft, p: 1.5, mt: 1.5 }} aria-label="Jornada cerrada">
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                La jornada de hoy se cerró{status.closed_at_text ? ` ${status.closed_at_text}` : ""} (hora de Venezuela).
            </Typography>
            {did && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{did}</Typography>}

            {!isAdmin ? (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Solo el Admin la puede reabrir.</Typography>
            ) : status.reopen_blocked ? (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>{status.reopen_blocked}</Typography>
            ) : status.can_reopen ? (
                <>
                    <Typography sx={{ fontSize: 13, color: t.ink, mt: 1 }}>
                        Si la reabres, las vendedoras que estaban vuelven a recibir y cada pedido que movió el cierre vuelve a su estado y a
                        su vendedora{cancelled > 0 ? ", también los que canceló" : ""}, sin escribirle al cliente.
                    </Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                        Además, como cada mañana al abrir, se reparte lo pendiente
                        {waiting > 0
                            ? ` y ${waiting === 1 ? "sale de «Sin Stock» 1 pedido que recuperó" : `salen de «Sin Stock» ${waiting} pedidos que recuperaron`} stock con la tienda cerrada: a ${waiting === 1 ? "ese cliente sí le puede" : "esos clientes sí les puede"} llegar el mensaje de su estado.`
                            : "."}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.5 }}>
                        Si un pedido guardaba su pieza en la agencia, el cierre la devolvió al almacén y no se vuelve a apartar sola.
                    </Typography>
                    <Button onClick={onReopen} disabled={reopening} variant="contained" disableElevation fullWidth
                        sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, mt: 1.5 }}>
                        {reopening ? "Reabriendo…" : "Reabrir jornada"}
                    </Button>
                </>
            ) : null}
        </Box>
    );
};
