// src/components/orders/custody/CustodyMorningGate.tsx
// .202 (dueño, 05/12/2026: "si al día siguiente hay productos sin entregar, le sale un pop-up gigante a la agencia, que tenga
// que decir si llegaron esos productos, sí o no… y los que no, les pregunta por qué, les puede dar un plazo extra"): la
// ventana de la mañana. Sale en cualquier pantalla de la agencia y no se cierra hasta responder cada pieza que venció ayer.
// «No ha llegado» da un solo plazo extra (hasta el cierre de hoy); «Se perdió o se dañó en la calle» lo decide el dueño, y
// «La tiene el cliente» le avisa al dueño en el momento.
// .224: cada pieza dice qué motorizado la tenía («Lo tiene: Pedro»), y lo de la calle, con quién salió.
// S1 (dueño, 15/12/2026): también pregunta por las piezas «Por confirmar» (un pedido que volvió de la calle como novedad o
// reprogramado y la sigue apartando): «Sí, está aquí» solo anota que volvió a la bodega; no se marcan dañadas.
// P1S2 (S2, dueño 15/12/2026 con la recomendada): «Vino dañada» pide una foto, y el plazo extra solo se gana respondiendo a
// tiempo: la pieza que ya venció sin respuesta no lo tiene (el texto lo dice).
import { useCallback, useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, Stack, TextField, Typography } from "@mui/material";
import { CheckRounded, PhotoCameraOutlined } from "@mui/icons-material";
import { toast } from "react-toastify";
import { usePermissions } from "../../../hooks/usePermissions";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { Dot } from "../../ui/designParts";
import { CUSTODY_EVENT, HOLD, NO_RIDER, REASONS, custodyApi, pieceLabel, type CustodyPiece, type MorningStreet } from "./custodyApi";
import { useMorningGate } from "./riderBarStore";

type Answer = { arrived?: boolean; damaged?: boolean; reason?: string; note?: string };

export const CustodyMorningGate = () => {
    const { isAgency } = usePermissions();
    const t = useTokens();
    const [pieces, setPieces] = useState<CustodyPiece[]>([]);
    const [street, setStreet] = useState<MorningStreet[]>([]);
    const [answers, setAnswers] = useState<Record<number, Answer>>({});
    const [errors, setErrors] = useState<Record<number, string>>({});
    const [saving, setSaving] = useState(false);
    // P1S2 (S2): la foto de cada pieza que vino dañada: subiendo o lista
    const [photos, setPhotos] = useState<Record<number, "uploading" | "ok">>({});
    const setMorningOpen = useMorningGate((s) => s.setOpen);
    const open = isAgency && pieces.length > 0;

    // Revisión de la S10: mientras esta ventana está abierta, la pregunta de un número espera (nunca dos ventanas a la vez)
    useEffect(() => {
        setMorningOpen(open);
        return () => setMorningOpen(false);
    }, [open, setMorningOpen]);

    const load = useCallback(async () => {
        if (!isAgency) return;
        const res = await custodyApi.morning();
        if (res.ok && res.data) {
            setPieces(res.data.pieces);
            setStreet(res.data.street);
        }
    }, [isAgency]);

    useEffect(() => {
        load();
        const onFocus = () => load();
        window.addEventListener("focus", onFocus);
        const timer = window.setInterval(() => document.visibilityState === "visible" && load(), 5 * 60_000);
        return () => {
            window.removeEventListener("focus", onFocus);
            window.clearInterval(timer);
        };
    }, [load]);

    if (!open) return null;

    const set = (id: number, patch: Answer) => {
        setAnswers((a) => ({ ...a, [id]: { ...a[id], ...patch } }));
        setErrors((e) => {
            const next = { ...e };
            delete next[id];
            return next;
        });
    };
    const answered = pieces.filter((p) => answers[p.id]?.arrived !== undefined).length;
    // Revisión de la P1S2 (las tres revisiones, ALTA): la foto la pide la dañada y también la pieza que se retiró en un cambio,
    // aunque llegue bien (como «Por recibir»: ReturnsColumn). Antes la ventana solo la pedía si se marcaba dañada, el servidor
    // respondía «Toma una foto…» y la ventana, que no se cierra, dejaba a la agencia trabada
    const needsPhoto = (p: CustodyPiece, a: Answer | undefined) => !!a?.arrived && p.kind !== HOLD && (!!a.damaged || p.kind === "exchange");
    const upload = async (id: number, file: File | undefined) => {
        if (!file) return;
        setPhotos((m) => ({ ...m, [id]: "uploading" }));
        const res = await custodyApi.photo(id, file);
        if (!res.ok) {
            toast.error(res.message);
            setPhotos((m) => {
                const next = { ...m };
                delete next[id];
                return next;
            });
            return;
        }
        setPhotos((m) => ({ ...m, [id]: "ok" }));
        setErrors((e) => {
            const next = { ...e };
            delete next[id];
            return next;
        });
    };

    const save = async () => {
        const problems: Record<number, string> = {};
        for (const p of pieces) {
            const a = answers[p.id];
            if (a?.arrived === undefined) problems[p.id] = "Responde si llegó o no.";
            else if (needsPhoto(p, a) && photos[p.id] !== "ok" && !p.photo_fresh)
                problems[p.id] = a.damaged ? "Toma una foto de la pieza dañada." : "Toma una foto de la pieza que se retiró en el cambio.";
            else if (!a.arrived && !a.reason) problems[p.id] = "Elige por qué no ha llegado.";
            else if (!a.arrived && a.reason === "other" && !a.note?.trim()) problems[p.id] = "Escribe qué pasó.";
        }
        if (Object.keys(problems).length > 0) {
            setErrors(problems);
            return;
        }
        setSaving(true);
        const res = await custodyApi.answer(pieces.map((p) => ({ case_id: p.id, arrived: !!answers[p.id].arrived, damaged: !!answers[p.id].damaged,
            reason: answers[p.id].reason, note: answers[p.id].note?.trim() || undefined })));
        setSaving(false);
        if (!res.ok) {
            const server: Record<number, string> = {};
            Object.entries(res.errors ?? {}).forEach(([id, msg]) => { server[Number(id)] = msg; });
            setErrors(server);
            toast.error(res.message);
            return;
        }
        toast.success(res.message);
        setAnswers({});
        setPhotos({});
        window.dispatchEvent(new Event(CUSTODY_EVENT));
        load();
    };

    return (
        <Dialog open fullWidth maxWidth="sm" disableEscapeKeyDown aria-labelledby="custody-morning-title"
            PaperProps={{ sx: { ...geist, borderRadius: "12px", p: { xs: 2, sm: 3 } } }}>
            <Typography id="custody-morning-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>
                Antes de empezar: ¿llegaron estas piezas?
            </Typography>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5, mb: 1.5 }}>
                Son de pedidos que no se entregaron. Responde cada una para seguir trabajando.
            </Typography>

            {pieces.map((p) => {
                const a = answers[p.id] ?? {};
                return (
                    <Box key={p.id} sx={{ borderTop: `1px solid ${t.line}`, py: 1.5 }}>
                        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={1}>
                            <Box sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{p.order} · {p.kind === HOLD ? "Por confirmar: " : ""}{pieceLabel(p)}</Typography>
                                <Typography sx={{ fontSize: 13, color: t.ink }}>{p.rider ? <>Lo tiene: <b>{p.rider}</b></> : NO_RIDER}</Typography>
                                <Typography sx={{ fontSize: 12, color: t.muted }}>{p.why}{p.left ? ` · salió ${p.left}` : ""}</Typography>
                                {p.kind === HOLD && <Typography sx={{ fontSize: 12, color: t.muted }}>El pedido la sigue apartando: dinos si la pieza volvió a la bodega.</Typography>}
                            </Box>
                            <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
                                <Button variant={a.arrived === true ? "contained" : "outlined"} disableElevation onClick={() => set(p.id, { arrived: true, reason: undefined })}
                                    aria-pressed={a.arrived === true} sx={{ ...(a.arrived === true ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none" }}>
                                    Sí, está aquí
                                </Button>
                                <Button variant={a.arrived === false ? "contained" : "outlined"} disableElevation onClick={() => set(p.id, { arrived: false, damaged: false })}
                                    aria-pressed={a.arrived === false} sx={{ ...(a.arrived === false ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none" }}>
                                    No ha llegado
                                </Button>
                            </Stack>
                        </Stack>

                        {a.arrived === true && p.kind !== HOLD && (
                            <Button size="small" onClick={() => set(p.id, { damaged: !a.damaged })} aria-pressed={!!a.damaged}
                                sx={{ mt: 1, textTransform: "none", color: a.damaged ? t.amber : t.muted, px: 0 }}>
                                {a.damaged ? "Vino dañada (lo decide el dueño) · cambiar" : "¿Vino dañada? Tócalo"}
                            </Button>
                        )}
                        {/* P1S2 (S2): la dañada y la pieza de un cambio, con su foto */}
                        {needsPhoto(p, a) && (
                            <Box sx={{ mt: 0.5 }}>
                                <Button component="label" size="small" variant="outlined" disabled={photos[p.id] === "uploading"}
                                    startIcon={photos[p.id] === "uploading" ? <CircularProgress size={14} /> : photos[p.id] === "ok" || p.photo_fresh ? <CheckRounded /> : <PhotoCameraOutlined />}
                                    sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>
                                    {photos[p.id] === "uploading" ? "Subiendo la foto…" : photos[p.id] === "ok" || p.photo_fresh ? "Foto lista · cambiar"
                                        : a.damaged ? "Tomar foto de la pieza dañada" : "Tomar foto de la pieza del cambio"}
                                    <input hidden type="file" accept="image/*" capture="environment"
                                        onChange={(e) => { upload(p.id, e.target.files?.[0]); e.target.value = ""; }} />
                                </Button>
                            </Box>
                        )}

                        {a.arrived === false && (
                            <Box sx={{ bgcolor: t.soft, borderRadius: "8px", p: 1.5, mt: 1 }}>
                                <Typography sx={{ fontSize: 13, mb: 1 }}>¿Por qué no ha llegado?</Typography>
                                <Stack direction="row" flexWrap="wrap" gap={1}>
                                    {REASONS.map((r) => (
                                        <Button key={r.key} variant={a.reason === r.key ? "contained" : "outlined"} disableElevation onClick={() => set(p.id, { reason: r.key })}
                                            aria-pressed={a.reason === r.key} sx={{ ...(a.reason === r.key ? inkSx(t) : lineSx(t)), textTransform: "none", fontSize: 13 }}>
                                            {r.label}
                                        </Button>
                                    ))}
                                </Stack>
                                {a.reason && (
                                    <TextField fullWidth size="small" sx={{ mt: 1.5 }} value={a.note ?? ""} onChange={(e) => set(p.id, { note: e.target.value })}
                                        label={a.reason === "other" ? "¿Qué pasó?" : "¿Algo más? (opcional)"} inputProps={{ maxLength: 300 }} />
                                )}
                                {a.reason && (
                                    <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ mt: 1 }}>
                                        <Box sx={{ mt: "5px" }}><Dot color={a.reason === "lost_street" || a.reason === "client_has" ? t.red : t.amber} size={8} /></Box>
                                        <Typography sx={{ fontSize: 13, color: t.ink }}>
                                            {a.reason === "lost_street" ? "Lo decide el dueño." : a.reason === "client_has"
                                                ? "Le avisamos al dueño ahora: puede ser una entrega sin marcar."
                                                // P1S2 (S2): el plazo extra solo se gana respondiendo a tiempo
                                                : p.status === "late" ? "Ya venció sin respuesta: no hay plazo extra. Te lo recordamos cada hora y le avisamos al dueño."
                                                : "Tienes plazo hasta el cierre de hoy. Si no llega, te lo recordamos cada hora y le avisamos al dueño."}
                                        </Typography>
                                    </Stack>
                                )}
                            </Box>
                        )}
                        {errors[p.id] && <Typography role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.75 }}>{errors[p.id]}</Typography>}
                    </Box>
                );
            })}

            {street.length > 0 && (
                <Box sx={{ borderTop: `1px solid ${t.line}`, pt: 1.5 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                        {plural(street.length, "pedido de días anteriores sigue en la calle", "pedidos de días anteriores siguen en la calle")}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: t.muted, mb: 0.5 }}>Resuélvelos en el Kanban: márcalos «Entregado» o reporta la novedad.</Typography>
                    {street.slice(0, 8).map((o) => (
                        <Typography key={o.id} sx={{ fontSize: 13 }}>#{o.name.replace(/^#/, "")} · {o.rider || NO_RIDER} · {o.status} desde el {o.since}{o.product ? ` · ${o.product}` : ""}</Typography>
                    ))}
                </Box>
            )}

            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 2 }}>
                <Typography sx={{ fontSize: 13, color: t.muted }} role="status">{answered} de {pieces.length} respondidas</Typography>
                <Button variant="contained" disableElevation onClick={save} disabled={saving} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                    {saving ? "Guardando…" : "Guardar y seguir"}
                </Button>
            </Stack>
        </Dialog>
    );
};
