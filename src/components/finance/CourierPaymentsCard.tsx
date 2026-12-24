// src/components/finance/CourierPaymentsCard.tsx
// «Pagado a MRW y Zoom», lo primero de Finanzas › «Caja» (dueño, 22/12/2026; FICHA-COSTOS-ENCOMIENDAS, paso 3). La pregunta que
// responde: «¿De qué cuenta salió lo que cobró MRW o Zoom?». Un pago por empresa y por día, con todas sus guías listas y sin
// escribir ningún monto: si está mal, se corrige la guía en su pedido. Pagar mueve la caja y nunca la ganancia (el envío ya se
// restó al entregar cada pedido). Lo que no se sabe cuánto costó queda detenido y no sale de la caja; un pago cuyas guías
// cambiaron después se avisa y se pone al día con «Actualizar la caja». Se anula en «Movimientos», más abajo.
// Versión D (dueño, 23/12/2026: «mientras más automático sea todo mejor»): elige una vez la cuenta de cada empresa y desde entonces el
// pago se registra solo cada madrugada. Lo dudoso no sale solo: su fila lo dice y se registra aquí, como siempre.
// Los textos y las cuentas que sirven, en common/courierPayments.ts. Solo el Admin.
import React, { FC, ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Skeleton, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import {
    AutoPay, COMPANIES, ChangedPayment, CourierCompany, CourierPayments, CourierPaymentsResponse, HeldGuide, PayGroup, PendingChoice, PendingGuide, adjustedText, amountFrom,
    apartText, autoSum, autoText, changedLines, choiceOf, dayText, groupState, guideText, guidesText, heldText, heldTitle, outText, payAccounts, payNotes, pendingGuides, pendingNote,
    readingText, refreshText, sameGroup, splitHeld, startsAs, staysBecause,
} from "../../common/courierPayments";
import { UNREADABLE, loadErrorMessage, readJson } from "../../common/loadError";
import { request } from "../../common/request";
import { useOrdersStore } from "../../store/orders/OrdersStore";
import { OrderDialog } from "../orders/OrderDialog";
import { LoadError } from "../ui/LoadError";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { FinanceOptions, api, dayMonth, errorMessage, money, todayCaracas } from "./finance";

/** Cuántas filas de pago se ven antes de «Ver todos». Los pagos que no coinciden se ven siempre todos. */
const VISIBLE = 5;
const TITLE = "Pagado a MRW y Zoom";
/** La opción «Ninguna» al elegir la cuenta. */
const NONE = "none";

const usePhone = () => useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
const paperSx = (phone: boolean) => ({ sx: { ...geist, borderRadius: phone ? 0 : "12px" } });
/** Los botones de una ventana: a lo ancho y uno debajo del otro en el celular, con el principal arriba. */
const actionsSx = { px: 3, pb: 2, gap: 1, flexDirection: { xs: "column-reverse", sm: "row" }, "& > *": { width: { xs: "100%", sm: "auto" }, m: "0 !important" } } as const;

/** Una fila: lo que es (con punto ámbar solo si avisa algo) y su botón, a lo ancho en el celular. */
const Row: FC<{ alert?: boolean; children: ReactNode; action?: ReactNode }> = ({ alert, children, action }) => {
    const t = useTokens();
    return (
        <Stack component="li" direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} gap={1} sx={{ py: 1, borderTop: `1px solid ${t.line}` }}>
            <Stack direction="row" gap={1} alignItems="baseline" sx={{ flex: 1, minWidth: 0 }}>
                {alert && <Dot color={t.amber} size={8} />}
                <Typography component="div" sx={{ fontSize: 14, minWidth: 0, overflowWrap: "anywhere" }}>{children}</Typography>
            </Stack>
            {action}
        </Stack>
    );
};

const RowButton: FC<{ label: string; onClick: () => void; children: ReactNode }> = ({ label, onClick, children }) => {
    const t = useTokens();
    return <Button variant="outlined" onClick={onClick} aria-label={label} sx={{ ...lineSx(t), ...tapSx, flex: "none" }}>{children}</Button>;
};

/**
 * El botón que abre un pedido. Mientras llega (opening), dice «Abriendo…» y los demás esperan. Se apagan con aria-disabled y no con
 * disabled, para no perder el lugar del teclado al cerrar el pedido.
 */
const OrderButton: FC<{ order: string; label: string; id: number; opening: number | null; onOpen: (id: number) => void; children: ReactNode }> = ({ order, label, id, opening, onOpen, children }) => {
    const t = useTokens();
    const mine = opening === id;
    const wait = opening !== null;
    return (
        <Button variant="outlined" onClick={() => { if (!wait) onOpen(id); }} aria-disabled={wait || undefined} aria-busy={mine || undefined}
            aria-label={mine ? `Abriendo el pedido ${order}…` : `${label} ${order}`} sx={{ ...lineSx(t), ...tapSx, flex: "none", ...(wait && { opacity: 0.55, cursor: "default" }) }}>
            {mine ? "Abriendo…" : children}
        </Button>
    );
};

/** «Registrar pago a MRW»: de qué cuenta salió. gone: esas guías ya no están por registrar (se pagaron en otra pestaña o cambiaron). */
const PayDialog: FC<{
    group: PayGroup; gone: boolean; lastAccount: number | null; options: FinanceOptions; onClose: () => void; onFailed: () => void; onPaid: () => void;
}> = ({ group, gone, lastAccount, options, onClose, onFailed, onPaid }) => {
    const t = useTokens();
    const phone = usePhone();
    const [account, setAccount] = useState(lastAccount ? String(lastAccount) : "");
    const [paidAt, setPaidAt] = useState(group.day);
    const [otherDay, setOtherDay] = useState(false);
    const [open, setOpen] = useState(group.guides.some((g) => !!g.why)); // por qué alguna no salió sola
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const accounts = payAccounts(options.financial_accounts, group.ves);
    const chosen = accounts.find((a) => String(a.id) === account) ?? null;
    const out = outText(group, chosen?.currency ?? null);
    const notes = payNotes(group, chosen?.currency ?? null);
    const today = todayCaracas();
    const ok = !gone && chosen !== null && paidAt !== "" && paidAt <= today;

    const save = async () => {
        if (!chosen) return;
        setSaving(true);
        setError(null);
        try {
            toast.success((await api<{ message: string }>("/finance/courier-payments", "POST", {
                company: group.company, guide_day: group.day, order_ids: group.guides.map((g) => g.order_id),
                financial_account_id: chosen.id, paid_at: paidAt, expected_amount: amountFrom(group, chosen.currency),
            })).message);
            onPaid();
        } catch (e) {
            setError(errorMessage(e));
            setSaving(false);
            onFailed(); // si las guías cambiaron, la ventana muestra la suma de ahora
        }
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" fullScreen={phone} PaperProps={paperSx(phone)} aria-labelledby="courier-pay-title">
            <DialogTitle id="courier-pay-title" sx={{ fontSize: 18, fontWeight: 600 }}>Registrar pago a {group.company}</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <Box>
                        <Stack direction="row" columnGap={1} alignItems="center" flexWrap="wrap" sx={{ fontSize: 14, color: t.muted }}>
                            <span>{guidesText(group.guides.length)} del {dayMonth(group.day)}</span>
                            <span aria-hidden>·</span>
                            <TextAction onClick={() => setOpen(!open)} aria-expanded={open} sx={{ ...tapSx, fontSize: 14 }}>
                                {open ? "Ocultar" : group.guides.length === 1 ? "Ver la guía" : `Ver las ${group.guides.length} guías`}
                            </TextAction>
                        </Stack>
                        {open && (
                            <Box component="ul" aria-label="Las guías de este pago" sx={{ m: 0, p: 0, listStyle: "none" }}>
                                {group.guides.map((g) => (
                                    <Typography component="li" key={g.order_id} sx={{ fontSize: 14, py: 0.75, borderTop: `1px solid ${t.line}`, overflowWrap: "anywhere" }}>
                                        {guideText(g)}
                                        {g.why && <Box sx={{ fontSize: 13, color: t.muted }}>{g.why}</Box>}
                                    </Typography>
                                ))}
                            </Box>
                        )}
                    </Box>
                    <TextField select label="¿De qué cuenta salió?" value={chosen ? account : ""} onChange={(e) => setAccount(e.target.value)} required fullWidth
                        helperText={group.ves === null ? "Falta la tasa Binance de ese día: elige una cuenta en dólares."
                            : accounts.length === 0 ? "No hay cuentas de la caja en dólares, USDT o bolívares." : undefined}>
                        {accounts.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name} ({a.currency})</MenuItem>)}
                    </TextField>
                    <Typography aria-live="polite" sx={{ fontSize: 20, fontWeight: 600 }}>
                        {out.main} {out.aside && <Box component="span" sx={{ fontSize: 14, fontWeight: 400, color: t.muted }}>{out.aside}</Box>}
                    </Typography>
                    {otherDay ? (
                        <TextField type="date" label="Fecha del pago" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} InputLabelProps={{ shrink: true }}
                            inputProps={{ max: today }} autoFocus fullWidth error={paidAt > today} helperText={paidAt > today ? "No puede ser una fecha futura." : undefined} />
                    ) : (
                        <Stack direction="row" columnGap={1} alignItems="center" sx={{ fontSize: 14 }}>
                            <span>Fecha del pago: {dayMonth(paidAt)}</span>
                            <span aria-hidden>·</span>
                            <TextAction onClick={() => setOtherDay(true)} aria-label="Cambiar la fecha del pago" sx={{ ...tapSx, fontSize: 14 }}>Cambiar</TextAction>
                        </Stack>
                    )}
                    {notes.map((n) => (
                        <Stack key={n} direction="row" gap={1} alignItems="baseline">
                            <Dot color={t.amber} size={8} />
                            <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{n}</Typography>
                        </Stack>
                    ))}
                    {error && <Alert severity="error" role="alert">{error}</Alert>}
                    {gone && <Typography role="status" sx={{ fontSize: 14 }}>Estas guías ya no están por registrar. Cierra y mira la lista.</Typography>}
                </Stack>
            </DialogContent>
            <DialogActions sx={actionsSx}>
                <Button variant="outlined" onClick={onClose} disabled={saving} sx={{ ...lineSx(t), ...tapSx }}>{gone ? "Cerrar" : "Cancelar"}</Button>
                {!gone && <Button variant="contained" disableElevation onClick={save} disabled={saving || !ok} sx={{ ...inkSx(t), ...tapSx }}>{saving ? "Guardando…" : "Confirmar pago"}</Button>}
            </DialogActions>
        </Dialog>
    );
};

/** «Actualizar la caja»: anula el pago viejo y hace otro con la suma de hoy. */
const RefreshDialog: FC<{ payment: ChangedPayment; gone: boolean; onClose: () => void; onFailed: () => void; onDone: () => void }> = ({ payment, gone, onClose, onFailed, onDone }) => {
    const t = useTokens();
    const phone = usePhone();
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const what = refreshText(payment);
    const can = what.ok && !gone;

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            toast.success((await api<{ message: string }>(`/finance/courier-payments/${payment.id}/refresh`, "POST", { expected_amount: payment.now_amount })).message);
            onDone();
        } catch (e) {
            setError(errorMessage(e));
            setSaving(false);
            onFailed();
        }
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" fullScreen={phone} PaperProps={paperSx(phone)} aria-labelledby="courier-refresh-title">
            <DialogTitle id="courier-refresh-title" sx={{ fontSize: 18, fontWeight: 600 }}>{payment.company} · {dayMonth(payment.day)}</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <Typography sx={{ fontSize: 14 }}>{gone ? "Este pago ya no se puede actualizar así. Cierra y mira la lista." : what.text}</Typography>
                    {error && <Alert severity="error" role="alert">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={actionsSx}>
                <Button variant="outlined" onClick={onClose} disabled={saving} sx={{ ...lineSx(t), ...tapSx }}>{can ? "Cancelar" : "Cerrar"}</Button>
                {can && <Button variant="contained" disableElevation onClick={save} disabled={saving} sx={{ ...inkSx(t), ...tapSx }}>{saving ? "Guardando…" : "Actualizar la caja"}</Button>}
            </DialogActions>
        </Dialog>
    );
};

/** «Guías por revisar»: por qué cada una no sale de la caja, y su pedido para corregirla. */
const HeldDialog: FC<{ held: HeldGuide[]; opening: number | null; onOpenOrder: (id: number) => void; onClose: () => void }> = ({ held, opening, onOpenOrder, onClose }) => {
    const t = useTokens();
    const phone = usePhone();
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={phone} PaperProps={paperSx(phone)} aria-labelledby="courier-held-title">
            <DialogTitle id="courier-held-title" sx={{ fontSize: 18, fontWeight: 600 }}>Guías por revisar</DialogTitle>
            <DialogContent>
                {held.length === 0 ? <Typography role="status" sx={{ fontSize: 14 }}>Ya no queda ninguna por revisar.</Typography> : (
                    <>
                        <Typography sx={{ fontSize: 14, color: t.muted }}>No salen de la caja hasta que se arreglen. Abre el pedido y arréglalo ahí: el monto se corrige en «Finanzas» › «Corregir».</Typography>
                        <Box component="ul" aria-label="Guías por revisar" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                            {held.map((h) => (
                                <Row key={h.order_id} action={<OrderButton label="Abrir el pedido" order={h.order} id={h.order_id} opening={opening} onOpen={onOpenOrder}>Abrir el pedido</OrderButton>}>
                                    <b>{heldTitle(h)}</b>
                                    <Box sx={{ fontSize: 13 }}>{h.text}</Box>
                                    {!!h.profit_usd && <Box sx={{ fontSize: 13, color: t.muted }}>En la ganancia cuenta {money(h.profit_usd)}</Box>}
                                    {h.apart && <Box sx={{ fontSize: 13, color: t.muted }}>La pagaste aparte: al corregirla solo cambia la ganancia.</Box>}
                                </Row>
                            ))}
                        </Box>
                    </>
                )}
            </DialogContent>
            <DialogActions sx={actionsSx}>
                <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx }}>Cerrar</Button>
            </DialogActions>
        </Dialog>
    );
};

/**
 * «Elegir la cuenta» de una empresa, una sola vez: de cuál sale, y qué guías de las que ya están por registrar salen esta madrugada. Se
 * desmarca la que ya se pagó desde otra cuenta o ya se anotó. Con «Ninguna» vuelve a registrarse a mano.
 */
const AutoDialog: FC<{
    company: CourierCompany; guides: PendingGuide[]; auto: AutoPay; options: FinanceOptions; onClose: () => void; onFailed: () => void; onDone: () => void;
}> = ({ company, guides, auto, options, onClose, onFailed, onDone }) => {
    const t = useTokens();
    const phone = usePhone();
    const now = auto.accounts[company];
    const [account, setAccount] = useState(now && !now.problem ? String(now.id) : "");
    const [touched, setTouched] = useState<Record<number, PendingChoice>>({}); // solo las que tocó: si la lista cambia, lo que eligió sigue
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const accounts = payAccounts(options.financial_accounts, 0).flatMap((a) => auto.info.filter((i) => i.id === a.id).map((i) => ({ ...a, opening: i.opening, adjusted: i.adjusted })));
    const chosen = accounts.find((a) => String(a.id) === account) ?? null;
    const none = account === NONE;
    const choice = (g: PendingGuide) => touched[g.order_id] ?? startsAs(g);
    const choose = (g: PendingGuide, to: PendingChoice) => setTouched({ ...touched, [g.order_id]: to });
    const go = chosen ? guides.filter((g) => choice(g) === "on" && staysBecause(g, chosen) === null) : [];

    const save = async () => {
        setSaving(true);
        setError(null);
        try {
            toast.success((await api<{ message: string }>("/finance/courier-payments/auto", "PUT", {
                company, financial_account_id: chosen?.id ?? null, ...choiceOf(chosen ? guides : [], choice),
            })).message);
            onDone();
        } catch (e) {
            setError(errorMessage(e));
            setSaving(false);
            onFailed(); // si las guías cambiaron, la lista se pone al día sin perder lo elegido
        }
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={phone} PaperProps={paperSx(phone)} aria-labelledby="courier-auto-title">
            <DialogTitle id="courier-auto-title" sx={{ fontSize: 18, fontWeight: 600 }}>¿De qué cuenta le pagas a {company}?</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <Typography sx={{ fontSize: 14, color: t.muted }}>La eliges una vez. Cada madrugada, lo que cobró por las guías del día sale solo de esa cuenta.</Typography>
                    <TextField select label="Cuenta" value={chosen || none ? account : ""} onChange={(e) => setAccount(e.target.value)} fullWidth
                        helperText={accounts.length === 0 ? "No hay cuentas de la caja en dólares, USDT o bolívares." : undefined}>
                        {accounts.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name} ({a.currency})</MenuItem>)}
                        {now && <MenuItem value={NONE}>Ninguna: lo registro yo</MenuItem>}
                    </TextField>
                    {none && <Typography sx={{ fontSize: 14 }}>Lo que ya se registró queda igual. Desde ahora, lo registras tú aquí mismo.</Typography>}
                    {chosen && guides.length > 0 && (
                        <Box>
                            <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>Por registrar</Typography>
                            <Typography sx={{ fontSize: 13, color: t.muted }}>Desmarca las que ya pagaste desde otra cuenta o ya anotaste.</Typography>
                            <Box component="ul" aria-label="Las guías por registrar" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                                {guides.map((g) => {
                                    const note = pendingNote(g, choice(g), chosen);
                                    return (
                                        <Box component="li" key={g.order_id} sx={{ borderTop: `1px solid ${t.line}` }}>
                                            <Stack component="label" direction="row" alignItems="center" gap={1} sx={{ minHeight: { xs: 48, sm: 40 }, py: 0.5, cursor: "pointer" }}>
                                                <Checkbox checked={choice(g) === "on"} onChange={(e) => choose(g, e.target.checked ? "on" : g.skip ? "off" : "apart")} disabled={saving}
                                                    sx={{ p: 0.5, color: t.muted, "&.Mui-checked": { color: t.ink } }} />
                                                <Box sx={{ fontSize: 14, minWidth: 0, overflowWrap: "anywhere" }}>
                                                    {dayMonth(g.day)} · {g.order} · {g.guide_number ? `guía ${g.guide_number}` : "guía sin número"}{g.usd !== null && ` · ${money(g.usd)}`}
                                                    {note && <Box sx={{ fontSize: 13, color: t.muted }}>{note}</Box>}
                                                </Box>
                                            </Stack>
                                            {choice(g) === "off" && (
                                                <TextAction onClick={() => choose(g, "apart")} disabled={saving} aria-label={`Ya pagué aparte la guía de ${g.order}`} sx={{ ...tapSx, fontSize: 13, ml: 5 }}>Ya la pagué aparte</TextAction>
                                            )}
                                        </Box>
                                    );
                                })}
                            </Box>
                        </Box>
                    )}
                    {chosen?.adjusted && guides.length > 0 && (
                        <Stack direction="row" gap={1} alignItems="baseline">
                            <Dot color={t.amber} size={8} />
                            <Typography sx={{ fontSize: 13, color: t.muted }}>{adjustedText(chosen.name, chosen.adjusted)}</Typography>
                        </Stack>
                    )}
                    {chosen && <Typography aria-live="polite" sx={{ fontSize: 16, fontWeight: 600 }}>{autoSum(go, chosen.currency)}</Typography>}
                    {error && <Alert severity="error" role="alert">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={actionsSx}>
                <Button variant="outlined" onClick={onClose} disabled={saving} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || !(chosen || none)} sx={{ ...inkSx(t), ...tapSx }}>{saving ? "Guardando…" : "Guardar"}</Button>
            </DialogActions>
        </Dialog>
    );
};

type Props = {
    options: FinanceOptions;
    /** Cambia cuando cambia la caja: se vuelve a pedir. */
    refreshKey: number;
    onChanged: () => void;
    /** «Ver los pagos»: los muestra en «Movimientos». start: desde qué día se registran. */
    onShowPayments: (start: string) => void;
};

export const CourierPaymentsCard: FC<Props> = ({ options, refreshKey, onChanged, onShowPayments }) => {
    const t = useTokens();
    const [data, setData] = useState<CourierPayments | null>(null);
    const [off, setOff] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [slow, setSlow] = useState(false);
    const [all, setAll] = useState(false);
    // Lo que se está pagando o actualizando, como se vio; con la lista nueva se busca otra vez
    const [paying, setPaying] = useState<PayGroup | null>(null);
    const [updating, setUpdating] = useState<ChangedPayment | null>(null);
    const [reviewing, setReviewing] = useState(false);
    const [choosing, setChoosing] = useState<CourierCompany | null>(null);
    const [orderId, setOrderId] = useState<number | null>(null);
    // OrderDialog no dibuja nada hasta que llega el pedido: mientras tanto, su botón lo dice
    const shownId = useOrdersStore((s) => s.selectedOrder?.id ?? null);
    const opening = orderId !== shownId ? orderId : null;
    const last = useRef(0);

    const load = useCallback(async () => {
        const mine = ++last.current;
        setLoading(true);
        const res = await request("/finance/courier-payments", "GET");
        const json = res.ok ? await readJson<CourierPaymentsResponse>(res) : null;
        const problem = json ? null : res.ok ? UNREADABLE : await loadErrorMessage(res);
        if (mine !== last.current) return; // ya se pidió otra más nueva
        setLoading(false);
        setError(problem);
        if (!json) return;
        setOff(!json.ready);
        // un servidor sin la versión D (al publicar o al volver atrás) no manda auto ni apart: todo a mano
        setData(json.ready ? { ...json, auto: json.auto ?? null, apart: json.apart ?? [] } : null);
    }, []);
    useEffect(() => { load(); }, [load, refreshKey]);
    useEffect(() => () => { last.current++; }, []);
    useEffect(() => {
        if (!loading) { setSlow(false); return; }
        const timer = setTimeout(() => setSlow(true), 8000);
        return () => clearTimeout(timer);
    }, [loading]);

    if (off) return null;

    const { review, reading } = splitHeld(data?.held ?? []);
    const groups = data?.groups ?? [];
    const changed = data?.changed ?? [];
    const payingNow = paying && groups.find((g) => sameGroup(g, paying));
    const updatingNow = updating && changed.find((c) => c.id === updating.id && c.review.length === 0);

    return (
        <Box component="section" aria-label={TITLE} sx={{ ...geist, ...cardSx(t), color: t.ink, p: { xs: "12px 12px", sm: "14px 16px" } }}>
            <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>{TITLE}</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{data?.auto ? "Elige la cuenta una vez y se registra solo cada madrugada. Pagar no cambia la ganancia." : "Confirma de qué cuenta salió. Pagar no cambia la ganancia."}</Typography>

            {!data && loading && (
                <Box role="status" aria-label="Cargando las guías" sx={{ mt: 1 }}>
                    {[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={44} sx={{ mt: 1 }} />)}
                    {slow && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Sigue cargando…</Typography>}
                </Box>
            )}
            {error && (data || !loading) && (
                <Box sx={{ mt: 1 }}>
                    <LoadError compact title={data ? "No se pudieron cargar las guías. Lo que ves puede no estar al día." : "No se pudieron cargar las guías."}
                        detail={error} onRetry={load} retrying={loading} />
                </Box>
            )}

            {data && (
                <>
                    {data.auto && (
                        <Box component="ul" aria-label="De qué cuenta sale" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                            {COMPANIES.map((c) => {
                                const now = data.auto?.accounts[c] ?? null;
                                const { text, alert } = autoText(now);
                                return (
                                    <Row key={c} alert={alert} action={<RowButton label={`${now ? "Cambiar" : "Elegir"} la cuenta de ${c}`} onClick={() => setChoosing(c)}>{now ? "Cambiar" : "Elegir cuenta"}</RowButton>}>
                                        <b>{c}</b>: {text}
                                    </Row>
                                );
                            })}
                        </Box>
                    )}
                    {groups.length > 0 && (
                        <Box component="ul" aria-label="Por registrar" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                            {(all ? groups : groups.slice(0, VISIBLE)).map((g) => {
                                const old = g.day < data.today;
                                const state = groupState(g, data.today);
                                const when = dayText(g.day, data.today);
                                return (
                                    <Row key={`${g.company}-${g.day}`} alert={state.alert}
                                        action={<RowButton label={`Registrar pago a ${g.company}, ${old ? `del ${when}` : when}`} onClick={() => setPaying(g)}>Registrar pago</RowButton>}>
                                        <b>{g.company} · {when}</b> · {guidesText(g.guides.length)} · <b>{money(g.usd)}</b>{state.text && ` · ${state.text}`}
                                    </Row>
                                );
                            })}
                        </Box>
                    )}
                    {groups.length > VISIBLE && (
                        <TextAction onClick={() => setAll(!all)} aria-expanded={all} sx={{ ...tapSx, fontSize: 13, color: t.muted }}>{all ? "Ver menos" : `Ver todos (${groups.length})`}</TextAction>
                    )}

                    {changed.length > 0 && (
                        <Box component="ul" aria-label="Pagos que ya no coinciden" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                            {changed.flatMap((c) => changedLines(c).map((line) => (
                                <Row key={`${c.id}-${line.order_id ?? "suma"}`} alert action={line.order_id !== null
                                    ? <OrderButton label="Ver el pedido" order={line.order ?? ""} id={line.order_id} opening={opening} onOpen={setOrderId}>Ver</OrderButton>
                                    : <RowButton label={`Actualizar la caja: ${c.company}, ${dayMonth(c.day)}`} onClick={() => setUpdating(c)}>Actualizar la caja</RowButton>}>
                                    {line.text}
                                </Row>
                            )))}
                        </Box>
                    )}

                    {review.length > 0 && (
                        <Box component="ul" aria-label="Por revisar" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                            <Row alert action={<RowButton label="Ver las guías por revisar" onClick={() => setReviewing(true)}>Ver</RowButton>}>{heldText(review.length)}</Row>
                        </Box>
                    )}
                    {reading > 0 && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>{readingText(reading)}</Typography>}

                    {data.apart.length > 0 && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>{apartText(data.apart.length)}</Typography>}

                    {groups.length + changed.length + review.length + reading === 0 && (
                        <Typography sx={{ fontSize: 14, mt: 1 }}>Nada por registrar. Las guías salen aquí cuando se sube su foto.</Typography>
                    )}
                    <Box sx={{ mt: 0.5 }}><TextAction onClick={() => onShowPayments(data.start)} sx={{ ...tapSx, fontSize: 13, color: t.muted }}>Ver los pagos</TextAction></Box>
                </>
            )}

            {paying && data && (
                <PayDialog group={payingNow ?? paying} gone={!payingNow} lastAccount={data.last_accounts?.[paying.company] ?? data.auto?.accounts[paying.company]?.id ?? null} options={options}
                    onClose={() => setPaying(null)} onFailed={load}
                    onPaid={() => { setData({ ...data, groups: groups.filter((g) => !sameGroup(g, paying)) }); setPaying(null); onChanged(); }} />
            )}
            {choosing && data?.auto && (
                <AutoDialog company={choosing} guides={pendingGuides(data, choosing)} auto={data.auto} options={options}
                    onClose={() => setChoosing(null)} onFailed={load} onDone={() => { setChoosing(null); onChanged(); }} />
            )}
            {updating && data && (
                <RefreshDialog payment={updatingNow ?? updating} gone={!updatingNow} onClose={() => setUpdating(null)} onFailed={load}
                    onDone={() => { setData({ ...data, changed: changed.filter((c) => c.id !== updating.id) }); setUpdating(null); onChanged(); }} />
            )}
            {reviewing && <HeldDialog held={review} opening={opening} onOpenOrder={setOrderId} onClose={() => setReviewing(false)} />}
            {/* El pedido, encima de todo y sin salir de Finanzas: al cerrarlo, la guía pudo cambiar */}
            {orderId !== null && (
                <OrderDialog id={orderId} open setOpen={(open) => { if (!open) { setOrderId(null); onChanged(); } }} />
            )}
        </Box>
    );
};
