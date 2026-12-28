// components/orders/PostponeOrderDialog.tsx
import {
    Box, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import React, { FC, useState } from "react";
import { ButtonCustom, TextFieldCustom } from "../custom";
import { request } from "../../common/request";
import { IResponse } from "../../interfaces/response-type";
import { toast } from "react-toastify";
import { useOrdersStore } from "../../store/orders/OrdersStore";
import { day, nowTimeCaracas, todayCaracas } from "../delivery-tariffs/deliveryTariffs";
import { serverTime, veHint } from "../../lib/serverTime";

interface Props {
    open: boolean;
    onClose: () => void;
    orderId?: number;
    targetStatus?: string;
    extraData?: any;
}

export const PostponeOrderDialog: FC<Props> = ({ open, onClose, orderId, targetStatus, extraData }) => {
    const { updateOrderInColumns } = useOrdersStore();
    const [scheduledFor, setScheduledFor] = useState<string>("");
    const [reason, setReason] = useState<string>("");
    const [loading, setLoading] = useState(false);

    const isTodayOnly = targetStatus === "Programado para mas tarde";

    const handlePostpone = async () => {
        if (!orderId) return;
        if (!scheduledFor) {
            toast.error("Debes seleccionar " + (isTodayOnly ? "la hora" : "fecha y hora"));
            return;
        }

        let finalScheduled = scheduledFor;
        // .222 (diseno-7): el día de hoy es el de Venezuela. Con la fecha UTC, desde las 8:00 p. m. quedaba para mañana.
        const todayStr = todayCaracas();

        // Si solo capturamos hora (HH:mm), lo unimos a la fecha de hoy
        if (isTodayOnly && scheduledFor.length === 5) {
            finalScheduled = `${todayStr}T${scheduledFor}`;

            // Se compara con la hora de Venezuela como texto HH:mm (también vale desde Portugal)
            const nowVe = nowTimeCaracas();
            if (scheduledFor <= nowVe) {
                toast.error(`Elige una hora que todavía no haya pasado: en Venezuela son las ${nowVe}.`);
                return;
            }
        } else if (!isTodayOnly) {
            if (!(serverTime(scheduledFor) > Date.now())) {
                toast.error(`Elige una fecha y una hora que todavía no hayan pasado: en Venezuela son las ${nowTimeCaracas()} del ${day(todayStr).slice(0, 5)}.`);
                return;
            }
        }

        setLoading(true);
        const body = new URLSearchParams();
        body.append("scheduled_for", finalScheduled);
        if (reason.trim()) body.append("reason", reason.trim());

        if (extraData) {
            Object.keys(extraData).forEach(key => {
                body.append(key, String(extraData[key]));
            });
        }

        try {
            const { status, response }: IResponse = await request(
                `/orders/${orderId}/postpone`,
                "POST",
                body
            );
            if (status >= 200 && status < 300) {
                const data = await response.json();
                updateOrderInColumns(data.order);
                toast.success("Orden pospuesta correctamente ✅");
                setReason("");
                setScheduledFor("");
                onClose();
            } else {
                toast.error((await response.json().catch(() => ({})))?.message || "No se pudo posponer la orden ❌");
            }
        } catch (e) {
            toast.error("Error en el servidor al posponer 🚨");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between" }}>
                {isTodayOnly ? "Programar para más tarde" : "Programar para otro día"}
                <IconButton onClick={onClose}>
                    <CloseRoundedIcon />
                </IconButton>
            </DialogTitle>

            <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <TextField
                    label={isTodayOnly ? "Hora de hoy" : "Fecha y hora"}
                    type={isTodayOnly ? "time" : "datetime-local"}
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                    helperText={isTodayOnly ? `Para hoy, ${day(todayCaracas()).slice(0, 5)}, hora de Venezuela.` : veHint(scheduledFor)}
                />
                <TextFieldCustom
                    label="Motivo (opcional)"
                    multiline
                    minRows={3}
                    value={reason}
                    onChange={(e: any) => setReason(e.target.value)}
                    placeholder="Describe brevemente el motivo…"
                    fullWidth
                />
            </DialogContent>

            <DialogActions sx={{ p: 2 }}>
                <ButtonCustom variant="outlined" onClick={onClose} disabled={loading}>
                    Cerrar
                </ButtonCustom>
                <ButtonCustom
                    variant="contained"
                    onClick={handlePostpone}
                    disabled={loading}
                >
                    {loading ? "Guardando..." : "Posponer"}
                </ButtonCustom>
            </DialogActions>
        </Dialog>
    );
};
