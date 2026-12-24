// src/components/replenishment/BatchesPanel.tsx
// .212 (dueño, 05/12/2026, «apruebo»): Reabastecimiento › Pedidos. Al aprobar un plan nace un pedido por proveedor, con
// cada producto y sus tallas. «Mandar por WhatsApp» abre el WhatsApp del dueño con el pedido escrito: él toca enviar (el
// sistema nunca le manda nada al proveedor). Como juego: la misión es mandar los que faltan; el marcador, cuántos faltan,
// cuántos están por recibir y lo que suman.
// .217 (dueño, 07/12/2026): arriba, «Por conseguir»: lo que el último plan aprobado quería comprar sin proveedor. Sale de aquí
// cuando el dueño registra la compra.
// .235 (inventario-11; dueño, 14/12/2026: «respeta «Llega a» sin proveedor»): cada uno dice dónde llega («llega a …»).
// Revisión del 15/12/2026: y avisa que lo de los otros almacenes lo reparte el plan cuando llegue la compra; mientras esté por
// recibir, el plan puede volver a pedirlo (un almacén solo presta lo que tiene hoy, .211), para no comprarlo dos veces.
// Ajuste del dueño 1 (15/12/2026, la (B)): con el interruptor encendido, cada uno dice «Se crea solo cuando registres la
// compra: 18 a PYP, 4 a Dalgo»; al registrarla nacen esos traslados «Pendiente», atados a la compra. Revisión: pide registrarla
// con sus tallas (sin la talla, los de esa talla no se crean) y avisa que si al recibirla llega menos, bajan solos.
// Día del pedido (dueño, 24/12/2026: «es necesario que le escribamos el día anterior»; viajes martes, jueves y sábado): primero se le
// pregunta a cada proveedor, se anota qué contestó, lo que falta se busca con otro y al final se confirma. La pregunta de arriba: «¿Qué
// hago ahora para que mañana el chofer solo retire?».
import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { api, errorMessage, money } from "../finance/finance";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, Scoreboard, Section } from "../ui/designParts";
import { type BatchItem, dayMonth, type Shortage } from "./orders";
import { AnswerRow, ShortageCard } from "./SupplierAnswers";

type Batch = {
    id: number; supplier: string; created_at: string; expected_at: string | null; total_units: number; total_usd: number; sent_at: string | null;
    state: "pending" | "partial" | "received" | "cancelled"; state_text: string; text: string; whatsapp_url: string | null;
    answered: boolean; trip_date: string | null; confirmed_at: string | null; items: BatchItem[];
};

/** .217: lo aprobado sin proveedor */
type ToGet = {
    product_id: number; product: string; quantity: number; sizes: string; forecast_id: number; approved_at: string; warehouse?: string | null;
    // ajuste del dueño 1 (15/12/2026): los traslados que se crean solos al registrar la compra («18 a PYP»)
    transfers?: { to: string | null; quantity: number }[];
};

type Trip = { date: string; label: string; order_day: string; order_day_label: string; order_today: boolean };
type Board = { batches: Batch[]; to_get?: ToGet[]; trip?: Trip | null; shortages?: Shortage[]; suppliers?: { id: number; name: string }[]; today: string };

/** "2026-12-28 08:05" → "28/12 a las 08:05" */
const stamp = (d: string) => `${dayMonth(d)} a las ${d.slice(11, 16)}`;

export const BatchesPanel: React.FC = () => {
    const t = useTokens();
    const [board, setBoard] = useState<Board | null>(null);
    const load = useCallback(() => {
        api<Board>("/finance/replenishment/batches").then(setBoard).catch((e) => toast.error(errorMessage(e)));
    }, []);
    useEffect(() => { load(); }, [load]);

    const send = (b: Batch) => {
        window.open(b.whatsapp_url!, "_blank", "noopener");
        void mark(b);
    };
    /** Queda anotado que se le preguntó o se le confirmó (también si no tiene teléfono y el dueño lo llamó). */
    const mark = async (b: Batch) => {
        try {
            await api(`/finance/replenishment/batches/${b.id}/${b.answered && b.sent_at ? "confirmed" : "sent"}`, "POST");
            load();
        } catch (e) { toast.error(errorMessage(e)); }
    };

    if (!board) return <Typography color="text.secondary" sx={{ p: 2 }}>Cargando…</Typography>;
    const { batches: rows, to_get: toGet = [], trip, shortages = [], suppliers = [], today } = board;
    const toSend = rows.filter((b) => !b.sent_at && b.state === "pending");
    const waiting = rows.filter((b) => b.state === "pending" || b.state === "partial");
    const toAnswer = waiting.filter((b) => b.sent_at && !b.answered && b.trip_date && b.trip_date > today);
    const toConfirm = waiting.filter((b) => b.sent_at && b.answered && !b.confirmed_at && b.trip_date && b.trip_date > today);
    const mission = toSend.length ? `Pregúntale a ${plural(toSend.length, "proveedor", "proveedores")} si ${toSend.length === 1 ? "tiene" : "tienen"} todo`
        : shortages.length ? `Busca ${plural(shortages.length, "producto", "productos")} con otro proveedor`
            : toAnswer.length ? `Anota qué te ${toAnswer.length === 1 ? "contestó" : "contestaron"} ${plural(toAnswer.length, "proveedor", "proveedores")}`
                : toConfirm.length ? `Confírmale a ${plural(toConfirm.length, "proveedor", "proveedores")}`
                    : toGet.length ? `Consigue ${plural(toGet.length, "producto", "productos")} sin proveedor` : "No te falta mandar ningún pedido";
    const dot = (b: Batch) => (b.state === "received" ? t.green : b.state === "cancelled" ? t.gray : !b.sent_at ? t.amber : t.faint);

    return (
        <Box sx={geist}>
            <Box sx={{ ...cardSx(t), p: { xs: 2, sm: 2.5 } }}>
                <Typography sx={{ fontSize: 13, color: t.muted }}>Tu misión</Typography>
                <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>
                    {mission}
                </Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                    {!trip ? "Nacen al aprobar un plan, uno por proveedor. " : trip.order_today
                        ? `Hoy se pide la mercancía del viaje del ${trip.label}: tiene que llegar hoy, para que el chofer solo la retire. `
                        : `El próximo viaje es el ${trip.label}. Su mercancía se pide el ${trip.order_day_label}. `}
                    El botón abre tu WhatsApp con el mensaje escrito: tú tocas enviar.
                </Typography>
                <Scoreboard tiles={[
                    { label: "Por preguntar", value: toSend.length, help: "Proveedores a los que todavía no les escribiste.", color: toSend.length ? t.amber : undefined },
                    { label: "Por recibir", value: waiting.length, help: "Pedidos que todavía no llegan completos." },
                    { label: "Lo que suman", value: money(waiting.reduce((a, b) => a + b.total_usd, 0)), help: "El total de los pedidos por recibir, al costo esperado." },
                ]} />
            </Box>

            {shortages.length > 0 && (
                <Section dot={t.red} name="Búscalo con otro" hint={shortages.length === 1 ? "urgente: falta para el viaje" : "urgente: faltan para el viaje"}>
                    <Stack spacing={1}>
                        {shortages.map((s) => <ShortageCard key={`${s.id}-${s.quantity}`} s={s} suppliers={suppliers} today={today} onSaved={load} />)}
                    </Stack>
                </Section>
            )}

            {toGet.length > 0 && (
                <Section name="Por conseguir" hint="sin proveedor: búscalos con el que elijas">
                    <Box sx={{ ...cardSx(t), p: 2 }}>
                        <Typography sx={{ fontSize: 14, color: t.muted }}>
                            El plan del {toGet[0].approved_at.slice(8, 10)}/{toGet[0].approved_at.slice(5, 7)} los quería comprar, pero no tienen proveedor.
                            Cuando los consigas, registra la compra en Compras y salen de aquí.
                        </Typography>
                        <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5 }}>
                            {toGet.map((g) => (
                                <Typography component="li" key={g.product_id} sx={{ fontSize: 14 }}>
                                    Busca <b>{plural(g.quantity, "pieza", "piezas")}</b> de {g.product}{g.sizes && <Box component="span" sx={{ color: t.muted }}> ({g.sizes})</Box>}
                                    {g.warehouse && <Box component="span" sx={{ color: t.muted }}> · llega a {g.warehouse}</Box>}
                                    {(g.transfers ?? []).length > 0 && (
                                        <Box component="span" sx={{ display: "block", fontSize: 13, color: t.muted }}>
                                            Se crea solo cuando registres la compra: {(g.transfers ?? []).map((tr) => `${tr.quantity} a ${tr.to ?? "otro almacén"}`).join(", ")}.
                                        </Box>
                                    )}
                                </Typography>
                            ))}
                        </Box>
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                            {toGet.some((g) => (g.transfers ?? []).length > 0)
                                ? "Regístrala en el almacén donde llega y con sus tallas: sus traslados nacen «Pendiente» y salen cuando toques «Salió» (el mismo día o el siguiente: tú decides). Si llega a otro almacén, no se crean y te avisa; si al recibirla llega menos, bajan solos."
                                : "Lo que va a otros almacenes lo reparte el plan cuando llegue la compra. Mientras esté por recibir, el plan puede volver a pedirlo: no lo compres dos veces."}
                        </Typography>
                    </Box>
                </Section>
            )}

            <Section name="Pedidos" hint="del más nuevo al más viejo">
                {rows.length === 0 ? (
                    <Typography sx={{ fontSize: 14, color: t.muted }}>Todavía no hay pedidos: nacen al aprobar un plan en «Plan».</Typography>
                ) : (
                    <Stack spacing={1}>
                        {rows.map((b) => (
                            <Box key={b.id} sx={{ ...cardSx(t), p: 2 }}>
                                <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                                    <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{b.supplier}</Typography>
                                    <Typography sx={{ fontSize: 13, color: t.muted }}>Pedido #{b.id} · {b.created_at.slice(8, 10)}/{b.created_at.slice(5, 7)}</Typography>
                                    <Stack direction="row" alignItems="center" gap={0.75} sx={{ ml: "auto" }}>
                                        <Dot color={dot(b)} />
                                        <Typography sx={{ fontSize: 13 }}>{b.state === "pending" && !b.sent_at ? "Por preguntar" : b.state === "pending" && !b.answered ? "Esperando que conteste" : b.state_text}</Typography>
                                    </Stack>
                                </Stack>
                                <Box component="ul" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                                    {b.items.map((it) => (
                                        <AnswerRow key={`${it.purchase_id}-${it.answer}-${it.quantity}`} item={it} asked={!!b.sent_at} today={today} tripDate={b.trip_date} onSaved={load} />
                                    ))}
                                </Box>
                                <Typography sx={{ fontSize: 14, mt: 1 }}>
                                    <b>{plural(b.total_units, "pieza", "piezas")} · {money(b.total_usd)}</b>
                                    <Box component="span" sx={{ color: t.muted }}>{b.trip_date ? ` · para el viaje del ${dayMonth(b.trip_date)}` : ` · llega el ${dayMonth(b.expected_at)}`}</Box>
                                </Typography>
                                <Stack direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }} sx={{ mt: 1.5 }}>
                                    {b.state === "cancelled" ? null : b.whatsapp_url ? (
                                        <Button variant={!b.sent_at || (b.answered && !b.confirmed_at && b.state === "pending") ? "contained" : "outlined"} disableElevation onClick={() => send(b)}
                                            sx={{ ...(!b.sent_at || (b.answered && !b.confirmed_at && b.state === "pending") ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none" }}>
                                            {!b.sent_at ? "Preguntar por WhatsApp" : !b.answered ? "Preguntar otra vez" : b.confirmed_at ? "Confirmar otra vez" : "Confirmar por WhatsApp"}
                                        </Button>
                                    ) : (
                                        <>
                                            <Stack direction="row" alignItems="center" gap={0.75}>
                                                <Dot color={t.amber} /><Typography sx={{ fontSize: 13 }}>Falta el teléfono del proveedor: ponlo en Finanzas › Proveedores para escribirle por WhatsApp.</Typography>
                                            </Stack>
                                            {(!b.sent_at || (b.answered && !b.confirmed_at)) && <Button variant="outlined" onClick={() => mark(b)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: "none" }}>{b.sent_at ? "Ya le confirmé" : "Ya le pregunté"}</Button>}
                                        </>
                                    )}
                                    {b.sent_at && <Typography sx={{ fontSize: 13, color: t.muted }}>{b.confirmed_at ? `Confirmado el ${stamp(b.confirmed_at)}` : `Le escribiste el ${stamp(b.sent_at)}`}</Typography>}
                                </Stack>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Section>
        </Box>
    );
};
