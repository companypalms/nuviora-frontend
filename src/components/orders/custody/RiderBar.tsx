// src/components/orders/custody/RiderBar.tsx
// .224 «Lo que el motorizado no ha devuelto» (dueño, 14/12/2026: «debe ser algo muy utilizable, muy fácil de entender, muy
// visible, que el motorizado no ha devuelto. Deben ser algo que se vea en el Kanban de las agencias para que las agencias
// estén fastidiando y repitiéndole al motorizado que tiene que devolver el producto y que nunca pase por alto eso»; «no le
// deja de aparecer el aviso a la agencia hasta que el motorizado regrese el producto»): la barra fija de la agencia, arriba
// de todas sus pantallas (Layout), también encima del Kanban.
//
// La pregunta: ¿qué me debe cada motorizado y qué sigue en la calle después del cierre?
// - Una línea: «Te deben 3 · 1 vencida | Pedro no ha devuelto 2 piezas · María 1», ámbar mientras está en plazo y roja con
//   «vencida» cuando venció. No se cierra ni se esconde: se va sola cuando la agencia confirma la pieza en «Por recibir» o el
//   dueño la decide («Apareció», «Pérdida», «Descontar a la agencia»). «Esperar» y el plazo extra no la quitan.
// - Un toque la despliega: cada pieza con su producto, el pedido, qué pasó y cuánto lleva sin devolverse. Tocar una pieza
//   lleva al Kanban y resalta su tarjeta en «Por recibir» para confirmarla.
// - Debajo, lo que sigue con el motorizado después del cierre de la agencia (la regla 60, también con «Novedades» que
//   salieron con él): tocar uno abre ese pedido. Esto sale aunque «Por devolver» esté apagado.
// Se pone al día sola cada minuto y cuando cambia un pedido de la agencia (CUSTODY_EVENT). Sin montos.
// Revisión de la .224: el total y si venció quedan siempre a la vista (en el celular el resumen se corta, el total no); las
// «Novedades» tienen su propio texto (las decide la vendedora: la agencia le pide la pieza al motorizado); si no se pudo
// revisar, lo dice en vez de quedarse callada; y lo que oye un lector de pantalla está siempre montado.
// Revisión de la .224 (dueño: «no le deja de aparecer el aviso a la agencia hasta que el motorizado regrese el producto»;
// «que nunca pase por alto eso»): si el pedido volvió a salir con la pieza antes de que la agencia la confirmara, la pieza
// NO se va: dice «La pieza de #1240 la tiene Pedro: ¿ya te la trajo?» con «Sí, ya la trajo» aquí mismo (no está en «Por
// recibir»). Si además falta (salió con otro motorizado), va en rojo, «Falta». Y en la vista Lite (que no tiene Kanban), la
// barra está igual: tocar una pieza abre «Por recibir» en una ventana (onOpenReturns) y tocar un pedido lo abre ahí mismo
// (onOpenOrder).
// S1 «Las novedades también se confirman» (dueño, 15/12/2026): el pedido que salió y volvió como novedad o reprogramado
// también sale aquí, a nombre del motorizado que salió con él: «Pedro tiene 1 pieza por confirmar», con la misma señal
// (ámbar en plazo, roja vencida). Tocarla lleva a su tarjeta «Por confirmar» en «Por recibir» («Llegó»). La novedad que ya
// está «Por confirmar» no se repite en «En Novedades, con el motorizado después del cierre» (el servidor la quita).
// S10 «La agencia firma lo que recibe y cuenta a ciegas» (estudio de seguridad: «La barra de la S3 la suma: Te llegó mercancía:
// cuéntala»): con la recepción a ciegas encendida, lo que le llega y espera su conteo también va aquí («Mercancía por contar:
// Traslado #45»), sin cantidades, en ámbar (no se vende hasta que la cuente). Tocarlo lleva a «Por recibir».
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Box, Button, ButtonBase, ClickAwayListener, Stack, Typography, alpha, useTheme } from "@mui/material";
import { ChevronRightRounded, ExpandMoreRounded } from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ORDER_STATUS } from "../../../constants/OrderStatus";
import { usePermissions } from "../../../hooks/usePermissions";
import { useUserStore } from "../../../store/user/UserStore";
import { appear, cardSx, geist, inkSx, plural, useTokens, type Tokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { CUSTODY_EVENT, custodyApi, elapsedSince, type RiderBarGroup, type RiderBarItem, type RiderBarReceipt, type RiderBarStreet } from "./custodyApi";
import { useNow, useRiderBar } from "./riderBarStore";

const PANEL_ID = "rider-bar-panel";
/** Lo que solo escucha quien usa un lector de pantalla. */
const visuallyHidden = { position: "absolute", width: "1px", height: "1px", p: 0, m: "-1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 } as const;
/** Un texto de una línea que se corta con «…» (dentro de un botón: span, no p ni div). */
const oneLine = { minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } as const;
/** Solo en el celular / solo en pantallas más grandes. */
const onPhone = { display: { xs: "inline", sm: "none" } } as const;
const offPhone = { display: { xs: "none", sm: "inline" } } as const;

const pieceText = (it: Pick<RiderBarItem, "product" | "size" | "quantity">) =>
    `${it.product}${it.size ? ` · talla ${it.size}` : ""}${it.quantity > 1 ? ` · ${it.quantity} piezas` : ""}`;

const isNovedad = (o: RiderBarStreet) => o.status === ORDER_STATUS.NOVEDADES;

/** La línea de lo que sigue en la calle después del cierre. */
const streetLine = (orders: RiderBarStreet[]) =>
    orders.length === 1
        ? `${orders[0].order} sigue con ${orders[0].rider ?? "el motorizado"} después del cierre`
        : `${orders.length} pedidos siguen con el motorizado después del cierre`;

/** S10: «Mercancía por contar: Traslado #45, Compra #12». */
const receiptLine = (items: RiderBarReceipt[]) => `Mercancía por contar: ${items.map((r) => r.label).join(", ")}`;

/** Revisión de la .224: el resumen corto del celular, «Pedro 2 · María 1 · sin nombre 1». */
const shortOwed = (groups: RiderBarGroup[]) => groups.map((g) => `${g.rider ?? "sin nombre"} ${g.pieces}`).join(" · ");
const shortStreet = (orders: RiderBarStreet[]) => orders.map((o) => `${o.order} ${o.rider ?? "sin nombre"}`).join(" · ");

/** Lo que avisa el panel cuando cambia algo de la custodia (la barra y la columna se ponen al día). */
const changed = () => window.dispatchEvent(new Event(CUSTODY_EVENT));

type Props = {
    onHeight?: (px: number) => void;
    /** Revisión de la .224, vista Lite: abre «Por recibir» en una ventana (sin Kanban). Sin esto, lleva al Kanban. */
    onOpenReturns?: () => void;
    /** Revisión de la .224, vista Lite: abre el pedido ahí mismo. Sin esto, lleva al Kanban y lo abre. */
    onOpenOrder?: (orderId: number) => void;
};

export const RiderBar = ({ onHeight, onOpenReturns, onOpenOrder }: Props) => {
    const { isAgency } = usePermissions();
    const userId = useUserStore((s) => s.user?.id ?? 0);
    const t = useTokens();
    const dark = useTheme().palette.mode === "dark";
    const data = useRiderBar((s) => (s.forUser === userId ? s.data : null));
    const failed = useRiderBar((s) => s.failedFor === userId);
    const load = useRiderBar((s) => s.load);
    const setFocus = useRiderBar((s) => s.setFocus);
    const [open, setOpen] = useState(false);
    // Revisión de la .224: la pieza cuyo «Sí, ya la trajo» se está guardando
    const [saving, setSaving] = useState<number | null>(null);
    const now = useNow(30_000);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isAgency || !userId) return;
        load(userId);
        const onChange = () => load(userId);
        window.addEventListener(CUSTODY_EVENT, onChange);
        window.addEventListener("focus", onChange);
        const timer = window.setInterval(() => document.visibilityState === "visible" && load(userId), 60_000);
        return () => {
            window.removeEventListener(CUSTODY_EVENT, onChange);
            window.removeEventListener("focus", onChange);
            window.clearInterval(timer);
        };
    }, [isAgency, userId, load]);

    const owed = data?.owed;
    const street = data?.street;
    // S10: lo que le llegó y espera que lo cuente (un servidor de antes no lo manda)
    const receipts = data?.receipts?.items ?? [];
    const hasSomething = !!owed && !!street && (owed.pieces > 0 || street.count > 0 || receipts.length > 0);
    // Revisión de la .224: sin datos y con la consulta fallida, una barra neutra que lo dice (no se queda callada)
    const unknown = isAgency && !data && failed;
    const visible = isAgency && (hasSomething || unknown);

    // El alto de la barra, para que el Kanban (que ocupa el alto de la ventana) no quede tapado ni se salga
    useLayoutEffect(() => {
        const el = ref.current;
        if (!visible || !el) {
            onHeight?.(0);
            return;
        }
        onHeight?.(el.offsetHeight);
        const ro = new ResizeObserver(() => onHeight?.(el.offsetHeight));
        ro.observe(el);
        return () => {
            ro.disconnect();
            onHeight?.(0);
        };
    }, [visible, onHeight]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    if (!isAgency) return null;

    const overdue = !!owed && owed.overdue_pieces > 0;
    const color = overdue ? t.red : t.amber;
    // Lo fijo de la izquierda (nunca se corta): cuánto deben y si venció, o cuántos siguen en la calle, o (S10) cuánto hay por contar
    const word = !owed || !street ? "" : owed.pieces > 0
        ? `Te deben ${owed.pieces} · ${overdue ? plural(owed.overdue_pieces, "vencida", "vencidas") : "en plazo"}`
        : street.count > 0 ? `${street.count} después del cierre` : `Por contar: ${receipts.length}`;
    const onlyReceipts = !!owed && !!street && owed.pieces === 0 && street.count === 0;
    const longLine = !owed || !street ? "" : [
        owed.pieces > 0 ? owed.summary : "",
        street.count > 0 ? (owed.pieces > 0 ? streetLine(street.orders) : `Siguen con el motorizado: ${shortStreet(street.orders)}`) : "",
        receipts.length > 0 ? receiptLine(receipts) : "",
    ].filter(Boolean).join(" · ");
    const shortLine = !owed || !street ? "" : [
        owed.pieces > 0 ? shortOwed(owed.riders) : "",
        street.count > 0 ? (owed.pieces > 0 ? `${street.count} después del cierre` : shortStreet(street.orders)) : "",
        receipts.length > 0 ? (onlyReceipts ? receipts.map((r) => r.label).join(" · ") : `${receipts.length} por contar`) : "",
    ].filter(Boolean).join(" · ");
    const spoken = unknown ? "No pude revisar lo que te deben los motorizados." : hasSomething ? `${word}: ${longLine}` : "";

    // Lo que oye un lector de pantalla, siempre montado (así también se anuncia la primera vez que aparece)
    const live = <Box component="span" role="status" sx={visuallyHidden}>{spoken}</Box>;
    if (!visible) return live;

    if (unknown) {
        return (
            <Box ref={ref} sx={{ ...geist, position: "sticky", top: 0, zIndex: 1100, px: 2, pt: 1.5, background: "inherit", color: t.ink }}>
                {live}
                <Box sx={{ minHeight: { xs: 48, sm: 44 }, px: 1.5, display: "flex", alignItems: "center", borderRadius: "10px", border: `1px solid ${t.line}`, bgcolor: t.soft }}>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        No pude revisar lo que te deben los motorizados. Vuelvo a intentar en 1 min.
                    </Typography>
                </Box>
            </Box>
        );
    }
    if (!owed || !street) return live;

    const onStreet = street.orders.filter((o) => !isNovedad(o));
    const inNovedades = street.orders.filter(isNovedad);

    // S10: lo que hay que contar está en «Por recibir» › «Mercancía en camino»
    const goToReceipts = () => {
        setOpen(false);
        if (onOpenReturns) onOpenReturns();
        else if (pathname !== "/orders") navigate("/orders");
    };
    const goToPiece = (it: RiderBarItem) => {
        setOpen(false);
        // Revisión de la S1 (m6): si el pedido tiene «Por confirmar» y «Por devolver», se resalta solo la tarjeta de esta pieza
        setFocus(it.order_id, it.to_confirm ? "street_hold" : "return");
        if (onOpenReturns) onOpenReturns();
        else if (pathname !== "/orders") navigate("/orders");
    };
    const openOrder = (o: RiderBarStreet) => {
        setOpen(false);
        if (onOpenOrder) onOpenOrder(o.order_id);
        else navigate("/orders", { state: { openOrderId: o.order_id } });
    };
    // Revisión de la .224: «Sí, ya la trajo» de la pieza que el pedido volvió a usar (queda quién y cuándo; 1 minuto para deshacer)
    const brought = async (it: RiderBarItem) => {
        setSaving(it.case_id);
        const res = await custodyApi.owedBrought([it.case_id]);
        setSaving(null);
        if (!res.ok) {
            toast.error(res.message);
            return;
        }
        changed();
        toast.success(
            <span>
                Listo: la pieza de {it.order} ya volvió.{" "}
                <TextAction onClick={async () => {
                    const undo = await custodyApi.undo([it.case_id]);
                    if (undo.ok) toast.info(undo.message);
                    else toast.error(undo.message);
                    changed();
                }}>Deshacer</TextAction>
            </span>,
            { autoClose: 60_000 },
        );
    };
    const hasOwed = owed.riders.some((g) => g.items.some((it) => it.owed));
    const streetRow = (o: RiderBarStreet) => (
        <Box component="li" key={o.order_id} sx={{ borderTop: `1px solid ${t.line}` }}>
            <RowButton onClick={() => openOrder(o)} hint="Abrir el pedido" t={t}>
                <Box component="span" sx={{ display: "block", fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{o.order} · {o.rider_label}</Box>
                <Box component="span" sx={{ display: "block", fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{o.label}{o.products ? ` · ${o.products}` : ""}</Box>
            </RowButton>
        </Box>
    );

    return (
        <ClickAwayListener onClickAway={() => open && setOpen(false)}>
            <Box ref={ref} sx={{ ...geist, position: "sticky", top: 0, zIndex: 1100, px: 2, pt: 1.5, background: "inherit", color: t.ink }}>
                {live}
                <ButtonBase
                    onClick={() => setOpen((o) => !o)}
                    aria-expanded={open}
                    aria-controls={PANEL_ID}
                    sx={{
                        width: "100%", minHeight: { xs: 48, sm: 44 }, px: 1.5, gap: 1.25, justifyContent: "flex-start", textAlign: "left",
                        borderRadius: "10px", border: `1px solid ${color}`, borderLeft: `5px solid ${color}`,
                        bgcolor: alpha(color, dark ? 0.16 : overdue ? 0.07 : 0.12),
                        "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 },
                    }}
                >
                    <Stack component="span" direction="row" alignItems="center" spacing={0.75} sx={{ flex: "none", fontSize: 13, fontWeight: 600, color: overdue ? t.red : t.ink }}>
                        <Dot color={color} />
                        <span>{word}</span>
                    </Stack>
                    <Box component="span" sx={{ ...oneLine, flex: 1, fontSize: 14, fontWeight: 500 }}>
                        <Box component="span" sx={offPhone}>{longLine}</Box>
                        <Box component="span" sx={onPhone}>{shortLine}</Box>
                    </Box>
                    <Stack component="span" direction="row" alignItems="center" sx={{ flex: "none", fontSize: 13, color: t.muted }}>
                        <Box component="span" sx={offPhone}>{open ? "Ver menos" : owed.pieces > 0 ? "Ver piezas" : street.count > 0 ? "Ver pedidos" : "Ver mercancía"}</Box>
                        <ExpandMoreRounded aria-hidden sx={{ fontSize: 22, transition: "transform 200ms", transform: open ? "rotate(180deg)" : "none" }} />
                    </Stack>
                </ButtonBase>

                {open && (
                    <Box id={PANEL_ID} role="region" aria-label={onlyReceipts ? "Mercancía por contar" : "Lo que el motorizado no ha devuelto"}
                        sx={{ ...cardSx(t), ...appear, position: "absolute", top: "100%", left: 16, right: 16, mt: 0.75, p: { xs: 1.5, sm: 2 },
                            maxHeight: "min(70vh, 560px)", overflowY: "auto", boxShadow: dark ? "0 10px 30px rgba(0,0,0,.5)" : "0 10px 30px rgba(28,34,48,.14)" }}>
                        {owed.pieces > 0 && (
                            <Box component="section" aria-labelledby="rider-bar-owed">
                                <Typography id="rider-bar-owed" component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Lo que el motorizado no ha devuelto</Typography>
                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                                    Pídele que lo traiga. Se quita cuando lo confirmes en «Por recibir»: toca una pieza para ir a confirmarla.
                                    {hasOwed && " Si el pedido ya volvió a salir, confírmala aquí mismo: «Sí, ya la trajo»."}
                                </Typography>
                                {/* Arreglo de la .232 (.237): cada grupo es un motorizado (su fila); dos con el mismo nombre no se pisan */}
                                {owed.riders.map((g) => (
                                    <RiderGroup key={g.rider_id != null ? `id:${g.rider_id}` : g.rider === null ? "sin-nombre" : `r:${g.rider}`} group={g} now={now} t={t} onPiece={goToPiece}
                                        onBrought={brought} saving={saving} />
                                ))}
                            </Box>
                        )}
                        {onStreet.length > 0 && (
                            <Box component="section" aria-labelledby="rider-bar-street" sx={{ mt: owed.pieces > 0 ? 2.5 : 0 }}>
                                <Stack direction="row" spacing={1} alignItems="center">
                                    <Dot color={t.amber} />
                                    <Typography id="rider-bar-street" component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Siguen con el motorizado después del cierre</Typography>
                                </Stack>
                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>Márcalos «Entregado» o reporta la novedad. Toca uno para abrirlo.</Typography>
                                <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }}>{onStreet.map(streetRow)}</Box>
                            </Box>
                        )}
                        {inNovedades.length > 0 && (
                            <Box component="section" aria-labelledby="rider-bar-novedades" sx={{ mt: owed.pieces > 0 || onStreet.length > 0 ? 2.5 : 0 }}>
                                <Stack direction="row" spacing={1} alignItems="center">
                                    <Dot color={t.amber} />
                                    <Typography id="rider-bar-novedades" component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>En Novedades, con el motorizado después del cierre</Typography>
                                </Stack>
                                {/* Revisión de la .224: la agencia no los puede mover (los decide la vendedora); lo suyo es que la pieza vuelva */}
                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                                    Los decide la vendedora. Pídele al motorizado que traiga la pieza; si ya la trajo, avísale a la vendedora.
                                </Typography>
                                <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }}>{inNovedades.map(streetRow)}</Box>
                            </Box>
                        )}
                        {/* S10: lo que le llegó y espera su conteo, sin cantidades */}
                        {receipts.length > 0 && (
                            <Box component="section" aria-labelledby="rider-bar-receipts" sx={{ mt: onlyReceipts ? 0 : 2.5 }}>
                                <Stack direction="row" spacing={1} alignItems="center">
                                    <Dot color={t.amber} />
                                    <Typography id="rider-bar-receipts" component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Mercancía por contar</Typography>
                                </Stack>
                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                                    Cuando llegue, ábrela y cuéntala pieza por pieza en «Por recibir». No dice cuántas vienen: entra a la venta cuando la firmes.
                                </Typography>
                                <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }}>
                                    {receipts.map((r) => (
                                        <Box component="li" key={`${r.type}-${r.id}`} sx={{ borderTop: `1px solid ${t.line}` }}>
                                            <RowButton onClick={goToReceipts} hint="Ir a contarla en «Por recibir»" t={t}>
                                                <Box component="span" sx={{ display: "block", fontSize: 14, fontWeight: 600 }}>{r.label}</Box>
                                                <Box component="span" sx={{ display: "block", fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>
                                                    {/* .266: sin de dónde sale, igual para traslados y compras */}
                                                    Te lo mandamos nosotros{r.since ? ` · salió ${r.since}` : ""}
                                                </Box>
                                            </RowButton>
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                        )}
                        <Stack direction="row" justifyContent="space-between" alignItems="center" columnGap={2} rowGap={0.5} flexWrap="wrap"
                            sx={{ mt: 1.5, pt: 1, borderTop: `1px solid ${t.line}` }}>
                            <Typography sx={{ fontSize: 12, color: t.faint }}>Se pone al día sola cada minuto.</Typography>
                            <Stack direction="row" columnGap={2}>
                                {/* Revisión de la .224, vista Lite: «Por recibir» no está en la pantalla; se abre en una ventana */}
                                {onOpenReturns && <TextAction onClick={() => { setOpen(false); onOpenReturns(); }} sx={{ fontSize: 13 }}>Abrir «Por recibir»</TextAction>}
                                <TextAction onClick={() => setOpen(false)} sx={{ fontSize: 13 }}>Ver menos</TextAction>
                            </Stack>
                        </Stack>
                    </Box>
                )}
            </Box>
        </ClickAwayListener>
    );
};

/**
 * El título de cada motorizado: «Pedro no ha devuelto 2 piezas». S1: «Pedro tiene 1 pieza por confirmar» si todas son «Por
 * confirmar», o «Pedro no ha devuelto 3 piezas (1 por confirmar)».
 */
const groupTitle = (g: RiderBarGroup) => {
    const k = g.to_confirm ?? 0;
    const n = plural(g.pieces, "pieza", "piezas");
    if (!g.rider) return `${g.label}: ${n}${k > 0 ? ` (${k === g.pieces ? "por confirmar" : `${k} por confirmar`})` : ""}`;
    if (k > 0 && k === g.pieces) return `${g.label} tiene ${n} por confirmar`;
    return `${g.label} no ha devuelto ${n}${k > 0 ? ` (${k} por confirmar)` : ""}`;
};

/** Un motorizado y lo que debe. */
const RiderGroup = ({ group: g, now, t, onPiece, onBrought, saving }: {
    group: RiderBarGroup; now: number; t: Tokens; onPiece: (it: RiderBarItem) => void; onBrought: (it: RiderBarItem) => void; saving: number | null;
}) => (
    <Box sx={{ mt: 1.5 }}>
        <Stack direction="row" alignItems="center" columnGap={1} rowGap={0} flexWrap="wrap">
            <Dot color={g.overdue ? t.red : t.amber} />
            <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>
                {groupTitle(g)}
            </Typography>
            {g.overdue_pieces > 0 && <Typography sx={{ fontSize: 12, color: t.red }}>{plural(g.overdue_pieces, "vencida", "vencidas")}</Typography>}
        </Stack>
        <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 0.5 }} aria-label={`Piezas de ${g.label}`}>
            {g.items.map((it) => {
                const red = it.signal === "red";
                // Dentro de un botón: solo spans (un p o un div ahí no es HTML válido)
                const body = (
                    <>
                        {/* Revisión de la .224: la pieza que el pedido volvió a usar, como pregunta */}
                        {it.owed && it.question && (
                            <Box component="span" sx={{ display: "block", fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{it.question}</Box>
                        )}
                        <Box component="span" sx={{ display: "block", fontSize: 14, overflowWrap: "anywhere" }}>
                            {/* S1: la pieza que el pedido sigue apartando: se confirma con «Llegó» */}
                            {it.to_confirm && <Box component="span" sx={{ fontWeight: 600 }}>Por confirmar: </Box>}
                            {pieceText(it)}
                        </Box>
                        <Stack component="span" direction="row" alignItems="center" columnGap={0.75} rowGap={0} flexWrap="wrap" sx={{ fontSize: 12, mt: 0.25 }}>
                            <Dot color={red ? t.red : t.amber} size={8} />
                            <Box component="span" sx={{ color: red ? t.red : t.ink, fontWeight: 600 }}>{it.signal_label}</Box>
                            <Box component="span" sx={{ color: t.ink }}>· {elapsedSince(it.since_at, now) ?? it.elapsed} {it.to_confirm ? "sin confirmar" : "sin devolver"}</Box>
                        </Stack>
                        <Box component="span" sx={{ display: "block", fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{it.order} · {it.why}</Box>
                        {it.note && <Box component="span" sx={{ display: "block", fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{it.note}</Box>}
                    </>
                );
                return (
                    <Box component="li" key={`${it.owed ? "debe" : "caso"}-${it.case_id}`} sx={{ borderTop: `1px solid ${t.line}` }}>
                        {it.in_column
                            ? <RowButton onClick={() => onPiece(it)} hint="Ir a confirmarla en «Por recibir»" t={t}>{body}</RowButton>
                            : it.owed ? (
                                // Revisión de la .224: no está en «Por recibir»: se confirma aquí («Sí, ya la trajo»)
                                <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} columnGap={1.5} rowGap={1} sx={{ py: 1 }}>
                                    <Box sx={{ minWidth: 0, flex: 1 }}>{body}</Box>
                                    <Button variant="contained" disableElevation disabled={saving === it.case_id} onClick={() => onBrought(it)}
                                        aria-label={`Sí, ya la trajo: ${it.order}`}
                                        sx={{ ...inkSx(t), minHeight: { xs: 48, sm: 40 }, flex: "none", textTransform: "none", fontWeight: 600, whiteSpace: "nowrap" }}>
                                        {saving === it.case_id ? "Guardando…" : "Sí, ya la trajo"}
                                    </Button>
                                </Stack>
                            ) : <Box sx={{ py: 1 }}>{body}</Box>}
                    </Box>
                );
            })}
        </Box>
    </Box>
);

/** Una fila que se toca (con la flecha a la derecha). */
const RowButton = ({ onClick, hint, t, children }: { onClick: () => void; hint: string; t: Tokens; children: ReactNode }) => (
    <ButtonBase onClick={onClick}
        sx={{ width: "100%", py: 1, gap: 1, justifyContent: "space-between", alignItems: "center", textAlign: "left", borderRadius: 1,
            "&:hover": { bgcolor: t.soft }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
        <Box component="span" sx={{ display: "block", minWidth: 0, flex: 1 }}>
            {children}
            <Box component="span" sx={visuallyHidden}>{hint}</Box>
        </Box>
        <ChevronRightRounded aria-hidden sx={{ color: t.faint, flex: "none" }} />
    </ButtonBase>
);
