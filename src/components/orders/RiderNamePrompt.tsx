// .224 «¿Qué motorizado lo lleva?» (dueño, 14/12/2026, con el motorizado obligatorio para la agencia): la ventana chica que
// sale cuando la agencia pasa un pedido a «Asignado a repartidor» o a «En ruta», desde cualquier pantalla. Si el pedido ya tenía
// uno (de «Asignado a repartidor» a «En ruta»), viene puesto y se puede cambiar. Sin motorizado no se puede seguir. Se monta una
// sola vez, en App; la abre askRiderName (riderName.ts).
// S6 (dueño, 15/12/2026, con la recomendada de la pregunta 13: «lo agrega la agencia»): arriba, un botón por cada uno de «Mis
// motorizados» (nombre y teléfono) y los nombres que la agencia ya usó antes, que piden su teléfono una sola vez; «Otro
// motorizado» agrega uno nuevo con su teléfono (queda en la lista). «Editar mis motorizados» abre la lista para corregirla.
// S7 «Sin devolver, no sale»: el motorizado con piezas sin devolver sale con su punto rojo y «No puede salir»; al tocarlo, el
// cuadro dice en palabras simples qué tiene, cómo se destraba y deja «Pedir permiso al dueño». Con el freno todavía en su fecha,
// un aviso en ámbar dice lo que pasará desde ese día. Sin montos ni nada de cómo se comprobó.
// Revisión de la S7: con el servidor de antes (sin «riders»), el cuadro no se rompe; un nombre de antes (sin teléfono) que está
// frenado se agrega ahí mismo a «Mis motorizados» con su teléfono, y así ya puede pedir permiso.
import { useEffect, useState } from "react";
import { Box, Button, Dialog, Skeleton, Stack, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { useOrdersStore } from "../../store/orders/OrdersStore";
import { ORDER_STATUS } from "../../constants/OrderStatus";
import { cleanRiderName, riderNameProblem, useRiderPrompt, type RiderChoice } from "./riderName";
import { phoneProblem, ridersApi, type ListedRider, type RidersData } from "./riders/ridersApi";
import { openMyRiders } from "./riders/myRidersStore";

const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 } as const;

/** «#1240» si el pedido está en el tablero o abierto; si no, «Este pedido». */
const orderLabel = (orderId: number | string) => {
    const { columns, selectedOrder } = useOrdersStore.getState();
    const id = Number(orderId);
    const order = selectedOrder?.id === id ? selectedOrder : Object.values(columns).flatMap((c) => c.items).find((o) => o?.id === id);
    const name = order?.name ? String(order.name) : null;
    return name ? `#${name.replace(/^#/, "")}` : "Este pedido";
};

const sameName = (a: string, b: string) => a.toLocaleLowerCase("es") === b.toLocaleLowerCase("es");
const keyOf = (r: ListedRider) => (r.id !== null ? `id:${r.id}` : `name:${r.name.toLocaleLowerCase("es")}`);
const NEW = "new";

export const RiderNamePrompt = () => {
    const t = useTokens();
    const { ask, resolve } = useRiderPrompt();
    const [data, setData] = useState<RidersData | null>(null);
    const [failed, setFailed] = useState(false);
    const [reload, setReload] = useState(0);
    const [selected, setSelected] = useState<string | null>(null);
    const [newName, setNewName] = useState("");
    const [phone, setPhone] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [askOpen, setAskOpen] = useState(false);
    const [askReason, setAskReason] = useState("");
    const [askBusy, setAskBusy] = useState(false);
    const [adding, setAdding] = useState(false);

    // Al abrir: lo que pide el servidor (o lo que ya traía) y la lista de la agencia
    useEffect(() => {
        if (!ask) return;
        setData(null);
        setFailed(false);
        setSelected(null);
        setNewName("");
        setPhone("");
        setError(ask.error ?? null);
        setAskOpen(false);
        setAskReason("");
    }, [ask]);

    useEffect(() => {
        if (!ask) return;
        let alive = true;
        ridersApi.list(ask.orderId).then((res) => {
            if (!alive) return;
            if (!res.ok || !res.data) {
                setFailed(true);
                setSelected((s) => s ?? NEW);
                setNewName((n) => n || ask.current || "");
                return;
            }
            // Revisión de la S7 (fidelidad 9, regresiones 7): el servidor de antes no manda «riders»
            const list = { ...res.data, riders: res.data.riders ?? [] };
            setData(list);
            setFailed(false);
            // Lo que ya traía (el servidor lo rechazó) o, de «Asignado a repartidor» a «En ruta», el mismo. Revisión de la .224: el
            // servidor manda «current» solo si el pedido está en «Asignado a repartidor»: el de una salida vieja no viene puesto
            const wantId = ask.currentId ?? (!ask.current && ask.status === ORDER_STATUS.EN_RUTA ? list.current_id : null);
            const wantName = ask.current ?? (ask.status === ORDER_STATUS.EN_RUTA ? list.current : null);
            const found = list.riders.find((r) => (wantId != null && r.id === wantId) || (!!wantName && sameName(r.name, wantName)));
            const initial = found ? keyOf(found) : ask.current || list.riders.length === 0 ? NEW : null;
            setSelected((s) => s ?? initial);
            if (!found && ask.current) setNewName((n) => n || ask.current || "");
        });
        return () => { alive = false; };
    }, [ask, reload]);

    const finish = (choice: RiderChoice | null) => {
        useRiderPrompt.setState({ ask: null, resolve: null });
        resolve?.(choice);
    };

    if (!ask) return null;
    const label = orderLabel(ask.orderId);
    const riders = data?.riders ?? [];
    const chosen = selected && selected !== NEW ? riders.find((r) => keyOf(r) === selected) ?? null : null;
    const phoneRequired = (data?.phone_required ?? false) || !!ask.phoneRequired;
    const blocked = !!chosen?.brake?.blocked;
    const typedName = cleanRiderName(newName);

    const pick = (key: string) => {
        setSelected(key);
        setError(null);
        setAskOpen(false);
        setPhone("");
    };

    const confirm = () => {
        if (chosen) {
            if (blocked) {
                setError("Elige a otro motorizado o pide permiso al dueño.");
                return;
            }
            if (!chosen.needs_phone) {
                finish({ name: chosen.name, id: chosen.id, phone: null });
                return;
            }
            const problem = phoneRequired || phone.trim() ? phoneProblem(phone) : null;
            if (problem) {
                setError(problem);
                return;
            }
            finish({ name: chosen.name, id: null, phone: phone.trim() || null });
            return;
        }
        if (selected !== NEW) {
            setError("Elige el motorizado que lleva el pedido.");
            return;
        }
        if (!typedName) {
            setError("Escribe el nombre del motorizado.");
            return;
        }
        // Revisión de la .224: al menos 2 letras, y no «Sin motorizado anotado» (lo mismo que revisa el servidor)
        const problem = riderNameProblem(typedName);
        if (problem) {
            setError(problem);
            return;
        }
        // «pedro» y «Pedro» son el mismo: si ya está en la lista, se usa ese (y se ve si está frenado)
        const known = riders.find((r) => sameName(r.name, typedName));
        if (known && (known.id !== null || known.brake?.blocked)) {
            pick(keyOf(known));
            if (!known.brake?.blocked) finish({ name: known.name, id: known.id, phone: null });
            return;
        }
        const phoneIssue = phoneRequired || phone.trim() ? phoneProblem(phone) : null;
        if (phoneIssue) {
            setError(phoneIssue);
            return;
        }
        finish({ name: known?.name ?? typedName, id: null, phone: phone.trim() || null });
    };

    const sendAsk = async () => {
        if (!chosen?.id) return;
        if (askReason.trim().length < 3) {
            setError("Escribe por qué lo necesitas hoy.");
            return;
        }
        setAskBusy(true);
        const res = await ridersApi.ask(chosen.id, askReason.trim());
        setAskBusy(false);
        if (!res.ok) {
            toast.error(res.message);
            return;
        }
        toast.success(res.message);
        setAskOpen(false);
        setAskReason("");
        setReload((n) => n + 1);
    };

    // Revisión de la S7 (fidelidad 10): el nombre de antes frenado no tiene número en la lista; se agrega con su teléfono
    const addLegacy = async () => {
        if (!chosen) return;
        const problem = phoneProblem(phone);
        if (problem) {
            setError(problem);
            return;
        }
        setAdding(true);
        const res = await ridersApi.add(chosen.name, phone.trim());
        setAdding(false);
        if (!res.ok || !res.data) {
            setError(res.message ?? "No se pudo agregar. Inténtalo otra vez.");
            return;
        }
        toast.success(res.message);
        setPhone("");
        setError(null);
        setSelected(`id:${res.data.rider.id}`);
        setReload((n) => n + 1);
    };

    const buttonText = chosen ? (blocked ? "Elige a otro motorizado" : `Lo lleva ${chosen.name}`)
        : selected === NEW && typedName ? `Lo lleva ${typedName}` : "Elige el motorizado";

    return (
        <Dialog open onClose={() => finish(null)} fullWidth maxWidth="xs" aria-labelledby="rider-prompt-title"
            PaperProps={{ sx: { ...geist, borderRadius: "12px", p: { xs: 2, sm: 3 }, m: 2, width: "calc(100% - 32px)" } }}>
            <Typography id="rider-prompt-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>¿Qué motorizado lo lleva?</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                {label} pasa a «{ask.status}». Si no lo entrega, tiene que devolverte las piezas: el aviso de arriba dirá su nombre.
            </Typography>

            {!data && !failed ? (
                <Stack direction="row" spacing={1} sx={{ mt: 2 }} aria-busy="true" aria-label="Cargando motorizados">
                    <Skeleton variant="rounded" width={80} height={40} />
                    <Skeleton variant="rounded" width={96} height={40} />
                </Stack>
            ) : (
                <Box sx={{ mt: 2 }}>
                    <Typography sx={{ fontSize: 12, color: t.muted, mb: 0.75 }}>{riders.length > 0 ? "Mis motorizados" : "Todavía no tienes motorizados en tu lista"}</Typography>
                    <Box role="group" aria-label="Mis motorizados" sx={{ display: "flex", flexWrap: "wrap", gap: 1, maxHeight: 200, overflowY: "auto", p: "2px" }}>
                        {riders.map((r) => {
                            const key = keyOf(r);
                            const on = selected === key;
                            const stop = !!r.brake?.blocked;
                            return (
                                <Button key={key} variant={on ? "contained" : "outlined"} disableElevation aria-pressed={on} onClick={() => pick(key)}
                                    aria-label={stop ? `${r.name}: no puede salir (${r.brake?.short ?? ""})` : r.needs_phone ? `${r.name}: falta su teléfono` : r.name}
                                    sx={{ ...(on ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", fontSize: 14, maxWidth: "100%", gap: 0.75,
                                        ...(stop && !on ? { color: t.muted } : {}) }}>
                                    {(stop || r.brake?.warning) && <Dot color={stop ? t.red : t.amber} size={8} />}
                                    <Box component="span" sx={ellipsis}>{r.name}</Box>
                                    {stop && <Box component="span" sx={{ fontSize: 12, opacity: 0.85, flex: "none" }}>· No puede salir</Box>}
                                    {!stop && r.needs_phone && <Box component="span" sx={{ fontSize: 12, opacity: 0.75, flex: "none" }}>· sin teléfono</Box>}
                                </Button>
                            );
                        })}
                        <Button variant={selected === NEW ? "contained" : "outlined"} disableElevation aria-pressed={selected === NEW} onClick={() => pick(NEW)}
                            sx={{ ...(selected === NEW ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", fontSize: 14 }}>
                            Otro motorizado
                        </Button>
                    </Box>
                </Box>
            )}

            {/* S7: lo que lo frena, cómo se destraba y «Pedir permiso al dueño» */}
            {chosen?.brake?.blocked && (
                <Box role="alert" sx={{ mt: 2, p: 1.5, borderRadius: "10px", border: `1px solid ${t.line}`, borderLeft: `4px solid ${t.red}` }}>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                        <Dot color={t.red} size={8} />
                        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{chosen.name} no puede llevar pedidos nuevos</Typography>
                    </Stack>
                    <Typography sx={{ fontSize: 13, mt: 0.75 }}>{chosen.brake.message}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{chosen.brake.how}</Typography>
                    {chosen.brake.asked && !chosen.brake.asked.answered ? (
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>Ya pediste permiso hoy: el dueño lo está revisando.</Typography>
                    ) : chosen.id === null ? (
                        <Box sx={{ mt: 1.25 }}>
                            <Typography sx={{ fontSize: 13 }}>Para pedir permiso al dueño, agrégalo primero a «Mis motorizados» con su teléfono.</Typography>
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                                <TextField fullWidth size="small" label={`Teléfono de ${chosen.name}`} placeholder="0414-1234567" value={phone}
                                    onChange={(e) => { setPhone(e.target.value); setError(null); }}
                                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addLegacy(); } }}
                                    inputProps={{ inputMode: "tel", maxLength: 24, autoComplete: "off" }} />
                                <Button variant="outlined" onClick={addLegacy} disabled={adding} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: "none" }}>
                                    {adding ? "Agregando…" : "Agregar"}
                                </Button>
                            </Stack>
                        </Box>
                    ) : chosen.brake.can_ask && (askOpen ? (
                        <Box sx={{ mt: 1.25 }}>
                            <TextField fullWidth size="small" autoFocus label="¿Por qué lo necesitas hoy?" value={askReason}
                                onChange={(e) => { setAskReason(e.target.value); setError(null); }} inputProps={{ maxLength: 300 }} />
                            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1 }}>
                                <Button variant="outlined" onClick={() => setAskOpen(false)} disabled={askBusy} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cancelar</Button>
                                <Button variant="contained" disableElevation onClick={sendAsk} disabled={askBusy} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>
                                    {askBusy ? "Enviando…" : "Enviar al dueño"}
                                </Button>
                            </Stack>
                        </Box>
                    ) : (
                        <Box sx={{ mt: 1, fontSize: 13 }}><TextAction onClick={() => setAskOpen(true)}>Pedir permiso al dueño</TextAction></Box>
                    ))}
                </Box>
            )}
            {chosen && !chosen.brake?.blocked && chosen.brake?.pass && (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.5 }}>El dueño dejó salir hoy a {chosen.name}.</Typography>
            )}
            {chosen && !chosen.brake?.blocked && chosen.brake?.warning && (
                <Box sx={{ mt: 2, p: 1.5, borderRadius: "10px", border: `1px solid ${t.line}`, borderLeft: `4px solid ${t.amber}` }}>
                    <Stack direction="row" spacing={0.75} alignItems="flex-start">
                        <Box sx={{ mt: "5px" }}><Dot color={t.amber} size={8} /></Box>
                        <Typography sx={{ fontSize: 13 }}>{chosen.brake.warning}</Typography>
                    </Stack>
                </Box>
            )}

            {/* S6: el de antes, sin teléfono, lo escribe una vez */}
            {chosen?.needs_phone && !chosen.brake?.blocked && (
                <TextField fullWidth size="small" sx={{ mt: 2 }} autoFocus label={`Teléfono de ${chosen.name}`} placeholder="0414-1234567"
                    helperText="Solo esta vez: queda en «Mis motorizados»." value={phone} onChange={(e) => { setPhone(e.target.value); setError(null); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); confirm(); } }}
                    inputProps={{ inputMode: "tel", maxLength: 24, autoComplete: "off" }} />
            )}
            {selected === NEW && (
                <Stack spacing={1.25} sx={{ mt: 2 }}>
                    <TextField fullWidth size="small" autoFocus label="Nombre del motorizado" value={newName}
                        onChange={(e) => { setNewName(e.target.value); setError(null); }}
                        inputProps={{ maxLength: 70, autoComplete: "off", "aria-describedby": error ? "rider-prompt-error" : undefined }} />
                    <TextField fullWidth size="small" label={phoneRequired ? "Su teléfono" : "Su teléfono (si lo tienes)"} placeholder="0414-1234567"
                        helperText="Queda en «Mis motorizados» para la próxima vez." value={phone} onChange={(e) => { setPhone(e.target.value); setError(null); }}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); confirm(); } }}
                        inputProps={{ inputMode: "tel", maxLength: 24, autoComplete: "off" }} />
                </Stack>
            )}
            {/* Lo que dijo el servidor; si es el freno, ya lo dice el recuadro rojo de arriba */}
            {error && !(blocked && error === chosen?.brake?.message) && (
                <Typography id="rider-prompt-error" role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.75 }}>{error}</Typography>
            )}

            <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 2.5 }}>
                <Box sx={{ flex: 1, fontSize: 13, textAlign: { xs: "center", sm: "left" }, py: { xs: 1, sm: 0 } }}>
                    <TextAction onClick={() => openMyRiders(() => setReload((n) => n + 1))}>Editar mis motorizados</TextAction>
                </Box>
                <Button variant="outlined" onClick={() => finish(null)} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Volver</Button>
                <Button variant="contained" disableElevation onClick={confirm} disabled={blocked || (!chosen && !(selected === NEW && typedName))}
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, minWidth: 0, "&.Mui-disabled": { bgcolor: t.soft, color: t.faint } }}>
                    <Box component="span" sx={ellipsis}>{buttonText}</Box>
                </Button>
            </Stack>
        </Dialog>
    );
};
