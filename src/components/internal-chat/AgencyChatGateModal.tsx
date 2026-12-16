import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Dialog,
    DialogContent,
    DialogTitle,
    Divider,
    Stack,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import { request } from "../../common/request";
import { readJson } from "../../common/loadError";
import { useUserStore } from "../../store/user/UserStore";
import { notifyChatRead, notifyGateUnlocked } from "./gateEvents";

type GateConversation = {
    conversation_id: number;
    order: { id: number; name: string } | null;
    client: string | null;
    counterpart: { id: number; name: string } | null;
    last_message: { body: string; sender_id: number; created_at: string } | null;
    last_message_at: string | null;
};

type GateStatus = {
    blocked: boolean;
    pending_count: number;
    threshold: number;
    /** Cuántas tiene que contestar para bajar del umbral (pedidos-13; si falta, se calcula). */
    to_unlock?: number;
    conversations: GateConversation[];
};

const POLL_MS = 15000;

/**
 * Candado del chat interno para agencias (secciones/pedidos-y-reparto › regla 69).
 *
 * Si la agencia acumula `threshold` (5) conversaciones de pedidos abiertos cuyo
 * último mensaje no es suyo, se muestra un modal que NO se puede cerrar a mano: dice
 * cuántas tiene que contestar y se cierra solo apenas baja de 5 (pedidos-13; antes
 * pedía contestarlas TODAS). El backend además devuelve 423 en el resto de endpoints,
 * así que esto es la cara visible de un bloqueo real, no solo cosmético.
 *
 * Se oculta en /internal-chat para no tapar el chat completo. Pregunta cada 15 s y
 * cada vez que la agencia cambia de pantalla: al salir de «Chat interno» no se vuelve
 * a mostrar la lista vieja si el servidor ya la deja pasar. Al soltarse, avisa
 * (gateEvents.ts) y la pantalla abierta vuelve a cargar lo que el 423 no dejó.
 */
export const AgencyChatGateModal = () => {
    const user = useUserStore((s) => s.user);
    const location = useLocation();

    const isAgency = user?.role?.description === "Agencia";
    // Revisión en pantalla (16/12/2026): en el teléfono ocupa toda la pantalla
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));

    const [status, setStatus] = useState<GateStatus | null>(null);
    const [replies, setReplies] = useState<Record<number, string>>({});
    const [sendingId, setSendingId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Si la última respuesta decía «bloqueada»: cuando deje de decirlo, se avisa a la pantalla abierta
    const blockedRef = useRef(false);

    const fetchStatus = useCallback(async () => {
        const res = await request("/internal-chat/gate-status", "GET");
        if (!res.ok) return;
        const json = await readJson<GateStatus>(res);
        if (!json) return;
        setStatus(json);
        // pedidos-13: el candado se soltó (contestó, o se cerraron pedidos): lo que no cargó mientras estaba bloqueada
        // («Órdenes», la vista simple, «Inventario Global») se vuelve a pedir solo, sin tocar «Reintentar»
        if (json.blocked) {
            blockedRef.current = true;
        } else if (blockedRef.current) {
            blockedRef.current = false;
            notifyGateUnlocked();
        }
    }, []);

    useEffect(() => {
        if (!isAgency || !user?.token) return;
        fetchStatus();
        const id = setInterval(fetchStatus, POLL_MS);
        return () => clearInterval(id);
    }, [isAgency, user?.token, fetchStatus]);

    // pedidos-13: al cambiar de pantalla se vuelve a preguntar; al salir de «Chat interno» (donde pudo contestar) primero se
    // olvida lo último que se sabía, así la ventana solo vuelve si el servidor todavía la bloquea
    const prevPathRef = useRef<string | null>(null);
    useEffect(() => {
        const prev = prevPathRef.current;
        prevPathRef.current = location.pathname;
        if (!isAgency || !user?.token || prev === null || prev === location.pathname) return;
        if (prev === "/internal-chat") setStatus(null);
        fetchStatus();
    }, [location.pathname, isAgency, user?.token, fetchStatus]);

    const sendReply = async (conversationId: number) => {
        const body = (replies[conversationId] ?? "").trim();
        if (!body) return;

        setSendingId(conversationId);
        setError(null);

        const { ok } = await request(
            `/internal-chat/conversations/${conversationId}/messages`,
            "POST",
            { body }
        );

        setSendingId(null);

        if (!ok) {
            setError("No se pudo enviar el mensaje. Intenta de nuevo.");
            return;
        }

        setReplies((r) => {
            const next = { ...r };
            delete next[conversationId];
            return next;
        });
        notifyChatRead(); // el servidor la marcó leída al contestar: la campanita vuelve a contar
        await fetchStatus();
    };

    if (!isAgency) return null;
    if (location.pathname === "/internal-chat") return null;

    const open = !!status && status.blocked && status.conversations.length > 0;

    if (!open || !status) return null;

    const pending = status.pending_count;
    const toUnlock = status.to_unlock ?? Math.max(1, pending - status.threshold + 1);

    return (
        <Dialog
            open
            fullWidth
            fullScreen={phone}
            maxWidth="sm"
            disableEscapeKeyDown
            onClose={() => { /* no se puede cerrar manualmente */ }}
            scroll="paper"
        >
            <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <LockRoundedIcon color="error" />
                <Box>
                    <Typography variant="h6" component="div" sx={{ lineHeight: 1.2 }}>
                        Chat interno bloqueado
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Tienes {pending} {pending === 1 ? "conversación" : "conversaciones"} sin responder.
                        Responde {toUnlock} para seguir usando el sistema; las demás puedes contestarlas después en «Chat interno».
                    </Typography>
                </Box>
            </DialogTitle>

            <DialogContent dividers>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}

                <Stack divider={<Divider flexItem />} spacing={2}>
                    {status.conversations.map((c) => (
                        <Box key={c.conversation_id}>
                            <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="baseline"
                                sx={{ mb: 0.5 }}
                            >
                                <Typography variant="subtitle2">
                                    Orden {c.order?.name ?? "—"}
                                    {c.client ? ` · ${c.client}` : ""}
                                </Typography>
                                {c.counterpart && (
                                    <Typography variant="caption" color="text.secondary">
                                        {c.counterpart.name}
                                    </Typography>
                                )}
                            </Stack>

                            {c.last_message && (
                                <Typography
                                    variant="body2"
                                    color="text.secondary"
                                    sx={{
                                        bgcolor: "action.hover",
                                        borderRadius: 1,
                                        px: 1.5,
                                        py: 1,
                                        mb: 1,
                                        whiteSpace: "pre-wrap",
                                        wordBreak: "break-word",
                                    }}
                                >
                                    {c.last_message.body}
                                </Typography>
                            )}

                            <Stack direction="row" spacing={1} alignItems="flex-start">
                                <TextField
                                    fullWidth
                                    size="small"
                                    multiline
                                    maxRows={4}
                                    placeholder="Escribe tu respuesta…"
                                    value={replies[c.conversation_id] ?? ""}
                                    onChange={(e) =>
                                        setReplies((r) => ({
                                            ...r,
                                            [c.conversation_id]: e.target.value,
                                        }))
                                    }
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            sendReply(c.conversation_id);
                                        }
                                    }}
                                    disabled={sendingId === c.conversation_id}
                                />
                                <Button
                                    variant="contained"
                                    onClick={() => sendReply(c.conversation_id)}
                                    disabled={
                                        sendingId === c.conversation_id ||
                                        !(replies[c.conversation_id] ?? "").trim()
                                    }
                                    aria-label="Enviar respuesta"
                                    // .265: 48 px en el teléfono y 40 en la computadora, como la casilla de al lado (diseno, regla 37)
                                    sx={{ minWidth: { xs: 48, sm: 44 }, minHeight: { xs: 48, sm: 40 }, px: 1.5 }}
                                >
                                    {sendingId === c.conversation_id ? (
                                        <CircularProgress size={18} color="inherit" />
                                    ) : (
                                        <SendRoundedIcon fontSize="small" />
                                    )}
                                </Button>
                            </Stack>
                        </Box>
                    ))}
                </Stack>
            </DialogContent>
        </Dialog>
    );
};
