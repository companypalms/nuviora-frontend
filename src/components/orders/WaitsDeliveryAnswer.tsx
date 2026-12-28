// src/components/orders/WaitsDeliveryAnswer.tsx
// El pedido espera que su agencia diga si se entregó (dueño, 26/12/2026; DeliveredQuestions en el servidor): por qué no se puede mover.
import { Box, Typography } from "@mui/material";
import { useUserStore } from "../../store/user/UserStore";
import { cardSx, geist, useTokens } from "../ui/design";

export const WaitsDeliveryAnswer = ({ order }: { order: { waits_delivery_answer?: boolean; status?: { description?: string } } }) => {
    const t = useTokens();
    const role = useUserStore((s) => s.user?.role?.description);
    // El dato es de cuando se abrió: si ya cambió de estado, no se muestra
    if (!order.waits_delivery_answer || !["Novedades", "Novedad Solucionada"].includes(order.status?.description ?? "")) return null;
    const [title, text] = role === "Agencia"
        ? ["Dinos si se lo entregaron al cliente", "Contéstalo en «Para recibir órdenes, deja todo en orden»."]
        : ["Falta que la agencia diga si se entregó", role === "Admin" ? "Los demás no lo pueden enviar, reprogramar ni cancelar hasta que conteste."
            : "Hasta que conteste, no se puede enviar, reprogramar ni cancelar. Si el cliente cambió la forma de pago, corrígela ya."];
    return (
        <Box role="status" sx={{ ...cardSx(t), ...geist, p: 1.5, mb: 2, borderColor: t.ink, color: t.ink }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{title}</Typography>
            <Typography sx={{ fontSize: 14, color: t.muted }}>{text}</Typography>
        </Box>
    );
};
