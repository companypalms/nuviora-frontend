// src/components/clients/AlarmEvidence.tsx
// CLIENTE (S4 y S5): lo que hace falta para revisar una alarma «el cliente dice que sí lo recibió», igual para la líder y para el
// dueño: qué pasó, en orden y en palabras simples (dueño: «a detalle y muy fácil de entender»), el pedido y su motorizado, qué
// pasó con la pieza y lo que el cliente escribió o mandó después de la pregunta (el capture, el nombre de quien se lo entregó).
import type { ReactNode } from "react";
import { Box, Link, Stack, Typography } from "@mui/material";
import { useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import type { DeliveryAlarm } from "./clientsApi";

const Row = ({ label, value }: { label: string; value: ReactNode }) => {
    const t = useTokens();
    return (
        <Stack direction="row" spacing={1.5} sx={{ py: 0.5, alignItems: "baseline" }}>
            <Typography sx={{ fontSize: 13, color: t.muted, width: 118, flex: "none" }}>{label}</Typography>
            <Typography component="div" sx={{ fontSize: 14, minWidth: 0, overflowWrap: "anywhere" }}>{value}</Typography>
        </Stack>
    );
};

/** Lo que pasó, en el orden en que pasó. */
export const AlarmStory = ({ a }: { a: DeliveryAlarm }) => {
    const t = useTokens();
    const lines = [
        a.left_at && `${a.left_at}: salió con ${a.rider ? `el motorizado ${a.rider}` : "el motorizado (sin nombre anotado)"} de ${a.agency ?? "la agencia"}.`,
        // Revisión: en un rechazo, la agencia lo devolvió como rechazado (lo aprobó el dueño o el Gerente)
        a.trigger === "Rechazado"
            ? (a.novelty ? `La agencia lo devolvió como rechazado: ${a.novelty}.` : "La agencia lo devolvió como rechazado.")
            : (a.novelty ? `La agencia reportó una novedad: ${a.novelty}.` : "La agencia reportó una novedad."),
        a.cancelled_at && `${a.cancelled_at}: ${a.trigger === "Rechazado" ? "se rechazó" : "la vendedora lo canceló"}${a.cancel_reason ? ` («${a.cancel_reason}»)` : ""}.`,
        a.asked_at && `${a.asked_at}: le preguntamos al cliente «¿Te lo entregaron?».`,
        a.answered_at && `${a.answered_at}: el cliente tocó «Sí, me lo entregaron».`,
    ].filter(Boolean) as string[];

    return (
        <Box component="ol" aria-label="Lo que pasó" sx={{ m: 0, pl: 2.5, fontSize: 14, color: t.ink, "& li": { mt: 0.5 } }}>
            {lines.map((l) => <li key={l}>{l}</li>)}
        </Box>
    );
};

export const AlarmFacts = ({ a }: { a: DeliveryAlarm }) => {
    const t = useTokens();
    return (
        <Box>
            <Row label="Pedido" value={<><b>{a.order}</b>{a.products ? ` · ${a.products}` : ""}</>} />
            <Row label="Cliente" value={<>{a.client || "Sin nombre"}{a.phone ? ` · ${a.phone}` : ""}</>} />
            <Row label="Vendedora" value={a.seller ?? "Sin vendedora"} />
            <Row label="Agencia" value={a.agency ?? "Sin agencia"} />
            <Row label="Motorizado" value={a.rider ?? "Sin motorizado anotado"} />
            {a.piece && (
                <Row label="La pieza" value={
                    <Stack direction="row" spacing={0.75} alignItems="center">
                        <Dot color={a.piece_back ? t.green : t.red} size={8} /><span>{a.piece}</span>
                    </Stack>
                } />
            )}
            <Row label="Las gracias" value={a.thanks === "sent" ? "Le llegó «gracias_por_avisarnos» (pide el capture o el nombre de quien se lo entregó)." : "No le llegaron las gracias: pídele los datos tú."} />
        </Box>
    );
};

/** Lo que el cliente escribió o mandó después de la pregunta (las fotos se abren en grande). */
export const AlarmChat = ({ a }: { a: DeliveryAlarm }) => {
    const t = useTokens();
    if (a.messages.length === 0) {
        return <Typography sx={{ fontSize: 13, color: t.muted }}>El cliente no ha escrito nada más después de tocar el botón.</Typography>;
    }

    return (
        <Stack spacing={1}>
            {a.messages.map((m, i) => (
                <Box key={i} sx={{ bgcolor: t.soft, borderRadius: "8px", px: 1.5, py: 1 }}>
                    <Typography sx={{ fontSize: 12, color: t.muted }}>{m.at}</Typography>
                    {m.media?.link && m.media.type === "image" ? (
                        <Link href={m.media.link} target="_blank" rel="noopener noreferrer" aria-label="Abrir la foto en grande">
                            <Box component="img" src={m.media.link} alt="Foto que mandó el cliente" sx={{ display: "block", maxWidth: "100%", maxHeight: 220, borderRadius: "6px", mt: 0.5 }} />
                        </Link>
                    ) : m.media?.link ? (
                        <Link href={m.media.link} target="_blank" rel="noopener noreferrer" sx={{ fontSize: 14 }}>Abrir el archivo</Link>
                    ) : null}
                    {m.body && <Typography sx={{ fontSize: 14, mt: 0.25, overflowWrap: "anywhere" }}>{m.body}</Typography>}
                </Box>
            ))}
        </Stack>
    );
};
