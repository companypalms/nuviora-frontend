// src/components/clients/ClientAnswerBox.tsx
// CLIENTE (S4 y S9): en el pedido, para el dueño y la vendedora (nunca la agencia: «la agencia nunca se entera de lo que respondió
// el cliente»), lo que el sistema le preguntó y le avisó al cliente: «El cliente dijo: Sí, me lo entregaron (15/12 16:20)», en
// rojo con su palabra, y «El cliente recibió la cuenta de la tienda: 15/12 10:05». Si no hay nada, no se ve.
import { useEffect, useState } from "react";
import { Box, Stack, Typography } from "@mui/material";
import { AccountBalanceRounded, HelpOutlineRounded } from "@mui/icons-material";
import { geist, useTokens } from "../ui/design";
import { Dot } from "../ui/designParts";
import { CLIENTS_EVENT, clientsApi, type OrderClientMessages } from "./clientsApi";

// .229: con el estado del pedido, se vuelve a pedir cuando cambia (al reabrirlo en «Llamado 1» ya no dice «pásalo a…»)
export const ClientAnswerBox = ({ orderId, status }: { orderId: number; status?: string }) => {
    const t = useTokens();
    const [data, setData] = useState<OrderClientMessages | null>(null);
    useEffect(() => {
        let alive = true;
        const load = () => clientsApi.forOrder(orderId).then((r) => alive && r.ok && setData(r.data ?? null));
        load();
        window.addEventListener(CLIENTS_EVENT, load);
        return () => {
            alive = false;
            window.removeEventListener(CLIENTS_EVENT, load);
        };
    }, [orderId, status]);

    const q = data?.question;
    const p = data?.pay_notice;
    if (!q && !p) return null;

    const question = (() => {
        if (!q) return null;
        if (q.answer === "yes") return { color: t.red, text: `El cliente dijo: «Sí, me lo entregaron»${q.answered_at ? ` (${q.answered_at})` : ""}` + (q.leader_finding_label ? ` · la líder: ${q.leader_finding_label.toLowerCase()}` : "") };
        if (q.answer === "no") return { color: t.gray, text: `El cliente dijo: «No me lo entregaron»${q.answered_at ? ` (${q.answered_at})` : ""}` };
        // .229: si quien lo mira lo puede reabrir, cómo; y hasta cuándo solo a la vendedora del pedido (las 72 horas de la
        // pregunta). Revisión (15/12/2026): el dueño lo ve sin plazo, porque para él no hay
        if (q.answer === "wants") return { color: t.amber, text: `El cliente dijo: «Todavía lo quiero»${q.answered_at ? ` (${q.answered_at})` : ""}: escríbele`
            + (q.can_reopen ? `. Si lo quiere, pásalo a «Llamado 1» en el menú de estados${q.reopen_until ? ` (hasta el ${q.reopen_until})` : ""}` : "") };
        const wrote = q.client_wrote ? ": no tocó ningún botón, pero escribió un texto, léelo en el chat" : "";
        if (q.answer === "none") return { color: q.client_wrote ? t.amber : t.gray, text: q.client_wrote ? `Le preguntamos «¿Te lo entregaron?» el ${q.sent_at}${wrote}` : `Le preguntamos «¿Te lo entregaron?» el ${q.sent_at} y no respondió` };
        if (q.status === "sent") return { color: q.client_wrote ? t.amber : t.gray, text: `Le preguntamos «¿Te lo entregaron?» el ${q.sent_at}${wrote}` };
        // Revisión: todavía no salió (sale a una hora al azar, con la tienda abierta)
        // Revisión 2: la hora que de verdad sale (fuera del horario, o esperando la apertura, sale al abrir)
        if (q.status === "scheduled") return { color: t.gray, text: `Le vamos a preguntar «¿Te lo entregaron?» ${q.due_label ?? `cerca de las ${q.due_at?.slice(6)}`} (hora de Venezuela)` };
        return { color: t.gray, text: `No se le preguntó «¿Te lo entregaron?»${q.skip_reason ? `: ${q.skip_reason}` : ""}` };
    })();
    const pay = (() => {
        if (!p) return null;
        if (p.status === "sent") return { color: t.green, text: `El cliente recibió la cuenta de la tienda${p.account ? ` (${p.account})` : ""}: ${p.sent_at}` };
        if (p.status === "pending") return { color: t.gray, text: "Le está saliendo la cuenta de la tienda por WhatsApp" };
        return { color: t.amber, text: `No le llegó la cuenta de la tienda${p.reason ? `: ${p.reason}` : ""}` };
    })();

    return (
        <Box sx={{ ...geist, mt: 2, pt: 1.5, borderTop: `1px solid ${t.line}` }} aria-label="Lo que se le escribió al cliente">
            {question && (
                <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ fontSize: 13, color: t.ink }}>
                    <HelpOutlineRounded sx={{ fontSize: 18, color: t.muted, mt: "1px" }} aria-hidden />
                    <Dot color={question.color} size={8} />
                    <Typography component="span" sx={{ fontSize: 13, fontWeight: q?.answer === "yes" ? 600 : 400, color: q?.answer === "yes" ? t.red : t.ink, overflowWrap: "anywhere" }}>{question.text}</Typography>
                </Stack>
            )}
            {pay && (
                <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ fontSize: 13, color: t.ink, mt: question ? 0.75 : 0 }}>
                    <AccountBalanceRounded sx={{ fontSize: 18, color: t.muted, mt: "1px" }} aria-hidden />
                    <Dot color={pay.color} size={8} />
                    <Typography component="span" sx={{ fontSize: 13, overflowWrap: "anywhere" }}>{pay.text}</Typography>
                </Stack>
            )}
        </Box>
    );
};
