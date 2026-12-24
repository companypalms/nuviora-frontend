// src/components/orders/custody/PickupGate.tsx
// .298 (dueño, 23/12/2026; ficha del chofer, punto 3): la firma de la agencia que entrega. Cuando el chofer recoge en su bodega, le
// sale «El chofer dice que se llevó… ¿Es así?». «Sí» lo cierra; «No» pide cuántas le dio de cada una, y lo decide el dueño. No frena
// nada: «Después» la quita hasta que vuelva a entrar, y si no contesta en un día, vale lo del chofer. No dice a dónde van.
// 24/12/2026: aquí sale también, primero, lo que el chofer dice de una pieza mala (BadPieceQuestion): él está ahí esperando.
// Pregunta sola cada medio minuto, y sale después de la ventana de la mañana, nunca a la vez (como ShelfCheckGate).
import { useCallback, useEffect, useState } from "react";
import { Box, Button, Dialog, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { usePermissions } from "../../../hooks/usePermissions";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../../ui/design";
import { TextAction } from "../../ui/designParts";
import { BadPieceQuestion } from "./BadPieceQuestion";
import { type BadQuestion, CUSTODY_EVENT, type PickupQuestion, custodyApi } from "./custodyApi";
import { useMorningGate, useRiderBar } from "./riderBarStore";

const later = new Set<number>(); // «Después»: hasta que vuelva a cargar la página
const badLater = new Map<number, number>(); // el chofer está esperando: vuelve a salir a los 10 minutos
const BAD_LATER = 10 * 60_000;

export const PickupGate = () => {
    const { isAgency } = usePermissions();
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const morningOpen = useMorningGate((s) => s.open);
    const shelfCheck = useRiderBar((s) => !!s.data?.shelf_check);
    const [asked, setAsked] = useState<PickupQuestion | null>(null);
    const [values, setValues] = useState<Record<string, string> | null>(null); // null: todavía no dijo que no
    const [saving, setSaving] = useState(false);
    const [bad, setBad] = useState<BadQuestion | null>(null);

    const load = useCallback(async () => {
        if (document.visibilityState !== "visible") return;
        const [res, pieces] = await Promise.all([custodyApi.pickups(), custodyApi.badQuestions()]);
        if (pieces.ok && Array.isArray(pieces.data)) {
            const free = pieces.data.filter((q) => Date.now() - (badLater.get(q.id) ?? 0) > BAD_LATER);
            setBad((now) => free.find((q) => q.id === now?.id) ?? free[0] ?? null);
        }
        if (res.ok && Array.isArray(res.data)) setAsked((now) => res.data!.find((q) => q.id === now?.id) ?? res.data!.find((q) => !later.has(q.id)) ?? null);
    }, []);
    useEffect(() => {
        if (!isAgency) return;
        void load();
        const timer = setInterval(load, 30_000);
        document.addEventListener("visibilitychange", load);
        return () => { clearInterval(timer); document.removeEventListener("visibilitychange", load); };
    }, [isAgency, load]);
    useEffect(() => setValues(null), [asked?.id]);

    if (!isAgency || morningOpen || shelfCheck) return null;
    if (bad) return <BadPieceQuestion key={bad.id} asked={bad} onDone={() => { setBad(null); void load(); }} onLater={() => { badLater.set(bad.id, Date.now()); setBad(null); void load(); }} />;
    if (!asked) return null;

    const missing = values ? asked.items.some((i) => (values[i.item] ?? "") === "") : false;
    const send = async (counts?: { item: string; quantity: number }[]) => {
        setSaving(true);
        const res = await custodyApi.answerPickup(asked.id, counts);
        setSaving(false);
        if (!res.ok) { toast.error(res.message); void load(); return; }
        toast.success(res.message);
        setAsked(null);
        window.dispatchEvent(new Event(CUSTODY_EVENT));
        void load();
    };
    const label = (i: PickupQuestion["items"][number]) => (i.size ? `${i.product}, talla ${i.size}` : i.product);
    const ring = { "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: "2px" } };

    return (
        <Dialog open fullScreen={phone} fullWidth maxWidth="xs" aria-labelledby="pickup-title" PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); if (values && !missing && !saving) void send(asked.items.map((i) => ({ item: i.item, quantity: Number(values[i.item]) }))); }}
                sx={{ p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", gap: 2, height: phone ? "100%" : "auto", color: t.ink }}>
                <Box>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>El chofer de Nuviora recogió en tu bodega · {asked.when}</Typography>
                    <Typography id="pickup-title" component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>{values ? "¿Cuántas le diste?" : "El chofer dice que se llevó esto. ¿Es así?"}</Typography>
                </Box>
                <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, flex: phone ? 1 : "none", overflowY: "auto" }}>
                    {asked.items.map((i) => (
                        <Box component="li" key={i.item} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, py: 1.25, borderBottom: `1px solid ${t.line}`, fontSize: 15 }}>
                            <Box>{label(i)}{values && <Typography sx={{ fontSize: 12, color: t.muted }}>El chofer dice {i.quantity}</Typography>}</Box>
                            {values
                                ? <TextField size="small" value={values[i.item] ?? ""} sx={{ width: 96 }} onChange={(e) => setValues((v) => ({ ...v, [i.item]: e.target.value.replace(/\D/g, "").slice(0, 5) }))}
                                    inputProps={{ inputMode: "numeric", pattern: "[0-9]*", "aria-label": `${label(i)}: cuántas le diste` }} />
                                : <b>{i.quantity}</b>}
                        </Box>
                    ))}
                </Box>
                {values ? (
                    <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end">
                        <Button onClick={() => setValues(null)} disabled={saving} variant="outlined" sx={{ ...lineSx(t), ...tapSx, ...ring, textTransform: "none" }}>Volver</Button>
                        <Button type="submit" disabled={saving || missing} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, ...ring, textTransform: "none", fontWeight: 600 }}>{saving ? "Guardando…" : "Enviar"}</Button>
                    </Stack>
                ) : (
                    <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between">
                        <TextAction onClick={() => { later.add(asked.id); setAsked(null); }} disabled={saving} sx={{ fontSize: 13, alignSelf: "center", minHeight: { xs: 48, sm: "auto" } }}>Después</TextAction>
                        <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1}>
                            <Button onClick={() => setValues({})} disabled={saving} variant="outlined" sx={{ ...lineSx(t), ...tapSx, ...ring, textTransform: "none" }}>No</Button>
                            <Button onClick={() => void send()} disabled={saving} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, ...ring, textTransform: "none", fontWeight: 600 }}>{saving ? "Guardando…" : "Sí, es así"}</Button>
                        </Stack>
                    </Stack>
                )}
            </Box>
        </Dialog>
    );
};
