// src/components/announcements/ReseteoInventario.tsx
// El reseteo del inventario (dueño, 23/12/2026: «explícale a las agencias en un pop-up… que es importante que ninguna orden quede sin
// cerrar… y colócale lo mismo a la líder de vendedoras»): lo que pasa hoy a las 11:30 p. m. y el inventario completo de mañana. Mismo
// molde que «Novedades» (guias/secciones/diseno › regla 55). El servidor deja de mandarlo cuando empieza el conteo (ONLY_UNTIL).
import type { FC, ReactNode } from "react";
import { Stack, Typography } from "@mui/material";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import { cardSx, useTokens } from "../ui/design";
import { AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

const Row: FC<{ left: ReactNode; right: ReactNode }> = ({ left, right }) => {
    const t = useTokens();
    return (
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ ...cardSx(t), px: 1.5, py: 1 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{left}</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, textAlign: "right" }}>{right}</Typography>
        </Stack>
    );
};

export const ReseteoInventarioAgencia: FC = () => (
    <>
        <AnnouncementEyebrow icon={<EventAvailableOutlined />}>Hoy 23 y mañana 24 de diciembre · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Hoy cerramos todo y mañana cuentas tu inventario</AnnouncementTitle>
        <AnnouncementIntro>
            Queremos que lo que dice el sistema sea lo mismo que tienes en tu bodega. Por eso empezamos de nuevo, con todo cerrado.
        </AnnouncementIntro>
        <AnnouncementSteps label="Lo que va a pasar" steps={[
            { title: "Hoy, no dejes ningún pedido abierto",
                text: "Marca «Entregado» lo que se entregó. Lo que no se entregó, pásalo a «Novedades» y toca «Llegó» cuando el motorizado te traiga la pieza. Si te llegó mercancía, cuéntala y fírmala en «Por recibir».",
                picture: <Stack spacing={0.75}><Row left="Se entregó" right="«Entregado»" /><Row left="No se entregó" right="«Novedades» y «Llegó»" /></Stack> },
            { title: "Hoy a las 11:30 p. m., el sistema cierra el resto",
                text: "Los pedidos que todavía tengas por despachar o en novedades vuelven a la vendedora, y sus piezas quedan libres en tu bodega. No tienes que hacer nada." },
            { title: "Mañana, cuenta todo lo que tienes",
                text: "Desde las 7:00 a. m., al entrar, te sale solo el inventario completo. Cuenta cada producto y cada talla, también lo dañado, y fírmalo antes de las 8:00 p. m.",
                picture: <Row left="Inventario completo" right="«Empezar a contar»" /> },
            { title: "Si algo no cuadra, te ayudamos a encontrarlo",
                text: "Te decimos cuántas piezas dice el sistema y dónde buscar. Lo revisas y lo cuentas otra vez." },
        ]} />
        <AnnouncementFootnote>
            Mañana no se envían pedidos: así nada se mueve mientras cuentas. Lo que hoy quede «En ruta» o «Asignado a repartidor» el sistema no lo puede cerrar, por eso es tan importante que lo cierres tú.
        </AnnouncementFootnote>
    </>
);

export const ReseteoInventarioLider: FC = () => (
    <>
        <AnnouncementEyebrow icon={<EventAvailableOutlined />}>Hoy 23 y mañana 24 de diciembre · 1 minuto</AnnouncementEyebrow>
        <AnnouncementTitle>Hoy cerramos todo para contar el inventario</AnnouncementTitle>
        <AnnouncementIntro>
            Mañana cada agencia cuenta todo lo que tiene. Para que la cuenta salga bien, hoy no puede quedar ningún pedido abierto. Cuéntaselo hoy a tus vendedoras.
        </AnnouncementIntro>
        <AnnouncementSteps label="Lo que va a pasar" steps={[
            { title: "Hoy, que cada una cierre lo suyo",
                text: "Resuelvan las novedades y pregunten a la agencia por lo que sigue en la calle, para que no quede nada sin respuesta." },
            { title: "Hoy a las 11:30 p. m., los pedidos vuelven a «Llamado 1»",
                text: "Son los que la agencia no despachó y los que están en novedades. Vuelven con su misma vendedora. No se cancela ninguno y al cliente no le llega ningún mensaje.",
                picture: <Stack spacing={0.75}><Row left="Asignar a agencia" right="Llamado 1" /><Row left="Novedades" right="Llamado 1" /><Row left="Programado para otro día" right="Igual, con su fecha" /></Stack> },
            { title: "Mañana 24, no se pasan pedidos a las agencias",
                text: "Nada se envía mientras cuentan. Si un pedido sale mañana, la cuenta de esa agencia queda mal." },
            { title: "El sábado 26, los vuelven a pasar",
                text: "Lo primero del día: revisar «Llamado 1», confirmar con el cliente y pasar el pedido a la agencia otra vez." },
        ]} />
        <AnnouncementFootnote>
            Si la vendedora de un pedido ya no trabaja con nosotros, ese pedido vuelve a «Nuevo» y se reparte el 26 al abrir.
        </AnnouncementFootnote>
    </>
);
