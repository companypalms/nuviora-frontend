// src/components/orders/riders/MyRiders.tsx
// S6 «Mis motorizados» (dueño, 15/12/2026, con la recomendada de la pregunta 13: «lo agrega la agencia»): la lista de la agencia,
// con sus nombres, que ella misma administra: agregar, corregir y quitar (no se puede quitar a uno que todavía tiene piezas por
// devolver o un pedido en la calle: el servidor lo dice). Un motorizado frenado (S7) sale con su punto rojo y su palabra. Se usa
// en la pantalla «Mis motorizados» (menú de la agencia) y en una ventana que se abre desde «¿Qué motorizado lo lleva?» (así
// también la usa la agencia con la vista Lite). Sistema de diseño: Geist, tinta y grises; color solo para señales.
// Motorizado sin teléfono (dueño, 15/12/2026: «la agencia nada más debería colocar el nombre del motorizado… no es necesario el
// número de teléfono, simplemente el nombre del motorizado para que ellos puedan tener el orden»): solo el nombre.
import { useCallback, useEffect, useState } from "react";
import { Box, Button, Dialog, Skeleton, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { toast } from "react-toastify";
import { cardSx, geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { Dot, TextAction } from "../../ui/designParts";
import { cleanRiderName, riderNameProblem } from "../riderName";
import { ridersApi, type ListedRider, type RidersData } from "./ridersApi";
import { useMyRiders } from "./myRidersStore";

/**
 * Lo que respondió el servidor, para mostrarlo debajo del campo. Revisión de la .232 (.237): «Pedro ya está en tu lista…» salía solo
 * como aviso flotante (se va solo y en el celular tapa la pantalla); ahora también queda debajo del nombre, hasta que la
 * agencia lo cambie. «notice» (no se agregó a nadie: ámbar) o «error» (no se pudo: rojo).
 */
type FormMessage = { text: string; tone: "notice" | "error" };

/** El formulario de un motorizado (agregar o corregir): solo el nombre. */
const RiderForm = ({ initial, saving, onSave, onCancel, saveLabel, message, onTyping }: {
    initial?: { name: string }; saving: boolean; saveLabel: string;
    onSave: (name: string) => void; onCancel?: () => void;
    message?: FormMessage | null; onTyping?: () => void;
}) => {
    const t = useTokens();
    const [name, setName] = useState(initial?.name ?? "");
    const [error, setError] = useState<string | null>(null);
    const shown: FormMessage | null = error ? { text: error, tone: "error" } : message ?? null;
    const submit = () => {
        const clean = cleanRiderName(name);
        const problem = !clean ? "Escribe el nombre del motorizado." : riderNameProblem(clean);
        if (problem) {
            setError(problem);
            return;
        }
        onSave(clean);
    };

    return (
        <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <TextField size="small" fullWidth label="Nombre" value={name} onChange={(e) => { setName(e.target.value); setError(null); onTyping?.(); }}
                helperText="Si tienes dos con el mismo nombre, agrégale algo que los distinga, como «Pedro G.»."
                inputProps={{ maxLength: 70, autoComplete: "off" }} autoFocus />
            {shown?.tone === "error" && <Typography role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.75 }}>{shown.text}</Typography>}
            {shown?.tone === "notice" && (
                <Stack role="alert" direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 0.75 }}>
                    <Box sx={{ mt: "5px", flex: "none" }}><Dot color={t.amber} size={8} /></Box>
                    <Typography sx={{ fontSize: 13, color: t.ink }}>{shown.text}</Typography>
                </Stack>
            )}
            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1.25 }}>
                {onCancel && <Button variant="outlined" onClick={onCancel} disabled={saving} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>}
                <Button type="submit" variant="contained" disableElevation disabled={saving} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                    {saving ? "Guardando…" : saveLabel}
                </Button>
            </Stack>
        </Box>
    );
};

/** Una fila de la lista: el nombre, si está frenado (S7), y «Corregir» y «Quitar». */
const RiderRow = ({ rider, first, onChanged }: { rider: ListedRider; first: boolean; onChanged: () => void }) => {
    const t = useTokens();
    const [mode, setMode] = useState<"view" | "edit" | "remove">("view");
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<FormMessage | null>(null);
    const brake = rider.brake;

    const save = async (name: string) => {
        if (rider.id === null) return;
        setSaving(true);
        const res = await ridersApi.edit(rider.id, name);
        setSaving(false);
        if (!res.ok) {
            toast.error(res.message);
            // Revisión de la .232 (.237): también debajo del campo («Juan ya está en tu lista.»)
            setMessage(res.message ? { text: res.message, tone: "error" } : null);
            return;
        }
        toast.success(res.message);
        setMessage(null);
        setMode("view");
        onChanged();
    };
    const remove = async () => {
        if (rider.id === null) return;
        setSaving(true);
        const res = await ridersApi.remove(rider.id);
        setSaving(false);
        if (!res.ok) {
            toast.error(res.message);
            setMode("view");
            return;
        }
        toast.success(res.message);
        onChanged();
    };

    return (
        <Box component="li" sx={{ listStyle: "none", px: 2, py: 1.5, borderTop: first ? "none" : `1px solid ${t.line}` }}>
            {mode === "edit" ? (
                <RiderForm initial={{ name: rider.name }} saving={saving} saveLabel="Guardar" onSave={save}
                    onCancel={() => { setMessage(null); setMode("view"); }} message={message} onTyping={() => setMessage(null)} />
            ) : (
                <>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                        <Typography sx={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{rider.name}</Typography>
                        {brake?.blocked ? (
                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 12, color: t.ink, flex: "none" }}>
                                <Dot color={t.red} size={8} /><span>No puede salir</span>
                            </Stack>
                        ) : brake?.short ? (
                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 12, color: t.ink, flex: "none" }}>
                                <Dot color={t.amber} size={8} /><span>{brake.short}</span>
                            </Stack>
                        ) : null}
                    </Stack>
                    {brake?.blocked && brake.message && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{brake.message}</Typography>}
                    {mode === "remove" ? (
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1 }}>
                            <Typography sx={{ fontSize: 13, flex: 1 }}>¿Quitar a {rider.name} de tu lista? Puedes volver a agregarlo cuando quieras.</Typography>
                            <Button variant="outlined" onClick={() => setMode("view")} disabled={saving} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                            <Button variant="contained" disableElevation onClick={remove} disabled={saving} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                                {saving ? "Quitando…" : "Quitar"}
                            </Button>
                        </Stack>
                    ) : rider.id !== null && (
                        <Stack direction="row" spacing={{ xs: 3, sm: 2 }} sx={{ mt: 0.75, fontSize: 13 }}>
                            {/* Revisión en pantalla (16/12/2026): en el teléfono, 48 px de alto para tocarlos sin errar */}
                            <TextAction onClick={() => setMode("edit")} sx={{ minHeight: { xs: 48, sm: "auto" }, minWidth: { xs: 48, sm: "auto" } }}>Corregir</TextAction>
                            <TextAction onClick={() => setMode("remove")} sx={{ minHeight: { xs: 48, sm: "auto" }, minWidth: { xs: 48, sm: "auto" } }}>Quitar</TextAction>
                        </Stack>
                    )}
                </>
            )}
        </Box>
    );
};

/** La lista y «Agregar motorizado». */
export const MyRidersPanel = ({ onChanged }: { onChanged?: () => void }) => {
    const t = useTokens();
    const [data, setData] = useState<RidersData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [adding, setAdding] = useState(false);
    const [saving, setSaving] = useState(false);
    const [addMessage, setAddMessage] = useState<FormMessage | null>(null);

    const load = useCallback(async () => {
        const res = await ridersApi.list();
        if (res.ok && res.data) {
            setData(res.data);
            setError(null);
        } else {
            setError(res.message ?? "No se pudo abrir la lista.");
        }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const changed = () => {
        void load();
        onChanged?.();
    };
    const add = async (name: string) => {
        setSaving(true);
        const res = await ridersApi.add(name);
        setSaving(false);
        if (!res.ok) {
            toast.error(res.message);
            setAddMessage(res.message ? { text: res.message, tone: "error" } : null);
            return;
        }
        // Revisión del cambio sin teléfono (pantallas): ese nombre ya estaba y no se agregó a nadie. Sin teléfono, el nombre es lo
        // único que separa a dos motorizados: no se dice «listo» y el formulario queda abierto para distinguirlo («Pedro G.»).
        // Revisión de la .232 (.237): el aviso también queda debajo del campo (el flotante se va solo)
        if (res.data?.already) {
            toast.info(res.message);
            setAddMessage(res.message ? { text: res.message, tone: "notice" } : null);
            return;
        }
        toast.success(res.message);
        setAddMessage(null);
        setAdding(false);
        changed();
    };

    const listed = (data?.riders ?? []).filter((r) => r.id !== null);
    const legacy = (data?.riders ?? []).filter((r) => r.id === null);

    return (
        <Box sx={{ ...geist, color: t.ink }}>
            <Typography sx={{ fontSize: 14, color: t.muted }}>
                Los motorizados que llevan tus pedidos, con su nombre. En cada salida eliges uno de aquí; así siempre sabes quién tiene cada pieza.
            </Typography>

            {error && !data ? (
                <Box role="alert" sx={{ ...cardSx(t), p: 2, mt: 2 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>No se pudo abrir la lista</Typography>
                    <Button variant="contained" disableElevation onClick={load} sx={{ ...inkSx(t), ...tapSx, mt: 1.5, textTransform: "none" }}>Reintentar</Button>
                </Box>
            ) : !data ? (
                <Box aria-busy="true" aria-label="Cargando motorizados" sx={{ mt: 2 }}>
                    {[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={56} sx={{ mt: 1 }} />)}
                </Box>
            ) : (
                <>
                    <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mt: 2.5, mb: 0.75 }}>
                        <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>Mis motorizados</Typography>
                        {listed.length > 0 && <Typography sx={{ fontSize: 13, color: t.muted }}>{plural(listed.length, "motorizado", "motorizados")}</Typography>}
                    </Stack>
                    {listed.length === 0 ? (
                        <Typography sx={{ fontSize: 13, color: t.muted }}>Todavía no tienes motorizados en tu lista. Agrega el primero abajo.</Typography>
                    ) : (
                        <Box component="ul" sx={{ ...cardSx(t), m: 0, p: 0 }}>
                            {listed.map((r, i) => <RiderRow key={r.id} rider={r} first={i === 0} onChanged={changed} />)}
                        </Box>
                    )}

                    <Box sx={{ mt: 2 }}>
                        {adding ? (
                            <Box sx={{ ...cardSx(t), p: 2 }}>
                                <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 1.25 }}>Agregar motorizado</Typography>
                                <RiderForm saving={saving} saveLabel="Agregar" onSave={add} onCancel={() => { setAddMessage(null); setAdding(false); }}
                                    message={addMessage} onTyping={() => setAddMessage(null)} />
                            </Box>
                        ) : (
                            <Button variant="outlined" onClick={() => setAdding(true)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Agregar motorizado</Button>
                        )}
                    </Box>

                    {/* Revisión del cambio sin teléfono: «quedan en tu lista» solo con el interruptor del dueño encendido (list_on) */}
                    {legacy.length > 0 && (
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 2 }}>
                            Ya usaste antes a {legacy.map((r) => r.name).join(", ")}
                            {data.list_on ? ": la próxima vez que salgan, quedan en tu lista." : ": si siguen contigo, agrégalos con «Agregar motorizado»."}
                        </Typography>
                    )}
                </>
            )}
        </Box>
    );
};

/** La ventana (desde el cuadro «¿Qué motorizado lo lleva?»). */
export const MyRidersDialog = () => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const { open, onClose } = useMyRiders();
    if (!open) return null;
    const close = () => {
        useMyRiders.setState({ open: false, onClose: null });
        onClose?.();
    };

    return (
        <Dialog open onClose={close} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="my-riders-title"
            PaperProps={{ sx: { ...geist, bgcolor: t.card, backgroundImage: "none", borderRadius: phone ? 0 : "14px", p: { xs: 2, sm: 3 } } }}>
            <Typography id="my-riders-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>Mis motorizados</Typography>
            <Box sx={{ mt: 1, flex: 1, overflowY: "auto" }}><MyRidersPanel /></Box>
            <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2.5 }}>
                <Button variant="contained" disableElevation onClick={close} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", width: { xs: "100%", sm: "auto" } }}>Listo</Button>
            </Stack>
        </Dialog>
    );
};
