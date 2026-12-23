// src/components/orders/CourierShipmentSection.tsx
// Envío por agencia de encomiendas (Fran, audios del 2026-10-12): con el check, el link de Maps de la orden es el de la
// oficina de donde sale la encomienda, y aparte van los datos que pide la empresa: cédula, nombre y teléfono de quien la
// recibe. La vendedora y administración los editan; la agencia los ve, porque es quien lleva el paquete a la oficina.
import React, { useState } from "react";
import { Box, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { badForCourier } from "./payment_method/courierMethods";
import { LOSES_PREPAID_ASK_COURIER, losesPrepaid } from "./payment_method/prepaidToCash";
import { COURIER_COMPANIES, COURIER_EDITORS as EDITORS } from "../../lib/courier";

type CourierOrder = {
    id: number;
    courier_shipment?: boolean | null;
    courier_recipient_name?: string | null;
    courier_recipient_id_number?: string | null;
    courier_recipient_phone?: string | null;
    courier_company?: string | null;
    courier_office?: string | null;
    prepaid?: { source?: string } | null;
    payments?: { method: string }[] | null;
    client?: { first_name?: string | null; last_name?: string | null; phone?: string | null } | null;
};

const defaults = (order: CourierOrder) => ({
    name: order.courier_recipient_name ?? [order.client?.first_name, order.client?.last_name].filter(Boolean).join(" "),
    idNumber: order.courier_recipient_id_number ?? "",
    phone: order.courier_recipient_phone ?? order.client?.phone ?? "",
    company: order.courier_company ?? "",
    office: order.courier_office ?? "",
});

type Props = { order: CourierOrder; user: { role?: { description?: string } | null }; onSaved: (order: unknown) => void; dense?: boolean };

// Al abrir otra orden, o cuando se guardan sus datos, el formulario vuelve a empezar con lo que tiene la orden (sin borrar
// lo que se está escribiendo cuando la orden se actualiza por otra cosa)
export const CourierShipmentSection: React.FC<Props> = (props) => (
    <CourierShipmentForm key={[props.order.id, props.order.courier_shipment, props.order.courier_recipient_name, props.order.courier_recipient_id_number, props.order.courier_recipient_phone, props.order.courier_company, props.order.courier_office].join("|")} {...props} />
);

const CourierShipmentForm: React.FC<Props> = ({ order, user, onSaved, dense }) => {
    const canEdit = EDITORS.includes(user.role?.description ?? "");
    const [checked, setChecked] = useState<boolean>(!!order.courier_shipment);
    const [form, setForm] = useState(defaults(order));
    const [saving, setSaving] = useState(false);

    const save = async (shipment: boolean) => {
        setSaving(true);
        try {
            const body = shipment
                ? { courier_shipment: true, courier_recipient_name: form.name, courier_recipient_id_number: form.idNumber, courier_recipient_phone: form.phone,
                    courier_company: form.company || null, courier_office: form.office.trim() || null }
                : { courier_shipment: false };
            const { status, response } = await request(`/orders/${order.id}/courier`, "PUT", body);
            const data = await response.json().catch(() => null);
            if (status === 200) {
                toast.success(data?.message ?? "Guardado.");
                onSaved(data.order);
            } else {
                toast.error(data?.message ?? "No se pudieron guardar los datos de la encomienda.");
                if (!shipment) setChecked(true);
            }
        } catch {
            toast.error("No se logró conectar con el servidor.");
        } finally { setSaving(false); }
    };

    // .112: quien no los edita (la agencia) los ve arriba de todo, en CourierBox
    if (!canEdit) return null;

    const complete = form.name.trim() !== "" && form.idNumber.trim() !== "" && form.phone.trim() !== "";
    return (
        <Box>
            <FormControlLabel
                control={<Checkbox checked={checked} disabled={saving} onChange={(e) => {
                    // dueño, 23/12/2026: una encomienda no se paga en efectivo: se avisa antes de llenar los datos (el servidor también lo frena)
                    if (e.target.checked && !order.courier_shipment && badForCourier(order.payments)) {
                        toast.error("Este pedido tiene pagos que una encomienda no acepta. Se paga solo con dinero digital: primero corrige los pagos y después márcala.");
                        return;
                    }
                    // con los pagos en efectivo, a domicilio deja de estar «Ya pagó»: se pregunta antes, como en «Guardar Pagos»
                    if (!e.target.checked && order.courier_shipment && losesPrepaid({ ...order, courier_shipment: false }, order.payments ?? [])
                        && !window.confirm(LOSES_PREPAID_ASK_COURIER)) return;
                    setChecked(e.target.checked);
                    if (!e.target.checked && order.courier_shipment) save(false);
                }} />}
                label="Envío por agencia de encomiendas (MRW, Tealca, Zoom…)"
            />
            {checked && (
                <Stack spacing={1} sx={{ pl: { sm: 4 }, mt: 0.5 }}>
                    <Typography variant="caption" color="text.secondary">
                        En el link de ubicación pega el de Google Maps de la oficina de donde sale la encomienda. Estos son los datos que pide la empresa de encomiendas:
                    </Typography>
                    <Stack direction={{ xs: "column", sm: "row" }} gap={1}>
                        <TextField size={dense ? "small" : "medium"} label="Nombre de quien recibe" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} fullWidth inputProps={{ maxLength: 150 }} />
                        <TextField size={dense ? "small" : "medium"} label="Cédula" value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} placeholder="V-12345678" sx={{ minWidth: { sm: 170 } }} inputProps={{ maxLength: 30 }} />
                        <TextField size={dense ? "small" : "medium"} label="Teléfono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} sx={{ minWidth: { sm: 170 } }} inputProps={{ maxLength: 40, inputMode: "tel" }} />
                    </Stack>
                    {/* .168: la empresa y la oficina donde retira (opcionales) */}
                    <Stack direction={{ xs: "column", sm: "row" }} gap={1}>
                        <TextField select size={dense ? "small" : "medium"} label="Empresa" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} sx={{ minWidth: { sm: 170 } }}>
                            <MenuItem value="">Otra o sin elegir</MenuItem>
                            {COURIER_COMPANIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                        </TextField>
                        <TextField size={dense ? "small" : "medium"} label="Oficina donde retira" value={form.office} onChange={(e) => setForm({ ...form, office: e.target.value })}
                            placeholder="MRW Alto Barinas, Barinas" fullWidth inputProps={{ maxLength: 300 }} />
                    </Stack>
                    <Box>
                        <Button variant="contained" size="small" disabled={saving || !complete} onClick={() => save(true)}>Guardar datos de la encomienda</Button>
                    </Box>
                </Stack>
            )}
        </Box>
    );
};
