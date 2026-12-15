// src/components/announcements/NovedadesCierres.tsx
// CLIENTE «Novedades» para las agencias (S5 y S9 del estudio de la seguridad del inventario), con el tono que pidió el dueño
// (15/12/2026: «que sea un lenguaje de decidimos hacer estos cambios para ayudarte como agencia a hacer tu trabajo un poco más
// fácil… y explicas por qué esto es necesario»; y «sin darle información de más que me pueda perjudicar a mí»). Lo que cambia en
// su cierre de la semana, en palabras de la agencia: la línea «Retenido hasta que el dueño decida» (lo que está por aclarar, sin
// decir de dónde salió la duda, y cuándo se paga), la venta no reportada que se descuenta al precio de venta (la regla 4 del
// mensaje de las reglas, pregunta 18 del estudio: sin decir cómo ni cuándo se comprueba), y que el cliente que paga por pago
// móvil ya recibe la cuenta de la tienda (la regla 6: ningún motorizado le da otra; sin decir en qué momento le llega). Nada
// sobre la pregunta al cliente, IA, montos ni la tasa.
// Los dibujitos copian cómo se ve cada línea en «Cierres / Servicios» › «Descuentos de tu cierre» (solo dibujo: no hacen nada).
// La clave lleva el número de la versión al cerrarla (aquí y en App\Services\Announcements\Announcements).
import type { FC } from "react";
import { Box, Typography } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import { cardSx, useTokens } from "../ui/design";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

/** Una línea de «Descuentos de tu cierre», como en MyClosures (MyCharges), sin el monto. */
const ChargeLine = ({ title, caption }: { title: string; caption: string }) => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: t.muted, textTransform: "uppercase", letterSpacing: "0.04em" }}>Descuentos de tu cierre</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 0.5 }}>{title}</Typography>
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>{caption}</Typography>
        </Box>
    );
};

/** El mensaje que recibe el cliente, como una burbuja de WhatsApp (sin números de verdad). */
const AccountPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5, maxWidth: 320 }}>
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: t.muted, textTransform: "uppercase", letterSpacing: "0.04em" }}>WhatsApp de la tienda</Typography>
            <Typography sx={{ fontSize: 13, mt: 0.5 }}>Al recibirlo, págalo a la cuenta de la tienda:</Typography>
            <Typography sx={{ fontSize: 13, fontWeight: 600, mt: 0.25 }}>Banco · teléfono · cédula</Typography>
        </Box>
    );
};

export const NovedadesCierres: FC = () => (
    <>
        <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Tu cierre de la semana, más claro</AnnouncementTitle>
        <AnnouncementIntro>
            Decidimos hacer este cambio para ayudarte como agencia: que en tu cierre veas, línea por línea, qué se te paga y qué queda pendiente,
            y que el cliente que paga por pago móvil sepa a qué cuenta pagar. Así hay menos confusiones con los clientes y con los motorizados.
        </AnnouncementIntro>
        <AnnouncementSteps
            label="Los cambios"
            steps={[
                {
                    title: "Lo que está por aclarar queda «Retenido», no descontado",
                    text: "Si algo de un pedido que no se entregó queda por aclarar (por ejemplo, una pieza que pasó su plazo sin volver a tu bodega), su valor queda apartado en tu cierre en una línea «Retenido hasta que el dueño decida». No es un descuento: cuando se aclara, se te paga en ese cierre o en el siguiente.",
                    picture: <ChargeLine title="Retenido hasta que el dueño decida" caption="Semana del 14/12 al 20/12 · Retenido en este cierre" />,
                },
                {
                    title: "Una venta que no se reportó se descuenta",
                    text: "Si un pedido que se reportó como no entregado sí se entregó, la agencia responde por esa venta: se descuenta de tu cierre al precio de venta y no se paga la carrera. Para que nunca te pase, marca «Entregado» en el momento en que se entrega.",
                    picture: <ChargeLine title="Venta no reportada: pedido #1240 del 12/12 · Se comprobó la entrega" caption="15/12 · Por descontar" />,
                },
                {
                    title: "El cliente que paga por pago móvil ya tiene la cuenta de la tienda",
                    text: "Antes de recibir su pedido, el cliente que paga por pago móvil recibe de la tienda, por WhatsApp, la cuenta y el monto. Ningún motorizado le da otra cuenta: si el cliente pregunta, que pague a la que le mandó la tienda. Así su pago queda registrado y no hay confusiones al cobrar.",
                    picture: <AccountPicture />,
                },
            ]}
        />
        <AnnouncementFootnote>
            Así tu cierre dice la verdad cada semana y se paga sin discusiones: lo que vuelve a tu bodega y lo que se entrega bien marcado, se te paga completo.
        </AnnouncementFootnote>
    </>
);
