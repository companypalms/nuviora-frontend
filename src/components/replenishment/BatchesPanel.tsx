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
import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { api, errorMessage, money } from "../finance/finance";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { Dot, Scoreboard, Section } from "../ui/designParts";

type Batch = {
    id: number; supplier: string; created_at: string; expected_at: string | null; total_units: number; total_usd: number; sent_at: string | null;
    state: "pending" | "partial" | "received" | "cancelled"; state_text: string; text: string; whatsapp_url: string | null;
    items: { purchase_id: number; product: string; quantity: number; sizes: string; warehouse: string | null; status: string }[];
};

/** .217: lo aprobado sin proveedor */
type ToGet = {
    product_id: number; product: string; quantity: number; sizes: string; forecast_id: number; approved_at: string; warehouse?: string | null;
    // ajuste del dueño 1 (15/12/2026): los traslados que se crean solos al registrar la compra («18 a PYP»)
    transfers?: { to: string | null; quantity: number }[];
};

/** "2026-12-09" → "09/12" */
const dayMonth = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "—");

export const BatchesPanel: React.FC = () => {
    const t = useTokens();
    const [rows, setRows] = useState<Batch[] | null>(null);
    const [toGet, setToGet] = useState<ToGet[]>([]);
    const load = useCallback(() => {
        api<{ batches: Batch[]; to_get?: ToGet[] }>("/finance/replenishment/batches")
            .then((r) => { setRows(r.batches); setToGet(r.to_get ?? []); }).catch((e) => toast.error(errorMessage(e)));
    }, []);
    useEffect(() => { load(); }, [load]);

    const send = async (b: Batch) => {
        window.open(b.whatsapp_url!, "_blank", "noopener");
        try {
            await api(`/finance/replenishment/batches/${b.id}/sent`, "POST");
            load();
        } catch (e) { toast.error(errorMessage(e)); }
    };

    if (!rows) return <Typography color="text.secondary" sx={{ p: 2 }}>Cargando…</Typography>;
    const toSend = rows.filter((b) => !b.sent_at && b.state === "pending");
    const waiting = rows.filter((b) => b.state === "pending" || b.state === "partial");
    const dot = (b: Batch) => (b.state === "received" ? t.green : b.state === "cancelled" ? t.gray : !b.sent_at ? t.amber : t.faint);

    return (
        <Box sx={geist}>
            <Box sx={{ ...cardSx(t), p: { xs: 2, sm: 2.5 } }}>
                <Typography sx={{ fontSize: 13, color: t.muted }}>Tu misión</Typography>
                <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>
                    {toSend.length ? `Manda ${plural(toSend.length, "pedido", "pedidos")} a tus proveedores`
                        : toGet.length ? `Consigue ${plural(toGet.length, "producto", "productos")} sin proveedor` : "No te falta mandar ningún pedido"}
                </Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                    Nacen al aprobar un plan, uno por proveedor. «Mandar por WhatsApp» abre tu WhatsApp con el pedido escrito: tú tocas enviar.
                </Typography>
                <Scoreboard tiles={[
                    { label: "Por mandar", value: toSend.length, help: "Pedidos que todavía no le mandaste al proveedor.", color: toSend.length ? t.amber : undefined },
                    { label: "Por recibir", value: waiting.length, help: "Pedidos que todavía no llegan completos." },
                    { label: "Lo que suman", value: money(waiting.reduce((a, b) => a + b.total_usd, 0)), help: "El total de los pedidos por recibir, al costo esperado." },
                ]} />
            </Box>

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
                                        <Typography sx={{ fontSize: 13 }}>{b.state === "pending" && !b.sent_at ? "Por mandar" : b.state_text}</Typography>
                                    </Stack>
                                </Stack>
                                <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5 }}>
                                    {b.items.map((it) => (
                                        <Typography component="li" key={it.purchase_id} sx={{ fontSize: 14 }}>
                                            {it.product}: {it.sizes ? `${it.sizes} (${it.quantity})` : it.quantity}
                                            {it.warehouse && <Box component="span" sx={{ color: t.muted }}> · llega a {it.warehouse}</Box>}
                                        </Typography>
                                    ))}
                                </Box>
                                <Typography sx={{ fontSize: 14, mt: 1 }}>
                                    <b>{plural(b.total_units, "pieza", "piezas")} · {money(b.total_usd)}</b>
                                    <Box component="span" sx={{ color: t.muted }}> · llega el {dayMonth(b.expected_at)}</Box>
                                </Typography>
                                <Stack direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }} sx={{ mt: 1.5 }}>
                                    {b.whatsapp_url ? (
                                        <Button variant={b.sent_at ? "outlined" : "contained"} disableElevation onClick={() => send(b)}
                                            sx={{ ...(b.sent_at ? lineSx(t) : inkSx(t)), ...tapSx, textTransform: "none" }}>
                                            {b.sent_at ? "Mandar otra vez" : "Mandar por WhatsApp"}
                                        </Button>
                                    ) : (
                                        <Typography sx={{ fontSize: 13, color: t.amber }}>Falta el teléfono del proveedor: ponlo en Finanzas › Proveedores para mandarlo por WhatsApp.</Typography>
                                    )}
                                    {b.sent_at && <Typography sx={{ fontSize: 13, color: t.muted }}>Mandado el {b.sent_at.slice(8, 10)}/{b.sent_at.slice(5, 7)} a las {b.sent_at.slice(11, 16)}</Typography>}
                                </Stack>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Section>
        </Box>
    );
};
