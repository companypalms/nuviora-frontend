// src/components/announcements/EncomiendasDosViajes.tsx
// «Novedades» para las agencias (dueño, 30/12/2026: «quiero que le aparezca una notificación… o notificaciones guiadas… que ellos
// entiendan perfecto este nuevo funcionamiento del sistema»): los dos viajes de encomiendas. El texto lo aprobó el dueño
// (FICHA-FONDO-DE-ENVIOS, parte A). No dice montos. Las horas y los días son los que puso él. Los dibujitos copian la tarjeta del
// viaje, el cuadro del motorizado y la fila de la guía (solo dibujo). Después, «Enséñame cómo» abre su tablero con la guía.
import { useEffect, useState, type FC } from "react";
import { Box, Stack, Typography } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import PhotoCameraOutlined from "@mui/icons-material/PhotoCameraOutlined";
import { cardSx, useTokens } from "../ui/design";
import { loadSchedule, type TripSchedule } from "../orders/courier-trips/courierTrips";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

const Chip: FC<{ on?: boolean; children: string }> = ({ on = false, children }) => {
    const t = useTokens();
    return (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 32, px: 1.5, borderRadius: "8px", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap",
            ...(on ? { bgcolor: t.ink, color: t.onInk } : { border: `1px solid ${t.line}`, bgcolor: t.card, color: t.ink }) }}>{children}</Box>
    );
};

const TripsPicture: FC<{ time: string }> = ({ time }) => {
    const t = useTokens();
    return (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
            {[["MRW", 5], ["Zoom", 3]].map(([company, n]) => (
                <Box key={company} sx={{ ...cardSx(t), p: 1.25 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Viaje a {company} · {time}</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>{n} encomiendas listas para salir.</Typography>
                </Box>
            ))}
        </Box>
    );
};

const LeavePicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Chip on>Sale el viaje</Chip>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 1.25, mb: 0.75 }}>¿Qué motorizado va a MRW?</Typography>
            <Stack direction="row" spacing={1}><Chip on>Pedro</Chip><Chip>María</Chip></Stack>
        </Box>
    );
};

const GuidePicture = () => {
    const t = useTokens();
    const row = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, px: 1.5, py: 1, minHeight: 48 } as const;
    return (
        <Box sx={cardSx(t)}>
            <Box sx={row}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>#1240</Typography>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, fontWeight: 600 }}><PhotoCameraOutlined sx={{ fontSize: 16 }} /><span>Foto de la guía</span></Stack>
            </Box>
            <Box sx={{ ...row, borderTop: `1px solid ${t.line}` }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>#1241</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted }}>Con su guía: entregada.</Typography>
            </Box>
        </Box>
    );
};

export const EncomiendasDosViajes: FC = () => {
    const [when, setWhen] = useState<TripSchedule>({ time: "11:00 AM", cutoff: "10:00 AM", days: "de lunes a viernes" });
    useEffect(() => {
        let alive = true;
        void loadSchedule().then((s) => { if (alive && s) setWhen(s); });
        return () => { alive = false; };
    }, []);

    return (
        <>
            <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
            <AnnouncementTitle>Ahora las encomiendas salen juntas, en dos viajes</AnnouncementTitle>
            <AnnouncementIntro>Decidimos hacer este cambio para ayudarte: menos vueltas para tus motorizados y menos pasos para ti.</AnnouncementIntro>
            <AnnouncementSteps
                label="Los cambios"
                steps={[
                    {
                        title: "Un viaje a MRW y otro a Zoom",
                        text: `${when.days.charAt(0).toUpperCase()}${when.days.slice(1)} a las ${when.time}. Entra lo que esté listo a las ${when.cutoff}. Lo que llega después sale el próximo día de viaje.`,
                        picture: <TripsPicture time={when.time} />,
                    },
                    {
                        title: "Toca «Sale el viaje» y elige el motorizado",
                        text: "Uno solo lleva todas las de esa empresa. Pasan juntas a «En ruta».",
                        picture: <LeavePicture />,
                    },
                    {
                        title: "Sube la foto de cada guía",
                        text: "Que se vean el precio y el número. El envío sale ya pagado, nunca con cobro a destino. Con la foto, el pedido pasa solo a «Entregado».",
                        picture: <GuidePicture />,
                    },
                ]}
            />
            <AnnouncementFootnote>Si una encomienda no puede salir, ahí mismo te dice qué le falta. Las demás salen igual.</AnnouncementFootnote>
        </>
    );
};
