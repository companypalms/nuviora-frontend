// src/components/orders/custody/ShelfCheckGate.tsx
// S10, la pregunta de un número (estudio de seguridad, S10 punto 3; dueño, 15/12/2026: «vamos a hacerlo ya»): después de
// confirmar que llegó una devolución, a veces (siempre en un producto nuevo, como Wake Easy o la tabla Push Up; 1 de cada 5 en
// los demás) la agencia responde «¿Cuántas Wake Easy tienes ahora en el estante?». Nunca ve el número del sistema. Si no
// cuadra, o toca «No puedo contar ahora», le queda un conteo corto de ese producto en «Por recibir» (nunca se traba).
// La pregunta viaja con la barra de la agencia (GET /custody/rider-bar → shelf_check): sale en cualquier pantalla, también en
// la vista Lite, y vuelve a salir hasta que la responda. Sin montos.
// Revisión de la S10: sale después del aviso de «Novedades» y de la ventana de la mañana, nunca a la vez (va dentro de
// AnnouncementGate y espera a useMorningGate). Respondida (o ya sin nada que responder: done), se cierra en el momento, sin
// esperar a que la barra se ponga al día.
import { useEffect, useRef, useState } from "react";
import { Box, Button, Dialog, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { usePermissions } from "../../../hooks/usePermissions";
import { useUserStore } from "../../../store/user/UserStore";
import { geist, inkSx, tapSx, useTokens } from "../../ui/design";
import { TextAction } from "../../ui/designParts";
import { CUSTODY_EVENT, custodyApi } from "./custodyApi";
import { useMorningGate, useRiderBar } from "./riderBarStore";

export const ShelfCheckGate = () => {
    const { isAgency } = usePermissions();
    const userId = useUserStore((s) => s.user?.id ?? 0);
    const check = useRiderBar((s) => (s.forUser === userId ? s.data?.shelf_check ?? null : null));
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [value, setValue] = useState("");
    const [saving, setSaving] = useState(false);
    const [answered, setAnswered] = useState<number | null>(null);
    const morningOpen = useMorningGate((s) => s.open);
    const shownFor = useRef<number | null>(null);

    // Una pregunta nueva empieza con el campo vacío
    useEffect(() => {
        if (check && shownFor.current !== check.id) {
            shownFor.current = check.id;
            setValue("");
        }
    }, [check]);

    if (!isAgency || !check || morningOpen || answered === check.id) return null;

    const send = async (quantity: number | null) => {
        if (quantity === null && !window.confirm(`Te va a quedar un conteo corto de ${check.product} en «Por recibir». ¿Seguro que ahora no puedes contar?`)) return;
        setSaving(true);
        const res = await custodyApi.answerShelfCheck(check.id, quantity);
        setSaving(false);
        if (res.ok || res.data?.done) {
            setAnswered(check.id);
            window.dispatchEvent(new Event(CUSTODY_EVENT));
        }
        if (res.ok) toast.success(res.message);
        else if (!res.data?.done) toast.error(res.message);
    };

    const typed = value.trim() !== "";

    return (
        <Dialog open fullScreen={phone} fullWidth maxWidth="xs" aria-labelledby="shelf-check-title" aria-describedby="shelf-check-help"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <Box component="form" noValidate
                onSubmit={(e) => { e.preventDefault(); if (typed && !saving) send(Number(value)); }}
                sx={{ p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", gap: 2, height: phone ? "100%" : "auto", color: t.ink }}>
                <Box>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>Una pregunta rápida</Typography>
                    <Typography id="shelf-check-title" component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>{check.question}</Typography>
                    <Typography id="shelf-check-help" sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{check.help}</Typography>
                </Box>
                <TextField
                    autoFocus
                    label="Piezas en el estante"
                    value={value}
                    onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 5))}
                    inputProps={{ inputMode: "numeric", pattern: "[0-9]*", "aria-label": `${check.question} Escribe el número (0 si no hay ninguna).` }}
                    helperText="Escribe el número que contaste (0 si no hay ninguna)."
                />
                <Box sx={{ flex: phone ? 1 : "none" }} />
                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between">
                    <TextAction onClick={() => send(null)} disabled={saving} sx={{ fontSize: 13, alignSelf: { xs: "center", sm: "auto" }, minHeight: { xs: 48, sm: "auto" } }}>
                        No puedo contar ahora
                    </TextAction>
                    <Button type="submit" disabled={saving || !typed} disableElevation variant="contained"
                        sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                        {saving ? "Guardando…" : "Listo"}
                    </Button>
                </Stack>
            </Box>
        </Dialog>
    );
};
