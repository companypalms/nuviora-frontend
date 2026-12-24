// src/components/calendar/DaySheet.tsx
// La lista de un día, al tocarlo en la semana o en el mes (24/12/2026): todo lo suyo por hora. Tocar una cosa abre su ventana;
// «Abrir ese día» lo muestra completo.
import React, { FC } from "react";
import { Box, Button, Dialog, IconButton, Skeleton, Stack, Typography } from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../ui/design";
import { CalendarItem, cap, longDate, minutesText, planKey } from "./calendar";
import { DayLine } from "./WeekBoard";
import { DayView, byHour, minutesOf, pendingOf } from "./views";

export const DaySheet: FC<{ day: DayView; onClose: () => void; onOpen: (item: CalendarItem, date: string) => void; onGo: (date: string) => void; onNew: (date: string) => void }> = ({ day, onClose, onOpen, onGo, onNew }) => {
    const t = useTokens();
    const items = byHour(day.items ?? []);
    const left = minutesOf(pendingOf(items));
    const done = items.filter((i) => i.status === "done").length;
    const off = day.off ? `${cap(day.off)}: no se trabaja.` : "";
    const sum = !items.length ? (day.off ? "" : "No hay nada anotado.") : day.past ? `Hiciste ${done} de ${items.length}.` : `${plural(items.length, "cosa", "cosas")}${left ? ` · faltan ~${minutesText(left)}` : ""}`;
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="dia-lista" PaperProps={{ sx: { ...geist, color: t.ink, bgcolor: t.card, borderRadius: { xs: "16px 16px 0 0", sm: "12px" }, ...{ m: { xs: 0, sm: 4 }, width: { xs: "100%", sm: "calc(100% - 64px)" } } } }}
            sx={{ "& .MuiDialog-container": { alignItems: { xs: "flex-end", sm: "center" } } }}>
            <Stack direction="row" alignItems="flex-start" sx={{ px: 2.5, pt: 1.5 }}>
                <Box sx={{ flex: 1, minWidth: 0, pt: 0.75 }}>
                    <Typography id="dia-lista" component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>{cap(longDate(day.date))}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>{day.items ? [off, sum].filter(Boolean).join(" ") : "Cargando…"}</Typography>
                </Box>
                <IconButton onClick={onClose} aria-label="Cerrar" sx={{ width: 44, height: 44, mr: -1 }}><CloseRounded /></IconButton>
            </Stack>
            <Box sx={{ px: 2.5, mt: 1.25, overflowY: "auto" }}>
                {!day.items ? <Skeleton height={48} /> : items.map((i) => <DayLine key={planKey(i)} item={i} onOpen={() => onOpen(i, day.date)} />)}
            </Box>
            <Stack direction="row" gap={1} sx={{ px: 2.5, py: 2, "& .MuiButton-root": { flex: { xs: 1, sm: "none" } } }}>
                <Button variant="contained" disableElevation onClick={() => onGo(day.date)} sx={{ ...inkSx(t), ...tapSx }}>Abrir ese día</Button>
                {!day.past && <Button variant="outlined" startIcon={<AddRounded />} onClick={() => onNew(day.date)} sx={{ ...lineSx(t), ...tapSx }}>Anotar</Button>}
            </Stack>
        </Dialog>
    );
};
