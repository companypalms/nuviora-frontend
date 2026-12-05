// src/pages/admin/PiecesOnStreet.tsx
// .202 «Piezas en la calle» (dueño, 05/12/2026: "yo como admin también debo tener acceso a esa información… para saber si
// los motorizados no han entregado un pedido, cuánto tiempo tiene el motorizado con ese pedido, y tener un historial de qué
// pasó"): ¿qué piezas están fuera de la bodega y desde cuándo? Lo que te toca decidir arriba, después lo por devolver, lo
// que está con los motorizados ahora y el historial de 30 días. Cada pieza abre su línea de tiempo.
import { useCallback, useEffect, useState } from "react";
import { Box, Button, Collapse, Dialog, MenuItem, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { ReportProblemRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { useValidateSession } from "../../hooks/useValidateSession";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens, type Tokens } from "../../components/ui/design";
import { Dot, Scoreboard, Section, TextAction } from "../../components/ui/designParts";
import { fmt } from "../../components/meta-ads/metaAds";
import { custodyApi, pieceLabel, type CustodyPiece, type Overview } from "../../components/orders/custody/custodyApi";

const STATUS: Record<string, string> = {
    pending: "Por devolver", extended: "Plazo extra", late: "Vencida", missing: "Perdida en la calle",
    returned: "Llegó", reclaimed: "Volvió a salir con su pedido", found: "Apareció", lost: "Pérdida", charged: "Descontada a la agencia",
};

const signal = (p: CustodyPiece, t: Tokens) =>
    p.status === "late" || p.status === "missing" || p.no_reason === "client_has" ? t.red
        : p.overdue || p.status === "extended" ? t.amber
            : ["returned", "found", "reclaimed"].includes(p.status) ? t.green : t.gray;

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
                        <Scoreboard tiles={[
                            { label: "Con los motorizados ahora", value: data.scoreboard.street,
                                help: "Las piezas de los pedidos que están «Asignado a repartidor» o «En ruta» en este momento." },
                            { label: "Por devolver", value: data.scoreboard.overdue ? <>{data.scoreboard.to_return} <Box component="span" sx={{ fontSize: 13, color: t.red, fontWeight: 400 }}>· {plural(data.scoreboard.overdue, "vencida", "vencidas")}</Box></> : data.scoreboard.to_return,
                                help: "Piezas de pedidos que no se entregaron y que la agencia todavía no marcó como recibidas." },
                            { label: "Por decidir", value: data.scoreboard.to_decide_value > 0 ? fmt.money(data.scoreboard.to_decide_value) : plural(data.scoreboard.to_decide, "pieza", "piezas"),
                                color: data.scoreboard.to_decide ? t.red : undefined,
                                help: "Lo que no volvió (ni con el plazo extra), lo que se perdió en la calle y lo que tiene el cliente: lo decides tú." },
                        ]} />

                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2 }}>
                            <TextField select size="small" label="Agencia" value={agency} onChange={(e) => setAgency(e.target.value === "" ? "" : Number(e.target.value))} sx={{ minWidth: 180 }}>
                                <MenuItem value="">Todas</MenuItem>
                                {data.agencies.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
                            </TextField>
                            <TextField size="small" label="Buscar un pedido en el historial" placeholder="4521" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1 }} />
                        </Stack>

                        <Section dot={data.to_decide.length ? t.red : undefined} name="Te toca decidir" hint={data.to_decide.length ? plural(data.to_decide.length, "pieza", "piezas") : undefined}>
                            {data.to_decide.length === 0
                                ? <Empty text="Nada por decidir: todo lo que salió volvió o tiene plazo." />
                                : data.to_decide.map((p) => <PieceRow key={p.id} piece={p} decide onChanged={load} />)}
                        </Section>

                        <Section name="Por devolver" hint={data.open.length ? plural(data.open.reduce((n, p) => n + p.remaining, 0), "pieza", "piezas") : undefined}>
                            {data.open.length === 0
                                ? <Empty text="Ninguna agencia tiene piezas por devolver." />
                                : data.open.map((p) => <PieceRow key={p.id} piece={p} confirm onChanged={load} />)}
                        </Section>

                        <Section name="Con los motorizados ahora" hint={data.street.length ? plural(data.street.length, "pedido", "pedidos") : undefined}>
                            {data.street.length === 0 ? <Empty text="Ningún pedido en la calle ahora." /> : (
                                <Box sx={{ ...cardSx(t) }}>
                                    {data.street.map((o, i) => (
                                        <Stack key={o.order_id} direction="row" spacing={1.5} sx={{ px: 2, py: 1.25, borderTop: i ? `1px solid ${t.line}` : "none" }} alignItems="baseline">
                                            <Typography sx={{ fontSize: 14, fontWeight: 600, width: 76, flex: "none" }}>{o.order}</Typography>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography sx={{ fontSize: 14 }}>{o.products || "Sin pieza apartada"}</Typography>
                                                <Typography sx={{ fontSize: 12, color: t.muted }}>{o.agency} · {o.status} desde el {o.since}</Typography>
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
const PieceRow = ({ piece: p, decide, confirm, onChanged }: { piece: CustodyPiece; decide?: boolean; confirm?: boolean; onChanged: () => void }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const [history, setHistory] = useState<{ when: string; text: string }[] | null>(null);
    const [asking, setAsking] = useState<null | "confirm" | "found" | "lost" | "charge" | "wait">(null);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const color = signal(p, t);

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
        setBusy(true);
        const res = asking === "confirm"
            ? await custodyApi.arrive([{ case_id: p.id, qty: p.remaining }], note.trim())
            : await custodyApi.decide(p.id, asking, note.trim() || undefined);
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

    const titles: Record<string, string> = {
        confirm: "Confirmar por la agencia", found: "Apareció", lost: "Pérdida", charge: "Descontar a la agencia", wait: "Esperar",
    };
    const explain: Record<string, string> = {
        confirm: "La pieza vuelve a la venta en su agencia como si la agencia la hubiera marcado. Queda anotado que fuiste tú y por qué.",
        found: "La pieza vuelve a la venta en su agencia.",
        lost: `Sale del stock y cuenta como merma (${fmt.money(p.value)}).`,
        charge: `Sale del stock y queda para descontarle a la agencia (${fmt.money(p.value)}). Te lo recuerda «Pagar a las agencias».`,
        wait: "Sigue por devolver; a la agencia le sigue llegando el recordatorio y en 2 días te vuelve a salir aquí y en «Tu día».",
    };

    return (
        <Box sx={{ ...cardSx(t), mb: 1 }}>
            <Box component="button" onClick={toggle} aria-expanded={open}
                sx={{ all: "unset", cursor: "pointer", display: "flex", gap: 1.5, alignItems: "baseline", width: "100%", boxSizing: "border-box", px: 2, py: 1.25,
                    "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: -2, borderRadius: "10px" } }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, width: 76, flex: "none" }}>{p.order}</Typography>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14 }}>{pieceLabel(p)} · {p.agency}</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>
                        {p.why}{p.left ? ` · salió ${p.left}` : ""}{p.no_reason_label ? ` · la agencia dijo: ${p.no_reason_label.toLowerCase()}${p.no_note ? ` (${p.no_note})` : ""}` : ""}
                        {p.reminders ? ` · ${plural(p.reminders, "recordatorio", "recordatorios")}` : ""}
                    </Typography>
                </Box>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 12, color: color === t.red ? t.red : color === t.amber ? t.ink : t.muted, flex: "none" }}>
                    <Dot color={color} size={8} />
                    <span>{p.no_reason === "client_has" && ["extended", "late"].includes(p.status) ? "La tiene el cliente" : STATUS[p.status] ?? p.status}{p.deadline && ["pending", "extended"].includes(p.status) ? ` · ${p.deadline}` : ""}</span>
                </Stack>
            </Box>

            {(decide || confirm) && (
                <Stack direction="row" flexWrap="wrap" gap={1} sx={{ px: 2, pb: 1.5 }}>
                    {confirm && <Button size="small" variant="outlined" sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => setAsking("confirm")}>Confirmar por la agencia</Button>}
                    {decide && <>
                        <Button size="small" variant="outlined" sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => setAsking("found")}>Apareció</Button>
                        <Button size="small" variant="outlined" sx={{ ...lineSx(t), textTransform: "none" }} onClick={() => setAsking("lost")}>Pérdida</Button>
                        <Button size="small" variant="contained" disableElevation sx={{ ...inkSx(t), textTransform: "none" }} onClick={() => setAsking("charge")}>Descontar a la agencia</Button>
                        <TextAction onClick={() => setAsking("wait")} sx={{ fontSize: 13, alignSelf: "center" }}>Esperar</TextAction>
                    </>}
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

            <Dialog open={!!asking} onClose={busy ? undefined : () => setAsking(null)} fullWidth maxWidth="xs" PaperProps={{ sx: { ...geist, borderRadius: "12px", p: 2.5 } }}>
                <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>{asking ? titles[asking] : ""}: {p.order}</Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>{pieceLabel(p)} · {p.agency}</Typography>
                <Typography sx={{ fontSize: 14, mt: 1.5 }}>{asking ? explain[asking] : ""}</Typography>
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
