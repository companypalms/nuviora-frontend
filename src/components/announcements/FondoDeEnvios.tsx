// src/components/announcements/FondoDeEnvios.tsx
// «Novedades» para la agencia que tiene un fondo de envíos (dueño, 30/12/2026: «que se entienda que ellos tienen esa cantidad de dinero
// destinada para eso… lo más transparente para ambas partes»; y «la guía no puede ser de cobro a destino»). Le sale cuando el dueño le
// carga el primero. Los montos del dibujo son de ejemplo. «Enséñame cómo» la lleva a su fondo.
import type { FC } from "react";
import { Box, Stack, Typography } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import { cardSx, useTokens } from "../ui/design";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

const Line: FC<{ left: string; right: string; note: string; first?: boolean }> = ({ left, right, note, first = false }) => {
    const t = useTokens();
    return (
        <Box sx={{ px: 1.5, py: 1, ...(!first && { borderTop: `1px solid ${t.line}` }) }}>
            <Stack direction="row" justifyContent="space-between" gap={1} sx={{ fontSize: 14, fontWeight: 600 }}><span>{left}</span><Box component="span" sx={{ whiteSpace: "nowrap" }}>{right}</Box></Stack>
            <Typography sx={{ fontSize: 13, color: t.muted }}>{note}</Typography>
        </Box>
    );
};

const FundPicture = () => {
    const t = useTokens();
    return (
        <Box sx={cardSx(t)}>
            <Line first left="#1240 · MRW" right="− Bs 1.300,00" note="Quedó Bs 18.700,00" />
            <Line left="Carga por pago móvil" right="+ Bs 20.000,00" note="Quedó Bs 20.000,00" />
        </Box>
    );
};

export const FondoDeEnvios: FC = () => (
    <>
        <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Ya tienes un fondo para pagar los envíos</AnnouncementTitle>
        <AnnouncementIntro>Te mandamos el dinero por adelantado, para que no pongas nada de tu bolsillo.</AnnouncementIntro>
        <AnnouncementSteps
            label="Cómo funciona"
            steps={[
                { title: "Te llega un pago móvil", text: "Lo ves en «Cierres / Servicios», con su captura. Toca «Sí, me llegó»." },
                { title: "Paga el envío en la oficina", text: "La guía tiene que salir con el envío ya pagado. Con cobro a destino no se descuenta, porque la pagaría el cliente." },
                { title: "Sube la foto de la guía, como siempre", text: "Su monto se descuenta solo. Ahí mismo ves cuánto queda.", picture: <FundPicture /> },
            ]}
        />
        <AnnouncementFootnote>Cuando queda poco, el sistema nos avisa para cargarlo otra vez.</AnnouncementFootnote>
    </>
);
