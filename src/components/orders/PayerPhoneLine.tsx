import React from "react";
import { Box, Typography } from "@mui/material";
import PhoneIphoneRounded from "@mui/icons-material/PhoneIphoneRounded";
import { payerPhoneText } from "../../lib/payerPhone";

/**
 * El formulario en 2 pasos (2A, dueño 21/12/2026): el teléfono desde donde el cliente hizo el pago móvil, para buscar el pago
 * en el banco cuando la foto no se lee bien. El servidor solo lo manda a la vendedora, su líder, el Admin, el Gerente y el
 * Master (Payments\PayerPhone): si no viene, no se dibuja nada (la agencia y el repartidor nunca lo reciben).
 */

export const PayerPhoneLine: React.FC<{ phone?: string | null }> = ({ phone }) => {
    if (!phone) return null;
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.25 }}>
            <PhoneIphoneRounded sx={{ fontSize: 14, color: "text.secondary" }} aria-hidden />
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.75rem" }}>
                Pagó desde el teléfono{" "}
                <Box component="span" sx={{ fontWeight: 600, color: "text.primary", fontVariantNumeric: "tabular-nums" }}>
                    {payerPhoneText(phone)}
                </Box>
            </Typography>
        </Box>
    );
};
