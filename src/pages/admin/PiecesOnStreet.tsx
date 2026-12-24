// src/pages/admin/PiecesOnStreet.tsx
// .202 «Piezas en la calle» (dueño, 05/12/2026: "yo como admin también debo tener acceso a esa información… para saber si
// los motorizados no han entregado un pedido, cuánto tiempo tiene el motorizado con ese pedido, y tener un historial de qué
// pasó"): ¿qué piezas están fuera de la bodega y desde cuándo? Lo que te toca decidir arriba, después lo por devolver, lo
// que está con los motorizados ahora y el historial de 30 días. Cada pieza abre su línea de tiempo.
// .224 (dueño, 14/12/2026: «si hay algún error podamos compararlo de manera objetiva a ver si el error es del sistema o el
// error es de la agencia»): cada pieza dice qué motorizado la tenía, y cada pedido en la calle, con quién salió.
// Revisión de la .224 («que nunca pase por alto eso»): la pieza que un pedido volvió a usar sin que la agencia confirmara
// que llegó sigue aquí: en «Por devolver» («La agencia no la ha confirmado», con «Confirmar por la agencia») y, si además
// falta (el pedido salió con otro motorizado), en «Te toca decidir» con «Ya la trajo». «Pérdida» y «Descontar» no están para
// esa pieza: moverían el stock (pregunta abierta al dueño).
// S1 «Las novedades también se confirman» (dueño, 15/12/2026): lo que volvió de la calle como novedad o reprogramado sale en
// «Por devolver» como «Por confirmar», con su motivo («Volvió de la calle como «Novedades»»). La pieza sigue apartada para su
// pedido: si no vuelve, en «Te toca decidir» solo tiene «Ya volvió» y «Esperar» (sin mover el stock).
// P1S2 (dueño, 15/12/2026, con las recomendadas): P1, la pieza en «Falta» ya está apartada (no se vende) y tiene las cuatro
// decisiones («Apareció», «Pérdida», «Descontar a la agencia», «Esperar»); S2, la que llegó dañada trae la foto que tomó la
// agencia («Ver la foto») y se decide aquí («Está buena, a la venta», «Pérdida», «Descontar a la agencia», «Esperar»).
import { useCallback, useEffect, useState } from "react";
import { Box, Button, Collapse, Dialog, MenuItem, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens, type Tokens } from "../../components/ui/design";
import { Dot, Scoreboard, Section, TextAction } from "../../components/ui/designParts";
import { fmt } from "../../components/meta-ads/metaAds";
import { HOLD, NO_RIDER, custodyApi, pieceLabel, type Condition, type CustodyPiece, type Overview, type ReturnsSwitch } from "../../components/orders/custody/custodyApi";
import { ConditionPicker } from "../../components/orders/custody/ConditionPicker";
import { BadPiecesSection, PhotoLink } from "../../components/inventory/driver/BadPiecesSection";
import { StatementDialog } from "../../components/orders/custody/StatementDialog";
import { RidersOwnerSection } from "../../components/orders/riders/RidersOwnerSection";
import { TheftAlarmsCard } from "../../components/inventory/alarms/TheftAlarmsCard";
// CLIENTE (S4 + S5 + S9): los mensajes al cliente (sus dos interruptores) y las posibles ventas no reportadas
import { ClientSwitchesCard } from "../../components/clients/ClientSwitchesCard";
import { UnreportedSalesSection } from "../../components/clients/UnreportedSalesSection";

const STATUS: Record<string, string> = {
    pending: "Por devolver", extended: "Plazo extra", late: "Vencida", missing: "Perdida en la calle",
    returned: "Llegó", reclaimed: "Volvió a salir con su pedido", found: "Apareció", lost: "Pérdida", charged: "Descontada a la agencia",
    // .204: lo que no cuadró al recibir
    driver: "Es del chofer", // .298
    origin: "Se quedó en el origen", added: "Sumada", ignored: "No se sumó", settled: "Resuelta",
    // Revisión de la .224: la pieza que el pedido volvió a usar sin que la agencia la confirmara
    owed: "La agencia no la ha confirmado", owed_missing: "Falta",
    // S1: la pieza «Por confirmar»
    never_left: "Nunca salió", delivered: "Se entregó",
    // Revisión de la S1: el pedido la soltó sin que nadie la confirmara (falta: la decide el dueño)
    released: "El pedido la soltó",
};

/** Revisión de la .224: los estados en que el motorizado todavía tiene la pieza («Lo tiene: Pedro»). */
const STILL_OUT = ["pending", "extended", "late", "missing", "owed", "owed_missing"];
const isOwed = (p: CustodyPiece) => p.status === "owed" || p.status === "owed_missing";

/** .204: lo abierto de una recepción se lee distinto (no se perdió en la calle). */
const OPEN_RECEIPT: Record<string, string> = {
    transfer_short: "Faltó al recibir", purchase_short: "Faltó al recibir", transfer_over: "Sobró al recibir", purchase_diff: "No cuadra con la factura",
    count_short: "Faltó en el conteo", // .205
    pickup_short: "Faltó al recoger", // .298
    bad_piece: "Pieza mala", // 24/12/2026
};
const statusText = (p: CustodyPiece) =>
    p.kind === HOLD && p.status === "pending" ? "Por confirmar" // S1
        : p.status === "owed_missing" && p.wait_until ? `Falta · esperando hasta ${p.wait_until}` // P1S2 (P1)
        : p.driver_check?.said === "good" ? (p.driver_check.answer === "no" ? "No se ponen de acuerdo" : "El chofer dice que está buena")
        : p.driver_check?.said === "missing" ? (p.driver_check.answer === "no" ? "Nadie dice que la tiene" : "No se la dieron al chofer")
        : p.status === "missing" && p.damaged ? "Llegó mala" // P1S2 (S2)
        : p.status === "missing" && OPEN_RECEIPT[p.kind] ? OPEN_RECEIPT[p.kind]
        : p.no_reason === "client_has" && ["extended", "late"].includes(p.status) ? "La tiene el cliente"
            : STATUS[p.status] ?? p.status;

// Revisión de la S1 (M5 de la trampa): «Nunca salió» en gris (nadie lo comprueba), no en verde
const signal = (p: CustodyPiece, t: Tokens) =>
    p.status === "missing" && p.damaged ? t.amber // P1S2 (S2): llegó (dañada): hay que decidir, no se perdió
        : p.status === "late" || p.status === "missing" || p.status === "owed_missing" || p.no_reason === "client_has" ? t.red
        : p.overdue || p.status === "extended" || p.status === "owed" ? t.amber
            : ["returned", "found", "reclaimed", "origin", "added", "settled", "delivered"].includes(p.status) ? t.green : t.gray;

/** Revisión de la S1 (M5 de la trampa): «confirmó PYP · a los 3 min de volver», de un vistazo (sin abrir el historial). */
const confirmedText = (p: CustodyPiece) =>
    p.confirmed_by && ["returned", "never_left", "found"].includes(p.status)
        ? ` · ${p.status === "found" ? "lo cerró" : "confirmó"} ${p.confirmed_by}${p.confirmed_after ? ` · a los ${p.confirmed_after}` : ""}`
        : "";

/**
 * .218 (dueño, 09/12/2026: «No vamos a tener limpieza ni punto cero»; «con interruptor… solo por devolver»): el interruptor
 * de «Por devolver». Se enciende el día que se les avisa a las agencias; con el punto cero hecho no hace falta y no sale.
 */
const ReturnsSwitchCard = ({ state, onChanged }: { state: ReturnsSwitch; onChanged: () => void }) => {
    const t = useTokens();
    const [confirm, setConfirm] = useState<"on" | "off" | null>(null);
    const [busy, setBusy] = useState(false);
    const since = state.since ? `${state.since.slice(8, 10)}/${state.since.slice(5, 7)} a las ${state.since.slice(11, 16)}` : null;
    const save = async () => {
        setBusy(true);
        const res = await custodyApi.toggle(confirm === "on");
        setBusy(false);
        if (res.ok) {
            toast.success(res.message ?? "Listo.");
            setConfirm(null);
            onChanged();
        } else {
            toast.error(res.message ?? "No se pudo cambiar.");
        }
    };

    return (
        <Box sx={{ ...cardSx(t), p: 2, mt: 2 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
                <Box sx={{ flex: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Dot color={state.on ? t.green : t.gray} />
                        <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{state.on ? `«Por devolver» encendido${since ? ` desde el ${since}` : ""}` : "«Por devolver» está apagado"}</Typography>
                    </Stack>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                        {state.on ? "Lo que sale con el motorizado y no se entrega espera a que la agencia confirme que llegó."
                            : "Hoy, lo que el motorizado no entrega vuelve solo a la bodega, sin que nadie confirme que llegó. Enciéndelo el día que les avises a las agencias."}
                    </Typography>
                </Box>
                <Button variant={state.on ? "outlined" : "contained"} disableElevation onClick={() => setConfirm(state.on ? "off" : "on")}
                    sx={{ ...(state.on ? lineSx(t) : inkSx(t)), ...tapSx, textTransform: "none", flexShrink: 0 }}>
                    {state.on ? "Apagar" : "Encender"}
                </Button>
            </Stack>
            <Dialog open={confirm !== null} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { p: 2.5, borderRadius: "14px" } }}>
                <Typography sx={{ fontSize: 18, fontWeight: 600 }}>{confirm === "on" ? "¿Ya les avisaste a las agencias?" : "¿Apagar «Por devolver»?"}</Typography>
                {confirm === "on" ? (
                    <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, fontSize: 14, color: t.ink, "& li": { mt: 0.5 } }}>
                        <li>En su Kanban, la primera columna es «Por devolver»: de cada pieza que llega dicen si está buena o está mala.</li>
                        <li>Hasta que la toquen, esa pieza no se vende.</li>
                        <li>Al día siguiente, una ventana les pregunta por lo que no volvió.</li>
                        <li>Lo que no vuelve te llega a ti, y lo puedes descontar de su cierre.</li>
                        <li>Las novedades y los reprogramados que salieron con el motorizado también se confirman («Por confirmar»), sin quitarle la pieza al pedido. Si el pedido vuelve a salir otro día sin confirmarla, primero les preguntamos si la pieza está.</li>
                    </Box>
                ) : (
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>
                        Lo que no se entregue vuelve solo a la bodega, como antes. Lo que ya está por devolver sigue hasta que lo decidas.
                    </Typography>
                )}
                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
                    <Button onClick={() => setConfirm(null)} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }} variant="outlined">Cancelar</Button>
                    <Button onClick={save} disabled={busy} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                        {busy ? "Guardando…" : confirm === "on" ? "Ya les avisé: encender" : "Apagar"}
                    </Button>
                </Stack>
            </Dialog>
        </Box>
    );
};

export const PiecesOnStreet = () => {
    const t = useTokens();
    const { loadingSession } = useValidateSession();
    const [data, setData] = useState<Overview | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [agency, setAgency] = useState<number | "">("");
    const [search, setSearch] = useState("");

    const load = useCallback(async () => {
        const res = await custodyApi.overview(agency || undefined, search.trim() || undefined);
        if (res.ok && res.data) {
            setData(res.data);
            setError(null);
        } else {
            setError(res.message ?? "Sin respuesta");
        }
    }, [agency, search]);

    useEffect(() => { load(); }, [load]);

    return (
        <Layout>
            <Box sx={{ ...geist, color: t.ink, maxWidth: 760, mx: "auto", px: { xs: 0, sm: 1 }, py: 2, pb: 6 }}>
                <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" }}>Piezas en la calle</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                    ¿Qué piezas están fuera de la bodega y desde cuándo? Todo lo que sale con un motorizado y no se entrega tiene que volver a su agencia:
                    la agencia lo marca en su Kanban y, si no vuelve, lo decides tú aquí.
                </Typography>

                {error && !data ? (
                    <Box role="alert" sx={{ ...cardSx(t), p: 3, mt: 2.5 }}>
                        <Stack direction="row" spacing={1} alignItems="center"><ReportProblemRounded sx={{ color: t.red }} />
                            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>No se pudo abrir</Typography></Stack>
                        <Button variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, mt: 2 }} onClick={load}>Reintentar</Button>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 2 }}>Detalle técnico: {error}</Typography>
                    </Box>
                ) : loadingSession || !data ? (
                    <Box aria-busy="true" aria-label="Cargando">
                        <Skeleton variant="rounded" height={64} sx={{ mt: 2 }} />
                        {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={90} sx={{ mt: 1 }} />)}
                    </Box>
                ) : (
                    <>
                        {/* CLIENTE: «Preguntar al cliente» y «Avisar al cliente antes de recibir», arriba de «Por devolver» */}
                        <ClientSwitchesCard />
                        {data.switch && !data.switch.by_punto_cero && <ReturnsSwitchCard state={data.switch} onChanged={load} />}
                        {/* S8: las alarmas de robo, con su propio interruptor; las alertas se deciden en «Tu día» o en «Conteos de las agencias» */}
                        {data.alarms && <TheftAlarmsCard state={data.alarms} onChanged={load} link />}
                        <Scoreboard tiles={[
                            { label: "Con los motorizados ahora", value: data.scoreboard.street,
                                help: "Las piezas de los pedidos que están «Asignado a repartidor» o «En ruta» en este momento." },
                            { label: "Por devolver", value: data.scoreboard.overdue ? <>{data.scoreboard.to_return} <Box component="span" sx={{ fontSize: 13, color: t.red, fontWeight: 400 }}>· {plural(data.scoreboard.overdue, "vencida", "vencidas")}</Box></> : data.scoreboard.to_return,
                                help: "Piezas de pedidos que no se entregaron y que la agencia todavía no marcó como recibidas (también las que el pedido volvió a usar antes de que la agencia las confirmara)." },
                            { label: "Por decidir", value: data.scoreboard.to_decide_value > 0 ? fmt.money(data.scoreboard.to_decide_value) : plural(data.scoreboard.to_decide, "pieza", "piezas"),
                                color: data.scoreboard.to_decide ? t.red : undefined,
                                help: "Lo que no volvió (ni con el plazo extra), lo que se perdió en la calle, lo que tiene el cliente, lo que no cuadró al recibir mercancía y lo que falta porque un pedido volvió a salir sin la pieza que el motorizado debía: lo decides tú." },
                        ]} />

                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2 }}>
                            <TextField select size="small" label="Agencia" value={agency} onChange={(e) => setAgency(e.target.value === "" ? "" : Number(e.target.value))} sx={{ minWidth: 180 }}>
                                <MenuItem value="">Todas</MenuItem>
                                {data.agencies.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
                            </TextField>
                            <TextField size="small" label="Buscar un pedido en el historial" placeholder="4521" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1 }} />
                        </Stack>

                        {/* CLIENTE (S5): el cliente dice que sí lo recibió (solo sale si hay algo) */}
                        <UnreportedSalesSection />

                        <Section dot={data.to_decide.length ? t.red : undefined} name="Te toca decidir" hint={data.to_decide.length ? plural(data.to_decide.length, "pieza", "piezas") : undefined}>
                            {data.to_decide.length === 0
                                ? <Empty text="Nada por decidir: todo lo que salió volvió o tiene plazo." />
                                : data.to_decide.map((p) => <PieceRow key={`${p.status}-${p.id}`} piece={p} decide showNoRider onChanged={load} />)}
                        </Section>

                        {/* La mercancía mala (24/12/2026): dónde se dejan, cuáles esperan al chofer y cuáles ya llegaron */}
                        <BadPiecesSection onChanged={load} />

                        <Section name="Por devolver" hint={data.open.length ? plural(data.open.reduce((n, p) => n + p.remaining, 0), "pieza", "piezas") : undefined}>
                            {data.open.length === 0
                                ? <Empty text="Ninguna agencia tiene piezas por devolver." />
                                // Revisión de la P1S2 (fidelidad 4): la dañada y la «Falta» que dejaste en «Esperar» se ven aquí con sus
                                // decisiones (la agencia ya no las confirma: «Confirmar por la agencia» no servía)
                                : data.open.map((p) => <PieceRow key={`${p.status}-${p.id}`} piece={p} confirm decide={!!p.damaged || p.status === "owed_missing"} showNoRider onChanged={load} />)}
                        </Section>

                        <Section name="Con los motorizados ahora" hint={data.street.length ? plural(data.street.length, "pedido", "pedidos") : undefined}>
                            {data.street.length === 0 ? <Empty text="Ningún pedido en la calle ahora." /> : (
                                <Box sx={{ ...cardSx(t) }}>
                                    {data.street.map((o, i) => (
                                        <Stack key={o.order_id} direction="row" spacing={1.5} sx={{ px: 2, py: 1.25, borderTop: i ? `1px solid ${t.line}` : "none" }} alignItems="baseline">
                                            <Typography sx={{ fontSize: 14, fontWeight: 600, width: 76, flex: "none" }}>{o.order}</Typography>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography sx={{ fontSize: 14 }}>{o.products || "Sin pieza apartada"}</Typography>
                                                <Typography sx={{ fontSize: 12, color: t.muted }}>{o.agency} · {o.rider ? <>lo lleva <Box component="b" sx={{ color: t.ink }}>{o.rider}</Box></> : NO_RIDER} · {o.status} desde el {o.since}</Typography>
                                            </Box>
                                            {o.after_close && (
                                                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 12, color: t.ink, flex: "none" }}>
                                                    <Dot color={t.amber} size={8} /><span>Después del cierre</span>
                                                </Stack>
                                            )}
                                        </Stack>
                                    ))}
                                </Box>
                            )}
                        </Section>

                        {/* S6 y S7: los motorizados frenados y dudosos y el freno */}
                        <RidersOwnerSection />

                        <Section name="Historial (30 días)" hint="Toca una pieza para ver qué pasó">
                            {data.history.length === 0 ? <Empty text={search ? "No hay piezas de ese pedido en los últimos 30 días." : "Todavía no hay historial."} />
                                : data.history.map((p) => <PieceRow key={p.id} piece={p} onChanged={load} />)}
                        </Section>
                    </>
                )}
            </Box>
        </Layout>
    );
};

const Empty = ({ text }: { text: string }) => {
    const t = useTokens();
    return <Typography sx={{ fontSize: 13, color: t.muted }}>{text}</Typography>;
};

/** Una pieza: qué es, de qué agencia, desde cuándo; al tocarla, su historial. Con decide/confirm, sus botones. */
const PieceRow = ({ piece: p, decide, confirm, showNoRider, onChanged }: { piece: CustodyPiece; decide?: boolean; confirm?: boolean; showNoRider?: boolean; onChanged: () => void }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const [history, setHistory] = useState<{ when: string; text: string }[] | null>(null);
    const [asking, setAsking] = useState<null | string>(null);
    const [note, setNote] = useState("");
    const [amount, setAmount] = useState("");
    const [statement, setStatement] = useState(false);
    const [busy, setBusy] = useState(false);
    const [condition, setCondition] = useState<Condition | undefined>(); // confirmar por la agencia: buena o mala
    const color = signal(p, t);
    // P1S2 (S2): la foto que tomó la agencia (solo la ve el dueño)
    const [photo, setPhoto] = useState<string | null>(null);
    const [photoOpen, setPhotoOpen] = useState(false);
    const openPhoto = async () => {
        setPhotoOpen(true);
        if (photo) return;
        const url = await custodyApi.photoUrl(p.id);
        if (!url) {
            setPhotoOpen(false);
            toast.error("No se pudo abrir la foto. Inténtalo otra vez.");
            return;
        }
        setPhoto(url);
    };
    useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

    const toggle = async () => {
        setOpen((o) => !o);
        if (!history) {
            const res = await custodyApi.show(p.id);
            setHistory(res.ok && res.data ? res.data.history : []);
        }
    };

    const run = async () => {
        if (!asking) return;
        if (asking === "confirm" && !note.trim()) {
            toast.error("Escribe por qué lo confirmas tú por la agencia.");
            return;
        }
        if (asking === "confirm" && !isOwed(p) && !condition) {
            toast.error("Di si la pieza está buena o está mala.");
            return;
        }
        setBusy(true);
        // Revisión de la .224: la pieza que el pedido volvió a usar se cierra con «Ya la trajo» (POST /custody/owed), sin mover el stock
        // P1S2 (P1): la que falta se decide con las cuatro decisiones, sobre su «Falta» (owed)
        const res = isOwed(p) && (asking === "confirm" || asking === "owed_brought")
            ? await custodyApi.owedBrought([p.id], note.trim() || undefined)
            : asking === "confirm"
            ? await custodyApi.arrive([{ case_id: p.id, qty: p.remaining, condition: condition! }], note.trim())
            : asking === "swap" && p.swap_with
                ? await custodyApi.swap(p.id, p.swap_with.id)
                : await custodyApi.decide(p.id, asking, note.trim() || undefined, asking === "charge" && amount.trim() !== "" ? Number(amount.replace(",", ".")) : undefined,
                    p.status === "owed_missing");
        setBusy(false);
        if (!res.ok) {
            toast.error(res.message);
            return;
        }
        toast.success(res.message);
        setAsking(null);
        setNote("");
        onChanged();
    };

    const receipt = p.kind in OPEN_RECEIPT;
    const decisions = p.decisions?.length ? p.decisions : [
        { key: "found", label: "Apareció" }, { key: "lost", label: "Pérdida" }, { key: "charge", label: "Descontar a la agencia" }, { key: "wait", label: "Esperar" },
    ];
    const hold = p.kind === HOLD; // S1: la pieza «Por confirmar» sigue apartada para su pedido
    const falta = p.status === "owed_missing"; // P1S2 (P1): ya apartada
    const held = p.owed?.held ?? 0;
    const shortNow = falta && held < p.quantity; // revisión de la P1S2 (regresiones 4): no se pudo apartar todo
    // .298: si la agencia y el chofer no dicen lo mismo al recoger, no se resalta ninguna: la culpa la decide el dueño
    const primary = p.driver_check?.said === "good" || p.kind === "pickup_short" ? "" : p.driver ? "driver" : decisions.some((d) => d.key === "charge") ? "charge" : decisions.some((d) => d.key === "add") ? "add"
        : decisions.some((d) => d.key === "owed_brought") ? "owed_brought" : hold ? "found" : "counted";
    const who = p.rider ?? "el motorizado";
    const titles: Record<string, string> = {
        confirm: "Confirmar por la agencia", swap: "Corregir tallas", ...Object.fromEntries(decisions.map((d) => [d.key, d.label])),
    };
    const explain: Record<string, string> = {
        confirm: isOwed(p)
            // Revisión de la P1S2 (fidelidad 3): si estaba apartada por la «Falta», vuelve a la venta
            ? `El pedido ya volvió a usar esta pieza, pero la agencia no confirmó que ${who} la trajo. Si te consta, sale de aquí y de la barra de la agencia. Queda anotado que fuiste tú y por qué. ${held > 0 ? "Lo apartado vuelve a la venta." : "El stock no cambia."}`
            : "Queda como si la agencia lo hubiera contestado. Queda anotado que fuiste tú y por qué.",
        // Revisión de la .224
        owed_brought: `${who} ya trajo la pieza: sale de aquí, de «Tu día» y de la barra de la agencia. El stock no cambia: el sistema ya la contaba en la bodega.`,
        found: hold ? `${who} ya la trajo: sale de aquí, de «Tu día» y de la barra de la agencia. Sigue apartada para su pedido: el stock no cambia.`
            // P1S2 (P1)
            : falta ? `${who} la trajo: ${held > 0 ? "lo apartado vuelve a la venta" : "el sistema ya la contaba"} en ${p.agency} y sale de la barra de la agencia.`
            // P1S2 (S2)
            : p.driver_check?.said === "missing" ? "Está en la agencia: el chofer la revisa y se la lleva en el próximo viaje."
            : p.driver_check ? "Vuelve a la venta en su agencia."
            : p.damaged ? (p.kind === "exchange" ? "Queda en revisión en su agencia: la revisas en Inventario." : "Está buena: vuelve a la venta en su agencia.")
            : p.driver ? `La pieza vuelve a la venta en ${p.agency}.`
            : "La pieza vuelve a la venta en su agencia.",
        // Revisión de la P1S2 (regresiones 4): lo que no se pudo apartar sale del stock solo cuando entren piezas
        lost: `Sale del stock y cuenta como merma (${fmt.money(p.value)}).${shortNow ? " Lo que no estaba en el estante sale solo cuando entren piezas." : ""}`,
        charge: "Sale del stock y se le descuenta a la agencia de su próximo cierre, al precio de venta (puedes cambiar el monto). Lo ves en «Cierres de agencias» antes de pagar y lo puedes deshacer hasta pagarlo."
            + (shortNow ? " Lo que no estaba en el estante sale solo cuando entren piezas." : ""),
        wait: receipt ? "Sigue pendiente; en 2 días te vuelve a salir aquí y en «Tu día»."
            : falta ? "Sigue apartada (no se vende) y en la barra de la agencia; en 2 días te vuelve a salir aquí y en «Tu día»."
            : p.damaged ? "Sigue en revisión (no se vende); en 2 días te vuelve a salir aquí y en «Tu día»."
            : "Sigue por devolver; a la agencia le sigue llegando el recordatorio y en 2 días te vuelve a salir aquí y en «Tu día».",
        driver: `Sale del stock como merma (${fmt.money(p.value)}) y queda anotado que fue ${p.driver ?? "el chofer"}. El sistema no le descuenta nada: eso lo hablas tú.`, // .298
        send: "El chofer se la lleva en el próximo viaje, con las piezas malas.",
        // .204
        origin: "Nunca salió del almacén de origen: vuelve a la venta allá y deja de estar en la agencia.",
        add: "Salieron de más del origen: se le restan al origen y se suman a la agencia.",
        ignore: "No se suma nada: las piezas de más quedan fuera del sistema.",
        counted: "Entra lo que contó la agencia, al mismo precio por pieza. La deuda con el proveedor queda por lo que llegó.",
        invoice: "Entra lo que dice la factura. Lo que la agencia no contó queda como faltante suyo, para que lo decidas aquí.",
        swap: p.swap_with ? `Llegó talla ${p.swap_with.size} en vez de ${p.size ?? "sin talla"}: la ${p.size ?? "sin talla"} vuelve al origen y la ${p.swap_with.size} sale del origen hacia la agencia. Los dos almacenes quedan con las tallas de verdad.` : "",
    };

    return (
        <Box sx={{ ...cardSx(t), mb: 1 }}>
            <Box component="button" onClick={toggle} aria-expanded={open}
                sx={{ all: "unset", cursor: "pointer", display: "flex", gap: 1.5, alignItems: "baseline", width: "100%", boxSizing: "border-box", px: 2, py: 1.25,
                    "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: -2, borderRadius: "10px" } }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, minWidth: 76, maxWidth: 120, flex: "none" }}>{p.order}</Typography>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14 }}>{pieceLabel(p)} · {p.agency}</Typography>
                    {/* .224: el motorizado que la tenía al abrirse el caso (lo que debe la agencia o él, comparable con la carrera) */}
                    {(p.rider || (showNoRider && ["return", "exchange", HOLD].includes(p.kind))) && (
                        <Typography sx={{ fontSize: 13, color: t.ink }}>{p.rider ? <>{STILL_OUT.includes(p.status) ? "Lo tiene" : "Lo tenía"}: <b>{p.rider}</b></> : NO_RIDER}</Typography>
                    )}
                    {/* .298: iba en el viaje del chofer: queda a su nombre hasta que el dueño decida */}
                    {p.driver && <Typography sx={{ fontSize: 13, color: t.ink }}>{p.kind === "pickup_short" ? "Recogió el chofer" : "La llevaba el chofer"}: <b>{p.driver}</b></Typography>}
                    {/* Revisión de la .224: el pedido volvió a usar la pieza sin que la agencia la confirmara (o ya se cerró: cómo) */}
                    {p.owed?.text && <Typography sx={{ fontSize: 13, color: isOwed(p) ? t.ink : t.muted }}>{p.owed.text}</Typography>}
                    <Typography sx={{ fontSize: 12, color: t.muted }}>
                        {p.why}{p.left && !p.skipped ? ` · salió ${p.left}` : ""}{p.no_reason_label ? ` · la agencia dijo: ${p.no_reason_label.toLowerCase()}${p.no_note ? ` (${p.no_note})` : ""}` : ""}
                        {confirmedText(p)}
                        {p.reminders ? ` · ${plural(p.reminders, "recordatorio", "recordatorios")}` : ""}
                    </Typography>
                </Box>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 12, color: color === t.red ? t.red : color === t.amber ? t.ink : t.muted, flex: "none" }}>
                    <Dot color={color} size={8} />
                    <span>{statusText(p)}{p.deadline && ["pending", "extended"].includes(p.status) ? ` · ${p.deadline}` : ""}</span>
                </Stack>
            </Box>

            {(decide || confirm) && (
                <Stack direction="row" flexWrap="wrap" gap={1} sx={{ px: 2, pb: 1.5 }}>
                    {/* Revisión de la P1S2 (fidelidad 4): la dañada ya llegó y la «Falta» se decide con sus decisiones */}
                    {confirm && !p.damaged && !falta && <Button size="small" variant="outlined" sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => setAsking("confirm")}>Confirmar por la agencia</Button>}
                    {decide && p.swap_with && (
                        <Box sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", fontSize: 13 }}>
                            <Dot color={t.amber} size={8} />
                            <span>Parece talla cambiada: sobró {plural(p.swap_with.quantity, "pieza", "piezas")} de talla {p.swap_with.size} en el mismo traslado.</span>
                            <Button size="small" variant="contained" disableElevation sx={{ ...inkSx(t), textTransform: "none" }} onClick={() => setAsking("swap")}>Corregir tallas</Button>
                        </Box>
                    )}
                    {decide && decisions.filter((d) => d.key !== "wait").map((d) => (
                        <Button key={d.key} size="small" variant={d.key === primary && !p.swap_with ? "contained" : "outlined"} disableElevation
                            sx={{ ...(d.key === primary && !p.swap_with ? inkSx(t) : lineSx(t)), textTransform: "none" }} onClick={() => setAsking(d.key)}>
                            {d.label}
                        </Button>
                    ))}
                    {decide && decisions.some((d) => d.key === "wait") && (
                        <TextAction onClick={() => setAsking("wait")} sx={{ fontSize: 13, alignSelf: "center" }}>Esperar</TextAction>
                    )}
                    {decide && !isOwed(p) && <TextAction onClick={() => setStatement(true)} sx={{ fontSize: 13, alignSelf: "center" }}>Justificante</TextAction>}
                    {/* P1S2 (S2): la foto que tomó la agencia */}
                    {p.photo && <TextAction onClick={openPhoto} sx={{ fontSize: 13, alignSelf: "center" }}>{p.driver_check?.photo ? "Foto de la agencia" : "Ver la foto"}</TextAction>}
                    {p.driver_check?.photo && <PhotoLink path={`/bad-pieces/${p.driver_check.piece}/photo/driver`} label="Foto del chofer" title="La foto del chofer" />}
                    {/* Revisión de la P1S2 (trampa 5): la misma foto ya se usó en una pieza de otro pedido */}
                    {p.photo_repeated && (
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ width: "100%", fontSize: 12, color: t.ink }}>
                            <Dot color={t.amber} size={8} /><span>Ojo: es la misma foto que se subió para otra pieza (mira su historial).</span>
                        </Stack>
                    )}
                    {/* Revisión de la .224: lo que falta todavía no tiene «Pérdida» ni «Descontar» (moverían el stock: pregunta abierta) */}
                    {/* S1: la pieza «Por confirmar» tampoco: sigue apartada para su pedido */}
                    {decide && hold && !isOwed(p) && (
                        <Typography sx={{ width: "100%", fontSize: 12, color: t.muted }}>
                            «Pérdida» y «Descontar a la agencia» todavía no están para esta pieza: sigue apartada para su pedido en {p.agency}.
                        </Typography>
                    )}
                    {/* P1S2 (P1): la que falta ya está apartada (no se vende) */}
                    {decide && falta && (
                        <Typography sx={{ width: "100%", fontSize: 12, color: t.muted }}>
                            {/* Revisión de la P1S2 (regresiones 4): lo que no había se aparta cuando entra */}
                            {!shortNow ? `Está apartada en ${p.agency}: no se vende mientras decides.`
                                : held > 0 ? `Se apartaron ${held} en ${p.agency}; el resto se aparta cuando entren piezas.`
                                : `No había ninguna en el estante de ${p.agency} para apartar: se aparta cuando entren piezas.`}
                        </Typography>
                    )}
                    {/* P1S2 (S2) */}
                    {decide && p.damaged && (
                        <Typography sx={{ width: "100%", fontSize: 12, color: t.muted }}>
                            {/* lo que dijo cada uno (dueño, 24/12/2026: «a cada uno… se le pediría en ese caso su punto de vista») */}
                            {p.driver_check?.said && p.driver_check.said !== "bad" && (
                                <Box component="span" sx={{ display: "block", fontSize: 14, color: t.ink, mb: 0.5 }}>
                                    <b>El chofer:</b> {p.driver_check.said === "missing" ? "no se la dieron" : `está buena${p.driver_check.why ? `, «${p.driver_check.why}»` : ""}`}<br />
                                    <b>{p.agency}:</b> {p.driver_check.answer === "no" ? `${p.driver_check.said === "missing" ? "no la tiene" : "está mala"}${p.driver_check.agency_why ? `, «${p.driver_check.agency_why}»` : ""}` : p.driver_check.said === "missing" ? "dijo que la tenía" : "no ha contestado"}
                                </Box>
                            )}
                            {p.driver_check?.said === "missing" ? "Estaba en revisión: no se vendía."
                                : p.driver_check?.said === "good" ? `La tiene ${p.agency}, en revisión (no se vende). Mira las dos fotos y decide.`
                                : `La tiene ${p.agency}, en revisión (no se vende).${p.photo ? " Mira la foto antes de decidir." : ""}`}
                        </Typography>
                    )}
                </Stack>
            )}

            <Collapse in={open} unmountOnExit>
                <Box component="ol" aria-label="Lo que pasó" sx={{ listStyle: "none", m: 0, px: 2, pb: 1.5, pt: 0.5, borderTop: `1px solid ${t.line}` }}>
                    {history === null ? <Skeleton height={40} /> : history.length === 0 ? <Empty text="Sin historial." /> : history.map((h, i) => (
                        <Box component="li" key={i} sx={{ display: "flex", gap: 1.5, py: 0.5, fontSize: 13 }}>
                            <Box sx={{ color: t.muted, width: 110, flex: "none", fontFeatureSettings: '"tnum"' }}>{h.when}</Box>
                            <Box sx={{ minWidth: 0 }}>{h.text}</Box>
                        </Box>
                    ))}
                </Box>
            </Collapse>

            {statement && <StatementDialog caseId={p.id} onClose={() => setStatement(false)} />}
            {/* P1S2 (S2): la foto de la pieza, a pantalla completa en el celular */}
            <Dialog open={photoOpen} onClose={() => setPhotoOpen(false)} fullWidth maxWidth="sm" PaperProps={{ sx: { ...geist, borderRadius: { xs: 0, sm: "12px" }, p: 2, m: { xs: 0, sm: 4 },
                width: { xs: "100%", sm: undefined }, maxHeight: { xs: "100%", sm: "calc(100% - 64px)" } } }}>
                <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>La foto de la agencia: {p.order}</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>{pieceLabel(p)} · {p.agency}</Typography>
                <Box sx={{ mt: 1.5, display: "grid", placeItems: "center", minHeight: 160, bgcolor: t.soft, borderRadius: "10px", overflow: "hidden" }}>
                    {photo ? <Box component="img" src={photo} alt={`Foto de ${pieceLabel(p)}`} sx={{ maxWidth: "100%", maxHeight: "65vh", display: "block" }} />
                        : <Skeleton variant="rounded" width="100%" height={240} />}
                </Box>
                <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
                    <Button onClick={() => setPhotoOpen(false)} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>Cerrar</Button>
                </Stack>
            </Dialog>
            <Dialog open={!!asking} onClose={busy ? undefined : () => setAsking(null)} fullWidth maxWidth="xs" PaperProps={{ sx: { ...geist, borderRadius: "12px", p: 2.5 } }}>
                <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>{asking ? titles[asking] : ""}: {p.order}</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>{pieceLabel(p)} · {p.agency}{p.rider ? ` · lo tiene ${p.rider}` : ""}</Typography>
                <Typography sx={{ fontSize: 14, mt: 1.5 }}>{asking ? explain[asking] : ""}</Typography>
                {asking === "charge" && (
                    <TextField fullWidth size="small" sx={{ mt: 2 }} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                        label="Monto a descontar (US$)" placeholder={String(p.sale_value)} helperText={`Si lo dejas vacío: ${fmt.money(p.sale_value)} (precio de venta)`}
                        inputProps={{ inputMode: "decimal" }} />
                )}
                {asking === "confirm" && !isOwed(p) && (
                    <Box sx={{ mt: 2 }}><ConditionPicker piece={p} name={pieceLabel(p)} value={condition} onChange={setCondition} disabled={busy} /></Box>
                )}
                <TextField fullWidth size="small" sx={{ mt: 2 }} value={note} onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 300 }}
                    label={asking === "confirm" ? "¿Por qué la confirmas tú?" : "Nota (opcional)"} />
                <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
                    <Button onClick={() => setAsking(null)} disabled={busy} sx={{ ...lineSx(t), textTransform: "none" }} variant="outlined">Volver</Button>
                    <Button onClick={run} disabled={busy} variant="contained" disableElevation sx={{ ...inkSx(t), textTransform: "none" }}>{busy ? "Guardando…" : asking ? titles[asking] : ""}</Button>
                </Stack>
            </Dialog>
        </Box>
    );
};
