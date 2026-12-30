// src/components/announcements/AnnouncementGate.tsx
// .225 «Novedades» (dueño, 15/12/2026: «quiero que en su perfil, apenas ellas entran el día de hoy, les aparezca un pop-up bien
// estético, bien bonito»): el aviso sale una sola vez por persona, al entrar, encima de todo. No se cierra tocando afuera ni con
// Escape: solo con «Entendido» (o, si se enseña en su pantalla, con «Enséñame cómo» y «Lo veo después»; a las agencias, «Entendido»), que deja la constancia en el servidor (el dueño la ve en Configuración › «Usuarios»).
// Lo que va dentro (children) espera a que no quede ningún aviso: la ventana del día siguiente de la agencia
// (CustodyMorningGate) sale después de este aviso, nunca a la vez.
import { useEffect, useMemo, useState, type FC, type ReactNode } from "react";
import { Box, Button, Dialog, useMediaQuery, useTheme } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useUserStore } from "../../store/user/UserStore";
import { geist, inkSx, tapSx, useTokens } from "../ui/design";
import { ANNOUNCEMENTS, fetchPendingAnnouncements, markAnnouncementRead, useAnnouncementsDone, type Announcement } from "./announcements";
import { ANNOUNCEMENT_INTRO_ID, ANNOUNCEMENT_TITLE_ID } from "./AnnouncementParts";

// Lo que el servidor dijo que falta, para no volver a preguntar en cada pantalla (el menú vuelve a montar todo al cambiar de
// página). Es de una persona: si entra otra en el mismo navegador, se pregunta de nuevo. Se pierde al recargar.
let known: { userId: number; pending: string[] } | null = null;

const AnnouncementDialog: FC<{ announcement: Announcement; onDone: (showMe?: boolean) => void }> = ({ announcement, onDone }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const dark = theme.palette.mode === "dark";
    const { Content, showMe, accept } = announcement;

    return (
        <Dialog open fullScreen={phone} fullWidth maxWidth="sm" disableEscapeKeyDown aria-labelledby={ANNOUNCEMENT_TITLE_ID} aria-describedby={ANNOUNCEMENT_INTRO_ID}
            slotProps={{
                paper: {
                    elevation: 0,
                    sx: {
                        ...geist, bgcolor: t.card, color: t.ink, backgroundImage: "none", display: "flex", flexDirection: "column", overflow: "hidden",
                        ...(phone ? { borderRadius: 0 } : {
                            maxWidth: 560, borderRadius: "16px", border: `1px solid ${t.line}`,
                            boxShadow: dark ? "0 16px 40px rgba(0,0,0,.55)" : "0 16px 40px rgba(28,34,48,.16)",
                        }),
                    },
                },
            }}>
            {/* Lo que dice: se mueve aquí dentro si no cabe; el botón queda siempre a la vista abajo */}
            <Box sx={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", px: { xs: 2, sm: 3 }, pt: { xs: 2.5, sm: 3 }, pb: 2.5 }}>
                <Content />
            </Box>
            <Box sx={{ flex: "none", display: "flex", flexDirection: { xs: "column-reverse", sm: "row" }, gap: 1, justifyContent: "flex-end", borderTop: `1px solid ${t.line}`, px: { xs: 2, sm: 3 }, pt: 1.5,
                pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 1.5 }}>
                {showMe && (
                    <Button onClick={() => onDone()} sx={{ ...tapSx, color: accept ? t.ink : t.muted, fontWeight: accept ? 600 : undefined, textTransform: "none", fontSize: 15, width: { xs: "100%", sm: "auto" },
                        "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                        {accept ? "Entendido" : "Lo veo después"}
                    </Button>
                )}
                <Button autoFocus variant="contained" disableElevation onClick={() => onDone(!!showMe)}
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, fontSize: 15, width: { xs: "100%", sm: "auto" }, minWidth: { sm: 160 },
                        "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    {showMe ? "Enséñame cómo" : "Entendido"}
                </Button>
            </Box>
        </Dialog>
    );
};

export const AnnouncementGate: FC<{ children?: ReactNode }> = ({ children }) => {
    const userId = useUserStore((s) => s.user?.id);
    const role = useUserStore((s) => s.user?.role?.description ?? "");
    const mine = useMemo(() => ANNOUNCEMENTS.filter((a) => a.roles.includes(role)), [role]);
    const navigate = useNavigate();
    const [, setVersion] = useState(0);
    const [failedFor, setFailedFor] = useState<number | null>(null);
    const answer = userId && known?.userId === userId ? known.pending : null;
    const needsAsking = mine.length > 0 && !!userId && answer === null;

    useEffect(() => {
        if (!needsAsking || !userId) return;
        let alive = true;
        fetchPendingAnnouncements().then((keys) => {
            if (!alive) return;
            // No llegó la respuesta (sin conexión; el candado del chat de la agencia no la frena desde la .225): no se traba a
            // nadie; se pregunta de nuevo en la próxima pantalla
            if (keys === null) {
                setFailedFor(userId);
                return;
            }
            known = { userId, pending: keys.filter((k) => mine.some((a) => a.key === k)) };
            setVersion((v) => v + 1);
        });
        return () => { alive = false; };
    }, [needsAsking, userId, mine]);

    // Mientras no se sabe si hay aviso, lo de adentro espera (si no, la ventana del día siguiente saldría primero)
    const pending = mine.length === 0 || !userId ? [] : answer ?? (failedFor === userId ? [] : null);
    const current = pending === null ? undefined : mine.find((a) => a.key === pending[0]);
    const done = pending !== null && !current;
    useEffect(() => { useAnnouncementsDone.setState({ userId: done && userId ? userId : null }); }, [done, userId]);
    if (pending === null) return null;

    if (current) {
        const read = (showMe?: boolean) => {
            // Se cierra al momento; si la constancia no llega al servidor, el aviso vuelve a salir la próxima vez que entre
            if (userId && known?.userId === userId) known = { userId, pending: known.pending.filter((k) => k !== current.key) };
            setVersion((v) => v + 1);
            void markAnnouncementRead(current.key);
            if (showMe && current.showMe) navigate(current.showMe);
        };
        return <AnnouncementDialog key={current.key} announcement={current} onDone={read} />;
    }

    return <>{children}</>;
};
