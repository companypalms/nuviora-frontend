// src/pages/NotFound.tsx
// La pregunta de esta pantalla: «¿Dónde estoy y cómo vuelvo?».
// Fallas viejas 17/12/2026, 5: una dirección que no es de ninguna pantalla (por ejemplo, /calendar en vez de /calendario, un
// enlace guardado viejo o el reloj de «WhatsApp CRM», whatsapp-15) dejaba la página en blanco, sin menú ni nada que tocar.
// Ahora sale «Esta página no existe» con «Ir al inicio». Es la ruta comodín (path="*") de App.tsx, la última: las direcciones
// que existen y las que redirigen no llegan aquí. Pantalla nueva con el diseño nuevo (guias/secciones/diseno › regla 2).
// Con sesión y sin la vista simple, va dentro del menú de siempre (regla 43); con la vista simple o sin sesión, sola.
// «Ir al inicio» lleva a /dashboard, que ya manda a cada rol a su pantalla (regla 20); sin sesión, a la entrada.
// No pide nada al servidor (solo valida la sesión, como toda pantalla con menú): no tiene «cargando» propio ni error.
import { FC } from "react";
import { Box, Button, Typography } from "@mui/material";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { RequireRole } from "../components/auth/RequireRole";
import { Layout } from "../components/ui/Layout";
import { cardSx, geist, inkSx, tapSx, useTokens } from "../components/ui/design";
import { useUserStore } from "../store/user/UserStore";
import { getCookieValue } from "../lib/functions";

/** La tarjeta: qué pasó, por qué puede pasar y el botón para volver. */
const NotFoundCard: FC<{ home: string }> = ({ home }) => {
    const t = useTokens();
    const { pathname } = useLocation();
    // Revisión: la dirección llega codificada (/configuraci%C3%B3n); se muestra como la escribió la persona (/configuración).
    // Si no se puede leer (un «%» suelto), se deja como viene
    let shown = pathname;
    try { shown = decodeURIComponent(pathname); } catch { /* se deja como viene */ }
    return (
        <Box sx={{ ...geist, color: t.ink, maxWidth: 640, width: "100%", mx: "auto", px: { xs: 0, sm: 1 }, py: 2 }}>
            <Box sx={{ ...cardSx(t), p: { xs: 2, sm: 3 } }}>
                <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em", color: t.ink }}>
                    Esta página no existe
                </Typography>
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75, overflowWrap: "anywhere" }}>
                    La dirección «{shown}» no es de ninguna pantalla del sistema. Puede ser un enlace viejo o mal escrito.
                </Typography>
                <Button component={RouterLink} to={home} variant="contained" disableElevation
                    sx={{ ...inkSx(t), ...tapSx, mt: 2.5, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                    Ir al inicio
                </Button>
            </Box>
        </Box>
    );
};

/** Sin menú (la vista simple o sin sesión): la tarjeta sola, sobre el fondo de la página. */
const Alone: FC<{ home: string }> = ({ home }) => (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default", display: "flex", alignItems: { xs: "flex-start", sm: "center" }, p: 2 }}>
        <NotFoundCard home={home} />
    </Box>
);

/** Con sesión: dentro del menú, salvo con la vista simple (que no tiene menú). */
const WithSession: FC = () => {
    const isLite = useUserStore((s) => s.user.is_lite_view);
    return isLite ? <Alone home="/dashboard" /> : <Layout><NotFoundCard home="/dashboard" /></Layout>;
};

export const NotFound: FC = () => {
    // Sin sesión no se valida nada (RequireRole mandaría a la entrada sin mostrar la pantalla)
    if (!getCookieValue("token")) return <Alone home="/" />;
    return <RequireRole><WithSession /></RequireRole>;
};
