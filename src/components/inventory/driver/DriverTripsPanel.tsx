// src/components/inventory/driver/DriverTripsPanel.tsx
// .298 (dueño, 23/12/2026; ficha del chofer): «Viajes con chofer», en «En camino». La pregunta: «¿Por dónde va el chofer y qué falta?».
// Aquí se arma el viaje con los traslados que ya pueden salir, se ve lo que dijo cada uno en cada parada, y si algo se tranca el dueño
// hace el paso por el chofer (con su motivo). Lo que falte se decide en «Piezas en la calle».
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Checkbox, Dialog, MenuItem, Skeleton, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { api, errorMessage, todayCaracas } from "../../finance/finance";
import { type Action, type Trip, type TripStop, badPieces, badThings, nameOf, pieces, screenOf } from "../../driver/trip";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";

type Item = { item: string; product: string; size: string | null; image: string | null };
type OwnerStop = TripStop & {
    warehouse: string; arrived_at: string | null; done_at: string | null; without_signature: boolean;
    pickup: (Item & { planned: number; taken: number | null; agency_said: number | null })[];
    drop: (Item & { quantity: number; handed: boolean; counted: number | null })[];
    answer: null | "yes" | "no" | "waiting" | "none";
};
type OwnerTrip = Omit<Trip, "stops"> & {
    stops: OwnerStop[]; driver_id: number; driver: string; planned_units: number; cancel_reason: string | null; finished_at: string | null; to_decide: number;
    on_behalf: { action: string; reason: string; by: string; when: string }[];
};
type Candidate = { id: number; from: string; to: string; units: number; items: string[]; why_not: string | null; routes: number[] };
type Data = {
    open: OwnerTrip[]; past: OwnerTrip[]; candidates: Candidate[]; routes: { id: number; name: string }[]; drivers: { id: number; name: string }[];
    min_pieces: number; call: { name: string; phone: string };
};

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const ANSWER: Record<string, string> = { yes: "La agencia dice que es así", no: "La agencia dice que le dio otra cantidad", waiting: "La agencia todavía no contesta", none: "La agencia no contestó" };
const STATUS: Record<string, string> = { planned: "Armado", active: "En la calle", done: "Terminado", cancelled: "Cancelado" };

export const DriverTripsPanel = ({ onChanged }: { onChanged: () => void }) => {
    const t = useTokens();
    const [params, setParams] = useSearchParams();
    const [data, setData] = useState<Data | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [building, setBuilding] = useState(false);
    const [calling, setCalling] = useState(false);
    const [helping, setHelping] = useState<OwnerTrip | null>(null);
    const [cancelling, setCancelling] = useState<OwnerTrip | null>(null);
    const [showPast, setShowPast] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    const load = useCallback(async () => {
        try { setData((await api<{ data: Data }>("/driver-trips")).data); setError(null); } catch (e) { setError(errorMessage(e)); }
    }, []);
    useEffect(() => {
        void load();
        const timer = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 30_000);
        return () => clearInterval(timer);
    }, [load]);
    // «Armar el viaje», desde el plan aprobado
    const asked = params.get("armar") === "1";
    useEffect(() => {
        if (!asked || !data) return;
        box.current?.scrollIntoView({ block: "start" });
        if (data.drivers.length) setBuilding(true);
        setParams((p) => { p.delete("armar"); return p; }, { replace: true });
    }, [asked, data, setParams]);

    const done = () => { void load(); onChanged(); };
    const ready = data?.candidates.filter((c) => !c.why_not && c.routes.length > 0) ?? [];
    const missing = !data ? null : !data.drivers.length ? "driver" : null;

    return (
        <Box ref={box} component="section" aria-label="Viajes con chofer" sx={{ ...cardSx(t), ...geist, color: t.ink, p: 2 }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1.5} alignItems={{ sm: "flex-start" }}>
                <Box sx={{ maxWidth: 640 }}>
                    <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>Viajes con chofer</Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.25 }}>
                        El chofer firma en su teléfono lo que recoge, y la agencia que recibe firma lo que cuenta. Si falta algo, sabes quién lo llevaba.
                    </Typography>
                </Box>
                {data && !missing && (
                    <Button variant="contained" disableElevation disabled={ready.length === 0} onClick={() => setBuilding(true)} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, flex: "none" }}>Armar el viaje</Button>
                )}
            </Stack>

            {error && !data && <Alert severity="error" sx={{ mt: 1.5 }} action={<Button color="inherit" onClick={load}>Reintentar</Button>}>No se pudo cargar. {error}</Alert>}
            {!data && !error && <Skeleton variant="rounded" height={64} sx={{ mt: 1.5 }} />}

            {missing === "driver" && (
                <Typography sx={{ fontSize: 14, mt: 1.5 }}>Todavía no hay un chofer. Créale su cuenta en <Link to="/users" style={{ color: "inherit", fontWeight: 600 }}>Usuarios</Link>, con el rol «Chofer».</Typography>
            )}
            {data && missing !== "driver" && (
                <Typography sx={{ fontSize: 14, mt: 1.5, display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                    {data.call.phone ? <span>El botón «Llamar» del chofer llama a <b>{data.call.name}</b> ({data.call.phone}).</span> : <span>Si el chofer necesita ayuda, su manual le dice que te llame. Tu número lo tiene él.</span>}
                    <TextAction onClick={() => setCalling(true)} sx={{ fontSize: 14 }}>{data.call.phone ? "Cambiar" : "Ponerle un botón «Llamar»"}</TextAction>
                </Typography>
            )}
            {data && !missing && data.open.length === 0 && (
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>
                    {ready.length > 0 ? `No hay ningún viaje armado. Hay ${ready.length} ${ready.length === 1 ? "traslado listo" : "traslados listos"} para salir.` : "No hay ningún viaje armado ni traslados listos para salir. Salen del plan de «Reabastecimiento»."}
                </Typography>
            )}

            {data?.open.map((trip) => <TripCard key={trip.id} trip={trip} onHelp={() => setHelping(trip)} onCancel={() => setCancelling(trip)} />)}
            {(data?.past.length ?? 0) > 0 && (
                <Box sx={{ mt: 1.5 }}>
                    <TextAction onClick={() => setShowPast((x) => !x)} aria-expanded={showPast} sx={{ fontSize: 14 }}>{showPast ? "Ocultar los viajes de antes" : "Ver los viajes de antes"}</TextAction>
                    {showPast && data!.past.map((trip) => <TripCard key={trip.id} trip={trip} />)}
                </Box>
            )}

            {building && data && <BuildDialog data={data} onClose={() => setBuilding(false)} onDone={() => { setBuilding(false); done(); }} />}
            {calling && data && <CallDialog call={data.call} onClose={() => setCalling(false)} onDone={() => { setCalling(false); void load(); }} />}
            {helping && <HelpDialog trip={data?.open.find((x) => x.id === helping.id) ?? helping} onClose={() => setHelping(null)} onDone={() => { setHelping(null); done(); }} />}
            {cancelling && <CancelDialog trip={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); done(); }} />}
        </Box>
    );
};

/** Lo que va a esta parada y todavía no ha recogido. */
const toCome = (trip: OwnerTrip, x: OwnerStop) => trip.lines.reduce((n, l) => n + (l.drop === x.id && !l.left && !l.gone ? l.taken ?? l.planned : 0), 0);

/** Un viaje: por dónde va y qué dijo cada uno en cada parada. */
const TripCard = ({ trip, onHelp, onCancel }: { trip: OwnerTrip; onHelp?: () => void; onCancel?: () => void }) => {
    const t = useTokens();
    const s = screenOf(trip);
    const at = "stop" in s ? s.stop.id : null;
    return (
        <Box sx={{ border: `1px solid ${t.line}`, borderRadius: "10px", p: 1.5, mt: 1.5 }}>
            <Stack direction="row" justifyContent="space-between" gap={1} flexWrap="wrap">
                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>{trip.driver} · {dm(trip.date)} · {pieces(trip.planned_units)}</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted }}>{STATUS[trip.status]}{trip.finished_at ? ` · ${trip.finished_at}` : ""}{trip.cancel_reason ? ` · ${trip.cancel_reason}` : ""}</Typography>
            </Stack>
            {trip.status !== "cancelled" && trip.status !== "done" && <Typography sx={{ fontSize: 14, mt: 0.5 }}>Ahora: <b>{nowText(trip)}</b></Typography>}
            {trip.to_decide > 0 && (
                <Typography sx={{ fontSize: 14, mt: 0.5, display: "flex", alignItems: "center", gap: 1 }}><Dot color={t.red} /><span>{trip.to_decide === 1 ? "Falta 1 pieza" : `Faltan ${trip.to_decide} piezas`}: decídelo en <Link to="/piezas-en-la-calle" style={{ color: "inherit", fontWeight: 600 }}>Piezas en la calle</Link></span></Typography>
            )}
            <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }}>
                {trip.stops.filter((x) => x.pickup.length || x.drop.length || trip.lines.some((l) => l.drop === x.id && !l.gone) || trip.bad.some((b) => b.stop === x.id) || (x.bad_place && onBoard(trip).length > 0)).map((x) => (
                    <Box component="li" key={x.id} sx={{ borderTop: `1px solid ${t.line}`, py: 1, borderLeft: `3px solid ${x.id === at ? t.ink : "transparent"}`, pl: 1 }}>
                        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{x.warehouse}<Box component="span" sx={{ fontWeight: 400, color: t.muted }}>{x.done ? ` · listo ${x.done_at ?? ""}` : x.arrived ? ` · llegó ${x.arrived_at ?? ""}` : ""}</Box></Typography>
                        {toCome(trip, x) > 0 && <Line>Va a entregar {pieces(toCome(trip, x))}</Line>}
                        {x.drop.map((d) => (
                            <Line key={`d${d.item}`} bad={d.counted !== null && d.counted !== d.quantity}>
                                Entrega {nameOf(d)}: {d.quantity}{d.counted !== null ? ` · contaron ${d.counted}` : d.handed ? " · falta que cuenten" : ""}
                            </Line>
                        ))}
                        {x.pickup.map((p) => (
                            <Line key={`p${p.item}`} bad={p.agency_said !== null && p.agency_said !== p.taken} soft={p.taken !== null && p.taken < p.planned}>
                                Recoge {nameOf(p)}: {p.taken === null ? p.planned : p.taken === p.planned ? p.taken : `${p.taken} de ${p.planned}`}{p.agency_said !== null && p.agency_said !== p.taken ? ` · la agencia dice ${p.agency_said}` : ""}
                            </Line>
                        ))}
                        <BadLines trip={trip} stop={x} />
                        {x.answer && <Typography sx={{ fontSize: 12, color: t.muted }}>{ANSWER[x.answer]}</Typography>}
                        {x.without_signature && <Line bad>Siguió sin la firma de la agencia: pídesela hoy</Line>}
                    </Box>
                ))}
            </Box>
            {trip.on_behalf.map((b, i) => <Typography key={i} sx={{ fontSize: 12, color: t.muted }}>{b.by} hizo un paso por el chofer · {b.when}: {b.reason}</Typography>)}
            {onHelp && onCancel && (
                <Stack direction={{ xs: "column", sm: "row" }} gap={1} sx={{ mt: 1.25 }}>
                    <Button variant="outlined" onClick={onHelp} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Hacer un paso por el chofer</Button>
                    <Button onClick={onCancel} sx={{ ...tapSx, color: t.muted, textTransform: "none" }}>Cancelar el viaje</Button>
                </Stack>
            )}
        </Box>
    );
};

const Line = ({ children, bad, soft }: { children: ReactNode; bad?: boolean; soft?: boolean }) => {
    const t = useTokens();
    return <Typography component="div" sx={{ fontSize: 14, display: "flex", alignItems: "center", gap: 1 }}>{(bad || soft) && <Dot color={bad ? t.red : t.amber} size={8} />}<span>{children}</span></Typography>;
};

/** Las que ya metió en su bolsa (también las que ya dejó). */
const onBoard = (trip: OwnerTrip) => trip.bad.filter((b) => ["carried", "delivered"].includes(b.state) || (b.state === "closed" && b.said === "bad" && b.handled));

/** Las piezas malas de una parada: cuántas revisa y qué dijo de cada una; al final, dónde las deja. */
const BadLines = ({ trip, stop }: { trip: OwnerTrip; stop: OwnerStop }) => {
    if (stop.bad_place) return <Line>{stop.address ? (stop.done ? "Dejó" : "Va a dejar") : stop.done ? "Guardó con él" : "Se queda con"} {badThings(onBoard(trip).filter((b) => !b.bag).length, onBoard(trip).filter((b) => b.bag).length)}</Line>;
    const here = trip.bad.filter((b) => b.stop === stop.id);
    const bags = here.filter((b) => b.bag);
    const all = here.filter((b) => !b.bag);
    const extra = bags.map((b) => <Line key={b.id} bad={b.said === "missing"}>{b.said === "missing" ? "No le dieron la bolsa aparte" : b.said ? "Recogió la bolsa aparte" : "Recoge una bolsa aparte"}: {b.product}</Line>);
    if (all.length === 0) return <>{extra}</>;
    const n = (said: string) => all.filter((b) => b.said === said).length;
    const words = [n("bad") > 0 && `${n("bad")} ${n("bad") === 1 ? "mala" : "malas"}`, n("good") > 0 && `${n("good")} ${n("good") === 1 ? "buena" : "buenas"}`, n("missing") > 0 && `${n("missing")} no se la dieron`].filter(Boolean).join(" · ");
    const asking = all.filter((b) => b.state === "asking").length;
    return (
        <>
            <Line soft={asking > 0} bad={all.some((b) => b.state === "owner")}>Revisa {badPieces(all.length)}{words ? `: ${words}` : ""}{asking > 0 ? ` · falta que la agencia conteste ${asking}` : ""}</Line>
            {extra}
        </>
    );
};

/** Lo que el chofer tiene en la pantalla, en una línea. */
const nowText = (trip: OwnerTrip): string => {
    const s = screenOf(trip);
    const place = "stop" in s ? s.stop.place : "";
    switch (s.kind) {
        case "go": return s.stop.bad_place ? (s.stop.address ? "va a dejar las piezas malas" : "guarda las piezas malas con él") : `va hacia ${place}`;
        case "count": return `cuenta ${nameOf(s.item)} en ${place}`;
        case "leave": return s.total ? `le falta firmar lo que se lleva de ${place}` : `de ${place} no lleva nada`;
        case "hand": return `baja ${nameOf(s.item)} en ${place}`;
        case "wait": return `espera que ${place} cuente y firme`;
        case "recount": return `cuentan otra vez en ${place}`;
        case "ok": return `terminó de entregar en ${place}`;
        case "bad_ask": return `pide ${badPieces(s.total)} en ${place}`;
        case "bad_check": case "bad_bag": case "bad_back": return `revisa la pieza mala ${s.index} de ${s.total} en ${place}`;
        case "bad_talk": return s.waiting ? `habla con ${place}: falta que contesten` : `terminó de hablar con ${place}`;
        case "bad_no": return `${place} dice que ${nameOf(s.piece)} está mala, y él que está buena`;
        case "bad_extra": return `pide la bolsa aparte en ${place}`;
        case "bad_drop": return `${s.stop.address ? "deja" : "guarda con él"} ${badThings(s.total - s.bags, s.bags)}`;
        default: return "terminó";
    }
};

const Frame = ({ title, children, onClose, actions, wide }: { title: string; children: ReactNode; onClose: () => void; actions: ReactNode; wide?: boolean }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    return (
        <Dialog open onClose={onClose} fullScreen={phone} fullWidth maxWidth={wide ? "sm" : "xs"} aria-labelledby="driver-dialog" PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", gap: 2, height: phone ? "100%" : "auto", minHeight: 0 }}>
                <Typography id="driver-dialog" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>{title}</Typography>
                <Box sx={{ flex: phone ? 1 : "none", overflowY: "auto", display: "flex", flexDirection: "column", gap: 2, pt: 0.75, maxHeight: { sm: "60vh" } }}>{children}</Box>
                <Stack direction={{ xs: "column-reverse", sm: "row" }} gap={1} justifyContent="flex-end">{actions}</Stack>
            </Box>
        </Dialog>
    );
};

const useSave = (onDone: () => void) => {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const save = async (url: string, method: "POST" | "PUT", body: unknown) => {
        setSaving(true);
        setError(null);
        try { toast.success((await api<{ message: string }>(url, method, JSON.stringify(body))).message); onDone(); } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
    };
    return { saving, error, save };
};

const Buttons = ({ onClose, onOk, ok, disabled, saving }: { onClose: () => void; onOk: () => void; ok: string; disabled?: boolean; saving: boolean }) => {
    const t = useTokens();
    return (
        <>
            <Button onClick={onClose} disabled={saving} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
            <Button onClick={onOk} disabled={saving || disabled} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>{saving ? "Guardando…" : ok}</Button>
        </>
    );
};
const Problem = ({ text }: { text: string | null }) => (text ? <Alert severity="error">{text}</Alert> : null);

/** Armar el viaje: quién, qué día, qué ruta y qué traslados. */
const BuildDialog = ({ data, onClose, onDone }: { data: Data; onClose: () => void; onDone: () => void }) => {
    const t = useTokens();
    const { saving, error, save } = useSave(onDone);
    const [driver, setDriver] = useState(String(data.drivers[0]?.id ?? ""));
    const [date, setDate] = useState(todayCaracas());
    const [route, setRoute] = useState(String(data.routes[0]?.id ?? ""));
    const [off, setOff] = useState<Set<number>>(new Set());
    const fits = useMemo(() => data.candidates.filter((c) => !c.why_not && c.routes.includes(Number(route))), [data.candidates, route]);
    const others = data.candidates.filter((c) => !fits.includes(c));
    const chosen = fits.filter((c) => !off.has(c.id));
    const units = chosen.reduce((n, c) => n + c.units, 0);
    return (
        <Frame title="Armar el viaje" wide onClose={onClose}
            actions={<Buttons onClose={onClose} saving={saving} disabled={!driver || !route || !date || chosen.length === 0} ok={`Armar con ${pieces(units)}`}
                onOk={() => void save("/driver-trips", "POST", { driver_id: Number(driver), trip_date: date, route_id: Number(route), transfers: chosen.map((c) => c.id) })} />}>
            <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
                <TextField select label="Chofer" size="small" value={driver} onChange={(e) => setDriver(e.target.value)} fullWidth>{data.drivers.map((d) => <MenuItem key={d.id} value={String(d.id)}>{d.name}</MenuItem>)}</TextField>
                <TextField type="date" label="Día" size="small" value={date} onChange={(e) => setDate(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} inputProps={{ min: todayCaracas() }} />
            </Stack>
            {data.routes.length === 0 ? <Alert severity="warning">No hay ninguna ruta activa. Créala en «Reabastecimiento» › «Configuración».</Alert> : (
                <TextField select label="Ruta" size="small" value={route} onChange={(e) => setRoute(e.target.value)} fullWidth>{data.routes.map((r) => <MenuItem key={r.id} value={String(r.id)}>{r.name}</MenuItem>)}</TextField>
            )}
            <Box>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Lo que lleva</Typography>
                {fits.length === 0 && <Typography sx={{ fontSize: 14, color: t.muted }}>No hay traslados listos para esta ruta.</Typography>}
                {fits.map((c) => (
                    <Box component="label" key={c.id} sx={{ display: "flex", alignItems: "flex-start", gap: 1, py: 0.75, borderBottom: `1px solid ${t.line}`, cursor: "pointer" }}>
                        <Checkbox checked={!off.has(c.id)} onChange={() => setOff((o) => { const n = new Set(o); if (!n.delete(c.id)) n.add(c.id); return n; })} sx={{ color: t.faint, "&.Mui-checked": { color: t.ink } }} />
                        <Box sx={{ pt: 1 }}>
                            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{c.from} → {c.to} · {c.units}</Typography>
                            <Typography sx={{ fontSize: 13, color: t.muted }}>{c.items.join(" · ")}</Typography>
                        </Box>
                    </Box>
                ))}
            </Box>
            {units > 0 && units < data.min_pieces && <Line soft>Van {pieces(units)}: con menos de {data.min_pieces}, el viaje cuesta más de lo que ahorra. Puedes armarlo igual.</Line>}
            {others.length > 0 && (
                <Box>
                    <Typography sx={{ fontSize: 13, fontWeight: 600, color: t.muted }}>No pueden ir en este viaje</Typography>
                    {others.map((c) => <Typography key={c.id} sx={{ fontSize: 13, color: t.muted }}>{c.from} → {c.to} · {c.units}: {c.why_not ?? "esta ruta no pasa por los dos."}</Typography>)}
                </Box>
            )}
            <Problem text={error} />
        </Frame>
    );
};

const CallDialog = ({ call, onClose, onDone }: { call: { name: string; phone: string }; onClose: () => void; onDone: () => void }) => {
    const { saving, error, save } = useSave(onDone);
    const [name, setName] = useState(call.name);
    const [phone, setPhone] = useState(call.phone);
    return (
        <Frame title="¿A quién llama el chofer?" onClose={onClose} actions={<Buttons onClose={onClose} saving={saving} ok="Guardar" disabled={!name.trim() || !phone.trim()} onOk={() => void save("/driver-trips/call", "PUT", { name: name.trim(), phone: phone.trim() })} />}>
            <Typography sx={{ fontSize: 14 }}>Es el botón «Llamar», siempre abajo en su pantalla. Si algo sale mal, el manual le dice que llame.</Typography>
            <TextField label="Nombre" size="small" value={name} onChange={(e) => setName(e.target.value)} inputProps={{ maxLength: 60 }} />
            <TextField label="Teléfono" size="small" value={phone} onChange={(e) => setPhone(e.target.value)} inputProps={{ inputMode: "tel", maxLength: 22 }} />
            <Problem text={error} />
        </Frame>
    );
};

/** El dueño hace el paso que el chofer tiene en su pantalla. */
const HelpDialog = ({ trip, onClose, onDone }: { trip: OwnerTrip; onClose: () => void; onDone: () => void }) => {
    const { saving, error, save } = useSave(onDone);
    const [why, setWhy] = useState("");
    const [undo, setUndo] = useState(false);
    const [said, setSaid] = useState<"bad" | "good" | "missing">("bad");
    const s = screenOf(trip);
    const max = s.kind === "count" ? s.expect : s.kind === "bad_drop" ? s.total : null;
    const [count, setCount] = useState(max === null ? "" : String(max));
    const stop = "stop" in s ? s.stop.id : undefined;
    const step: { ask: string; action: Action } | null = undo ? { ask: "Deshacer el último paso", action: { action: "undo" } }
        : s.kind === "go" ? { ask: s.stop.bad_place ? (s.stop.address ? "Ya llegó a dejar las piezas malas" : "Va a guardar las piezas malas con él") : `Ya llegó a ${s.stop.place}`, action: { action: "arrive" } }
        : s.kind === "count" ? { ask: `Le dieron esta cantidad de ${nameOf(s.item)} (hasta ${s.expect})`, action: { action: "take", item: s.item.item, quantity: Number(count) } }
        : s.kind === "leave" ? { ask: s.total ? `Se lleva ${pieces(s.total)} de ${s.stop.place}` : `De ${s.stop.place} no lleva nada`, action: { action: "leave" } }
        : s.kind === "hand" ? { ask: `Ya bajó ${s.quantity} ${nameOf(s.item)} en ${s.stop.place}`, action: { action: "hand", item: s.item.item } }
        : s.kind === "recount" ? { ask: "Ya contaron juntos otra vez", action: { action: "recounted" } }
        : s.kind === "wait" ? { ask: `Que siga sin esperar la firma de ${s.stop.place}`, action: { action: "next", claimed: true } }
        : s.kind === "bad_ask" ? { ask: `${s.stop.place} ya le dio ${badPieces(s.total)} para revisar`, action: { action: "bad_ask" } }
        : s.kind === "bad_check" ? { ask: `¿Cómo está ${nameOf(s.piece)}?`, action: { action: "bad_say", piece: s.piece.id, said } }
        : s.kind === "bad_bag" ? { ask: `Se lleva ${nameOf(s.piece)}, que está mala`, action: { action: "bad_done", piece: s.piece.id } }
        : s.kind === "bad_back" ? { ask: `Devolvió ${nameOf(s.piece)} a ${s.stop.place}: está buena`, action: { action: "bad_done", piece: s.piece.id } }
        : s.kind === "bad_talk" ? { ask: s.waiting ? `Que siga sin esperar lo que diga ${s.stop.place}` : "Que siga a lo próximo", action: { action: "bad_leave" } }
        : s.kind === "bad_no" ? { ask: `${s.stop.place} dice que ${nameOf(s.piece)} está mala. ¿Qué dice el chofer?`, action: { action: said === "good" ? "bad_keep" : "bad_agree", piece: s.piece.id } }
        : s.kind === "bad_extra" ? { ask: `La bolsa aparte: ${s.piece.product}`, action: said === "missing" ? { action: "bad_say", piece: s.piece.id, said } : { action: "bad_done", piece: s.piece.id } }
        : s.kind === "bad_drop" ? { ask: `Dejó las piezas malas (hasta ${s.total})`, action: { action: "bad_drop", quantity: Number(count) } }
        : s.kind === "ok" ? { ask: "Que siga a lo próximo", action: { action: "next" } } : null;
    const badCount = max !== null && !undo && (count === "" || Number(count) > max);
    return (
        <Frame title="Hacer un paso por el chofer" onClose={onClose}
            actions={<Buttons onClose={onClose} saving={saving} ok="Hacerlo" disabled={!step || badCount || why.trim().length < 3} onOk={() => step && void save(`/driver-trips/${trip.id}/act`, "POST", { stop_id: stop, ...step.action, reason: why.trim() })} />}>
            <Typography sx={{ fontSize: 14 }}>Lo normal es que lo toque {trip.driver} en su teléfono. Si no puede, lo haces tú y queda anotado.</Typography>
            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{step?.ask ?? "El viaje ya terminó."}</Typography>
            {s.kind === "bad_check" && !undo && (
                <TextField select label="Lo que dice el chofer" size="small" value={said} onChange={(e) => setSaid(e.target.value as typeof said)}>
                    <MenuItem value="bad">Está mala: se la lleva</MenuItem>
                    <MenuItem value="good">Está buena: la devuelve</MenuItem>
                    <MenuItem value="missing">No se la dieron</MenuItem>
                </TextField>
            )}
            {s.kind === "bad_no" && !undo && (
                <TextField select label="Lo que dice el chofer" size="small" value={said === "missing" ? "bad" : said} onChange={(e) => setSaid(e.target.value as typeof said)}>
                    <MenuItem value="bad">Tienen razón: se la lleva</MenuItem>
                    <MenuItem value="good">Sigue estando buena: la decides tú</MenuItem>
                </TextField>
            )}
            {s.kind === "bad_extra" && !undo && (
                <TextField select label="Lo que dice el chofer" size="small" value={said === "good" ? "bad" : said} onChange={(e) => setSaid(e.target.value as typeof said)}>
                    <MenuItem value="bad">Ya la tiene</MenuItem>
                    <MenuItem value="missing">No se la dieron</MenuItem>
                </TextField>
            )}
            {s.kind === "bad_talk" && s.waiting && !undo && <Typography sx={{ fontSize: 14 }}>La agencia puede contestar después. Si no contesta, la revisa el próximo chofer.</Typography>}
            {max !== null && !undo && <TextField label={s.kind === "count" ? "Cuántas le dieron" : "Cuántas dejó"} size="small" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, "").slice(0, 4))} error={badCount} inputProps={{ inputMode: "numeric" }} sx={{ maxWidth: 200 }} />}
            {s.kind === "wait" && !undo && <Typography sx={{ fontSize: 14 }}>Las piezas siguen por contar en esa agencia: tiene que firmarlas después en «Por recibir».</Typography>}
            <TextField label="¿Por qué lo haces tú?" size="small" value={why} onChange={(e) => setWhy(e.target.value)} inputProps={{ maxLength: 500 }} />
            {(trip.can_undo || undo) && <TextAction onClick={() => setUndo((u) => !u)} sx={{ fontSize: 14, alignSelf: "flex-start" }}>{undo ? "Mejor hacer el paso que sigue" : "Deshacer el último paso"}</TextAction>}
            <Problem text={error} />
        </Frame>
    );
};

const CancelDialog = ({ trip, onClose, onDone }: { trip: OwnerTrip; onClose: () => void; onDone: () => void }) => {
    const { saving, error, save } = useSave(onDone);
    const [why, setWhy] = useState("");
    return (
        <Frame title="Cancelar el viaje" onClose={onClose} actions={<Buttons onClose={onClose} saving={saving} ok="Sí, cancelarlo" disabled={why.trim().length < 3} onOk={() => void save(`/driver-trips/${trip.id}/cancel`, "POST", { reason: why.trim() })} />}>
            <Typography sx={{ fontSize: 14 }}>Lo que no ha salido queda libre para otro viaje. Lo que {trip.driver} ya lleva sigue a su nombre, y lo terminas abajo, en «Traslados en tránsito».{onBoard(trip).length > 0 ? " Las piezas malas, en «Piezas en la calle»." : ""}</Typography>
            <TextField label="¿Por qué?" size="small" value={why} onChange={(e) => setWhy(e.target.value)} inputProps={{ maxLength: 500 }} />
            <Problem text={error} />
        </Frame>
    );
};
