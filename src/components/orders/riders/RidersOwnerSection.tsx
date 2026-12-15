// src/components/orders/riders/RidersOwnerSection.tsx
// «Piezas en la calle» › «Motorizados» (solo el dueño). ¿Qué motorizado no puede salir, quién pide permiso, cuál es dudoso y qué
// agencia aceptó el acuerdo?
// - S7 «Sin devolver, no sale» (dueño, 15/12/2026, con las recomendadas de las preguntas 13 y 14): el freno nace con su fecha
//   (dos semanas después de publicar) y aquí se enciende antes o se apaga. Los frenados (o los que se frenarían) con lo que
//   tienen; los que piden permiso, primero; «Dejar salir hoy» con un motivo.
// - S6: los motorizados dudosos (el mismo teléfono en otra agencia, o el nuevo de una agencia con otro frenado), con «Ya lo
//   revisé». La primera semana no llega la campanita, pero aquí se ven igual.
// - S3: el acuerdo de cada agencia (quién aceptó y cuándo), con «Aceptado por teléfono» y una nota.
// Los teléfonos de los motorizados son datos personales: solo los ve el dueño (y su agencia).
// Revisión de la S7: el interruptor «Pedir el motorizado» (la lista con teléfono), para apagarla si un día traba a las agencias;
// lo de otra agencia se ve con su nombre en cada pedido; y el freno dice que solo deja de frenar lo que la agencia te pasó.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Box, Button, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { cardSx, inkSx, lineSx, plural, tapSx, useTokens, type Tokens } from "../../ui/design";
import { Dot, Section, TextAction } from "../../ui/designParts";
import { ridersApi, type OwnerRider, type RidersOverview } from "./ridersApi";

/** Un botón que pide un motivo antes de hacer algo («Dejar salir hoy», «Aceptado por teléfono»). */
const WithReason = ({ label, field, done, onSend }: { label: string; field: string; done: string; onSend: (reason: string) => Promise<boolean> }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    if (!open) {
        return <Box sx={{ fontSize: 13, mt: 1 }}><TextAction onClick={() => setOpen(true)}>{label}</TextAction></Box>;
    }
    const send = async () => {
        if (reason.trim().length < 3) {
            toast.error("Escribe el motivo.");
            return;
        }
        setBusy(true);
        const ok = await onSend(reason.trim());
        setBusy(false);
        if (ok) {
            setOpen(false);
            setReason("");
        }
    };

    return (
        <Box sx={{ mt: 1.25 }}>
            <TextField fullWidth size="small" autoFocus label={field} value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 300 }} />
            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1 }}>
                <Button variant="outlined" onClick={() => setOpen(false)} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                <Button variant="contained" disableElevation onClick={send} disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>{busy ? "Guardando…" : done}</Button>
            </Stack>
        </Box>
    );
};

const Signal = ({ color, children }: { color: string; children: ReactNode }) => (
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 12, flex: "none" }}><Dot color={color} size={8} /><span>{children}</span></Stack>
);

/** El freno: con su fecha, encendido o apagado. */
const BrakeCard = ({ data, onChanged }: { data: RidersOverview; onChanged: () => void }) => {
    const t = useTokens();
    const [confirm, setConfirm] = useState<"on" | "off" | null>(null);
    const [busy, setBusy] = useState(false);
    const b = data.brake;
    const save = async () => {
        setBusy(true);
        const res = await ridersApi.brake(confirm === "on");
        setBusy(false);
        if (!res.ok) {
            toast.error(res.message);
            return;
        }
        toast.success(res.message);
        setConfirm(null);
        onChanged();
    };
    const title = b.on ? "Frenar al motorizado con piezas sin devolver: encendido"
        : b.scheduled ? `El freno se enciende solo el ${b.from_text}` : "El freno de los motorizados está apagado";

    return (
        <Box sx={{ ...cardSx(t), p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Dot color={b.on ? t.green : t.gray} />
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{title}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                Un motorizado con una pieza vencida sin devolver, una venta no reportada cobrada en 30 días o dos pérdidas en la calle en 30 días no lleva pedidos
                nuevos: la agencia elige a otro. La primera pérdida no frena. Lo vencido frena hasta que vuelva o decidas; lo que la agencia te pasó («La tiene el
                cliente») deja de frenar si espera tu decisión más de 2 días.
                {b.scheduled && " Mientras tanto, las agencias ya lo ven como aviso al elegir el motorizado."}
            </Typography>
            {confirm ? (
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1.5 }}>
                    <Typography sx={{ fontSize: 13, flex: 1 }}>
                        {confirm === "on" ? "¿Encenderlo ya? Desde ahora, esos motorizados no pueden llevar pedidos nuevos." : "¿Apagarlo? Ningún motorizado se frena hasta que lo vuelvas a encender."}
                    </Typography>
                    <Button variant="outlined" onClick={() => setConfirm(null)} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                    <Button variant="contained" disableElevation onClick={save} disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                        {busy ? "Guardando…" : confirm === "on" ? "Sí, encender" : "Sí, apagar"}
                    </Button>
                </Stack>
            ) : (
                <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                    {!b.on && <Button variant="contained" disableElevation onClick={() => setConfirm("on")} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>{b.scheduled ? "Encender ya" : "Encender"}</Button>}
                    {(b.on || b.scheduled) && <Button variant="outlined" onClick={() => setConfirm("off")} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Apagar</Button>}
                </Stack>
            )}
        </Box>
    );
};

/** Revisión de la S7 (regresiones 5, trampa 1): «Pedir el motorizado», la lista con teléfono, con su «apagar». */
const ListCard = ({ data, onChanged }: { data: RidersOverview; onChanged: () => void }) => {
    const t = useTokens();
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    const on = data.list.on;
    const save = async () => {
        setBusy(true);
        const res = await ridersApi.listSwitch(!on);
        setBusy(false);
        if (!res.ok) {
            toast.error(res.message);
            return;
        }
        toast.success(res.message);
        setConfirm(false);
        onChanged();
    };

    return (
        <Box sx={{ ...cardSx(t), p: 2, mt: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Dot color={on ? t.green : t.gray} />
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{on ? "Pedir el motorizado de la lista: encendido" : "Pedir el motorizado de la lista: apagado"}</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                {on ? "En cada salida, la agencia elige un motorizado de «Mis motorizados», con su teléfono. Si un día eso traba a las agencias, apágalo: sacan el pedido solo con el nombre, como antes."
                    : "Las agencias sacan el pedido solo con el nombre del motorizado, sin teléfono. Así el freno no reconoce al mismo motorizado en otra agencia."}
            </Typography>
            {confirm ? (
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1.5 }}>
                    <Typography sx={{ fontSize: 13, flex: 1 }}>
                        {on ? "¿Apagarlo? Las agencias vuelven a sacar el pedido solo con el nombre." : "¿Encenderlo? Las agencias vuelven a elegir de su lista, con el teléfono."}
                    </Typography>
                    <Button variant="outlined" onClick={() => setConfirm(false)} disabled={busy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                    <Button variant="contained" disableElevation onClick={save} disabled={busy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                        {busy ? "Guardando…" : on ? "Sí, apagar" : "Sí, encender"}
                    </Button>
                </Stack>
            ) : (
                <Box sx={{ mt: 1.5 }}>
                    <Button variant={on ? "outlined" : "contained"} disableElevation onClick={() => setConfirm(true)}
                        sx={{ ...(on ? lineSx(t) : inkSx(t)), ...tapSx, textTransform: "none" }}>{on ? "Apagar" : "Encender"}</Button>
                </Box>
            )}
        </Box>
    );
};

/** Un motorizado frenado (o que se frenaría, o que pide permiso). */
const RiderCard = ({ r, on, onChanged }: { r: OwnerRider; on: boolean; onChanged: () => void }) => {
    const t = useTokens();
    const waiting = !!r.asked && !r.asked.answered;
    return (
        <Box sx={{ ...cardSx(t), p: 2, ...(waiting ? { borderLeft: `4px solid ${t.amber}` } : {}) }}>
            <Stack direction="row" spacing={1} alignItems="flex-start">
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{r.name}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{r.agency} · {r.phone}</Typography>
                </Box>
                {r.pass ? <Signal color={t.green}>Sale hoy con tu permiso</Signal>
                    : r.blocked ? <Signal color={t.red}>Frenado</Signal>
                        : r.short ? <Signal color={t.gray}>{on ? "Sin freno" : "Se frenaría"}</Signal> : null}
            </Stack>
            <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.25, fontSize: 13, "& li": { mt: 0.25 } }}>
                {r.reasons.map((x, i) => <li key={i}>{x.text}</li>)}
            </Box>
            {waiting && (
                <Typography sx={{ fontSize: 13, mt: 1 }}><Box component="b">{r.agency} pide permiso:</Box> «{r.asked?.reason}»</Typography>
            )}
            {r.pass && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>Lo dejaste salir hoy: «{r.pass.reason}».</Typography>}
            {r.blocked && !r.pass && (
                <WithReason label="Dejar salir hoy" field="¿Por qué lo dejas salir hoy?" done="Dejar salir hoy"
                    onSend={async (reason) => {
                        const res = await ridersApi.pass(r.id, reason);
                        if (!res.ok) {
                            toast.error(res.message);
                            return false;
                        }
                        toast.success(res.message);
                        onChanged();
                        return true;
                    }} />
            )}
        </Box>
    );
};

const agreementColor = (answer: string | null, t: Tokens) => (answer === "accept" || answer === "phone" ? t.green : answer === "talk" ? t.amber : t.gray);

export const RidersOwnerSection = () => {
    const t = useTokens();
    const [data, setData] = useState<RidersOverview | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        const res = await ridersApi.overview();
        if (res.ok && res.data) {
            setData(res.data);
            setError(null);
        } else {
            setError(res.message ?? "Sin respuesta");
        }
    }, []);
    useEffect(() => { void load(); }, [load]);

    if (error && !data) {
        return (
            <Section name="Motorizados">
                <Box role="alert" sx={{ ...cardSx(t), p: 2 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>No se pudo abrir lo de los motorizados</Typography>
                    <Button variant="contained" disableElevation onClick={load} sx={{ ...inkSx(t), ...tapSx, mt: 1.5, textTransform: "none" }}>Reintentar</Button>
                </Box>
            </Section>
        );
    }
    if (!data) {
        return <Section name="Motorizados"><Skeleton variant="rounded" height={96} aria-busy="true" aria-label="Cargando" /></Section>;
    }
    if (!data.ready) return null; // la migración todavía no corrió

    const asking = data.riders.filter((r) => r.asked && !r.asked.answered).length;
    const braked = data.riders.filter((r) => r.blocked).length;
    const accepted = data.agreements.filter((a) => a.answer === "accept" || a.answer === "phone").length;

    return (
        <>
            <Section name="Motorizados" dot={asking || braked ? t.red : undefined}
                hint={[asking ? plural(asking, "pide permiso", "piden permiso") : "", braked ? plural(braked, "frenado", "frenados") : ""].filter(Boolean).join(" · ") || undefined}>
                <BrakeCard data={data} onChanged={load} />
                <ListCard data={data} onChanged={load} />
                {data.riders.length === 0 ? (
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.25 }}>Ningún motorizado tiene piezas vencidas, ventas no reportadas ni pérdidas que lo frenen.</Typography>
                ) : (
                    <Stack spacing={1} sx={{ mt: 1.25 }}>
                        {data.riders.map((r) => <RiderCard key={r.id} r={r} on={data.brake.on} onChanged={load} />)}
                    </Stack>
                )}
            </Section>

            <Section name="Motorizados dudosos" dot={data.dubious.length ? t.amber : undefined} hint={data.dubious.length ? String(data.dubious.length) : undefined}>
                {data.list.quiet_until && (
                    <Typography sx={{ fontSize: 13, color: t.muted, mb: 1 }}>Hasta el {data.list.quiet_until} no te llega la campanita: las agencias están cargando sus motorizados.</Typography>
                )}
                {data.dubious.length === 0 ? (
                    <Typography sx={{ fontSize: 13, color: t.muted }}>Ningún motorizado dudoso por revisar.</Typography>
                ) : (
                    <Box sx={{ ...cardSx(t) }}>
                        {data.dubious.map((d, i) => (
                            <Box key={d.id} sx={{ px: 2, py: 1.5, borderTop: i ? `1px solid ${t.line}` : "none" }}>
                                <Stack direction="row" spacing={1} alignItems="center">
                                    <Typography sx={{ fontSize: 14, fontWeight: 600, flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{d.name} · {d.agency}</Typography>
                                    <Signal color={t.amber}>Dudoso</Signal>
                                </Stack>
                                <Typography sx={{ fontSize: 13, color: t.muted }}>{d.phone}{d.at ? ` · ${d.at}` : ""}</Typography>
                                <Typography sx={{ fontSize: 13, mt: 0.5 }}>{d.flag}</Typography>
                                <Box sx={{ fontSize: 13, mt: 0.75 }}>
                                    <TextAction onClick={async () => {
                                        const res = await ridersApi.reviewed(d.id);
                                        if (res.ok) {
                                            toast.success(res.message);
                                            void load();
                                        } else {
                                            toast.error(res.message);
                                        }
                                    }}>Ya lo revisé</TextAction>
                                </Box>
                            </Box>
                        ))}
                    </Box>
                )}
            </Section>

            <Section name="El acuerdo de las agencias" hint={`${accepted} de ${data.agreements.length} lo aceptaron`}>
                <Box sx={{ ...cardSx(t) }}>
                    {data.agreements.map((a, i) => (
                        <Box key={a.agency_id} sx={{ px: 2, py: 1.25, borderTop: i ? `1px solid ${t.line}` : "none" }}>
                            <Stack direction="row" spacing={1} alignItems="center">
                                <Typography sx={{ fontSize: 14, fontWeight: 600, flex: 1, minWidth: 0 }}>{a.agency}</Typography>
                                <Signal color={agreementColor(a.answer, t)}>{a.label}</Signal>
                            </Stack>
                            {a.at_text && (
                                <Typography sx={{ fontSize: 13, color: t.muted }}>
                                    {a.answer === "accept" ? `${a.name ?? "La agencia"}, el ${a.at_text}` : a.answer === "phone" ? `El ${a.at_text}: «${a.note ?? ""}»`
                                        : `El ${a.at_text}. Le vuelve a salir a las 24 horas.`}
                                </Typography>
                            )}
                            {a.answer !== "accept" && a.answer !== "phone" && (
                                <WithReason label="Aceptado por teléfono" field="¿Con quién hablaste y qué acordaron?" done="Guardar"
                                    onSend={async (note) => {
                                        const res = await ridersApi.agreementByPhone(a.agency_id, note);
                                        if (!res.ok) {
                                            toast.error(res.message);
                                            return false;
                                        }
                                        toast.success(res.message);
                                        void load();
                                        return true;
                                    }} />
                            )}
                        </Box>
                    ))}
                </Box>
            </Section>
        </>
    );
};
