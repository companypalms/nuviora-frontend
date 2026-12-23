// src/components/orders/custody/ReturnsColumn.tsx
// .202 Por devolver (dueño, 05/12/2026: "no quiero que a la agencia le aparezca una pantalla nueva, sino que sea algo que
// esté en el Kanban… algo a simple vista"): la primera columna del Kanban de la agencia. Una tarjeta por pedido que salió
// con el motorizado y no se entregó, con todas sus piezas: la agencia toca cada una que tiene en la mano y confirma. Lo que
// confirma vuelve a la venta en ese instante (la dañada queda en revisión). No hay «No llegó»: lo que no vuelve sigue aquí
// hasta que llegue, y solo el dueño lo cierra.
// .204 (dueño, 05/12/2026): la columna pasa a llamarse «Por recibir». Arriba, «Mercancía en camino»: cada traslado o compra
// que viene hacia la agencia, con «Ya llegó: contar» (entra a la venta cuando la agencia lo cuenta y lo firma). Debajo,
// «Devoluciones del motorizado», como antes.
// .205 (dueño, 05/12/2026: "que cuenten todos los sábados al finalizar la jornada"): arriba de todo, el conteo abierto de la
// agencia («Conteo de la semana» o el que pidió el dueño), con su plazo y «Contar».
// .224 (dueño, 14/12/2026: «que se vea en el Kanban de las agencias para que las agencias estén fastidiando y repitiéndole al
// motorizado que tiene que devolver el producto»): con piezas pendientes, el encabezado dice «Te deben N piezas» en ámbar (o
// rojo si alguna venció), cada devolución dice «Lo tiene: Pedro» y cuánto lleva sin devolverse, y la tarjeta que se toca en
// la barra de arriba (RiderBar) se resalta aquí para confirmarla.
// Revisión de la .224: la pieza que el pedido volvió a usar antes de que la agencia la confirmara no está aquí (el caso ya se
// cerró en el stock): sigue en la barra con «Sí, ya la trajo», y aquí se dice cuántas son. En la vista Lite de la agencia, esta
// columna se abre en una ventana desde la barra (embedded).
// S1 «Las novedades también se confirman» (dueño, 15/12/2026: «no le deja de aparecer el aviso a la agencia hasta que el
// motorizado regrese el producto»): un pedido que salió y volvió como novedad o reprogramado tiene su tarjeta «Por confirmar».
// La pieza no se mueve (sigue apartada para su pedido): «Llegó» solo anota que está en la bodega. Si la novedad se marcó sin
// salir a la calle, también «Nunca salió: está en el estante».
// P1S2 (S2 «Lo perdido y lo dañado no se cierran solos»; dueño, 15/12/2026, con la recomendada): «Llegó dañada» pide una
// foto (y también el «Llegó» de la pieza que se retira en un cambio), y lo que la agencia dijo que se perdió en la calle o
// llegó dañado se queda aquí, en gris («Lo decide el dueño»), sin botones, hasta que el dueño decida.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Stack, Typography, alpha } from "@mui/material";
import { CheckRounded, Inventory2Outlined, PhotoCameraOutlined } from "@mui/icons-material";
import { toast } from "react-toastify";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens, type Tokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { CUSTODY_EVENT, HOLD, NO_RIDER, custodyApi, elapsedSince, pieceLabel, type CustodyCard, type CustodyPiece, type Receipt } from "./custodyApi";
import { useNow, useRiderBar } from "./riderBarStore";
import { useUserStore } from "../../../store/user/UserStore";
import { ReceiptCountDialog } from "./ReceiptCountDialog";
import { countsApi, type AgencyCount } from "../../inventory/counts/countsApi";
import { StockCountDialog } from "../../inventory/counts/StockCountDialog";
import { ResetCountDialog } from "../../inventory/counts/ResetCount";

/** La señal del plazo: rojo si venció, ámbar en la última hora o con plazo extra, gris si hay tiempo. Siempre con su palabra. */
const deadlineSignal = (card: Pick<CustodyCard, "overdue" | "deadline" | "deadline_at" | "status">, t: Tokens) => {
    if (card.overdue || card.status === "late") return { color: t.red, text: "Vencida" };
    const left = card.deadline_at ? new Date(card.deadline_at.replace(" ", "T")).getTime() - Date.now() : Infinity;
    if (card.status === "extended") return { color: t.amber, text: `Plazo extra: ${card.deadline}` };
    if (left < 60 * 60 * 1000) return { color: t.amber, text: `Vence ${card.deadline}` };
    return { color: t.faint, text: `Hasta ${card.deadline}` };
};

/**
 * Revisión de la .224: con «embedded», la columna va dentro de una ventana (la vista Lite de la agencia, que no tiene Kanban):
 * ocupa el ancho de la ventana y crece con lo que tiene.
 */
export const ReturnsColumn = ({ embedded = false }: { embedded?: boolean }) => {
    const t = useTokens();
    const [cards, setCards] = useState<CustodyCard[] | null>(null);
    const [receipts, setReceipts] = useState<Receipt[]>([]);
    const [counting, setCounting] = useState<Receipt | null>(null);
    const [stockCount, setStockCount] = useState<AgencyCount | null>(null);
    const [countOpen, setCountOpen] = useState(false);
    const [failed, setFailed] = useState(false);
    // .224: la tarjeta que se tocó en la barra de arriba, resaltada unos segundos
    const focus = useRiderBar((s) => s.focus);
    const setFocus = useRiderBar((s) => s.setFocus);
    // (revisión de la .224: la de esta agencia; si entra otra en el mismo navegador, no usa la de la anterior)
    const userId = useUserStore((s) => s.user?.id ?? 0);
    const bar = useRiderBar((s) => (s.forUser === userId ? s.data : null));
    const [highlight, setHighlight] = useState<{ orderId: number; at: number; kind?: "street_hold" | "return" } | null>(null);
    const reloadedFor = useRef<number | null>(null);
    const now = useNow(30_000);
    // .224: desde cuándo se debe cada pieza (cuando se abrió su caso), de lo que ya leyó la barra
    const sinceByCase = useMemo(() => {
        const map: Record<number, string> = {};
        bar?.owed.riders.forEach((g) => g.items.forEach((it) => { map[it.case_id] = it.since_at; }));
        return map;
    }, [bar]);
    // Revisión de la .224: las piezas que el pedido volvió a usar sin que confirmaras que llegaron no están aquí: se
    // confirman en la barra («Sí, ya la trajo»)
    const owedInBar = useMemo(() => (bar?.owed.riders ?? []).reduce((n, g) => n + g.items.filter((it) => it.owed).reduce((m, it) => m + it.quantity, 0), 0), [bar]);

    const load = useCallback(async () => {
        const [res, incoming, count] = await Promise.all([custodyApi.agency(), custodyApi.receipts(), countsApi.agency()]);
        if (count.ok) setStockCount(count.data?.[0] ?? null);
        if (res.ok) {
            setCards(res.data ?? []);
            setFailed(false);
        } else {
            setFailed(true);
        }
        if (incoming.ok) setReceipts(incoming.data ?? []);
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

    // .224: al tocar una pieza en la barra, su tarjeta se busca aquí (si todavía no estaba, se carga una vez más)
    useEffect(() => {
        if (!focus || cards === null) return;
        if (cards.some((c) => c.order_id === focus.orderId)) {
            setHighlight(focus);
            setFocus(null);
            return;
        }
        if (reloadedFor.current !== focus.at) {
            reloadedFor.current = focus.at;
            load();
            return;
        }
        setFocus(null);
        toast.info("Esa pieza ya no está en «Por recibir».");
    }, [focus, cards, load, setFocus]);

    useEffect(() => {
        if (!highlight) return;
        const timer = window.setTimeout(() => setHighlight(null), 6000);
        return () => window.clearTimeout(timer);
    }, [highlight]);

    // Lo confirmado (o deshecho) también quita o vuelve a poner la pieza en la barra de arriba
    const changed = useCallback(() => window.dispatchEvent(new Event(CUSTODY_EVENT)), []);

    // P1S2 (S2): lo que decide el dueño (perdido en la calle o llegó dañado) va aparte, en gris: no cuenta en «Te deben»
    const ownerCards = (cards ?? []).filter((c) => c.kind === "owner");
    const activeCards = (cards ?? []).filter((c) => c.kind !== "owner");
    const ownerPieces = ownerCards.reduce((n, c) => n + c.pieces.reduce((m, p) => m + p.remaining, 0), 0);
    const lateCards = activeCards.filter((c) => c.overdue || c.status === "late");
    const overdue = lateCards.length;
    const overduePieces = lateCards.reduce((n, c) => n + c.pieces.reduce((m, p) => m + p.remaining, 0), 0);
    const pieces = activeCards.reduce((n, c) => n + c.pieces.reduce((m, p) => m + p.remaining, 0), 0);
    // S1: de ellas, las «Por confirmar» (el pedido volvió de la calle y la sigue apartando)
    const toConfirm = activeCards.filter((c) => c.kind === HOLD).reduce((n, c) => n + c.pieces.reduce((m, p) => m + p.remaining, 0), 0);
    const pending = pieces + receipts.length + (stockCount ? 1 : 0);
    // .224: la señal de lo que le deben: roja si algo venció, ámbar si está en plazo
    const owedColor = overdue > 0 ? t.red : t.amber;

    return (
        <Box
            component="section"
            aria-label="Por recibir"
            sx={{ ...geist, display: "flex", flexDirection: "column", width: embedded ? "100%" : 300, flexShrink: 0, height: embedded ? "auto" : "100%",
                borderRadius: "10px", overflow: "hidden",
                bgcolor: t.soft, border: pieces > 0 ? `2px solid ${owedColor}` : `1px solid ${pending > 0 ? t.ink : t.line}` }}
        >
            <Box sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${t.line}`, flexShrink: 0 }}>
                <Stack direction="row" alignItems="center" spacing={1}>
                    <Inventory2Outlined sx={{ fontSize: 18, color: t.muted }} aria-hidden />
                    <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>
                        Por recibir{pending > 0 ? ` · ${pending}` : ""}
                    </Typography>
                </Stack>
                {/* .224: lo que el motorizado le debe a la agencia, con su señal y su palabra */}
                {pieces > 0 && (
                    <Stack direction="row" alignItems="center" spacing={0.75} role="status"
                        sx={{ mt: 0.75, px: 1, py: 0.5, borderRadius: "8px", bgcolor: alpha(owedColor, 0.12), fontSize: 13, fontWeight: 600, color: overdue > 0 ? t.red : t.ink }}>
                        <Dot color={owedColor} size={8} />
                        <span>
                            Te deben {plural(pieces, "pieza", "piezas")}{toConfirm > 0 ? ` (${toConfirm} por confirmar)` : ""} · {overduePieces === 0 ? "en plazo" : overduePieces === pieces ? (pieces === 1 ? "vencida" : "todas vencidas") : plural(overduePieces, "vencida", "vencidas")}
                        </span>
                    </Stack>
                )}
                {ownerPieces > 0 && (
                    <Typography sx={{ mt: 0.75, fontSize: 12, color: t.muted }}>
                        Y {plural(ownerPieces, "pieza que decide", "piezas que decide")} el dueño: abajo, en gris.
                    </Typography>
                )}
                {owedInBar > 0 && (
                    <Typography sx={{ mt: 0.75, fontSize: 12, color: t.muted }}>
                        Y {plural(owedInBar, "pieza", "piezas")} de pedidos que volvieron a salir antes de que confirmaras que llegaron: confírmalas en la barra de lo que el motorizado no ha devuelto («Sí, ya la trajo»).
                    </Typography>
                )}
            </Box>
            <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", p: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
                {cards === null && !failed && (
                    <Box py={3} display="flex" justifyContent="center"><CircularProgress size={22} /></Box>
                )}
                {failed && (
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        No se pudo cargar. <TextAction onClick={load}>Reintentar</TextAction>
                    </Typography>
                )}
                {stockCount && <CountCard count={stockCount} onCount={() => { setCountOpen(true); countsApi.start(stockCount.id); }} />}
                {cards !== null && cards.length === 0 && receipts.length === 0 && !stockCount && (
                    <Typography sx={{ fontSize: 13, color: t.muted, py: 2, textAlign: "center" }}>
                        Nada por recibir. La mercancía que te manden y lo que un motorizado no entregue aparecen aquí.
                    </Typography>
                )}
                {receipts.length > 0 && <GroupTitle text="Mercancía en camino" count={receipts.length} />}
                {receipts.map((r) => <ReceiptCard key={`${r.type}-${r.id}`} receipt={r} onCount={() => setCounting(r)} />)}
                {receipts.length > 0 && activeCards.length > 0 && <GroupTitle text="Devoluciones del motorizado" count={pieces} />}
                {activeCards.map((card) => {
                    // Revisión de la S1 (m6): si el pedido tiene las dos tarjetas, se resalta solo la de la pieza que se tocó
                    const lit = highlight?.orderId === card.order_id && (!highlight.kind || highlight.kind === (card.kind === HOLD ? HOLD : "return")) ? highlight.at : null;
                    return card.kind === HOLD ? (
                        <HoldCard key={`por-confirmar-${card.order_id}`} card={card} onDone={changed} now={now} sinceByCase={sinceByCase} highlight={lit} />
                    ) : (
                        <ReturnCard key={`por-devolver-${card.order_id}`} card={card} onDone={changed} now={now} sinceByCase={sinceByCase} highlight={lit} />
                    );
                })}
                {/* P1S2 (S2): lo que decide el dueño, en gris, al final */}
                {ownerCards.length > 0 && <GroupTitle text="Lo decide el dueño" count={ownerPieces} />}
                {ownerCards.map((card) => <OwnerCard key={`lo-decide-${card.order_id}`} card={card} />)}
            </Box>
            {counting && (
                <ReceiptCountDialog receipt={counting} onClose={() => setCounting(null)} onDone={() => { setCounting(null); load(); }} />
            )}
            {countOpen && stockCount?.kind === "reset" && <ResetCountDialog count={stockCount} onClose={() => setCountOpen(false)} onSaved={load} />}
            {countOpen && stockCount && stockCount.kind !== "reset" && (
                <StockCountDialog
                    mode="agency"
                    title={stockCount.status === "recount" ? "Cuenta otra vez estas líneas" : stockCount.label}
                    intro={stockCount.status === "recount"
                        ? "Estas no cuadraron con lo que debería haber. Cuéntalas una vez más con calma: este número es el que queda firmado."
                        : "Cuenta todo lo que hay en tu bodega, producto por producto y talla por talla (también lo dañado). Si llegó mercancía que todavía no firmaste, primero cuéntala en «Mercancía en camino»."}
                    products={stockCount.products}
                    street={stockCount.street}
                    onSubmit={async (entries) => {
                        const res = await countsApi.submit(stockCount.id, entries);
                        if (!res.ok) { toast.error(res.message); return false; }
                        toast.success(res.message);
                        load();
                        return true;
                    }}
                    onClose={() => setCountOpen(false)}
                />
            )}
        </Box>
    );
};

const GroupTitle = ({ text, count }: { text: string; count: number }) => {
    const t = useTokens();
    return (
        <Typography component="h3" sx={{ fontSize: 12, fontWeight: 600, color: t.muted, textTransform: "uppercase", letterSpacing: "0.04em", mt: 0.5 }}>
            {text} · {count}
        </Typography>
    );
};

/** .205: el conteo abierto de la agencia, con su plazo. */
const CountCard = ({ count, onCount }: { count: AgencyCount; onCount: () => void }) => {
    const t = useTokens();
    const lines = count.products.reduce((n, p) => n + p.sizes.length, 0);
    return (
        <Box sx={{ ...cardSx(t), p: 1.5, borderColor: count.overdue ? t.red : t.ink }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }} noWrap>{count.status === "recount" ? "Cuenta otra vez" : count.label}</Typography>
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: count.overdue ? t.red : t.muted, fontSize: 12, flexShrink: 0 }}>
                    <Dot color={count.overdue ? t.red : t.amber} size={8} />
                    <span>{count.overdue ? "Vencido" : `Hasta ${count.due}`}</span>
                </Stack>
            </Stack>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>
                {count.status === "recount"
                    ? `${plural(lines, "línea no cuadró", "líneas no cuadraron")}: cuéntalas una vez más.`
                    : `${plural(count.products.length, "producto", "productos")} · ${plural(lines, "casilla", "casillas")}. Se firma con tu nombre.`}
            </Typography>
            <Button fullWidth disableElevation variant="contained" onClick={onCount}
                sx={{ ...inkSx(t), ...tapSx, mt: 1, textTransform: "none", fontWeight: 600 }}>
                {count.status === "recount" ? "Contar otra vez" : "Contar"}
            </Button>
        </Box>
    );
};

/**
 * .204: un traslado o una compra que viene hacia la agencia. Entra a la venta cuando la agencia lo cuenta y lo firma.
 * .266 (dueño, 17/12/2026: «las agencias no deben poder ver ningún dato de otra agencia… ni de mis proveedores»): no dice de
 * dónde sale. Traslados y compras dicen lo mismo, «Te lo mandamos nosotros»; el número («Traslado #141») sigue igual.
 */
const ReceiptCard = ({ receipt, onCount }: { receipt: Receipt; onCount: () => void }) => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }} noWrap>{receipt.label}</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted, flexShrink: 0 }}>salió {receipt.since}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>
                Te lo mandamos nosotros: {receipt.products.map((p) => p.product).join(", ")}
            </Typography>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.75 }}>
                Cuéntala pieza por pieza: no se puede vender hasta que la cuentes y la firmes.
            </Typography>
            <Button fullWidth disableElevation variant="contained" onClick={onCount}
                sx={{ ...inkSx(t), ...tapSx, mt: 1, textTransform: "none", fontWeight: 600 }}>
                Ya llegó: contar
            </Button>
        </Box>
    );
};

/** Una tarjeta: el pedido y sus piezas. Se toca cada pieza que llegó (dos veces: llegó dañada) y se confirma. */
const ReturnCard = ({ card, onDone, now, sinceByCase, highlight }: {
    card: CustodyCard; onDone: () => void; now: number; sinceByCase: Record<number, string>; highlight: number | null;
}) => {
    const t = useTokens();
    const ref = useRef<HTMLDivElement>(null);
    // .224: quién la tiene (el motorizado anotado al abrirse el caso) y desde cuándo se debe (la pieza más vieja)
    const riders = [...new Set(card.pieces.map((p) => p.rider).filter((r): r is string => !!r))];
    const since = card.pieces.map((p) => sinceByCase[p.id]).filter(Boolean).sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0] ?? null;
    const elapsed = elapsedSince(since, now);
    const late = card.overdue || card.status === "late";
    const ring = late ? t.red : t.amber;

    // .224: la que se tocó en la barra de arriba: se lleva a la vista y se resalta
    useEffect(() => {
        if (!highlight || !ref.current) return;
        ref.current.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        ref.current.focus({ preventScroll: true });
    }, [highlight]);
    // id de la pieza → "ok" (llegó bien) o "damaged" (llegó dañada)
    const [marks, setMarks] = useState<Record<number, "ok" | "damaged">>({});
    const [saving, setSaving] = useState(false);
    // P1S2 (S2): la foto de cada pieza que la pide (la dañada y la de un cambio): subiendo o lista
    const [photos, setPhotos] = useState<Record<number, "uploading" | "ok">>({});
    const needsPhoto = (p: CustodyPiece) => marks[p.id] === "damaged" || (p.kind === "exchange" && !!marks[p.id]);
    const hasPhoto = (p: CustodyPiece) => photos[p.id] === "ok" || !!p.photo_fresh;
    const upload = async (p: CustodyPiece, file: File | undefined) => {
        if (!file) return;
        setPhotos((m) => ({ ...m, [p.id]: "uploading" }));
        const res = await custodyApi.photo(p.id, file);
        if (!res.ok) {
            toast.error(res.message);
            setPhotos((m) => {
                const next = { ...m };
                delete next[p.id];
                return next;
            });
            return;
        }
        setPhotos((m) => ({ ...m, [p.id]: "ok" }));
    };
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
        // P1S2 (S2): sin la foto no se confirma (el servidor tampoco lo deja)
        const noPhoto = chosen.find((p) => needsPhoto(p) && !hasPhoto(p));
        if (noPhoto) {
            toast.info(marks[noPhoto.id] === "damaged" ? "Toma una foto de la pieza dañada antes de confirmar." : "Toma una foto de la pieza del cambio antes de confirmar.");
            return;
        }
        if (chosen.some((p) => photos[p.id] === "uploading")) {
            toast.info("Espera a que termine de subir la foto.");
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
                {chosen.some((p) => needsPhoto(p)) ? res.message ?? "Listo." : `Listo: ${plural(chosenCount, "pieza recibida", "piezas recibidas")}.`}{" "}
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
        <Box ref={ref} tabIndex={-1}
            sx={{ ...cardSx(t), p: 1.5, borderColor: late ? t.red : t.line, outline: "none",
                ...(highlight ? {
                    boxShadow: `0 0 0 3px ${ring}`, animation: "nx-ping 900ms ease-out 3",
                    "@keyframes nx-ping": { "0%": { boxShadow: `0 0 0 3px ${ring}, 0 0 0 3px ${alpha(ring, 0.6)}` }, "100%": { boxShadow: `0 0 0 3px ${ring}, 0 0 0 14px ${alpha(ring, 0)}` } },
                    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                } : {}) }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }} noWrap>
                    {card.order}{card.client ? ` · ${card.client}` : ""}
                </Typography>
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: signal.color === t.red ? t.red : signal.color === t.amber ? t.ink : t.muted, fontSize: 12, flexShrink: 0 }}>
                    <Dot color={signal.color} size={8} />
                    <span>{signal.text}</span>
                </Stack>
            </Stack>
            {/* .224: a quién hay que pedírsela y cuánto lleva sin devolverla */}
            <Typography sx={{ fontSize: 13, color: t.ink, mt: 0.5, overflowWrap: "anywhere" }}>
                {riders.length ? <>Lo tiene: <b>{riders.join(", ")}</b></> : NO_RIDER}
            </Typography>
            {elapsed && (
                <Typography sx={{ fontSize: 12, color: late ? t.red : t.ink, fontWeight: 600 }}>{elapsed} sin devolver</Typography>
            )}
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
                                    {mark === "damaged" && <Typography sx={{ fontSize: 12, color: t.muted }}>Llegó dañada: tómale una foto. Lo decide el dueño.</Typography>}
                                    {/* Revisión en pantalla (16/12/2026): la de un cambio por talla está buena y vuelve a la venta */}
                                    {p.kind === "exchange" && mark === "ok" && <Typography sx={{ fontSize: 12, color: t.muted }}>{p.restocks ? "La del cambio por talla: tómale una foto. Está buena: vuelve a la venta." : "La del cambio: tómale una foto. Queda en revisión para el dueño."}</Typography>}
                                    {/* .265: el motivo del cambio no llega a esta pantalla: si no vuelve a la venta, el texto neutro (puede
                                        ser «No era lo que esperaba», «Otro» o de antes, sin motivo; no siempre un defecto) */}
                                    {p.kind === "exchange" && !mark && <Typography sx={{ fontSize: 12, color: t.muted }}>{p.restocks ? "La que devolvió por talla (está buena)" : "La del cambio"}</Typography>}
                                </Box>
                            </ButtonBase>
                            {/* P1S2 (S2): la foto, con la cámara del celular */}
                            {needsPhoto(p) && (
                                <Button component="label" size="small" variant="outlined" disabled={photos[p.id] === "uploading"}
                                    startIcon={photos[p.id] === "uploading" ? <CircularProgress size={14} /> : hasPhoto(p) ? <CheckRounded /> : <PhotoCameraOutlined />}
                                    sx={{ ...lineSx(t), ...tapSx, textTransform: "none", mb: 1, ml: 4 }}>
                                    {photos[p.id] === "uploading" ? "Subiendo la foto…" : hasPhoto(p) ? "Foto lista · cambiar" : "Tomar foto"}
                                    <input hidden type="file" accept="image/*" capture="environment"
                                        onChange={(e) => { upload(p, e.target.files?.[0]); e.target.value = ""; }} />
                                </Button>
                            )}
                        </Box>
                    );
                })}
            </Box>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                Toca cada pieza que tienes en la mano; si viene dañada, tócala otra vez y tómale una foto.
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

/**
 * P1S2 (S2): lo que decide el dueño: la agencia dijo que se perdió en la calle, o llegó dañada (con su foto). Se queda en gris,
 * sin botones ni plazo, hasta que el dueño decida. Sin montos.
 */
const OwnerCard = ({ card }: { card: CustodyCard }) => {
    const t = useTokens();
    const riders = [...new Set(card.pieces.map((p) => p.rider).filter((r): r is string => !!r))];
    return (
        <Box aria-label={`Lo decide el dueño: ${card.order}`} sx={{ ...cardSx(t), p: 1.5, bgcolor: t.soft }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: t.muted }} noWrap>
                    {card.order}{card.client ? ` · ${card.client}` : ""}
                </Typography>
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: t.muted, fontSize: 12, flexShrink: 0 }}>
                    <Dot color={t.gray} size={8} />
                    <span>Lo decide el dueño</span>
                </Stack>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5, overflowWrap: "anywhere" }}>
                {riders.length ? <>Lo tenía: <b>{riders.join(", ")}</b></> : NO_RIDER}
            </Typography>
            <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }} aria-label="Piezas del pedido">
                {card.pieces.map((p) => (
                    <Box component="li" key={p.id} sx={{ borderTop: `1px solid ${t.line}`, py: 0.75 }}>
                        <Typography sx={{ fontSize: 14, color: t.muted }}>{pieceLabel(p)}</Typography>
                        <Typography sx={{ fontSize: 12, color: t.muted }}>
                            {/* Revisión de la P1S2 (fidelidad 8): «con foto» solo si la tiene (el dueño la pudo confirmar por la agencia, sin foto) */}
                            {p.damaged ? (p.photo ? "Llegó dañada (con foto)" : "Llegó dañada") : "Dijiste: se perdió o se dañó en la calle"}
                        </Typography>
                    </Box>
                ))}
            </Box>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>No tienes que hacer nada: sale de aquí cuando el dueño decida.</Typography>
        </Box>
    );
};

/** El resaltado de la tarjeta que se tocó en la barra de arriba (el mismo de ReturnCard). */
const highlightSx = (ring: string) => ({
    boxShadow: `0 0 0 3px ${ring}`, animation: "nx-ping 900ms ease-out 3",
    "@keyframes nx-ping": { "0%": { boxShadow: `0 0 0 3px ${ring}, 0 0 0 3px ${alpha(ring, 0.6)}` }, "100%": { boxShadow: `0 0 0 3px ${ring}, 0 0 0 14px ${alpha(ring, 0)}` } },
    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

/**
 * S1: una tarjeta «Por confirmar»: el pedido volvió de la calle (novedad o reprogramado) y la pieza tiene que volver a la
 * bodega, aunque el pedido la siga apartando. Un toque: «Llegó». Si la novedad se marcó sin salir: «Nunca salió». Un minuto
 * para deshacer. Sin montos.
 */
const HoldCard = ({ card, onDone, now, sinceByCase, highlight }: {
    card: CustodyCard; onDone: () => void; now: number; sinceByCase: Record<number, string>; highlight: number | null;
}) => {
    const t = useTokens();
    const ref = useRef<HTMLDivElement>(null);
    const [saving, setSaving] = useState(false);
    const riders = [...new Set(card.pieces.map((p) => p.rider).filter((r): r is string => !!r))];
    const since = card.pieces.map((p) => sinceByCase[p.id]).filter(Boolean).sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0] ?? null;
    const elapsed = elapsedSince(since, now);
    const late = card.overdue || card.status === "late";
    const signal = deadlineSignal(card, t);
    const neverLeft = card.pieces.some((p) => p.never_left);
    // Revisión de la S1 (B4 y regresiones 5): «salió 10:00 a. m. · volvió 5:05 p. m.»; la novedad sin salida no dice «salió»
    const opened = card.pieces[0]?.opened ?? null;
    const skipped = card.pieces.some((p) => p.skipped);
    const whenText = skipped ? (opened ? ` · ${opened}` : "")
        : `${card.left ? ` · salió ${card.left}` : ""}${opened && opened !== card.left ? ` · volvió ${opened}` : ""}`;

    useEffect(() => {
        if (!highlight || !ref.current) return;
        ref.current.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        ref.current.focus({ preventScroll: true });
    }, [highlight]);

    // Revisión de la S1 (m4 de los casos): con varias piezas, cada una tiene su «Llegó» (si volvió una y la otra no)
    const run = async (how: "arrived" | "never_left", only?: CustodyCard["pieces"][number]) => {
        setSaving(true);
        const pieces = only ? [only] : card.pieces;
        const ids = pieces.map((p) => p.id);
        const n = pieces.reduce((m, p) => m + p.remaining, 0);
        const res = how === "arrived"
            ? await custodyApi.arrive(pieces.map((p) => ({ case_id: p.id, qty: p.remaining })))
            : await custodyApi.neverLeft(ids);
        setSaving(false);
        if (!res.ok) {
            toast.error(res.message);
            return;
        }
        toast.success(
            <span>
                {how === "arrived" ? `Listo: ${n === 1 ? "la pieza está" : "las piezas están"} en la bodega, apartada${n === 1 ? "" : "s"} para ${card.order}.` : `Listo: ${card.order} nunca salió.`}{" "}
                <TextAction onClick={async () => {
                    const undo = await custodyApi.undo(ids);
                    if (undo.ok) toast.info(undo.message);
                    else toast.error(undo.message);
                    onDone();
                }}>Deshacer</TextAction>
            </span>,
            { autoClose: 60_000 },
        );
        onDone();
    };

    return (
        <Box ref={ref} tabIndex={-1} aria-label={`Por confirmar: ${card.order}`}
            sx={{ ...cardSx(t), p: 1.5, borderColor: late ? t.red : t.line, outline: "none", ...(highlight ? highlightSx(late ? t.red : t.amber) : {}) }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }} noWrap>
                    {card.order}{card.client ? ` · ${card.client}` : ""}
                </Typography>
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: signal.color === t.red ? t.red : signal.color === t.amber ? t.ink : t.muted, fontSize: 12, flexShrink: 0 }}>
                    <Dot color={signal.color} size={8} />
                    <span>{signal.text}</span>
                </Stack>
            </Stack>
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: t.muted, textTransform: "uppercase", letterSpacing: "0.04em", mt: 0.5 }}>Por confirmar</Typography>
            <Typography sx={{ fontSize: 13, color: t.ink, mt: 0.25, overflowWrap: "anywhere" }}>
                {riders.length ? <>Lo tiene: <b>{riders.join(", ")}</b></> : NO_RIDER}
            </Typography>
            {elapsed && <Typography sx={{ fontSize: 12, color: late ? t.red : t.ink, fontWeight: 600 }}>{elapsed} sin confirmar</Typography>}
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>
                {card.why}{whenText}
            </Typography>
            <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }} aria-label="Piezas del pedido">
                {card.pieces.map((p) => (
                    <Box component="li" key={p.id} sx={{ borderTop: `1px solid ${t.line}`, py: 0.75, fontSize: 14, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                        <span>{pieceLabel(p)}</span>
                        {card.pieces.length > 1 && (
                            <TextAction onClick={() => run("arrived", p)} disabled={saving} sx={{ fontSize: 13, flex: "none" }} aria-label={`Llegó ${pieceLabel(p)}`}>Llegó esta</TextAction>
                        )}
                    </Box>
                ))}
            </Box>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>
                El pedido la sigue apartando para su cliente. Cuando el motorizado la traiga, toca «Llegó».
            </Typography>
            <Button fullWidth disableElevation variant="contained" onClick={() => run("arrived")} disabled={saving}
                sx={{ ...inkSx(t), ...tapSx, mt: 1, textTransform: "none", fontWeight: 600 }}>
                {saving ? "Guardando…" : card.pieces.length > 1 ? "Llegaron todas" : "Llegó"}
            </Button>
            {neverLeft && (
                <Box sx={{ mt: 1, textAlign: "center" }}>
                    <TextAction onClick={() => run("never_left")} disabled={saving} sx={{ fontSize: 13 }}>Nunca salió: está en el estante</TextAction>
                </Box>
            )}
        </Box>
    );
};
