// src/components/orders/custody/ReturnsColumn.tsx
// .202 Por devolver (dueño, 05/12/2026: "no quiero que a la agencia le aparezca una pantalla nueva, sino que sea algo que
// esté en el Kanban… algo a simple vista"): la primera columna del Kanban de la agencia. Una tarjeta por pedido que salió
// con el motorizado y no se entregó, con todas sus piezas: la agencia toca cada una que tiene en la mano y confirma. Lo que
// confirma vuelve a la venta en ese instante (la dañada queda en revisión). No hay «No llegó»: lo que no vuelve sigue aquí
// hasta que llegue, y solo el dueño lo cierra.
import { useCallback, useEffect, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Stack, Typography } from "@mui/material";
import { CheckRounded, KeyboardReturnRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { cardSx, geist, inkSx, plural, tapSx, useTokens, type Tokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { CUSTODY_EVENT, custodyApi, pieceLabel, type CustodyCard } from "./custodyApi";

/** La señal del plazo: rojo si venció, ámbar en la última hora o con plazo extra, gris si hay tiempo. Siempre con su palabra. */
const deadlineSignal = (card: Pick<CustodyCard, "overdue" | "deadline" | "deadline_at" | "status">, t: Tokens) => {
    if (card.overdue || card.status === "late") return { color: t.red, text: "Vencida" };
    const left = card.deadline_at ? new Date(card.deadline_at.replace(" ", "T")).getTime() - Date.now() : Infinity;
    if (card.status === "extended") return { color: t.amber, text: `Plazo extra: ${card.deadline}` };
    if (left < 60 * 60 * 1000) return { color: t.amber, text: `Vence ${card.deadline}` };
    return { color: t.faint, text: `Hasta ${card.deadline}` };
};

export const ReturnsColumn = () => {
    const t = useTokens();
    const [cards, setCards] = useState<CustodyCard[] | null>(null);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        const res = await custodyApi.agency();
        if (res.ok) {
            setCards(res.data ?? []);
            setFailed(false);
        } else {
            setFailed(true);
        }
    }, []);

    useEffect(() => {
        load();
        const onChange = () => load();
        window.addEventListener(CUSTODY_EVENT, onChange);
        const timer = window.setInterval(() => document.visibilityState === "visible" && load(), 60_000);
        return () => {
            window.removeEventListener(CUSTODY_EVENT, onChange);
            window.clearInterval(timer);
        };
    }, [load]);

    const overdue = (cards ?? []).filter((c) => c.overdue || c.status === "late").length;
    const pieces = (cards ?? []).reduce((n, c) => n + c.pieces.reduce((m, p) => m + p.remaining, 0), 0);

    return (
        <Box
            component="section"
            aria-label="Por devolver"
            sx={{ ...geist, display: "flex", flexDirection: "column", width: 300, flexShrink: 0, height: "100%", borderRadius: "10px", overflow: "hidden",
                bgcolor: t.soft, border: `1px solid ${pieces > 0 ? t.ink : t.line}` }}
        >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${t.line}`, flexShrink: 0 }}>
                <KeyboardReturnRounded sx={{ fontSize: 18, color: t.muted }} aria-hidden />
                <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>
                    Por devolver{pieces > 0 ? ` · ${pieces}` : ""}
                </Typography>
                {overdue > 0 && (
                    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: t.red, fontSize: 12, flexShrink: 0 }} role="status">
                        <Dot color={t.red} size={8} />
                        <span>{plural(overdue, "vencida", "vencidas")}</span>
                    </Stack>
                )}
            </Stack>
            <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", p: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
                {cards === null && !failed && (
                    <Box py={3} display="flex" justifyContent="center"><CircularProgress size={22} /></Box>
                )}
                {failed && (
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        No se pudo cargar. <TextAction onClick={load}>Reintentar</TextAction>
                    </Typography>
                )}
                {cards !== null && cards.length === 0 && (
                    <Typography sx={{ fontSize: 13, color: t.muted, py: 2, textAlign: "center" }}>
                        Nada por devolver. Lo que un motorizado no entregue aparece aquí hasta que llegue a la bodega.
                    </Typography>
                )}
                {(cards ?? []).map((card) => <ReturnCard key={card.order_id} card={card} onDone={load} />)}
            </Box>
        </Box>
    );
};

/** Una tarjeta: el pedido y sus piezas. Se toca cada pieza que llegó (dos veces: llegó dañada) y se confirma. */
const ReturnCard = ({ card, onDone }: { card: CustodyCard; onDone: () => void }) => {
    const t = useTokens();
    // id de la pieza → "ok" (llegó bien) o "damaged" (llegó dañada)
    const [marks, setMarks] = useState<Record<number, "ok" | "damaged">>({});
    const [saving, setSaving] = useState(false);
    const signal = deadlineSignal(card, t);
    const chosen = card.pieces.filter((p) => marks[p.id]);
    const chosenCount = chosen.reduce((n, p) => n + p.remaining, 0);
    const total = card.pieces.reduce((n, p) => n + p.remaining, 0);

    const toggle = (id: number) =>
        setMarks((m) => {
            const next = { ...m };
            if (!m[id]) next[id] = "ok";
            else if (m[id] === "ok") next[id] = "damaged";
            else delete next[id];
            return next;
        });

    const confirm = async () => {
        if (chosen.length === 0) {
            toast.info("Toca cada pieza que tienes en la mano y después confirma.");
            return;
        }
        setSaving(true);
        const res = await custodyApi.arrive(chosen.map((p) => ({ case_id: p.id, qty: p.remaining, damaged: marks[p.id] === "damaged" })));
        setSaving(false);
        if (!res.ok) {
            toast.error(res.message);
            return;
        }
        const ids = chosen.map((p) => p.id);
        toast.success(
            <span>
                Listo: {plural(chosenCount, "pieza recibida", "piezas recibidas")}.{" "}
                <TextAction onClick={async () => {
                    const undo = await custodyApi.undo(ids);
                    if (undo.ok) toast.info(undo.message);
                    else toast.error(undo.message);
                    onDone();
                }}>Deshacer</TextAction>
            </span>,
            { autoClose: 60_000 },
        );
        setMarks({});
        onDone();
    };

    return (
        <Box sx={{ ...cardSx(t), p: 1.5, borderColor: card.overdue || card.status === "late" ? t.red : t.line }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }} noWrap>
                    {card.order}{card.client ? ` · ${card.client}` : ""}
                </Typography>
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: signal.color === t.red ? t.red : signal.color === t.amber ? t.ink : t.muted, fontSize: 12, flexShrink: 0 }}>
                    <Dot color={signal.color} size={8} />
                    <span>{signal.text}</span>
                </Stack>
            </Stack>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>
                {card.why}{card.left ? ` · salió ${card.left}` : ""}
            </Typography>

            <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }} aria-label="Piezas del pedido">
                {card.pieces.map((p) => {
                    const mark = marks[p.id];
                    return (
                        <Box component="li" key={p.id} sx={{ borderTop: `1px solid ${t.line}` }}>
                            <ButtonBase
                                onClick={() => toggle(p.id)}
                                aria-pressed={!!mark}
                                aria-label={`${pieceLabel(p)}: ${mark === "damaged" ? "llegó dañada" : mark ? "llegó" : "sin marcar"}`}
                                sx={{ width: "100%", justifyContent: "flex-start", gap: 1.25, py: 1, textAlign: "left", borderRadius: 1,
                                    "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}
                            >
                                <Box sx={{ width: 20, height: 20, borderRadius: "5px", flex: "none", display: "grid", placeItems: "center",
                                    border: `1.5px solid ${mark ? (mark === "damaged" ? t.amber : t.ink) : t.faint}`,
                                    bgcolor: mark === "ok" ? t.ink : mark === "damaged" ? t.amber : "transparent", color: t.onInk }}>
                                    {mark && <CheckRounded sx={{ fontSize: 15 }} />}
                                </Box>
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography sx={{ fontSize: 14 }}>{pieceLabel(p)}</Typography>
                                    {mark === "damaged" && <Typography sx={{ fontSize: 12, color: t.muted }}>Llegó dañada: queda en revisión</Typography>}
                                    {p.kind === "exchange" && !mark && <Typography sx={{ fontSize: 12, color: t.muted }}>La defectuosa del cambio</Typography>}
                                </Box>
                            </ButtonBase>
                        </Box>
                    );
                })}
            </Box>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                Toca cada pieza que tienes en la mano; si viene dañada, tócala otra vez.
            </Typography>
            <Button fullWidth disableElevation variant="contained" onClick={confirm} disabled={saving}
                sx={{ ...inkSx(t), ...tapSx, mt: 1, textTransform: "none", fontWeight: 600 }}>
                {saving ? "Guardando…" : chosenCount > 0 ? `Confirmar ${chosenCount} de ${total} ${total === 1 ? "pieza" : "piezas"}` : "Confirmar lo que llegó"}
            </Button>
            {chosenCount > 0 && chosenCount < total && (
                <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>
                    Lo que falte sigue aquí hasta que llegue.
                </Typography>
            )}
        </Box>
    );
};
