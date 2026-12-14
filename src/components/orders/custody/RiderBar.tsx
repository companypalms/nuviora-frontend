// src/components/orders/custody/RiderBar.tsx
// .224 «Lo que el motorizado no ha devuelto» (dueño, 14/12/2026: «debe ser algo muy utilizable, muy fácil de entender, muy
// visible, que el motorizado no ha devuelto. Deben ser algo que se vea en el Kanban de las agencias para que las agencias
// estén fastidiando y repitiéndole al motorizado que tiene que devolver el producto y que nunca pase por alto eso»; «no le
// deja de aparecer el aviso a la agencia hasta que el motorizado regrese el producto»): la barra fija de la agencia, arriba
// de todas sus pantallas (Layout), también encima del Kanban.
//
// La pregunta: ¿qué me debe cada motorizado y qué sigue en la calle después del cierre?
// - Una línea: «Pedro no ha devuelto 2 piezas · María 1», ámbar mientras está en plazo y roja con «Vencida» cuando venció.
//   No se cierra ni se esconde: se va sola cuando la agencia confirma la pieza en «Por recibir» o el dueño la decide
//   («Apareció», «Pérdida», «Descontar a la agencia»). «Esperar» y el plazo extra no la quitan.
// - Un toque la despliega: cada pieza con su producto, el pedido, qué pasó y cuánto lleva sin devolverse. Tocar una pieza
//   lleva al Kanban y resalta su tarjeta en «Por recibir» para confirmarla.
// - Debajo, lo que sigue con el motorizado después del cierre de la agencia (la regla 60, también con «Novedades» que
//   salieron con él): tocar uno abre ese pedido. Esto sale aunque «Por devolver» esté apagado.
// Se pone al día sola cada minuto y cuando cambia un pedido de la agencia (CUSTODY_EVENT). Sin montos.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Box, ButtonBase, ClickAwayListener, Stack, Typography, alpha, useTheme } from "@mui/material";
import { ChevronRightRounded, ExpandMoreRounded } from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import { usePermissions } from "../../../hooks/usePermissions";
import { useUserStore } from "../../../store/user/UserStore";
import { appear, cardSx, geist, plural, useTokens, type Tokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { CUSTODY_EVENT, elapsedSince, type RiderBarGroup, type RiderBarItem, type RiderBarStreet } from "./custodyApi";
import { useNow, useRiderBar } from "./riderBarStore";

const PANEL_ID = "rider-bar-panel";
/** Lo que solo escucha quien usa un lector de pantalla. */
const visuallyHidden = { position: "absolute", width: "1px", height: "1px", p: 0, m: "-1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 } as const;

const pieceText = (it: Pick<RiderBarItem, "product" | "size" | "quantity">) =>
    `${it.product}${it.size ? ` · talla ${it.size}` : ""}${it.quantity > 1 ? ` · ${it.quantity} piezas` : ""}`;

/** La línea de lo que sigue en la calle después del cierre. */
const streetLine = (orders: RiderBarStreet[]) =>
    orders.length === 1
        ? `${orders[0].order} sigue con ${orders[0].rider ?? "el motorizado"} después del cierre`
        : `${orders.length} pedidos siguen con el motorizado después del cierre`;

export const RiderBar = ({ onHeight }: { onHeight?: (px: number) => void }) => {
    const { isAgency } = usePermissions();
    const userId = useUserStore((s) => s.user?.id ?? 0);
    const t = useTokens();
    const dark = useTheme().palette.mode === "dark";
    const data = useRiderBar((s) => (s.forUser === userId ? s.data : null));
    const load = useRiderBar((s) => s.load);
    const setFocus = useRiderBar((s) => s.setFocus);
    const [open, setOpen] = useState(false);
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
    const visible = isAgency && !!owed && !!street && (owed.pieces > 0 || street.count > 0);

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

    if (!visible || !owed || !street) return null;

    const overdue = owed.overdue_pieces > 0;
    const color = overdue ? t.red : t.amber;
    const word = overdue ? plural(owed.overdue_pieces, "vencida", "vencidas") : owed.pieces > 0 ? "En plazo" : "Después del cierre";
    const line = [owed.pieces > 0 ? owed.summary : "", street.count > 0 ? streetLine(street.orders) : ""].filter(Boolean).join(" · ");

    const goToPiece = (it: RiderBarItem) => {
        setOpen(false);
        setFocus(it.order_id);
        if (pathname !== "/orders") navigate("/orders");
    };
    const openOrder = (o: RiderBarStreet) => {
        setOpen(false);
        navigate("/orders", { state: { openOrderId: o.order_id } });
    };

    return (
        <ClickAwayListener onClickAway={() => open && setOpen(false)}>
            <Box ref={ref} sx={{ ...geist, position: "sticky", top: 0, zIndex: 1100, px: 2, pt: 1.5, background: "inherit", color: t.ink }}>
                {/* Quien no ve la pantalla escucha cuando cambia lo que se debe */}
                <Box component="span" role="status" sx={visuallyHidden}>{word}: {line}</Box>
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
                    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flex: "none", fontSize: 13, fontWeight: 600, color: overdue ? t.red : t.ink }}>
                        <Dot color={color} />
                        <span>{word}</span>
                    </Stack>
                    <Typography component="span" sx={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {line}
                    </Typography>
                    <Stack direction="row" alignItems="center" sx={{ flex: "none", fontSize: 13, color: t.muted }}>
                        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{open ? "Ver menos" : owed.pieces > 0 ? "Ver piezas" : "Ver pedidos"}</Box>
                        <ExpandMoreRounded aria-hidden sx={{ fontSize: 22, transition: "transform 200ms", transform: open ? "rotate(180deg)" : "none" }} />
                    </Stack>
                </ButtonBase>

                {open && (
                    <Box id={PANEL_ID} role="region" aria-label="Lo que el motorizado no ha devuelto"
                        sx={{ ...cardSx(t), ...appear, position: "absolute", top: "100%", left: 16, right: 16, mt: 0.75, p: { xs: 1.5, sm: 2 },
                            maxHeight: "min(70vh, 560px)", overflowY: "auto", boxShadow: dark ? "0 10px 30px rgba(0,0,0,.5)" : "0 10px 30px rgba(28,34,48,.14)" }}>
                        {owed.pieces > 0 && (
                            <Box component="section" aria-labelledby="rider-bar-owed">
                                <Typography id="rider-bar-owed" component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Lo que el motorizado no ha devuelto</Typography>
                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                                    Pídele que lo traiga. Se quita cuando lo confirmes en «Por recibir»: toca una pieza para ir a confirmarla.
                                </Typography>
                                {owed.riders.map((g) => <RiderGroup key={g.label} group={g} now={now} t={t} onPiece={goToPiece} />)}
                            </Box>
                        )}
                        {street.count > 0 && (
                            <Box component="section" aria-labelledby="rider-bar-street" sx={{ mt: owed.pieces > 0 ? 2.5 : 0 }}>
                                <Stack direction="row" spacing={1} alignItems="center">
                                    <Dot color={t.amber} />
                                    <Typography id="rider-bar-street" component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Siguen con el motorizado después del cierre</Typography>
                                </Stack>
                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>Márcalos «Entregado» o reporta qué pasó. Toca uno para abrirlo.</Typography>
                                <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }}>
                                    {street.orders.map((o) => (
                                        <Box component="li" key={o.order_id} sx={{ borderTop: `1px solid ${t.line}` }}>
                                            <RowButton onClick={() => openOrder(o)} hint="Abrir el pedido" t={t}>
                                                <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{o.order} · {o.rider_label}</Typography>
                                                <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{o.label}{o.products ? ` · ${o.products}` : ""}</Typography>
                                            </RowButton>
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                        )}
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5, pt: 1, borderTop: `1px solid ${t.line}` }}>
                            <Typography sx={{ fontSize: 12, color: t.faint }}>Se pone al día sola cada minuto.</Typography>
                            <TextAction onClick={() => setOpen(false)} sx={{ fontSize: 13 }}>Ver menos</TextAction>
                        </Stack>
                    </Box>
                )}
            </Box>
        </ClickAwayListener>
    );
};

/** Un motorizado y lo que debe. */
const RiderGroup = ({ group: g, now, t, onPiece }: { group: RiderBarGroup; now: number; t: Tokens; onPiece: (it: RiderBarItem) => void }) => (
    <Box sx={{ mt: 1.5 }}>
        <Stack direction="row" alignItems="center" columnGap={1} rowGap={0} flexWrap="wrap">
            <Dot color={g.overdue ? t.red : t.amber} />
            <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>
                {g.rider ? `${g.label} no ha devuelto ${plural(g.pieces, "pieza", "piezas")}` : `${g.label}: ${plural(g.pieces, "pieza", "piezas")}`}
            </Typography>
            {g.overdue_pieces > 0 && <Typography sx={{ fontSize: 12, color: t.red }}>{plural(g.overdue_pieces, "vencida", "vencidas")}</Typography>}
        </Stack>
        <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 0.5 }} aria-label={`Piezas de ${g.label}`}>
            {g.items.map((it) => {
                const red = it.signal === "red";
                const body = (
                    <>
                        <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{pieceText(it)}</Typography>
                        <Stack direction="row" alignItems="center" columnGap={0.75} rowGap={0} flexWrap="wrap" sx={{ fontSize: 12, mt: 0.25 }}>
                            <Dot color={red ? t.red : t.amber} size={8} />
                            <Box component="span" sx={{ color: red ? t.red : t.ink, fontWeight: 600 }}>{it.signal_label}</Box>
                            <Box component="span" sx={{ color: t.ink }}>· {elapsedSince(it.since_at, now) ?? it.elapsed} sin devolver</Box>
                        </Stack>
                        <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{it.order} · {it.why}</Typography>
                        {it.note && <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{it.note}</Typography>}
                    </>
                );
                return (
                    <Box component="li" key={it.case_id} sx={{ borderTop: `1px solid ${t.line}` }}>
                        {it.in_column
                            ? <RowButton onClick={() => onPiece(it)} hint="Ir a confirmarla en «Por recibir»" t={t}>{body}</RowButton>
                            : <Box sx={{ py: 1 }}>{body}</Box>}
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
        <Box sx={{ minWidth: 0, flex: 1 }}>
            {children}
            <Box component="span" sx={visuallyHidden}>{hint}</Box>
        </Box>
        <ChevronRightRounded aria-hidden sx={{ color: t.faint, flex: "none" }} />
    </ButtonBase>
);
