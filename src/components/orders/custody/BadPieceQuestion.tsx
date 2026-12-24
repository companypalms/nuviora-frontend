// src/components/orders/custody/BadPieceQuestion.tsx
// El chofer y la agencia se ponen de acuerdo (dueño, 24/12/2026: «los dos tienen que marcar que está buena… solo exclusivamente si el
// almacén no quiere marcarlo como buena, ahí sí, pues me llega una notificación»). La pregunta: «¿Está buena esta pieza?». «Sí» la
// devuelve a la venta sola; «No» pide por qué. Si la busca y no se la dieron: «¿La tienes?». La abre PickupGate.
import { useEffect, useState } from "react";
import { Box, Button, Chip, Dialog, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../../ui/design";
import { TextAction } from "../../ui/designParts";
import { type BadQuestion, CUSTODY_EVENT, custodyApi } from "./custodyApi";

const WHY = { good: ["Está rota", "Le falta algo", "No funciona", "Está sucia o abierta"], missing: ["No la encuentro", "Ya se la llevaron", "Se vendió"] };

const Shot = ({ id, who, label }: { id: number; who: "agency" | "driver"; label: string }) => {
    const t = useTokens();
    const [url, setUrl] = useState<string | null>(null);
    useEffect(() => {
        let here = true;
        let mine: string | null = null;
        void custodyApi.badPhoto(id, who).then((u) => { mine = u; if (here) setUrl(u); else if (u) URL.revokeObjectURL(u); });
        return () => { here = false; if (mine) URL.revokeObjectURL(mine); };
    }, [id, who]);
    return (
        <Box component="figure" sx={{ m: 0, flex: 1, minWidth: 0 }}>
            <Box sx={{ height: 180, borderRadius: "10px", bgcolor: t.soft, overflow: "hidden" }}>{url && <Box component="img" src={url} alt={label} sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}</Box>
            <Typography component="figcaption" sx={{ fontSize: 12, color: t.muted, mt: 0.5 }}>{label}</Typography>
        </Box>
    );
};

export const BadPieceQuestion = ({ asked, onDone, onLater }: { asked: BadQuestion; onDone: () => void; onLater: () => void }) => {
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const [why, setWhy] = useState<string | null>(null); // null: todavía no dijo que no
    const [saving, setSaving] = useState(false);
    const good = asked.said === "good";
    const name = asked.size ? `${asked.product}, talla ${asked.size}` : asked.product;
    const send = async (ok: boolean) => {
        setSaving(true);
        const res = await custodyApi.answerBad(asked.id, ok, ok ? undefined : why?.trim());
        setSaving(false);
        if (res.ok) toast.success(res.message); else toast.error(res.message);
        window.dispatchEvent(new Event(CUSTODY_EVENT));
        onDone(); // si no se pudo (ya estaba contestada), se vuelve a preguntar qué falta
    };
    const ring = { "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: "2px" } };
    const line = { ...lineSx(t), ...tapSx, ...ring, textTransform: "none" } as const;
    const ink = { ...inkSx(t), ...tapSx, ...ring, textTransform: "none", fontWeight: 600 } as const;
    const ready = (why ?? "").trim().length >= 3;

    return (
        <Dialog open fullScreen={phone} fullWidth maxWidth="xs" aria-labelledby="bad-title" PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); if (why !== null && ready && !saving) void send(false); }}
                sx={{ p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", gap: 2, height: phone ? "100%" : "auto", color: t.ink, minHeight: 0 }}>
                <Box>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>El chofer de Nuviora revisó tus piezas malas · {asked.when}</Typography>
                    <Typography id="bad-title" component="h2" sx={{ fontSize: 20, fontWeight: 600, mt: 0.25 }}>
                        {why !== null ? (good ? "¿Por qué está mala?" : "¿Qué pasó con ella?") : good ? "El chofer dice que está buena. ¿Es así?" : "El chofer busca esta pieza. ¿La tienes?"}
                    </Typography>
                </Box>
                <Box sx={{ flex: phone ? 1 : "none", overflowY: "auto", display: "flex", flexDirection: "column", gap: 1.5, minHeight: 0 }}>
                    <Typography sx={{ fontSize: 16, fontWeight: 600, overflowWrap: "anywhere" }}>{name}</Typography>
                    {why === null ? (
                        <>
                            {good && asked.why && <Typography sx={{ fontSize: 15 }}>Dice: «{asked.why}»</Typography>}
                            {(asked.agency_photo || asked.driver_photo) && (
                                <Stack direction="row" spacing={1}>
                                    {asked.agency_photo && <Shot id={asked.id} who="agency" label="Tu foto" />}
                                    {asked.driver_photo && <Shot id={asked.id} who="driver" label="La foto del chofer" />}
                                </Stack>
                            )}
                            <Typography sx={{ fontSize: 14, color: t.muted }}>{good ? "Mírala otra vez. Si dices que sí, vuelve a la venta: ponla con las buenas." : "Si la tienes, dásela al chofer. Si ya se fue, la pide en su próximo viaje."}</Typography>
                        </>
                    ) : (
                        <>
                            <Stack direction="row" flexWrap="wrap" gap={1}>
                                {WHY[asked.said].map((w) => <Chip key={w} label={w} onClick={() => setWhy(w)} variant="outlined" aria-pressed={why === w} sx={{ height: 40, fontSize: 14, borderRadius: "20px", ...(why === w ? { bgcolor: t.ink, color: t.onInk, "&:hover": { bgcolor: `${t.ink} !important` } } : { color: t.ink, borderColor: t.line }) }} />)}
                            </Stack>
                            <TextField label="O escríbelo" size="small" multiline minRows={2} value={why} onChange={(e) => setWhy(e.target.value)} inputProps={{ maxLength: 300 }} sx={{ mt: 0.75 }} />
                        </>
                    )}
                </Box>
                {why !== null ? (
                    <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end">
                        <Button onClick={() => setWhy(null)} disabled={saving} variant="outlined" sx={line}>Volver</Button>
                        <Button type="submit" disabled={saving || !ready} disableElevation variant="contained" sx={ink}>{saving ? "Guardando…" : "Enviar"}</Button>
                    </Stack>
                ) : (
                    <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between">
                        <TextAction onClick={onLater} disabled={saving} sx={{ fontSize: 13, alignSelf: "center", minHeight: { xs: 48, sm: "auto" } }}>Después</TextAction>
                        <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1}>
                            <Button onClick={() => setWhy("")} disabled={saving} variant="outlined" sx={line}>{good ? "No, está mala" : "No la tengo"}</Button>
                            <Button onClick={() => void send(true)} disabled={saving} disableElevation variant="contained" sx={ink}>{saving ? "Guardando…" : good ? "Sí, está buena" : "Sí, aquí está"}</Button>
                        </Stack>
                    </Stack>
                )}
            </Box>
        </Dialog>
    );
};
