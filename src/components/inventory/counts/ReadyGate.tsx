// src/components/inventory/counts/ReadyGate.tsx
// «Para recibir órdenes, deja todo en orden» (dueño, 25/12/2026: «que ninguna agencia pueda comenzar hasta que hagan todo… en su perfil
// debe aparecer paso a paso cómo hacer lo que tienen que hacer, para que lo hagan en la mañanita»). La ventana que le sale sola a la agencia
// después de un inventario completo, con sus pasos y sus botones: 1. cerrar los pedidos que quedaron en la calle; si hay novedades que
// salieron, decir si se entregaron (dueño, 26/12/2026; DeliveredQuestion); 2. recibir las piezas de
// los motorizados; 3. contar y firmar (ResetCountDialog); 4. con todo eso hecho, decir si cambió alguna cantidad (dueño, 26/12/2026: «no vaya
// a ser que ellos hayan contado mal»; FixAmountsDialog). Las reglas, en el servidor (ReadyToStart). Se puede apartar 10 minutos para abrir un
// pedido: queda un botón abajo para volver. Al quedar todo en orden se quita sola.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Box, Button, ButtonBase, Collapse, Dialog, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { ArrowBackRounded, CheckRounded, ChevronRightRounded, ExpandMoreRounded } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { usePermissions } from "../../../hooks/usePermissions";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { NumberedSteps } from "../../ui/designParts";
import { VersionBar } from "../../ui/VersionBar";
import { CUSTODY_EVENT, custodyApi } from "../../orders/custody/custodyApi";
import { ReturnsColumn } from "../../orders/custody/ReturnsColumn";
import { useMorningGate } from "../../orders/custody/riderBarStore";
import { countsApi, type AgencyCount, type ReadyPiece, type ReadySteps } from "./countsApi";
import { DeliveredQuestion } from "./DeliveredQuestion";
import { FixAmountsDialog } from "./FixAmounts";
import { ResetCountDialog } from "./ResetCount";

/** «10 minutos» es solo para resolver lo que falta; al pasar o al recargar, vuelve a salir (dueño, 23/12/2026: «no se le quita el pop-up»). */
const SNOOZE = 10 * 60_000;
let quietUntil = 0;

type Key = "orders" | "asked" | "pieces" | "count" | "ask";
const pieceCount = (list: ReadyPiece[]) => list.reduce((n, p) => n + p.quantity, 0);

export const ReadyGate = ({ onOpenOrder }: { onOpenOrder?: (id: number) => void }) => {
    const { isAgency } = usePermissions();
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const navigate = useNavigate();
    const morningOpen = useMorningGate((s) => s.open);
    const [steps, setSteps] = useState<ReadySteps | null>(null);
    const [count, setCount] = useState<AgencyCount | null>(null);
    const [view, setView] = useState<"steps" | "pieces" | "count" | "fix">("steps");
    const [picked, setPicked] = useState<Key | null>(null);
    const [saving, setSaving] = useState<number | null>(null);
    const [, setTick] = useState(0);
    const [answering, setAnswering] = useState(false);
    const waited = useRef(false);
    const [hadQuestions, setHadQuestions] = useState(false); // para que el paso quede como «Listo» y no desaparezca

    const load = useCallback(async () => {
        if (!isAgency) return;
        const [ready, counts] = await Promise.all([countsApi.ready(), countsApi.agency()]);
        if (counts.ok) setCount(counts.data?.find((c) => c.kind === "reset") ?? null);
        if (!ready.ok) return;
        const now = ready.data ?? null;
        setSteps(now);
        if (now?.questions?.length) setHadQuestions(true);
        if (waited.current && !now) toast.success("¡Todo en orden! Tus órdenes empiezan a llegar en menos de un minuto.");
        waited.current = !!now;
    }, [isAgency]);

    useEffect(() => {
        load();
        const again = () => { load(); };
        const visible = () => { if (document.visibilityState === "visible") load(); };
        window.addEventListener(CUSTODY_EVENT, again);
        window.addEventListener("focus", again);
        const timer = window.setInterval(visible, 20_000);
        return () => {
            window.removeEventListener(CUSTODY_EVENT, again);
            window.removeEventListener("focus", again);
            window.clearInterval(timer);
        };
    }, [load]);

    if (!isAgency || morningOpen || (!steps && !count)) return null;

    const refresh = () => setTick((n) => n + 1);
    const later = () => {
        quietUntil = Date.now() + SNOOZE;
        setView("steps");
        refresh();
        window.setTimeout(refresh, SNOOZE + 1_000);
    };
    const back = () => {
        quietUntil = 0;
        setPicked(null);
        refresh();
        load(); // el pedido que acaba de cerrar ya no debe salir
    };
    const openOrder = (id: number) => {
        later();
        if (onOpenOrder) onOpenOrder(id);
        else navigate("/orders", { state: { openOrderId: id } });
    };
    // La pieza que el pedido volvió a usar no está en «Por recibir»: se confirma aquí
    const brought = async (p: ReadyPiece) => {
        setSaving(p.case_id);
        const res = await custodyApi.owedBrought([p.case_id]);
        setSaving(null);
        if (res.ok) toast.success(`Listo: la pieza de ${p.order} ya volvió.`);
        else toast.error(res.message);
        window.dispatchEvent(new Event(CUSTODY_EVENT));
    };

    const same = async () => {
        setAnswering(true);
        const res = await countsApi.readyAnswer([]);
        if (!res.ok) toast.error(res.message);
        await load();
        setAnswering(false);
    };

    if (view === "fix") return <FixAmountsDialog onClose={() => setView("steps")} onSaved={load} />;
    if (view === "count" && count) return <ResetCountDialog count={count} onClose={() => setView("steps")} onSaved={load} />;

    const orders = steps?.orders ?? [];
    const questions = steps?.questions ?? [];
    const unanswered = questions.filter((q) => !q.with_rider);
    const pieces = steps?.pieces ?? [];
    const owner = steps?.owner ?? [];
    const signed = steps ? steps.signed : false;
    const again = count?.status === "recount";
    const done: Record<Key, boolean> = { orders: orders.length === 0, asked: questions.length === 0, pieces: pieces.length === 0 && owner.length === 0, count: signed, ask: steps?.checked ?? true };
    const extra = questions.length > 0 || hadQuestions ? 1 : 0;
    const finalAsk = !steps || steps.checked !== undefined; // un servidor de antes no pregunta
    const total = (finalAsk ? 4 : 3) + extra;
    const canAsk = done.orders && done.asked && pieces.length === 0 && signed;
    const ready = Object.values(done).filter(Boolean).length - (finalAsk ? 0 : 1) - (extra ? 0 : 1);
    // El primero que puede hacer la agencia: lo que decide el dueño no la traba para contar
    const first: Key | null = !done.orders ? "orders" : unanswered.length ? "asked" : pieces.length > 0 ? "pieces" : !done.count ? "count" : !done.asked ? "asked" : !done.ask ? "ask" : !done.pieces ? "pieces" : null;
    const open = picked && !done[picked] && (picked !== "ask" || canAsk) ? picked : first;
    const missing = [orders.length ? plural(orders.length, "pedido", "pedidos") : "", questions.length ? `decir si se ${questions.length === 1 ? "entregó 1 pedido" : `entregaron ${questions.length} pedidos`}` : "", pieces.length ? plural(pieceCount(pieces), "pieza", "piezas") : "", signed ? "" : "tu firma", canAsk && !done.ask ? "una pregunta" : ""].filter(Boolean)
        .join(", ").replace(/, ([^,]*)$/, " y $1");

    if (Date.now() < quietUntil) {
        return (
            <Button id="ready-gate-later" onClick={back} disableElevation variant="contained" sx={{ ...geist, ...inkSx(t), position: "fixed", left: "50%", transform: "translateX(-50%)", zIndex: 1190, width: "max-content",
                bottom: { xs: "calc(96px + env(safe-area-inset-bottom))", sm: 24 }, minHeight: 48, maxWidth: "calc(100vw - 32px)", textTransform: "none", fontWeight: 600, boxShadow: "0 8px 24px rgba(0,0,0,.25)" }}>
                {missing ? `Te falta: ${missing} · Seguir` : "Ver qué falta para recibir órdenes"}
            </Button>
        );
    }

    const paper = { sx: { ...geist, borderRadius: phone ? 0 : "12px", color: t.ink, maxHeight: phone ? "100%" : "92vh" } };

    if (view === "pieces" && steps && pieces.length > 0) {
        const owed = pieces.filter((p) => p.owed);
        return (
            <Dialog open fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="ready-pieces-title" PaperProps={paper}>
                <Box sx={{ p: { xs: 2, sm: 3 }, pb: 1 }}>
                    <Typography id="ready-pieces-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>Recibe las piezas</Typography>
                    <Typography sx={{ fontSize: 15, color: t.muted, mt: 0.5 }}>Con la pieza en la mano, di si está buena o está mala, y confirma. {pieceCount(pieces) === 1 ? "Falta 1." : `Faltan ${pieceCount(pieces)}.`}</Typography>
                </Box>
                <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 2, sm: 3 }, pb: 2 }}>
                    {owed.map((p) => (
                        <Box key={p.case_id} sx={{ ...cardSx(t), p: 1.5, mb: 1 }}>
                            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>¿{p.rider} ya te trajo la pieza de {p.order}?</Typography>
                            <Typography sx={{ fontSize: 14, color: t.muted, overflowWrap: "anywhere" }}>{p.piece}{p.quantity > 1 ? ` · ${p.quantity} piezas` : ""}</Typography>
                            <Button fullWidth variant="contained" disableElevation disabled={saving === p.case_id} onClick={() => brought(p)} sx={{ ...inkSx(t), minHeight: 48, mt: 1, textTransform: "none", fontWeight: 600 }}>
                                {saving === p.case_id ? "Guardando…" : "Sí, ya la trajo"}
                            </Button>
                        </Box>
                    ))}
                    {pieces.length > owed.length && <ReturnsColumn only={pieces.filter((p) => !p.owed).map((p) => p.case_id)} />}
                </Box>
                <Box sx={{ borderTop: `1px solid ${t.line}`, px: { xs: 2, sm: 3 }, pt: 1.5, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 2 }}>
                    <Button onClick={() => setView("steps")} startIcon={<ArrowBackRounded />} variant="outlined" sx={{ ...lineSx(t), minHeight: 48, textTransform: "none" }}>Volver a los pasos</Button>
                </Box>
            </Dialog>
        );
    }

    const step = (key: Key, n: number, name: string, state: string, body: ReactNode) => {
        const isOpen = open === key;
        return (
            <Box component="li" sx={{ ...cardSx(t), borderColor: isOpen ? t.ink : t.line }}>
                <ButtonBase disabled={done[key] || (key === "ask" && !canAsk)} onClick={() => setPicked(key)} aria-expanded={isOpen} aria-controls={`ready-${key}`}
                    sx={{ width: "100%", minHeight: 56, p: 1.5, gap: 1.5, textAlign: "left", justifyContent: "flex-start", borderRadius: "10px", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    <Box component="span" aria-hidden sx={{ flex: "none", width: 32, height: 32, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 600,
                        bgcolor: done[key] ? t.greenSoft : isOpen ? t.ink : t.soft, color: done[key] ? t.greenInk : isOpen ? t.onInk : t.muted }}>
                        {done[key] ? <CheckRounded sx={{ fontSize: 20 }} /> : n}
                    </Box>
                    <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="span" sx={{ display: "block", fontSize: 16, fontWeight: 600, lineHeight: 1.3 }}>{name}</Box>
                        <Box component="span" sx={{ display: "block", fontSize: 14, color: done[key] ? t.greenInk : t.muted }}>{done[key] ? "Listo" : state}</Box>
                    </Box>
                    {!done[key] && !isOpen && <ExpandMoreRounded aria-hidden sx={{ color: t.muted }} />}
                </ButtonBase>
                <Collapse in={isOpen} unmountOnExit>
                    <Box id={`ready-${key}`} sx={{ px: 1.5, pb: 1.5 }}>{body}</Box>
                </Collapse>
            </Box>
        );
    };
    const action = (label: string, onClick: () => void) => (
        <Button fullWidth onClick={onClick} disableElevation variant="contained" sx={{ ...inkSx(t), minHeight: 48, mt: 1.5, fontSize: 16, textTransform: "none", fontWeight: 600 }}>{label}</Button>
    );

    return (
        <Dialog open fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="ready-title" aria-describedby="ready-help" PaperProps={paper}>
            <VersionBar /> {/* esta ventana tapa la barra de arriba */}
            <Box sx={{ p: { xs: 2, sm: 3 }, pb: 1.5 }}>
                <Typography id="ready-title" component="h2" sx={{ fontSize: 22, fontWeight: 600, lineHeight: 1.25 }}>{steps ? "Para recibir órdenes, deja todo en orden" : "Falta firmar tu inventario completo"}</Typography>
                <Typography id="ready-help" sx={{ fontSize: 15, color: t.muted, mt: 0.5 }}>
                    {steps ? "Hazlo paso a paso, tocando cada botón. Al terminar, tus órdenes llegan solas." : "Ya te llegan órdenes. Cuenta y firma cuanto antes."}
                </Typography>
                {steps && <Typography role="status" sx={{ fontSize: 14, fontWeight: 600, mt: 1 }}>{ready} de {total} pasos listos</Typography>}
            </Box>
            <Box component="ol" aria-label="Pasos" sx={{ flex: 1, minHeight: 0, overflowY: "auto", listStyle: "none", m: 0, px: { xs: 2, sm: 3 }, pb: 2, display: "flex", flexDirection: "column", gap: 1.25 }}>
                {steps && step("orders", 1, "Cierra los pedidos que quedaron en la calle", `${orders.length === 1 ? "Falta" : "Faltan"} ${plural(orders.length, "pedido", "pedidos")}`, (
                    <>
                        <NumberedSteps label="Cómo se hace" steps={[
                            "Llama al motorizado y pregúntale qué pasó con cada pedido.",
                            "Toca el pedido aquí abajo para abrirlo.",
                            <>Si lo entregó, márcalo <b>«Entregado»</b>. Si no lo entregó, pásalo a <b>«Novedades»</b> y pídele que traiga la pieza.</>,
                        ]} />
                        <Box component="ul" aria-label="Pedidos por cerrar" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }}>
                            {orders.map((o) => (
                                <Box component="li" key={o.order_id} sx={{ borderTop: `1px solid ${t.line}` }}>
                                    <ButtonBase onClick={() => openOrder(o.order_id)} sx={{ width: "100%", minHeight: 56, py: 1, gap: 1, textAlign: "left", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                                        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                                            <Box component="span" sx={{ display: "block", fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{o.order} · {o.rider}</Box>
                                            <Box component="span" sx={{ display: "block", fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{[o.products, o.since ? `salió ${o.since}` : ""].filter(Boolean).join(" · ")}</Box>
                                            {o.status === "Asignado a repartidor" && <Box component="span" sx={{ display: "block", fontSize: 13 }}>Si lo entregó: primero «En ruta» y después «Entregado».</Box>}
                                        </Box>
                                        <Box component="span" sx={{ flex: "none", fontSize: 14, textDecoration: "underline", textUnderlineOffset: 3 }}>Abrir</Box>
                                        <ChevronRightRounded aria-hidden sx={{ color: t.muted }} />
                                    </ButtonBase>
                                </Box>
                            ))}
                        </Box>
                    </>
                ))}
                {steps && extra === 1 && step("asked", 2, "Dinos si se lo entregaron al cliente",
                    unanswered.length ? `${unanswered.length === 1 ? "Falta" : "Faltan"} ${plural(unanswered.length, "pedido", "pedidos")}` : `Esperando ${questions.length === 1 ? "la mercancía de 1 pedido" : `la mercancía de ${questions.length} pedidos`}`,
                    <DeliveredQuestion questions={questions} onOpenOrder={openOrder} onSaved={load} />)}
                {steps && step("pieces", 2 + extra, "Recibe las piezas que tienen los motorizados",
                    pieces.length > 0 ? `${pieceCount(pieces) === 1 ? "Falta" : "Faltan"} ${plural(pieceCount(pieces), "pieza", "piezas")}` : "Esperando al dueño: tú ya terminaste", (
                    <>
                        {pieces.length > 0 && (
                            <>
                                <NumberedSteps label="Cómo se hace" steps={[
                                    "Pídele al motorizado que te las traiga ya.",
                                    <>Con la pieza en la mano, toca <b>«Está buena»</b> o <b>«Está mala»</b>.</>,
                                    "Confirma. Repite con cada una.",
                                ]} />
                                <Box component="ul" aria-label="Piezas por recibir" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }}>
                                    {pieces.map((p) => (
                                        <Box component="li" key={p.case_id} sx={{ borderTop: `1px solid ${t.line}`, py: 1 }}>
                                            <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{p.piece}{p.quantity > 1 ? ` · ${p.quantity} piezas` : ""}</Typography>
                                            <Typography sx={{ fontSize: 13, color: t.muted }}>{p.order} · {p.rider}</Typography>
                                        </Box>
                                    ))}
                                </Box>
                                {action("Recibir las piezas", () => setView("pieces"))}
                            </>
                        )}
                        {owner.length > 0 && (
                            <Typography sx={{ fontSize: 14, color: t.muted, mt: pieces.length ? 1.5 : 0 }}>
                                {owner.length === 1 ? "Esta la decide el dueño" : "Estas las decide el dueño"}: {owner.map((p) => `${p.order} (${p.piece})`).join(", ")}. No tienes que hacer nada: ya lo sabe.
                            </Typography>
                        )}
                    </>
                ))}
                {step("count", 3 + extra, "Cuenta y firma tu inventario", again ? "Hay productos que no cuadran" : count ? "Falta contar y firmar" : "Se abre en la mañana", (
                    <>
                        <NumberedSteps label="Cómo se hace" steps={again
                            ? ["Mira cada producto que no cuadra y sus pistas.", "Búscalo y cuéntalo otra vez.", "Escribe cuántas hay de verdad y firma."]
                            : ["Cuenta cada producto y cada talla, también lo dañado.", "Escribe 0 donde no haya ninguna.", "Firma. Si algo no cuadra, te ayudamos a encontrarlo."]} />
                        {count && action(again ? "Ver qué no cuadra" : "Empezar a contar", () => { countsApi.start(count.id); setView("count"); })}
                    </>
                ))}
                {steps && finalAsk && step("ask", 4 + extra, "Dinos si cambió alguna cantidad", canAsk ? "Es una sola pregunta" : "Al terminar lo de arriba", (
                    <>
                        <Typography sx={{ fontSize: 16, fontWeight: 600 }}>Con los pedidos que cerraste y las piezas que recibiste, ¿cambió la cantidad de algún producto?</Typography>
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>También si te acuerdas de algo que contaste mal. Es el momento de corregirlo.</Typography>
                        <Stack spacing={1} sx={{ mt: 1.5 }}>
                            <Button fullWidth disabled={answering} onClick={same} variant="outlined" sx={{ ...lineSx(t), minHeight: 48, fontSize: 16, textTransform: "none", fontWeight: 600 }}>{answering ? "Guardando…" : "No, todo sigue igual"}</Button>
                            <Button fullWidth disabled={answering} onClick={() => setView("fix")} variant="outlined" sx={{ ...lineSx(t), minHeight: 48, fontSize: 16, textTransform: "none", fontWeight: 600 }}>Sí, corregir</Button>
                        </Stack>
                    </>
                ))}
            </Box>
            <Box sx={{ borderTop: `1px solid ${t.line}`, px: { xs: 2, sm: 3 }, pt: 1.5, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 2 }}>
                <Stack direction="row" justifyContent="flex-end">
                    <Button onClick={later} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none", width: { xs: "100%", sm: "auto" } }}>Recordármelo en 10 minutos</Button>
                </Stack>
            </Box>
        </Dialog>
    );
};
