// src/components/orders/CourierRunDialog.tsx
// «Salió en otro viaje» (dueño, 22/12/2026; FICHA-COSTOS-ENCOMIENDAS, paso 2B). La pregunta: ¿en cuál viaje salió esta encomienda?
// Las de una agencia en un mismo día cuentan como una sola carrera; si de verdad hubo dos viajes, el Admin la pasa aquí al otro.
import { FC, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import { AgencyTrip } from "../../common/agencyTrips";
import { moveError, runOptions } from "../../common/courierRun";
import { request } from "../../common/request";
import { todayCaracas } from "../delivery-tariffs/deliveryTariffs";
import { cardSx, geist, inkSx, tapSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";

type Props = {
    trip: AgencyTrip;
    /** Todas las carreras del pedido. */
    trips: AgencyTrip[];
    onClose: () => void;
    /** Se movió: las carreras del pedido, como quedaron. */
    onMoved: (data: { trips: AgencyTrip[]; total_usd: number }) => void;
    /** No salió bien, o no se sabe: hay que volver a pedir las carreras. */
    onFailed: () => void;
};

const focusRing = (color: string) => ({ "&.Mui-focusVisible": { outline: `2px solid ${color}`, outlineOffset: 2 } });

export const CourierRunDialog: FC<Props> = ({ trip, trips, onClose, onMoved, onFailed }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const options = runOptions(trip, trips, todayCaracas());
    const [key, setKey] = useState<string | null>(options.find((o) => o.current)?.key ?? null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const chosen = options.find((o) => o.key === key);

    const save = async () => {
        if (!chosen || chosen.current) return;
        setSaving(true);
        setError(null);
        const { ok, status, response } = await request(`/agency-trips/${trip.id}/courier-run`, "POST", { run: chosen.run });
        const json = await response.json?.().catch(() => null);
        setSaving(false);
        if (ok && json?.status) {
            toast.success(json.message);
            onMoved(json.data);
        } else {
            setError(moveError(!!response.status, status, json?.message));
            onFailed();
        }
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" fullScreen={phone} aria-labelledby="viaje-titulo"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogTitle id="viaje-titulo" sx={{ fontSize: 18, fontWeight: 600 }}>¿En cuál viaje salió?</DialogTitle>
            <DialogContent>
                <Stack spacing={1.25} role="radiogroup" aria-labelledby="viaje-titulo">
                    {options.map((o) => (
                        <Box component="label" key={o.key} sx={{ ...cardSx(t), display: "block", p: "12px 14px", cursor: "pointer", borderColor: key === o.key ? t.ink : t.line, "&:focus-within": { outline: `2px solid ${t.ink}` } }}>
                            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minHeight: 28 }}>
                                <input type="radio" name="viaje" checked={key === o.key} disabled={saving} onChange={() => { setKey(o.key); setError(null); }}
                                    style={{ width: 18, height: 18, accentColor: t.ink, margin: 0, flex: "none" }} />
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{o.label}</Typography>
                                    {o.current && <Typography sx={{ fontSize: 13, color: t.muted }}>Es donde está ahora.</Typography>}
                                </Box>
                            </Stack>
                        </Box>
                    ))}
                    {chosen?.note && <Typography role="status" sx={{ fontSize: 14, color: t.muted }}>{chosen.note}</Typography>}
                    {error && (
                        <Stack direction="row" spacing={0.75} alignItems="flex-start" role="alert">
                            <Box sx={{ pt: "6px" }}><Dot color={t.red} size={8} /></Box>
                            <Typography sx={{ fontSize: 14, color: t.red, overflowWrap: "anywhere" }}>{error}</Typography>
                        </Stack>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
                <Button onClick={onClose} disabled={saving} sx={{ color: t.muted, ...tapSx, ...focusRing(t.ink), textTransform: "none" }}>Volver</Button>
                <Button variant="contained" disableElevation onClick={save} disabled={saving || !chosen || chosen.current} sx={{ ...inkSx(t), ...tapSx, ...focusRing(t.ink), textTransform: "none" }}>
                    {saving ? "Guardando…" : !chosen || chosen.current ? "Elige el otro viaje" : chosen.run === null ? "Contar otra carrera" : `Pasar al viaje ${chosen.run}`}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
