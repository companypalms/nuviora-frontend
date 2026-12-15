// src/components/announcements/Novedades231.tsx
// .231 «Novedades» para las agencias, con el tono que pidió el dueño (15/12/2026: «que sea un lenguaje de decidimos hacer estos
// cambios para ayudarte como agencia a hacer tu trabajo un poco más fácil… y explicas por qué esto es necesario»; y «sin darle
// información de más que me pueda perjudicar a mí»). Lo de la S6 y la S7 en palabras de la agencia: «Mis motorizados» con su
// nombre, elegir de la lista al despachar y «Sin devolver, no sale» (con el día en que empieza, que dice el servidor). Nada
// sobre cómo se comprueba una entrega, los clientes, la IA, montos ni descuentos. Los dibujitos copian cómo se ve cada cosa
// (solo dibujo: no hacen nada).
// Motorizado sin teléfono (dueño, 15/12/2026: «la agencia nada más debería colocar el nombre del motorizado… no es necesario el
// número de teléfono, simplemente el nombre del motorizado… No mandes nada de ningún acuerdo, simplemente darles las
// notificaciones y ya»): solo el nombre, sin teléfonos de ejemplo ni «te pedimos su teléfono», y sin el acuerdo después.
// Revisión de ese cambio (pantallas): la agencia con la vista Lite no tiene menú, así que el aviso nombra también «Editar mis
// motorizados» del cuadro; y «queda en tu lista» se dice solo si el interruptor del dueño está encendido (list_on).
// Revisión de la S7 (trampa 11, regresiones 6): «Sin devolver, no sale» nombra sus tres motivos, sin decir cómo se comprueba
// nada; y si el freno ya empezó, no dice «hasta entonces, solo te avisamos».
import { useEffect, useState, type FC } from "react";
import { Box, Typography } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import { cardSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { ridersApi, type BrakeState } from "../orders/riders/ridersApi";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

/** «Mis motorizados»: dos filas, solo con el nombre. */
const ListPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t) }}>
            {["Pedro", "María"].map((name, i) => (
                <Box key={name} sx={{ px: 1.5, py: 1, borderTop: i ? `1px solid ${t.line}` : "none" }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{name}</Typography>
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

/**
 * Cuándo empieza el freno (lo dice el servidor; si no llega, «en unos días»). Revisión del cambio sin teléfono: y si el nombre
 * nuevo queda solo en la lista (el interruptor del dueño, list_on; sale encendido al publicar, así que si no llega se da por
 * encendido; solo un «false» del servidor quita la promesa).
 */
const useRidersNews = () => {
    const [data, setData] = useState<{ brake: BrakeState | null; listOn: boolean }>({ brake: null, listOn: true });
    useEffect(() => {
        let alive = true;
        ridersApi.list().then((res) => {
            if (alive && res.ok && res.data) setData({ brake: res.data.brake ?? null, listOn: res.data.list_on !== false });
        });
        return () => { alive = false; };
    }, []);
    const { brake, listOn } = data;
    const start = brake?.on ? "Ya empezó."
        : brake?.scheduled && brake.date_text ? `Empieza el ${brake.date_text}; hasta entonces, solo te avisamos.`
            : "Empieza en unos días; hasta entonces, solo te avisamos.";
    return { start, listOn };
};

export const Novedades231: FC = () => {
    const { start, listOn } = useRidersNews();
    return (
        <>
            <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
            <AnnouncementTitle>Cada motorizado, con su nombre</AnnouncementTitle>
            <AnnouncementIntro>
                Decidimos hacer este cambio para ayudarte como agencia: que siempre esté claro quién lleva cada pieza, que nadie cargue con lo que no le toca y
                que la mercancía vuelva a tu estante a tiempo.
            </AnnouncementIntro>
            <AnnouncementSteps
                label="Los cambios"
                steps={[
                    {
                        title: "Tu lista «Mis motorizados»",
                        text: `${listOn ? "Cada motorizado que despachas queda en tu lista con su nombre." : "Anota en tu lista a cada motorizado con su nombre."} Solo el nombre: no te pedimos nada más. Si tienes dos con el mismo nombre, agrégale algo que los distinga, como «Pedro G.». En el menú, «Mis motorizados» (o al despachar, en «Editar mis motorizados»), lo agregas, lo corriges o lo quitas.`,
                        picture: <ListPicture />,
                    },
                    {
                        title: "Al despachar, toca su nombre",
                        text: `Al pasar un pedido a «Asignado a repartidor» o «En ruta», eliges al motorizado de tu lista con un toque. Si es uno nuevo, toca «Otro motorizado» y escribe su nombre${listOn ? ": queda en tu lista para la próxima vez." : "."}`,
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
