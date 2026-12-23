// src/components/orders/StorefrontChangesBox.tsx
// .242 (tienda-4; dueño, 14/12/2026): el cliente volvió a enviar el formulario de la tienda en menos de 30 minutos con
// algo distinto (la foto de su pago móvil, otra oferta, talla, lugar o forma de pago). Es el mismo pedido: no se crea otro y el
// pedido no se cambia solo. Aquí, arriba del pedido (ventana completa y vista simple), la vendedora ve qué cambió para
// confirmarlo con el cliente y corregirlo; la foto queda en los comprobantes del pedido. La agencia no lo ve (el servidor no se
// lo manda).
//
// La pregunta: ¿qué mandó de nuevo el cliente y qué tengo que confirmar? Ámbar «Revisar» mientras el pedido está abierto; gris
// «Anotado» cuando ya se entregó, se canceló o se rechazó. Si es a domicilio y pagó en el reenvío, una línea en tinta: aquí no
// hay «Ya pagó» (dinero › regla 22), así que la agencia tiene que saber que no cobre.
import React from "react";
import { Box, Stack, Typography } from "@mui/material";
import { ORDER_STATUS } from "../../constants/OrderStatus";
import { cardSx, geist, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { payerPhoneText } from "../../lib/payerPhone";

export interface StorefrontChange {
    at: string | null;
    minutes: number;
    changes: string[];
    warning: boolean;
    /** 2A: el teléfono nuevo desde donde dice que pagó (y el que tenía el pago). Solo llega a la vendedora, su líder, Admin, Gerente y Master. */
    payer_phone?: string | null;
    payer_was?: string | null;
}

/** La línea del servidor (StorefrontOrders::PAYER_CHANGE): va sin el número; si el servidor manda el número, se le suma. */
const PAYER_CHANGE = "cambió el teléfono desde donde pagó";
const line = (x: string, c: StorefrontChange) =>
    x === PAYER_CHANGE && c.payer_phone
        ? `${upper(x)}: ${payerPhoneText(c.payer_phone)}${c.payer_was ? ` (antes ${payerPhoneText(c.payer_was)})` : ""}`
        : upper(x);

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const CLOSED: string[] = [ORDER_STATUS.ENTREGADO, ORDER_STATUS.CANCELADO, ORDER_STATUS.RECHAZADO];

const when = (m: number) => (m < 1 ? "Enseguida" : m === 1 ? "Al minuto" : `A los ${m} minutos`);

export const StorefrontChangesBox: React.FC<{ changes: StorefrontChange[]; status?: string | null }> = ({ changes, status }) => {
    const t = useTokens();
    const closed = CLOSED.includes(status ?? "");
    const photo = changes.some((c) => c.changes.some((x) => x.startsWith("mandó la foto")));
    return (
        <Box component="section" role="status" aria-label="El cliente volvió a enviar el formulario" sx={{ ...geist, ...cardSx(t), color: t.ink, p: "12px 14px" }}>
            <Stack direction="row" alignItems="center" columnGap={1} rowGap={0.5} flexWrap="wrap">
                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, flex: 1, minWidth: 0 }}>El cliente volvió a enviar el formulario</Typography>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, whiteSpace: "nowrap" }}>
                    <Dot color={closed ? t.gray : t.amber} size={8} /><span>{closed ? "Anotado" : "Revisar"}</span>
                </Stack>
            </Stack>
            {changes.map((c, i) => (
                <Box key={`${c.at ?? ""}-${i}`} sx={{ mt: 1 }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{when(c.minutes)} del primer envío</Typography>
                    <Box component="ul" sx={{ m: 0, mt: 0.25, pl: 2.25 }}>
                        {c.changes.map((x) => (
                            <Typography component="li" key={x} sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{line(x, c)}</Typography>
                        ))}
                    </Box>
                    {c.warning && (
                        <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 0.5 }}>
                            Es a domicilio: aquí no se puede marcar «Ya pagó». Si registras el pago móvil, la agencia y el repartidor ven los datos para cobrarle:
                            avísale a la agencia por el chat del pedido que no le cobre.
                        </Typography>
                    )}
                </Box>
            ))}
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                El pedido no se cambió solo: confírmalo con el cliente por WhatsApp y corrígelo si hace falta.{photo && " La foto está en los comprobantes del pedido."}
            </Typography>
        </Box>
    );
};
