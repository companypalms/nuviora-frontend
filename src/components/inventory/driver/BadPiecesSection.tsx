// src/components/inventory/driver/BadPiecesSection.tsx
// La mercancía mala (dueño, 24/12/2026: «se van a quedar en otro lado que yo voy a estipular… si están malas, pues simplemente las vamos
// a botar probablemente»), en «Piezas en la calle». La pregunta: «¿Qué piezas malas hay, quién las tiene y qué hago con las que llegaron?».
// El dueño escribe a dónde se llevan; mientras no lo haga, el chofer no lleva ninguna. El sistema no bota nada solo.
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, Dialog, MenuItem, Skeleton, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { api, errorMessage } from "../../finance/finance";
import { request } from "../../../common/request";
import { type BadPiece, badThings, nameOf } from "../../driver/trip";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { Dot, Section, TextAction } from "../../ui/designParts";

type Piece = BadPiece & { agency: string; driver: string };
type Arrived = { trip_id: number; stop_id: number | null; driver: string; when: string; said: number | null; photo: boolean; brought: number; pieces: Piece[] };
type Data = {
    ready: boolean; on: boolean; place: { address: string; maps_url: string };
    waiting: { agency: string; pieces: Piece[] }[];
    carried: { trip_id: number; driver: string; cancelled: boolean; pieces: Piece[] }[];
    arrived: Arrived[]; warehouses: { id: number; name: string }[];
};

const Frame = ({ title, children, onClose, actions, wide }: { title: string; children: ReactNode; onClose?: () => void; actions: ReactNode; wide?: boolean }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    return (
        <Dialog open onClose={onClose} fullScreen={phone} fullWidth maxWidth={wide ? "sm" : "xs"} aria-label={title} PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", gap: 2, height: phone ? "100%" : "auto", minHeight: 0 }}>
                <Typography component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>{title}</Typography>
                <Box sx={{ flex: phone ? 1 : "none", overflowY: "auto", display: "flex", flexDirection: "column", gap: 2, pt: 0.75, maxHeight: { sm: "65vh" } }}>{children}</Box>
                <Stack direction={{ xs: "column-reverse", sm: "row" }} gap={1} justifyContent="flex-end">{actions}</Stack>
            </Box>
        </Dialog>
    );
};

/** Una foto privada: se pide con la sesión y se abre en su ventana. */
export const PhotoLink = ({ path, label, title }: { path: string; label: string; title: string }) => {
    const t = useTokens();
    const [url, setUrl] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
    const show = async () => {
        setOpen(true);
        if (url) return;
        const { status, response } = await request(path, "GET");
        if (status !== 200) {
            setOpen(false);
            toast.error("No se pudo abrir la foto. Inténtalo otra vez.");
            return;
        }
        setUrl(URL.createObjectURL(await response.blob()));
    };
    return (
        <>
            <TextAction onClick={show} sx={{ fontSize: 13, alignSelf: "center" }}>{label}</TextAction>
            {open && (
                <Frame wide title={title} onClose={() => setOpen(false)} actions={<Button onClick={() => setOpen(false)} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>Cerrar</Button>}>
                    {url ? <Box component="img" src={url} alt={title} sx={{ maxWidth: "100%", maxHeight: "60vh", objectFit: "contain", borderRadius: "10px" }} /> : <Skeleton variant="rounded" height={240} />}
                </Frame>
            )}
        </>
    );
};

const Photos = ({ piece: p }: { piece: Piece }) => (
    <>
        {p.agency_photo && <PhotoLink path={`/bad-pieces/${p.id}/photo/agency`} label="Foto de la agencia" title={`La foto de la agencia: ${nameOf(p)}`} />}
        {p.driver_photo && <PhotoLink path={`/bad-pieces/${p.id}/photo/driver`} label="Foto del chofer" title={`La foto del chofer: ${nameOf(p)}`} />}
    </>
);

/** Quién dijo qué de una que está en la agencia. */
const whereIs = (p: Piece) => {
    if (p.bag) return p.state === "asking" ? "Bolsa aparte · no se la dieron al chofer: la pide en el próximo viaje" : "Bolsa aparte · no está en el inventario";
    if (p.state === "asking") return p.said === "missing" ? "El chofer dice que no se la dieron · falta que la agencia conteste" : `El chofer dice que está buena${p.why ? ` («${p.why}»)` : ""} · falta que la agencia conteste`;
    return p.agency_said === "good" ? "La agencia dice que está buena, pero el cliente la cambió" : p.agency_said === "bad" ? "La agencia dice que está mala" : "Ya estaba en revisión";
};

const Thumb = ({ piece: p }: { piece: Piece }) => {
    const t = useTokens();
    return <Box sx={{ width: 40, height: 40, borderRadius: "8px", bgcolor: t.soft, flex: "none", overflow: "hidden" }}>{p.image && <Box component="img" src={p.image} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />}</Box>;
};

const sameKind = (list: Piece[]) => {
    const out: { label: string; n: number }[] = [];
    list.forEach((p) => { const row = out.find((x) => x.label === nameOf(p)); if (row) row.n += 1; else out.push({ label: nameOf(p), n: 1 }); });
    return out.map((x) => (x.n > 1 ? `${x.label} (${x.n})` : x.label)).join(", ");
};

export const BadPiecesSection = ({ onChanged }: { onChanged: () => void }) => {
    const t = useTokens();
    const [data, setData] = useState<Data | null>(null);
    const [failed, setFailed] = useState<string | null>(null);
    const [place, setPlace] = useState(false);
    const [bag, setBag] = useState(false);
    const [showWaiting, setShowWaiting] = useState(false);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try { setData((await api<{ data: Data }>("/bad-pieces")).data); setFailed(null); } catch (e) { setFailed(errorMessage(e)); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    /** true: se guardó */
    const save = async (url: string, body: unknown = {}, method: "POST" | "PUT" = "POST") => {
        setBusy(true);
        try {
            const res = await api<{ message: string; data: Data }>(url, method, JSON.stringify(body));
            setData(res.data);
            toast.success(res.message);
            onChanged();
            return true;
        } catch (e) { toast.error(errorMessage(e)); return false; } finally { setBusy(false); }
    };

    if (failed && !data) {
        return <Section name="Piezas malas"><Typography sx={{ fontSize: 13, color: t.muted }}>No se pudo cargar. {failed} <TextAction onClick={load}>Reintentar</TextAction></Typography></Section>;
    }
    if (!data) return <Section name="Piezas malas"><Skeleton variant="rounded" height={64} /></Section>;
    if (!data.ready) return null;
    const waiting = data.waiting.reduce((n, a) => n + a.pieces.length, 0);
    const arrived = data.arrived.reduce((n, a) => n + a.pieces.length, 0);

    return (
        <Section dot={arrived ? t.amber : undefined} name="Piezas malas" hint={arrived ? (data.place.address ? `${plural(arrived, "llegó", "llegaron")}: bótalas cuando quieras` : `${arrived} con el chofer`) : undefined}>
            {data.arrived.map((a) => <ArrivedCard key={a.trip_id} trip={a} kept={!data.place.address} warehouses={data.warehouses} busy={busy} save={save} />)}

            <Box sx={{ ...cardSx(t), p: 2 }}>
                {data.on && !data.place.address ? (
                    <Typography sx={{ fontSize: 14 }}>
                        El chofer se las lleva y las guarda con él hasta que digas dónde se dejan. <TextAction onClick={() => setPlace(true)} sx={{ fontSize: 14 }}>Escribir la dirección</TextAction>
                        {" · "}<TextAction onClick={() => setBag(true)} sx={{ fontSize: 14 }}>Que recoja algo que no está en el inventario</TextAction>
                    </Typography>
                ) : data.on ? (
                    <Typography sx={{ fontSize: 14 }}>
                        El chofer las deja en <b>{data.place.address}</b>. <TextAction onClick={() => setPlace(true)} sx={{ fontSize: 14 }}>Cambiar</TextAction>
                        {" · "}<TextAction onClick={() => setBag(true)} sx={{ fontSize: 14 }}>Que recoja algo que no está en el inventario</TextAction>
                    </Typography>
                ) : (
                    <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} alignItems={{ sm: "center" }}>
                        <Box sx={{ flex: 1 }}>
                            <Stack direction="row" alignItems="center" gap={1}><Dot color={t.amber} /><Typography sx={{ fontSize: 14, fontWeight: 600 }}>Todavía no hay un chofer</Typography></Stack>
                            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.25 }}>Mientras no haya uno, las piezas malas te salen a ti en «Te toca decidir».</Typography>
                        </Box>
                        <Button variant="contained" disableElevation onClick={() => setPlace(true)} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, flex: "none" }}>Escribir la dirección</Button>
                    </Stack>
                )}
                {data.carried.map((c) => (
                    <Box key={c.trip_id} sx={{ borderTop: `1px solid ${t.line}`, mt: 1.5, pt: 1.5 }}>
                        <Typography sx={{ fontSize: 14 }}>{c.driver} lleva {badThings(c.pieces.filter((p) => !p.bag).length, c.pieces.filter((p) => p.bag).length)}: {sameKind(c.pieces)}</Typography>
                        {c.cancelled && (
                            <Stack direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }} sx={{ mt: 0.75 }}>
                                <Typography sx={{ fontSize: 13, color: t.muted, flex: 1 }}>Ese viaje se canceló. Cuando te conste que las dejó, márcalo aquí.</Typography>
                                <Button variant="outlined" disabled={busy} onClick={() => void save(`/bad-pieces/trips/${c.trip_id}/received`)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Ya las dejó</Button>
                            </Stack>
                        )}
                    </Box>
                ))}
                {waiting > 0 && data.on && (
                    <Box sx={{ borderTop: `1px solid ${t.line}`, mt: 1.5, pt: 1.5 }}>
                        <Typography sx={{ fontSize: 14 }}>
                            {data.waiting.map((a) => `${a.agency}: ${a.pieces.length}`).join(" · ")}. Las revisa el chofer en su próximo viaje.{" "}
                            <TextAction onClick={() => setShowWaiting((x) => !x)} aria-expanded={showWaiting} sx={{ fontSize: 14 }}>{showWaiting ? "Ocultar" : "Ver cuáles"}</TextAction>
                        </Typography>
                        {showWaiting && data.waiting.map((a) => (
                            <Box key={a.agency} sx={{ mt: 1.5 }}>
                                <Typography component="h3" sx={{ fontSize: 13, fontWeight: 600, color: t.muted }}>{a.agency}</Typography>
                                {a.pieces.map((p) => (
                                    <Stack key={p.id} direction="row" gap={1.25} alignItems="center" sx={{ py: 1, borderBottom: `1px solid ${t.line}` }}>
                                        <Thumb piece={p} />
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{nameOf(p)}</Typography>
                                            <Typography sx={{ fontSize: 12, color: t.muted }}>{whereIs(p)}</Typography>
                                            <Stack direction="row" gap={1.5} flexWrap="wrap">
                                                <Photos piece={p} />
                                                {p.bag
                                                    ? <TextAction disabled={busy} onClick={() => void save(`/bad-pieces/${p.id}/remove-bag`)} sx={{ fontSize: 13 }}>Ya no la recoge</TextAction>
                                                    : <TextAction disabled={busy} onClick={() => void save(`/bad-pieces/${p.id}/take-over`)} sx={{ fontSize: 13 }}>La decido yo</TextAction>}
                                            </Stack>
                                        </Box>
                                    </Stack>
                                ))}
                            </Box>
                        ))}
                    </Box>
                )}
                {waiting === 0 && data.carried.length === 0 && arrived === 0 && data.on && (
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>Hoy no hay ninguna pieza mala.</Typography>
                )}
            </Box>
            {bag && <BagDialog warehouses={data.warehouses} busy={busy} onClose={() => setBag(false)} onSave={async (body) => { if (await save("/bad-pieces/bags", body)) { setBag(false); setShowWaiting(true); } }} />}
            {place && <PlaceDialog place={data.place} busy={busy} onClose={() => setPlace(false)} onSave={async (body) => { if (await save("/bad-pieces/place", body, "PUT")) setPlace(false); }} />}
        </Section>
    );
};

/** Cosas viejas que no se venden (dueño, 24/12/2026: «se lo den al chofer en el próximo viaje»). No tocan el inventario. */
const BagDialog = ({ warehouses, busy, onClose, onSave }: { warehouses: Data["warehouses"]; busy: boolean; onClose: () => void; onSave: (body: { warehouse_id: number; note: string }) => Promise<void> }) => {
    const t = useTokens();
    const [from, setFrom] = useState("");
    const [note, setNote] = useState("");
    return (
        <Frame title="Que el chofer recoja algo más" onClose={busy ? undefined : onClose} actions={
            <>
                <Button onClick={onClose} disabled={busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                <Button onClick={() => void onSave({ warehouse_id: Number(from), note: note.trim() })} disabled={busy || !from || note.trim().length < 3} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>{busy ? "Guardando…" : "Guardar"}</Button>
            </>}>
            <Typography sx={{ fontSize: 14 }}>Para lo que tiene la agencia y ya no se vende. El chofer lo pide en su próximo viaje y lo deja con las piezas malas. El inventario no cambia.</Typography>
            <TextField select label="¿En qué agencia está?" size="small" value={from} onChange={(e) => setFrom(e.target.value)}>
                {warehouses.map((w) => <MenuItem key={w.id} value={String(w.id)}>{w.name}</MenuItem>)}
            </TextField>
            <TextField label="¿Qué tiene que pedir?" size="small" multiline minRows={2} value={note} onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 300 }} placeholder="1 muñequera, 12 Mavala, 2 cicatrizantes" />
        </Frame>
    );
};

const PlaceDialog = ({ place, busy, onClose, onSave }: { place: Data["place"]; busy: boolean; onClose: () => void; onSave: (body: { address: string; maps_url: string | null }) => Promise<void> }) => {
    const t = useTokens();
    const [address, setAddress] = useState(place.address);
    const [maps, setMaps] = useState(place.maps_url);
    return (
        <Frame title="¿A dónde se llevan las piezas malas?" onClose={busy ? undefined : onClose} actions={
            <>
                <Button onClick={onClose} disabled={busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                <Button onClick={() => void onSave({ address: address.trim(), maps_url: maps.trim() || null })} disabled={busy || address.trim().length < 5} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>{busy ? "Guardando…" : "Guardar"}</Button>
            </>}>
            <Typography sx={{ fontSize: 14 }}>Es la última parada del chofer. Lo que se deja ahí no se vende ni cuenta como inventario de ninguna agencia.</Typography>
            <TextField label="Dirección completa" size="small" multiline minRows={2} value={address} onChange={(e) => setAddress(e.target.value)} inputProps={{ maxLength: 255 }} placeholder="Calle, número, un punto de referencia y la ciudad" />
            <TextField label="Enlace de Google Maps (opcional)" size="small" value={maps} onChange={(e) => setMaps(e.target.value)} inputProps={{ maxLength: 500, inputMode: "url" }} placeholder="https://maps.app.goo.gl/…" helperText="Con el enlace, al chofer le sale «Ver el mapa»." />
            <Typography sx={{ fontSize: 13, color: t.muted }}>Vale desde el próximo viaje que armes.</Typography>
        </Frame>
    );
};

/** Lo que dejó el chofer en un viaje. Botar no se puede deshacer: se confirma. */
const ArrivedCard = ({ trip, kept, warehouses, busy, save }: { trip: Arrived; kept: boolean; warehouses: Data["warehouses"]; busy: boolean; save: (url: string, body?: unknown) => Promise<boolean> }) => {
    const t = useTokens();
    const [off, setOff] = useState<Set<number>>(new Set());
    const [asking, setAsking] = useState<null | "discard" | { piece: Piece; decision: "sell" | "driver" }>(null);
    const [to, setTo] = useState("");
    const [note, setNote] = useState("");
    const chosen = trip.pieces.filter((p) => !off.has(p.id));
    const all = chosen.length === trip.pieces.length;
    const short = trip.said !== null && trip.said < trip.brought ? trip.brought - trip.said : 0;
    const close = () => { setAsking(null); setTo(""); setNote(""); };
    const go = async () => {
        if (!asking) return;
        const ok = asking === "discard" ? await save("/bad-pieces/discard", { pieces: chosen.map((p) => p.id) })
            : await save(`/bad-pieces/${asking.piece.id}/decide`, { decision: asking.decision, to_warehouse_id: asking.decision === "sell" ? Number(to) : undefined, note: note.trim() || undefined });
        if (ok) close();
    };
    return (
        <Box sx={{ ...cardSx(t), p: 2, mb: 1 }}>
            <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} justifyContent="space-between" alignItems={{ sm: "flex-start" }}>
                <Box>
                    <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>{kept ? "El chofer tiene" : trip.pieces.length === 1 ? "Llegó" : "Llegaron"} {badThings(trip.pieces.filter((p) => !p.bag).length, trip.pieces.filter((p) => p.bag).length)}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{kept ? `Las guarda ${trip.driver} con él hasta que digas dónde se dejan` : `Las dejó ${trip.driver}`}{trip.when ? ` · ${trip.when}` : ""}</Typography>
                </Box>
                <Button variant="contained" disableElevation disabled={busy || chosen.length === 0} onClick={() => setAsking("discard")} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, flex: "none" }}>
                    {trip.pieces.length === 1 ? "Botarla" : all ? "Botar todas" : `Botar ${chosen.length}`}
                </Button>
            </Stack>
            {short > 0 && (
                <Typography sx={{ fontSize: 14, mt: 1, display: "flex", alignItems: "center", gap: 1 }}><Dot color={t.red} />
                    <span>Recogió {trip.brought} y dice que {kept ? "tiene" : "dejó"} {trip.said}. Busca cuál falta y márcala «No llegó: es del chofer».</span></Typography>
            )}
            {trip.photo && trip.stop_id && <Box sx={{ mt: 1 }}><PhotoLink path={`/bad-pieces/stops/${trip.stop_id}/photo`} label="Ver la foto de cómo las dejó" title="Cómo las dejó el chofer" /></Box>}
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, mt: 1 }}>
                {trip.pieces.map((p) => (
                    <Stack component="li" key={p.id} direction="row" gap={1} alignItems="flex-start" sx={{ py: 1, borderTop: `1px solid ${t.line}` }}>
                        {trip.pieces.length > 1 && (
                            <Checkbox checked={!off.has(p.id)} inputProps={{ "aria-label": `Botar ${nameOf(p)}` }} onChange={() => setOff((o) => { const n = new Set(o); if (!n.delete(p.id)) n.add(p.id); return n; })}
                                sx={{ p: 1, color: t.faint, "&.Mui-checked": { color: t.ink } }} />
                        )}
                        <Thumb piece={p} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{nameOf(p)}</Typography>
                            <Typography sx={{ fontSize: 12, color: t.muted }}>La tenía {p.agency}</Typography>
                            <Stack direction="row" columnGap={1.5} rowGap={0.5} flexWrap="wrap" sx={{ mt: 0.25 }}>
                                <Photos piece={p} />
                                {!p.bag && <TextAction disabled={busy} onClick={() => setAsking({ piece: p, decision: "sell" })} sx={{ fontSize: 13 }}>Está buena, a la venta</TextAction>}
                                {!p.bag && <TextAction disabled={busy} onClick={() => setAsking({ piece: p, decision: "driver" })} sx={{ fontSize: 13 }}>No llegó: es del chofer</TextAction>}
                            </Stack>
                        </Box>
                    </Stack>
                ))}
            </Box>

            {asking && (
                <Frame onClose={busy ? undefined : close}
                    title={asking === "discard" ? (chosen.length === 1 ? "¿Botar esta pieza?" : `¿Botar ${chosen.length} piezas?`) : asking.decision === "sell" ? "Está buena, a la venta" : "No llegó: es del chofer"}
                    actions={<>
                        <Button onClick={close} disabled={busy} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                        <Button onClick={() => void go()} disabled={busy || (asking !== "discard" && asking.decision === "sell" && !to)} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                            {busy ? "Guardando…" : asking === "discard" ? "Sí, botar" : asking.decision === "sell" ? "Mandarla" : "Anotarlo"}
                        </Button>
                    </>}>
                    {asking === "discard" ? (
                        <>
                            <Typography sx={{ fontSize: 14 }}>{sameKind(chosen)}</Typography>
                            <Alert severity="warning">{chosen.every((p) => p.bag) ? "" : chosen.length === 1 ? "Sale del inventario como pérdida. " : "Salen del inventario como pérdida. "}No se puede deshacer.</Alert>
                        </>
                    ) : (
                        <>
                            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{nameOf(asking.piece)}</Typography>
                            <Typography sx={{ fontSize: 14 }}>{asking.decision === "sell"
                                ? "Se arma un traslado a esa agencia. Vuelve a la venta cuando la agencia la cuente y la firme."
                                : `Sale del inventario como pérdida y queda anotado que fue ${trip.driver}. El sistema no le descuenta nada: eso lo hablas tú.`}</Typography>
                            {asking.decision === "sell" && (
                                <TextField select label="¿A qué agencia va?" size="small" value={to} onChange={(e) => setTo(e.target.value)}>
                                    {warehouses.map((w) => <MenuItem key={w.id} value={String(w.id)}>{w.name}</MenuItem>)}
                                </TextField>
                            )}
                            <TextField label="Nota (opcional)" size="small" value={note} onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 300 }} />
                        </>
                    )}
                </Frame>
            )}
        </Box>
    );
};
