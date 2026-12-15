// src/pages/agency/MyRidersPage.tsx
// S6 «Mis motorizados» (dueño, 15/12/2026): la pantalla de la agencia con su lista de motorizados (nombre y teléfono). La lista
// misma es MyRidersPanel; la agencia con la vista Lite la abre desde el cuadro «¿Qué motorizado lo lleva?».
import { Box, Typography } from "@mui/material";
import { Layout } from "../../components/ui/Layout";
import { geist, useTokens } from "../../components/ui/design";
import { useValidateSession } from "../../hooks/useValidateSession";
import { MyRidersPanel } from "../../components/orders/riders/MyRiders";

export const MyRidersPage = () => {
    const t = useTokens();
    useValidateSession();

    return (
        <Layout>
            <Box sx={{ ...geist, color: t.ink, maxWidth: 640, mx: "auto", px: { xs: 0, sm: 1 }, py: 2, pb: 6 }}>
                <Typography component="h1" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em", mb: 0.5 }}>Mis motorizados</Typography>
                <MyRidersPanel />
            </Box>
        </Layout>
    );
};
