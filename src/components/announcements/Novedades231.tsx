// src/components/announcements/Novedades231.tsx
// .231 «Novedades» para las agencias, con el tono que pidió el dueño (15/12/2026: «que sea un lenguaje de decidimos hacer estos
// cambios para ayudarte como agencia a hacer tu trabajo un poco más fácil… y explicas por qué esto es necesario»; y «sin darle
// información de más que me pueda perjudicar a mí»). Lo de la S6 y la S7 en palabras de la agencia: «Mis motorizados» con su
// teléfono, elegir de la lista al despachar y «Sin devolver, no sale» (con el día en que empieza, que dice el servidor). Nada
// sobre los teléfonos repetidos, cómo se comprueba una entrega, los clientes, la IA, montos ni descuentos. Los dibujitos copian cómo
// se ve cada cosa (solo dibujo: no hacen nada).
// Revisión de la S7 (trampa 11, regresiones 6): «Sin devolver, no sale» nombra sus tres motivos, con las mismas palabras que la
// regla 4 del acuerdo (que sale justo después), sin decir cómo se comprueba nada; y si el freno ya empezó, no dice «hasta
// entonces, solo te avisamos».
import { useEffect, useState, type FC } from "react";
import { Box, Typography } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import { cardSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { ridersApi, type BrakeState } from "../orders/riders/ridersApi";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

/** «Mis motorizados»: dos filas con nombre y teléfono. */
const ListPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t) }}>
            {[["Pedro", "0414-1234567"], ["María", "0424-7654321"]].map(([name, phone], i) => (
                <Box key={name} sx={{ px: 1.5, py: 1, borderTop: i ? `1px solid ${t.line}` : "none" }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{name}</Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>{phone}</Typography>
                </Box>
            ))}
        </Box>
    );
};

/** El cuadro «¿Qué motorizado lo lleva?» con los botones de la lista. */
const PromptPicture = () => {
    const t = useTokens();
    const chip = (text: string, on = false) => (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 30, px: 1.5, borderRadius: "8px", fontSize: 12, fontWeight: 600,
            ...(on ? { bgcolor: t.ink, color: t.onInk } : { border: `1px solid ${t.line}`, bgcolor: t.card }) }}>{text}</Box>
    );
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>¿Qué motorizado lo lleva?</Typography>
            <Box sx={{ display: "flex", gap: 1, mt: 1, flexWrap: "wrap" }}>{chip("Pedro", true)}{chip("María")}{chip("Otro motorizado")}</Box>
        </Box>
    );
};

/** El motorizado que no puede salir, con su punto rojo y su palabra. */
const StopPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5, borderLeft: `4px solid ${t.red}` }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                <Dot color={t.red} size={8} />
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Pedro no puede llevar pedidos nuevos</Typography>
            </Box>
            <Typography sx={{ fontSize: 12, mt: 0.5 }}>Pedro tiene 1 pieza sin devolver desde el 12/12 (#1240). Hasta que vuelva, no puede llevar pedidos nuevos.</Typography>
        </Box>
    );
};

/** Cuándo empieza el freno (lo dice el servidor; si no llega, «en unos días»). */
const useBrakeStart = () => {
    const [brake, setBrake] = useState<BrakeState | null>(null);
    useEffect(() => {
        let alive = true;
        ridersApi.list().then((res) => { if (alive && res.ok && res.data?.brake) setBrake(res.data.brake); });
        return () => { alive = false; };
    }, []);
    if (brake?.on) return "Ya empezó.";
    if (brake?.scheduled && brake.date_text) return `Empieza el ${brake.date_text}; hasta entonces, solo te avisamos.`;
    return "Empieza en unos días; hasta entonces, solo te avisamos.";
};

export const Novedades231: FC = () => {
    const start = useBrakeStart();
    return (
        <>
            <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
            <AnnouncementTitle>Cada motorizado, con su nombre y su teléfono</AnnouncementTitle>
            <AnnouncementIntro>
                Decidimos hacer este cambio para ayudarte como agencia: que siempre esté claro quién lleva cada pieza, que nadie cargue con lo que no le toca y
                que la mercancía vuelva a tu estante a tiempo.
            </AnnouncementIntro>
            <AnnouncementSteps
                label="Los cambios"
                steps={[
                    {
                        title: "Arma tu lista «Mis motorizados»",
                        text: "Agrega a cada motorizado con su nombre y su teléfono. Lo haces una sola vez: en el menú, «Mis motorizados», o al despachar, con «Otro motorizado». Ahí mismo lo corriges o lo quitas.",
                        picture: <ListPicture />,
                    },
                    {
                        title: "Al despachar, toca su nombre",
                        text: "Al pasar un pedido a «Asignado a repartidor» o «En ruta», eliges al motorizado de tu lista con un toque. Si ya lo usaste antes, te pedimos su teléfono una sola vez.",
                        picture: <PromptPicture />,
                    },
                    {
                        title: "Sin devolver, no sale",
                        text: `Un motorizado no lleva pedidos nuevos mientras tenga una pieza vencida sin devolver, un pedido entregado sin reportarlo o dos piezas perdidas en la calle en 30 días: el cuadro te dice qué tiene y cómo se destraba. Mientras tanto, eliges a otro o le pides permiso al dueño. ${start}`,
                        picture: <StopPicture />,
                    },
                ]}
            />
            <AnnouncementFootnote>
                Así tu barra de arriba siempre dice quién tiene cada pieza, y cada motorizado sabe que lo que no entrega vuelve a tu bodega el mismo día.
            </AnnouncementFootnote>
        </>
    );
};
