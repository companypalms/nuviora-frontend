// src/components/orders/courier-trips/CourierTripsBar.tsx
// Los viajes de encomiendas del día, arriba del tablero (dueño, 30/12/2026): «Viaje a MRW» y «Viaje a Zoom». La agencia toca «Sale el
// viaje», elige un motorizado y todas pasan juntas a «En ruta»; en «Ver la lista» sube la foto de la guía de cada una. El Admin, el
// Gerente y el Master ven los de todas, y el Admin puede permitir un viaje extra. Sin encomiendas no ocupa lugar.
// Se pone al día al volver a la pestaña o la conexión, cada 2 minutos (como el tablero) y al cambiar algo desde aquí.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Box, Button, Dialog, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { LoadError } from "../../ui/LoadError";
import { CourierGuidePhoto } from "../CourierGuidePhoto";
import { ORDER_STATUS } from "../../../constants/OrderStatus";
import { useGuideStore } from "../../guide/stops";
import { FundLine } from "../../shipping-fund/AgencyFundCard";
import { TripsGuide } from "./TripsGuide";
import { allowExtraTrip, leaveTrip, loadTrips, missingGuides, tripText, type AgencyTripsBoard, type CourierTripCard, type TripPackage } from "./courierTrips";

const EVERY = 120_000;
const PATIENCE = 20_000;
const SETTLE = 1_500;

type Props = {
    /** La agencia saca sus viajes; los demás solo los ven */
    isAgency: boolean;
    isAdmin: boolean;
    onOpenOrder: (id: number) => void;
    /** Algo cambió: que el tablero se ponga al día */
    onChanged: () => void;
    /** Cambia cuando el tablero se mueve: los viajes se vuelven a pedir */
    refreshKey?: string | number;
};

type OpenList = { agency: number; company?: string; extra?: number };

const keyOf = (agency: AgencyTripsBoard, trip: CourierTripCard) => `${agency.agency_id}-${trip.company}-${trip.extra}`;
const titleOf = (trip: CourierTripCard) => `Viaje${trip.extra ? " extra" : ""} a ${trip.company}`;

export const CourierTripsBar = ({ isAgency, isAdmin, onOpenOrder, onChanged, refreshKey }: Props) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const [agencies, setAgencies] = useState<AgencyTripsBoard[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState<string | null>(null); // la tarjeta que está saliendo
    const [open, setOpen] = useState<OpenList | null>(null);
    const [extraFor, setExtraFor] = useState<{ agency: AgencyTripsBoard; company: string } | null>(null);
    // Lo que se quedó al salir el viaje, con su porqué (el servidor no lo repite después)
    const [stayed, setStayed] = useState<Record<number, string>>({});
    const seq = useRef(0);
    const busyRef = useRef(false);

    const load = useCallback(async () => {
        if (busyRef.current) return; // está saliendo un viaje: su respuesta trae lo de ahora
        const mine = ++seq.current;
        const stop = new AbortController();
        const timer = setTimeout(() => stop.abort(), PATIENCE);
        setLoading(true);
        const res = await loadTrips(stop.signal);
        clearTimeout(timer);
        if (mine !== seq.current) return;
        setLoading(false);
        if ("error" in res) {
            setError(res.error);
            return;
        }
        setError(null);
        setAgencies(res.agencies);
    }, []);

    useEffect(() => { load(); }, [load]);

    // Al abrir, el tablero llega columna por columna: se espera a que termine para pedirlos una sola vez más
    const seenKey = useRef(refreshKey);
    useEffect(() => {
        if (seenKey.current === refreshKey) return;
        const timer = setTimeout(() => {
            seenKey.current = refreshKey;
            load();
        }, SETTLE);
        return () => clearTimeout(timer);
    }, [load, refreshKey]);

    useEffect(() => {
        const refresh = () => { if (!document.hidden) load(); };
        const clock = setInterval(refresh, EVERY);
        document.addEventListener("visibilitychange", refresh);
        window.addEventListener("online", refresh);
        return () => {
            clearInterval(clock);
            document.removeEventListener("visibilitychange", refresh);
            window.removeEventListener("online", refresh);
        };
    }, [load]);

    const working = (on: string | null) => {
        busyRef.current = on !== null;
        setBusy(on);
        if (on !== null) {
            seq.current++; // una carga que venía en camino ya no pisa la respuesta
            setLoading(false);
        }
    };

    const leave = async (agency: AgencyTripsBoard, trip: CourierTripCard) => {
        if (busyRef.current) return;
        working(keyOf(agency, trip));
        useGuideStore.getState().seen("guia-viajes-sale"); // ya lo hizo: no hace falta enseñárselo
        const res = await leaveTrip(trip).catch(() => ({ error: "No se logró conectar con el servidor. Mira la tarjeta antes de intentar otra vez." }));
        working(null);
        if (!res) return;
        if ("error" in res) {
            toast.error(res.error, { autoClose: 10000 });
            load();
            onChanged();
            return;
        }
        if (res.agencies) setAgencies(res.agencies); else load();
        setStayed(Object.fromEntries(res.stayed.map((s) => [s.id, s.why])));
        if (res.left > 0) toast.success(res.message);
        if (res.stayed.length > 0) {
            toast.warning(`${plural(res.stayed.length, "encomienda no salió", "encomiendas no salieron")}: en la lista dice por qué.`, { autoClose: 10000 });
            setOpen({ agency: agency.agency_id, company: trip.company, extra: trip.extra });
        }
        onChanged();
    };

    const allow = async () => {
        if (!extraFor || busyRef.current) return;
        working("extra");
        const res = await allowExtraTrip(extraFor.agency.agency_id, extraFor.company);
        working(null);
        setExtraFor(null);
        if ("error" in res) {
            toast.error(res.error);
            load();
            return;
        }
        toast.success(res.message);
        if (res.agencies) setAgencies(res.agencies); else load();
    };

    const openList = (agency: AgencyTripsBoard, trip: CourierTripCard, guides: boolean) => {
        useGuideStore.getState().seen(guides ? "guia-viajes-guias" : "guia-viajes-tarjeta");
        setOpen({ agency: agency.agency_id, company: trip.company, extra: trip.extra });
    };

    const openOrder = (id: number) => {
        setOpen(null);
        onOpenOrder(id);
    };

    if (agencies.length === 0) {
        return error ? <Box sx={{ ...cardSx(t), px: 1.5 }}><LoadError compact title="No se pudieron cargar los viajes de encomiendas." detail={error} onRetry={load} retrying={loading} /></Box> : null;
    }

    const shownAgency = open ? agencies.find((a) => a.agency_id === open.agency) : undefined;
    const shownTrip = open?.company ? shownAgency?.trips.find((x) => x.company === open.company && x.extra === open.extra) : undefined;

    const card = (key: string, title: string, agency: AgencyTripsBoard, text: ReactNode, actions: ReactNode, signal?: { color: string; text: string }, guide?: string) => (
        <Box key={key} data-guide={guide} data-guide-in component="section" aria-label={isAgency ? title : `${title}, ${agency.agency}`}
            sx={{ ...cardSx(t), p: 1.5, flex: { xs: "0 0 min(300px, 86%)", sm: "1 0 220px" }, maxWidth: { sm: 460 }, minWidth: 0, display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>{title}</Typography>
            {!isAgency && <Typography sx={{ fontSize: 12, color: t.muted }}>{agency.agency}</Typography>}
            <Typography sx={{ fontSize: 13, color: t.muted }}>{text}</Typography>
            {signal && (
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13 }}><Dot color={signal.color} size={8} /><span>{signal.text}</span></Stack>
            )}
            <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" columnGap={1.5} rowGap={0} sx={{ mt: "auto", fontSize: 13 }}>{actions}</Stack>
        </Box>
    );

    return (
        <Box data-guide-root sx={{ ...geist, color: t.ink, flex: "none" }}>
            {isAgency && <TripsGuide hold={busy !== null || open !== null} moment={agencies.flatMap((a) => a.trips.map((x) => `${x.company}${x.extra}${x.state}${missingGuides(x).length > 0}`)).join()} />}
            {/* siempre en una sola fila: el tablero de abajo no pierde alto */}
            <Box sx={{ display: "flex", gap: 1.5, overflowX: "auto" }}>
                {agencies.flatMap((a) => [
                    ...a.trips.map((trip) => {
                        const missing = missingGuides(trip).length;
                        const joining = trip.state === "left" && !!trip.left?.joins && trip.packages.length > 0;
                        const canLeave = isAgency && trip.packages.length > 0 && (trip.state === "open" || joining);
                        const main = !joining;
                        return card(keyOf(a, trip), `${titleOf(trip)}${trip.extra || trip.state === "left" ? "" : ` · ${a.time}`}`, a, tripText(trip, a.cutoff), <>
                            {canLeave && (
                                <Button data-guide={main ? "viajes-sale" : undefined} variant={main ? "contained" : "outlined"} disableElevation disabled={busy !== null} onClick={() => leave(a, trip)}
                                    sx={{ ...(main ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                                    {busy === keyOf(a, trip) ? "Un momento…" : main ? "Sale el viaje" : trip.packages.length === 1 ? "Sumar la que falta" : `Sumar las ${trip.packages.length}`}
                                </Button>
                            )}
                            <TextAction data-guide={isAgency && missing > 0 ? "viajes-guias" : undefined} onClick={() => openList(a, trip, isAgency && missing > 0)} sx={tapSx}>
                                {isAgency && missing > 0 ? "Subir las guías" : "Ver la lista"}
                            </TextAction>
                            {isAdmin && trip.can_allow && <TextAction onClick={() => setExtraFor({ agency: a, company: trip.company })} disabled={busy !== null} sx={tapSx}>Permitir un viaje extra</TextAction>}
                        </>, missing > 0 ? { color: t.amber, text: missing === 1 ? "Falta la foto de 1 guía" : `Falta la foto de ${missing} guías` } : undefined, missing === 0 ? "viajes-tarjeta" : undefined);
                    }),
                    ...(a.held.length > 0 ? [card(`${a.agency_id}-held`, "Todavía no pueden salir", a, `A ${plural(a.held.length, "encomienda", "encomiendas")} le${a.held.length === 1 ? "" : "s"} falta algo.`,
                        <TextAction onClick={() => setOpen({ agency: a.agency_id })} sx={tapSx}>Ver qué falta</TextAction>)] : []),
                ])}
            </Box>
            {/* con qué paga los envíos (solo si el dueño le cargó un fondo) */}
            {isAgency && <FundLine refreshKey={agencies} />}
            {error && <LoadError compact title="Los viajes pueden no estar al día." detail={error} onRetry={load} retrying={loading} />}

            {open && shownAgency && (shownTrip || !open.company) && (
                <Dialog open onClose={() => setOpen(null)} fullWidth maxWidth="sm" fullScreen={phone} aria-labelledby="courier-trip-title"
                    PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px", p: { xs: 2, sm: 3 } } }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                        <Typography id="courier-trip-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>
                            {shownTrip ? titleOf(shownTrip) : "Todavía no pueden salir"}
                        </Typography>
                        <Button variant="outlined" onClick={() => setOpen(null)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: "none" }}>Cerrar</Button>
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                        {isAgency ? "" : `${shownAgency.agency}. `}{shownTrip ? tripText(shownTrip, shownAgency.cutoff) : "Entran solas en su viaje cuando tengan lo que falta."}
                    </Typography>
                    {shownTrip?.dropoff && isAgency && (
                        <Box sx={{ mt: 0.5, fontSize: 13 }}>
                            <Box component="a" href={shownTrip.dropoff} target="_blank" rel="noopener noreferrer"
                                sx={{ color: t.ink, textUnderlineOffset: 3, display: "inline-flex", alignItems: "center", ...tapSx }}>Abrir la oficina de {shownTrip.company} en Google Maps</Box>
                        </Box>
                    )}
                    {shownTrip ? <>
                        <Rows title={shownTrip.left ? "Faltan por sumar" : "Salen en este viaje"} rows={shownTrip.packages} onOpen={openOrder} note={(p) => stayed[p.id] ? `No salió: ${stayed[p.id]}` : null} />
                        <Rows title="Ya salieron" rows={shownTrip.left?.orders ?? []} onOpen={openOrder}
                            note={(p) => p.guide ? (p.status === ORDER_STATUS.ENTREGADO ? "Con su guía: entregada." : `Con su guía. Está en «${p.status}».`) : p.status === ORDER_STATUS.EN_RUTA ? "Falta la foto de la guía." : `Está en «${p.status}».`}
                            action={(p) => isAgency && !p.guide && p.status === ORDER_STATUS.EN_RUTA
                                ? <CourierGuidePhoto compact orderId={p.id} canUpload onSaved={() => { load(); onChanged(); }}
                                    buttonProps={{ variant: "outlined", sx: { ...lineSx(t), ...tapSx, textTransform: "none" } }} /> : null} />
                        <Rows title="Salen otro día" rows={shownTrip.later} onOpen={openOrder} note={(p) => stayed[p.id] ? `No salió: ${stayed[p.id]}` : `Sale ${p.day}.`} />
                    </> : <Rows rows={shownAgency.held} onOpen={openOrder} note={(p) => `${p.why.charAt(0).toUpperCase()}${p.why.slice(1)}`} />}
                </Dialog>
            )}

            {extraFor && (
                <Dialog open onClose={() => setExtraFor(null)} fullWidth maxWidth="xs" aria-labelledby="courier-extra-title"
                    PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: "12px", p: { xs: 2, sm: 3 } } }}>
                    <Typography id="courier-extra-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>¿Permitir un viaje extra a {extraFor.company}?</Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>
                        {extraFor.agency.agency} podrá sacar hoy las encomiendas que esperan otro día. Se le paga como otra carrera.
                    </Typography>
                    <Stack direction={{ xs: "column-reverse", sm: "row" }} justifyContent="flex-end" gap={1} sx={{ mt: 2.5 }}>
                        <Button variant="outlined" onClick={() => setExtraFor(null)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                        <Button variant="contained" disableElevation disabled={busy !== null} onClick={allow} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>Permitir</Button>
                    </Stack>
                </Dialog>
            )}
        </Box>
    );
};

/** Una lista de encomiendas: el número abre el pedido. Vacía, no sale. */
const Rows = <T extends TripPackage>({ title, rows, note, action, onOpen }: { title?: string; rows: T[]; note: (row: T) => string | null; action?: (row: T) => ReactNode; onOpen: (id: number) => void }) => {
    const t = useTokens();
    if (rows.length === 0) return null;
    return (
        <Box sx={{ mt: 2 }}>
            {title && <Typography component="h3" sx={{ fontSize: 13, fontWeight: 600, mb: 0.5 }}>{title}</Typography>}
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {rows.map((r) => {
                    const text = note(r);
                    return (
                        <Box component="li" key={r.id} sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 1.5, borderTop: `1px solid ${t.line}`, py: 0.25, minWidth: 0 }}>
                            <TextAction onClick={() => onOpen(r.id)} aria-label={`Abrir el pedido ${r.name}`} sx={{ ...tapSx, fontSize: 14, fontWeight: 600 }}>{r.name}</TextAction>
                            {text && <Typography sx={{ fontSize: 13, color: t.muted, flex: "1 1 160px", overflowWrap: "anywhere" }}>{text}</Typography>}
                            {action?.(r)}
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
};
