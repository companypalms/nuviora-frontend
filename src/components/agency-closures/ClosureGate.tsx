// src/components/agency-closures/ClosureGate.tsx
// El cierre de los miércoles (dueño, 31/12/2026: «vamos a colocar obligatorio que la agencia monte en el sistema el PDF de las carreras y el
// cierre… todos los miércoles… le debe aparecer un pop-up cada cierto tiempo… y debe mostrarle paso a paso cómo se hace»). La ventana que le
// sale sola a la agencia cuando ya es la hora y falta su archivo: 1. busca el archivo, 2. súbelo, 3. revisamos que se lea. Cuándo sale y qué
// cuenta como subido, en el servidor (MyClosureController, «reminder»). «Más tarde» la aparta 30 minutos, también al recargar: queda un botón
// abajo. No frena el trabajo, y nunca sale encima de otra ventana: espera a que se cierre, y si otra se abre, se quita. Sin montos.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Box, Button, CircularProgress, Dialog, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import { CheckRounded, UploadFileRounded } from "@mui/icons-material";
import { usePermissions } from "../../hooks/usePermissions";
import { useUserStore } from "../../store/user/UserStore";
import { onGateUnlocked } from "../internal-chat/gateEvents";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { NumberedSteps } from "../ui/designParts";
import { VersionBar } from "../ui/VersionBar";
import { ACCEPT, CLOSURES_EVENT, api, fileProblem, upload, type MyClosure, type MyClosuresResponse } from "./closures";

const SNOOZE = 30 * 60_000;
const REFRESH = 5 * 60_000;
const READING = 5_000;
const LOOK = 1_000;
const OURS = "nx-closure-gate";

const key = (userId: number) => `nx-closure-later-${userId}`;
const quietUntil = (userId: number) => {
    try {
        const until = Number(localStorage.getItem(key(userId)) ?? 0);
        return until - Date.now() > SNOOZE ? 0 : until; // con el reloj del equipo mal puesto, no se calla para siempre
    } catch { return 0; }
};
const setQuiet = (userId: number, until: number) => {
    try { localStorage.setItem(key(userId), String(until)); } catch { /* sin memoria en el navegador, vuelve a salir */ }
};
/** Otra ventana abierta (de MUI), aunque sea un menú: lo que la agencia está haciendo va primero. */
const otherOpen = () => !!document.querySelector(`.MuiModal-root:not(.MuiModal-hidden):not(.${OURS}), [role="dialog"][aria-label="Guía"]`);
const longDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-VE", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");

export const ClosureGate = () => {
    const { isAgency } = usePermissions();
    const userId = useUserStore((s) => s.user?.id ?? 0);
    const t = useTokens();
    const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
    const [closures, setClosures] = useState<MyClosure[]>([]);
    const [sent, setSent] = useState<number | null>(null); // el que se acaba de subir desde aquí
    const [found, setFound] = useState<number | null>(null);
    // Con la semana de la que son: si mientras tanto toca otra, no se manda a la que no es
    const [picked, setPicked] = useState<{ id: number; file: File } | null>(null);
    const [failed, setFailed] = useState<{ id: number; text: string } | null>(null);
    const [locked, setLocked] = useState(false); // el chat interno por contestar va primero
    const [sending, setSending] = useState(false);
    const [screen, setScreen] = useState({ busy: true, quiet: true, lift: 0 });
    const input = useRef<HTMLInputElement>(null);

    const load = useCallback(async () => {
        if (!isAgency) return;
        // Si no llega (sin conexión), queda lo último que se supo: no traba a nadie
        await api<MyClosuresResponse>("/my-closures")
            .then((r) => { setClosures(r.closures); setLocked(false); })
            .catch((e: { status?: number }) => { if (e.status === 423) setLocked(true); });
    }, [isAgency]);

    useEffect(() => {
        load();
        const again = () => { load(); };
        const visible = () => { if (document.visibilityState === "visible") load(); };
        window.addEventListener("focus", again);
        window.addEventListener(CLOSURES_EVENT, again);
        const offGate = onGateUnlocked(again);
        const timer = window.setInterval(visible, REFRESH);
        return () => {
            window.removeEventListener("focus", again);
            window.removeEventListener(CLOSURES_EVENT, again);
            offGate();
            window.clearInterval(timer);
        };
    }, [load]);

    const due = closures.filter((c) => c.reminder).sort((a, b) => a.period_start.localeCompare(b.period_start));
    const uploaded = closures.find((c) => c.id === sent && !c.needs_new_file && !c.reminder);
    const current = uploaded ?? due[0];
    const reading = !!uploaded?.reading;
    const waiting = !!current;
    const uploadedId = uploaded?.id;
    const dueKey = due.map((c) => c.id).join();
    const lastDue = useRef(dueKey);

    // Llegó (aunque se haya perdido la respuesta): ya no hay archivo ni error que mostrar
    useEffect(() => {
        if (uploadedId) { setPicked(null); setFailed(null); }
    }, [uploadedId]);

    // Cambió lo que falta (por ejemplo, el archivo no se pudo leer): el Dashboard y «Cierres / Servicios» también se enteran
    useEffect(() => {
        if (lastDue.current === dueKey) return;
        lastDue.current = dueKey;
        window.dispatchEvent(new Event(CLOSURES_EVENT));
    }, [dueKey]);

    // Lo que se subió se está leyendo: se pregunta seguido hasta saber si se pudo
    useEffect(() => {
        if (!reading) return;
        const timer = window.setInterval(load, READING);
        return () => window.clearInterval(timer);
    }, [reading, load]);

    useEffect(() => {
        if (!waiting) return;
        const timer = window.setInterval(() => {
            const next = { busy: otherOpen(), quiet: Date.now() < quietUntil(userId), lift: document.getElementById("ready-gate-later")?.offsetHeight ?? 0 };
            setScreen((now) => (now.busy === next.busy && now.quiet === next.quiet && now.lift === next.lift ? now : next));
        }, LOOK);
        return () => {
            window.clearInterval(timer);
            setScreen((s) => ({ ...s, busy: true })); // la próxima vez, primero mira si hay otra ventana
        };
    }, [waiting, userId]);

    if (!isAgency || !current || locked) return null;
    const file = picked?.id === current.id ? picked.file : null;
    const error = failed?.id === current.id ? failed.text : null;

    const later = () => {
        setQuiet(userId, Date.now() + SNOOZE);
        setScreen((s) => ({ ...s, quiet: true }));
    };
    const back = () => {
        setQuiet(userId, 0);
        setScreen((s) => ({ ...s, quiet: false }));
    };

    if (screen.quiet && !uploaded) {
        return (
            <Button onClick={back} disableElevation variant="contained" startIcon={<UploadFileRounded />} sx={{ ...geist, ...inkSx(t), position: "fixed", left: "50%", transform: "translateX(-50%)", zIndex: 1190,
                bottom: { xs: `calc(${96 + (screen.lift ? screen.lift + 8 : 0)}px + env(safe-area-inset-bottom))`, sm: 24 + (screen.lift ? screen.lift + 8 : 0) }, minHeight: 48, width: "max-content", maxWidth: "calc(100vw - 32px)", textTransform: "none", fontWeight: 600, boxShadow: "0 8px 24px rgba(0,0,0,.25)" }}>
                Te falta subir el cierre
            </Button>
        );
    }
    if (screen.busy) return null;

    const pick = (chosen: File | undefined) => {
        if (!chosen) return;
        const text = fileProblem(chosen);
        setFailed(text ? { id: current.id, text } : null);
        setPicked(text ? null : { id: current.id, file: chosen });
    };
    const send = async () => {
        if (!file || sending) return;
        setSending(true);
        setFailed(null);
        try {
            await upload(`/my-closures/${current.id}/upload`, { file });
            setSent(current.id);
            // Mientras llega la respuesta, ya se ve que se está leyendo
            setClosures((list) => list.map((c) => (c.id === current.id ? { ...c, needs_new_file: false, problem: null, reading: true, reminder: false } : c)));
            setPicked(null);
            window.dispatchEvent(new Event(CLOSURES_EVENT));
        } catch (e) {
            setFailed({ id: current.id, text: (e as Error).message });
            setSent(current.id); // si el servidor sí lo recibió, la recarga lo dice
            load();
        } finally {
            setSending(false);
        }
    };
    const close = () => { setSent(null); setFound(null); setFailed(null); };

    const at = uploaded ? 3 : found === current.id || current.needs_new_file || file ? 2 : 1;
    const received = !!uploaded && !reading;
    const problem = error ?? current.problem;
    const button = { minHeight: 48, fontSize: 16, textTransform: "none", fontWeight: 600 } as const;

    const step = (n: number, name: string, state: string, body: ReactNode) => {
        const isDone = n < at || received;
        const isOpen = n === at && !isDone;
        return (
            <Box component="li" aria-current={isOpen ? "step" : undefined} sx={{ ...cardSx(t), borderColor: isOpen ? t.ink : t.line, p: 1.5 }}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                    <Box aria-hidden sx={{ flex: "none", width: 32, height: 32, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 600,
                        bgcolor: isDone ? t.greenSoft : isOpen ? t.ink : t.soft, color: isDone ? t.greenInk : isOpen ? t.onInk : t.muted }}>
                        {isDone ? <CheckRounded sx={{ fontSize: 20 }} /> : n}
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.3 }}>{name}</Typography>
                        <Typography sx={{ fontSize: 14, color: isDone ? t.greenInk : t.muted, overflowWrap: "anywhere" }}>{isDone ? "Listo" : state}</Typography>
                    </Box>
                </Stack>
                {isOpen && <Box sx={{ mt: 1 }}>{body}</Box>}
            </Box>
        );
    };

    return (
        <Dialog open className={OURS} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="closure-gate-title" aria-describedby="closure-gate-help"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px", color: t.ink, maxHeight: phone ? "100%" : "92vh" } }}>
            <VersionBar /> {/* esta ventana tapa la barra de arriba */}
            <Box role="status" sx={visuallyHidden}>{received ? "Listo, ya recibimos tu cierre." : reading ? "Lo estamos leyendo. Puede tardar un par de minutos." : ""}</Box>
            <Box sx={{ p: { xs: 2, sm: 3 }, pb: 1.5 }}>
                <Typography id="closure-gate-title" component="h2" sx={{ fontSize: 22, fontWeight: 600, lineHeight: 1.25 }}>{received ? "Listo, ya recibimos tu cierre" : "Sube tu cierre de la semana"}</Typography>
                <Typography id="closure-gate-help" sx={{ fontSize: 15, color: t.muted, mt: 0.5 }}>
                    Semana del {longDay(current.period_start)} al {longDay(current.period_end)}. {received ? "Gracias. Ahora lo revisamos para procesar tu pago." : "Con tu archivo revisamos las carreras y procesamos tu pago."}
                </Typography>
                {due.length > 1 && !uploaded && <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 1 }}>Faltan {due.length} semanas. Empieza por esta.</Typography>}
            </Box>
            <Box component="ol" aria-label="Pasos" sx={{ flex: 1, minHeight: 0, overflowY: "auto", listStyle: "none", m: 0, px: { xs: 2, sm: 3 }, pb: 2, display: "flex", flexDirection: "column", gap: 1.25 }}>
                {step(1, "Busca tu archivo", "El de las carreras de esa semana", (
                    <>
                        <NumberedSteps label="Cómo se hace" steps={[
                            "Abre el sistema o la hoja donde anotas tus carreras.",
                            "Saca un solo archivo con toda esa semana, de lunes a domingo.",
                            <>Revisa que cada carrera traiga <b>el número del pedido</b> o el nombre del cliente, <b>la fecha</b> y <b>cuánto cobras</b>.</>,
                        ]} />
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 1 }}>Sirve en Excel, CSV o PDF. Una foto o un escaneo no se puede leer.</Typography>
                        <Button fullWidth onClick={() => setFound(current.id)} disableElevation variant="contained" sx={{ ...inkSx(t), ...button, mt: 1.5 }}>Ya tengo el archivo</Button>
                    </>
                ))}
                {step(2, "Súbelo", file ? file.name : "Excel, CSV o PDF", (
                    <>
                        {problem && (
                            <Box role="alert" sx={{ borderLeft: `3px solid ${t.amber}`, pl: 1.5, py: 0.5, mb: 1.5 }}>
                                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{!error && current.file_name ? `Falta corregir «${current.file_name}»` : "Prueba otra vez"}</Typography>
                                <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{problem}</Typography>
                            </Box>
                        )}
                        <input ref={input} hidden type="file" accept={ACCEPT} aria-label="Archivo del cierre" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; pick(f); }} />
                        {file ? (
                            <Stack spacing={1}>
                                <Typography sx={{ fontSize: 14, color: t.muted }}>¿Es el de esa semana? Después de enviarlo no se puede cambiar desde aquí.</Typography>
                                <Button fullWidth onClick={send} disabled={sending} disableElevation variant="contained" sx={{ ...inkSx(t), ...button }}>{sending ? "Enviando…" : "Sí, enviar"}</Button>
                                <Button fullWidth onClick={() => input.current?.click()} disabled={sending} variant="outlined" sx={{ ...lineSx(t), ...button }}>Elegir otro</Button>
                            </Stack>
                        ) : (
                            <Button fullWidth onClick={() => input.current?.click()} startIcon={<UploadFileRounded />} disableElevation variant="contained" sx={{ ...inkSx(t), ...button }}>Elegir el archivo</Button>
                        )}
                    </>
                ))}
                {step(3, "Revisamos que se lea", reading ? "Lo estamos leyendo" : "Lo hace el sistema", (
                    <Stack direction="row" spacing={1.5} alignItems="center">
                        <CircularProgress size={20} sx={{ color: t.ink, flex: "none" }} aria-hidden />
                        <Typography sx={{ fontSize: 14 }}>Puede tardar un par de minutos. Puedes seguir trabajando: si hay que corregir algo, te lo decimos aquí.</Typography>
                    </Stack>
                ))}
            </Box>
            <Box sx={{ borderTop: `1px solid ${t.line}`, px: { xs: 2, sm: 3 }, pt: 1.5, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 2, display: "flex", justifyContent: "flex-end" }}>
                {uploaded ? (
                    <Button onClick={close} disableElevation variant={received ? "contained" : "outlined"} sx={{ ...(received ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", fontWeight: 600, width: { xs: "100%", sm: "auto" } }}>
                        {due.length > 0 ? "Seguir con la otra semana" : received ? "Entendido" : "Seguir trabajando"}
                    </Button>
                ) : (
                    <Button onClick={later} disabled={sending} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none", width: { xs: "100%", sm: "auto" } }}>Más tarde (30 minutos)</Button>
                )}
            </Box>
        </Dialog>
    );
};
