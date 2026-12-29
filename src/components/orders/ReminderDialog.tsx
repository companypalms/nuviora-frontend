import { FC, useState } from "react";
import { Dialog, DialogTitle, DialogContent, DialogActions, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { ButtonCustom } from "../custom";
import { nowTimeCaracas } from "../delivery-tariffs/deliveryTariffs";
import { reminderStart, serverTime, veHint } from "../../lib/serverTime";

interface FormProps {
    /** El recordatorio que ya tiene el pedido, si tiene */
    current?: string | null;
    onClose: () => void;
    /** Devuelve si se guardó: si no, la ventana sigue abierta con lo escrito */
    onSave: (date: string) => Promise<boolean>;
}

// Va aparte para que la hora propuesta se calcule cada vez que se abre, no una sola vez al abrir el pedido
const ReminderForm: FC<FormProps & { saving: boolean; setSaving: (saving: boolean) => void }> = ({ current, onClose, onSave, saving, setSaving }) => {
    const [date, setDate] = useState(() => reminderStart(current));

    const handleSave = async () => {
        if (!date) {
            toast.error("Elige la fecha y la hora.");
            return;
        }
        if (serverTime(date) <= Date.now()) {
            toast.error(`Elige una hora que todavía no haya pasado: en Venezuela son las ${nowTimeCaracas()}.`);
            return;
        }
        setSaving(true);
        const saved = await onSave(date);
        setSaving(false);
        if (saved) onClose();
    };

    return (
        <>
            <DialogTitle>Establecer Recordatorio</DialogTitle>
            <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <Typography variant="body2" color="text.secondary">
                    Selecciona la fecha y hora para llamar al cliente.
                </Typography>
                <TextField
                    type="datetime-local"
                    label="Fecha y hora"
                    fullWidth
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    InputLabelProps={{ shrink: true }}
                    helperText={veHint(date)}
                />
            </DialogContent>
            <DialogActions>
                <ButtonCustom variant="outlined" onClick={onClose} disabled={saving}>Cancelar</ButtonCustom>
                <ButtonCustom variant="contained" onClick={handleSave} disabled={saving}>{saving ? "Guardando…" : "Guardar"}</ButtonCustom>
            </DialogActions>
        </>
    );
};

export const ReminderDialog: FC<FormProps & { open: boolean }> = ({ open, ...form }) => {
    const [saving, setSaving] = useState(false);
    return (
        // Mientras guarda no se cierra al tocar afuera: si el servidor lo niega, lo escrito sigue ahí
        <Dialog open={open} onClose={saving ? undefined : form.onClose} fullWidth maxWidth="xs">
            <ReminderForm {...form} saving={saving} setSaving={setSaving} />
        </Dialog>
    );
};
