// src/components/announcements/Novedades227.tsx
// .227 «Novedades» para las agencias, con el tono que pidió el dueño (15/12/2026: «que sea un lenguaje de decidimos hacer estos
// cambios para ayudarte como agencia a hacer tu trabajo un poco más fácil… y explicas por qué esto es necesario»; y «sin darle
// información de más que me pueda perjudicar a mí»). Lo de la S10, en palabras de la agencia: lo que le llega se cuenta y se
// firma en «Por recibir» y, a veces, una pregunta corta sobre su estante. Nada sobre controles, clientes, IA, montos ni
// descuentos, y sin decir cómo se comprueba. Los dibujitos copian cómo se ve cada cosa (solo dibujo: no hacen nada).
// Revisión de la .227: los dibujitos, iguales a la pantalla de verdad (la barra con su marco y «Por contar: 1»; Wake Easy y la
// tabla Push Up no tienen tallas, así que se cuentan en un solo campo «Piezas»; la hora con «a. m.» como la dice el servidor).
import type { FC } from "react";
import { Box, Stack, Typography, alpha, useTheme } from "@mui/material";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import { cardSx, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

/** La tarjeta de «Mercancía en camino» en «Por recibir» (ReturnsColumn: ReceiptCard). */
const ReceiptPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: t.muted, textTransform: "uppercase", letterSpacing: "0.04em" }}>Mercancía en camino</Typography>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 1, mt: 0.5 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Traslado #45</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted, flexShrink: 0 }}>salió hoy 9:10 a. m.</Typography>
            </Box>
            {/* .266: como la tarjeta de verdad, sin de dónde sale */}
            <Typography sx={{ fontSize: 12, color: t.muted, mt: 0.25 }}>Te lo mandamos nosotros: Wake Easy, Tabla Push Up</Typography>
            <Box component="span" sx={{ display: "flex", alignItems: "center", justifyContent: "center", height: 32, mt: 1.25, borderRadius: "8px", bgcolor: t.ink,
                color: t.onInk, fontSize: 12, fontWeight: 600 }}>
                Ya llegó: contar
            </Box>
        </Box>
    );
};

/** La ventana para contar y firmar (ReceiptCountDialog): las tallas, «Conté yo estas piezas» y «Acepto y firmo». */
const CountPicture = () => {
    const t = useTokens();
    const field = (label: string, value: string) => (
        <Box sx={{ border: `1px solid ${t.line}`, borderRadius: "8px", px: 1, py: 0.5, minWidth: 0 }}>
            <Typography sx={{ fontSize: 11, color: t.muted }}>{label}</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{value}</Typography>
        </Box>
    );
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Contar Traslado #45</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 1, mt: 1 }}>
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 12, fontWeight: 600, mb: 0.5 }}>Wake Easy</Typography>
                    {field("Piezas", "12")}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 12, fontWeight: 600, mb: 0.5 }}>Tabla Push Up</Typography>
                    {field("Piezas", "6")}
                </Box>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1.25 }}>
                <Box component="span" sx={{ width: 16, height: 16, borderRadius: "4px", bgcolor: t.ink, color: t.onInk, fontSize: 11, lineHeight: "16px",
                    textAlign: "center", flexShrink: 0 }}>✓</Box>
                <Typography sx={{ fontSize: 13 }}>Conté yo estas piezas, una por una</Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 1.25 }}>
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 30, px: 1.5, borderRadius: "8px", bgcolor: t.ink, color: t.onInk,
                    fontSize: 12, fontWeight: 600 }}>
                    Acepto y firmo
                </Box>
            </Box>
        </Box>
    );
};

/** La pregunta corta del estante (ShelfCheckGate). */
const ShelfPicture = () => {
    const t = useTokens();
    return (
        <Box sx={{ ...cardSx(t), p: 1.5 }}>
            <Typography sx={{ fontSize: 12, color: t.muted }}>Una pregunta rápida</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 0.25 }}>¿Cuántas Wake Easy tienes ahora en el estante?</Typography>
            <Box sx={{ border: `1px solid ${t.line}`, borderRadius: "8px", px: 1, py: 0.75, mt: 1 }}>
                <Typography sx={{ fontSize: 12, color: t.muted }}>Piezas en el estante</Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mt: 1.25, flexWrap: "wrap" }}>
                <Typography sx={{ fontSize: 12, textDecoration: "underline", textUnderlineOffset: "3px" }}>No puedo contar ahora</Typography>
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 30, px: 1.5, borderRadius: "8px", bgcolor: t.ink, color: t.onInk,
                    fontSize: 12, fontWeight: 600 }}>
                    Listo
                </Box>
            </Box>
        </Box>
    );
};

/** La barra de arriba en ámbar, cuando solo hay mercancía por contar (RiderBar: «Por contar: 1» y la línea). */
const BarPicture = () => {
    const t = useTokens();
    const dark = useTheme().palette.mode === "dark";
    return (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.25, rowGap: 0.25, minHeight: 40, px: 1.25, py: 0.75, borderRadius: "10px",
            border: `1px solid ${t.amber}`, borderLeft: `5px solid ${t.amber}`, bgcolor: alpha(t.amber, dark ? 0.16 : 0.12) }}>
            <Stack component="span" direction="row" alignItems="center" spacing={0.75} sx={{ fontSize: 12, fontWeight: 600 }}>
                <Dot color={t.amber} size={8} />
                <span>Por contar: 1</span>
            </Stack>
            <Box component="span" sx={{ fontSize: 13, fontWeight: 500 }}>Mercancía por contar: Traslado #45</Box>
        </Box>
    );
};

export const Novedades227: FC = () => (
    <>
        <AnnouncementEyebrow icon={<CampaignOutlined />}>Novedades en tu sistema · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Lo que te llega, cuéntalo y fírmalo</AnnouncementTitle>
        <AnnouncementIntro>
            Decidimos hacer este cambio para ayudarte como agencia: que desde el primer día quede claro qué mercancía recibiste, sin tener que
            anotarlo aparte ni discutirlo después.
        </AnnouncementIntro>
        <AnnouncementSteps
            label="Los cambios"
            steps={[
                {
                    title: "Cuando te llegue mercancía, cuéntala antes de guardarla",
                    text: "En «Por recibir» › «Mercancía en camino» toca «Ya llegó: contar». También te avisa la barra de arriba, en «Mercancía por contar».",
                    picture: (
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                            <BarPicture />
                            <ReceiptPicture />
                        </Box>
                    ),
                },
                {
                    title: "Escribe cuántas llegaron y firma",
                    text: "Cuenta pieza por pieza, escribe cuántas llegaron de cada talla y toca «Acepto y firmo». Así queda claro desde el primer día qué recibiste y nadie te puede pedir lo que no llegó. Apenas firmas, ya se puede vender.",
                    picture: <CountPicture />,
                },
                {
                    title: "A veces, una pregunta corta sobre tu estante",
                    text: "Cuando confirmes que te volvió una pieza, a veces te preguntamos cuántas tienes de ese producto en tu estante. Cuenta las de tu bodega, también las separadas para pedidos y las dañadas. Si en ese momento no puedes, toca «No puedo contar ahora» y lo cuentas más tarde en «Por recibir».",
                    picture: <ShelfPicture />,
                },
            ]}
        />
        <AnnouncementFootnote>
            Así el inventario de tu agencia queda exacto: lo que dice el sistema es lo que tienes en tu bodega, y tus pedidos salen sin sorpresas.
        </AnnouncementFootnote>
    </>
);
