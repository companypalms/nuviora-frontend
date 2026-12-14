// src/components/orders/PrepaidBox.tsx
// .168 (dueño, 2026-11-21): el pedido que pagó por adelantado en el formulario de la tienda (pago móvil con la foto del
// comprobante). Arriba de todo, para que nadie le cobre otra vez al entregar, y cómo va su pago: lo que hizo el sistema
// (validarlo y avisarle por WhatsApp) y lo que le toca a la vendedora.
// .173: también la encomienda que cobró la vendedora (queda "Ya pagó" sola al registrar el pago completo).
// .223 (dueño, 14/12: "si la tasa de la tienda se aleja >5 % de Binance → «Revisar pago», sin confirmación automática"):
// "rate" (lo revisa administración en «Por aprobar») y "rate_manual" (con la revisión automática apagada).
import React from "react";
import { Box, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";

export interface PrepaidInfo {
    at: string;
    state: "validating" | "validated" | "confirmed" | "seller" | "review" | "rate" | "rate_manual" | string;
    confirm_sent_at?: string | null;
    /** .173: "form" = el pago móvil del formulario; "seller" = el pago que registró la vendedora en una encomienda */
    source?: "form" | "seller" | string;
    /** .182: no mandó su ubicación ni con el recordatorio automático (o el recordatorio no salió) */
    location_missing?: boolean;
}

const STATE_TEXT: Record<string, { text: string; warn?: boolean }> = {
    validating: { text: "Revisando el comprobante." },
    validated: { text: "Pago validado. En unos minutos le llega al cliente el WhatsApp de \"ya confirmamos tu pago\"." },
    confirmed: { text: "Pago validado y confirmado al cliente por WhatsApp." },
    seller: { text: "Escríbele al cliente que ya confirmamos su pago: no se le pudo avisar solo (revisa el historial del pedido).", warn: true },
    review: { text: "El comprobante tiene un problema: revísalo antes de confirmarle el pago al cliente.", warn: true },
    // .223
    rate: { text: "Revisar pago: el cliente pagó con una tasa que se aleja más de 5 % de la Binance del sistema. No le confirmes el pago: administración lo revisa en «Por aprobar» y, al aprobarlo, al cliente le llega solo el «ya confirmamos tu pago».", warn: true },
    rate_manual: { text: "Revisar pago: el cliente pagó con una tasa que se aleja más de 5 % de la Binance del sistema (cuántos Bs serían con la del sistema está en el historial). Revisa el pago antes de confirmárselo por WhatsApp.", warn: true },
    registered: { text: "La vendedora registró el pago completo de la encomienda." },
};

export const PrepaidBox: React.FC<{ prepaid: PrepaidInfo }> = ({ prepaid }) => {
    const s = STATE_TEXT[prepaid.state] ?? STATE_TEXT.validating;
    return (
        <Box role="status" sx={{ p: 2, borderRadius: 3, border: 2, borderColor: "success.main", bgcolor: (t) => alpha(t.palette.success.main, 0.08) }}>
            <Stack direction="row" alignItems="center" gap={1}>
                <CheckCircleRounded sx={{ color: "success.main" }} />
                <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.25 }}>
                    {prepaid.source === "seller" ? "YA PAGÓ POR ADELANTADO: NO COBRAR" : "YA PAGÓ POR ADELANTADO (pago móvil): NO COBRAR"}
                </Typography>
            </Stack>
            <Typography variant="body2" sx={{ mt: 1, fontWeight: s.warn ? 700 : 400, color: s.warn ? "warning.dark" : "text.primary" }}>{s.text}</Typography>
            {prepaid.location_missing && (
                <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 700, color: "warning.dark" }}>
                    📍 Falta la ubicación: no la mandó ni con el recordatorio automático. Pídesela por WhatsApp.
                </Typography>
            )}
        </Box>
    );
};
