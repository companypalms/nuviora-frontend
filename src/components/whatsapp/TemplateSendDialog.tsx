// src/components/whatsapp/TemplateSendDialog.tsx
// .240 (whatsapp-14; dueño, 14/12/2026): la ventana «Enviar Plantilla» de «WhatsApp CRM», movida tal cual (con su estilo: un
// arreglo chico) para usarla también en el chat del pedido. Se elige la plantilla, se llena cada casilla (la primera viene con
// el primer nombre del cliente), se ve cómo queda y recién entonces se manda. Antes, en el chat del pedido, una plantilla oficial
// salía al tocarla, con el nombre y el apellido en TODAS las casillas y sin vista previa.
// - En el CRM (sin onQuickReply) se ve y funciona exactamente como antes: una respuesta rápida se elige y se manda como texto.
// - En el chat del pedido (con onQuickReply) una respuesta rápida llena el cuadro de texto; con la ventana cerrada sale
//   desactivada con «No disponible», como antes ahí.
// - .265 (whatsapp-9): con una casilla vacía no se manda: la casilla sale en rojo y «Enviar Plantilla» queda apagado.
// - 23/12/2026: el título tiene su propia casilla, con el contador de letras; si pasa de 60 no se manda (Meta rechazaba la
//   plantilla entera y el cliente no recibía nada).
import { FC, useEffect, useState } from "react";
import {
    Box, Typography, TextField, CircularProgress, Button, Dialog, DialogTitle,
    DialogContent, DialogActions, List, ListItemButton, ListItemText, Divider, Stack, useTheme, alpha,
} from "@mui/material";
import { SendRounded, VerifiedRounded, MessageRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { HEADER_MAX, ITemplate, NO_RESPONSE, buildPreview, headerLength, readReply, templateFields, templateValues } from "../../common/whatsappTemplates";

/** Un mensaje del chat tal como lo devuelve el servidor al mandarlo. */
export type SentMessage = { id: number | string; [key: string]: unknown };

interface Props {
    open: boolean;
    onClose: () => void;
    /** La primera casilla viene llena con esto (el primer nombre del cliente). */
    clientFirstName: string;
    /** A dónde se manda: /whatsapp-crm/conversations/{id}/messages o /orders/{id}/whatsapp-messages. */
    sendUrl: string;
    windowOpen: boolean;
    onSent: (message: SentMessage) => void;
    /** Solo el chat del pedido: una respuesta rápida llena el cuadro de texto en vez de mandarse. */
    onQuickReply?: (text: string) => void;
}

export const TemplateSendDialog: FC<Props> = ({ open, onClose, clientFirstName, sendUrl, windowOpen, onSent, onQuickReply }) => {
    const theme = useTheme();
    const [templates, setTemplates] = useState<ITemplate[]>([]);
    const [tplLoading, setTplLoading] = useState(false);
    const [selectedTpl, setSelectedTpl] = useState<ITemplate | null>(null);
    const [tplVars, setTplVars] = useState<Record<string, string>>({});
    const [sending, setSending] = useState(false);

    // Cada vez que se abre: la lista de plantillas, sin ninguna elegida
    useEffect(() => {
        if (!open) return;
        let alive = true;
        setTplLoading(true); setSelectedTpl(null); setTplVars({});
        (async () => {
            try {
                const { status, response } = await request("/whatsapp-templates", "GET");
                if (alive && status === 200) setTemplates(await response.json());
            } finally {
                if (alive) setTplLoading(false);
            }
        })();
        return () => { alive = false; };
    }, [open]);

    const choose = (tpl: ITemplate) => {
        // Chat del pedido: una respuesta rápida llena el cuadro de texto (no se manda sola)
        if (onQuickReply && !tpl.is_official) {
            onQuickReply(tpl.body);
            onClose();
            return;
        }
        setSelectedTpl(tpl);
        // La primera casilla viene con el nombre del cliente: la del título, si tiene
        const first = templateFields(tpl)[0];
        setTplVars(first ? { [first.key]: clientFirstName } : {});
    };

    const handleSendTemplate = async () => {
        if (!selectedTpl) return;
        setSending(true);
        try {
            const preview = buildPreview(selectedTpl, tplVars);
            const payload: { body: string; template_name?: string; vars?: string[]; header_vars?: string[] } = { body: preview };
            if (selectedTpl.is_official) Object.assign(payload, { template_name: selectedTpl.name }, templateValues(selectedTpl, tplVars));
            const { status, response } = await request(sendUrl, "POST", payload);
            if (status === 201 || status === 200) {
                onSent(await response.json());
                onClose();
            } else {
                const reply = await readReply(response);
                toast.error(reply === null ? NO_RESPONSE : reply.message || "Error enviando plantilla");
            }
        } finally { setSending(false); }
    };

    // Revisión en pantalla (16/12/2026): con una casilla vacía no se manda (Meta rechaza la plantilla con datos vacíos y quedaba «fallido»)
    const fields = selectedTpl ? templateFields(selectedTpl) : [];
    const emptyVars = fields.filter((f) => !(tplVars[f.key] ?? "").trim()).map((f) => f.key);
    const titleLength = selectedTpl && fields.some((f) => f.inHeader) ? headerLength(selectedTpl, tplVars) : 0;
    const titleTooLong = titleLength > HEADER_MAX;
    const helpFor = (key: string, inHeader: boolean) => {
        if (inHeader && titleTooLong) {
            return `${titleLength} de ${HEADER_MAX}. El título admite ${HEADER_MAX} letras. ${fields.some((f) => !f.inHeader) ? "Escribe el resto en el mensaje." : "Escríbelo más corto."}`;
        }
        if (emptyVars.includes(key)) return "Llénala para poder enviar la plantilla.";
        return inHeader ? `${titleLength} de ${HEADER_MAX} letras` : undefined;
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "16px", backgroundImage: "none" } }}>
            <DialogTitle sx={{ fontWeight: 800, display: "flex", alignItems: "center", gap: 1.5, borderBottom: "1px solid", borderColor: "divider" }}>
                <VerifiedRounded color="primary" /> Enviar Plantilla
            </DialogTitle>
            <DialogContent sx={{ p: 0 }}>
                {tplLoading ? (
                    <Box sx={{ display: "flex", justifyContent: "center", p: 6 }}><CircularProgress /></Box>
                ) : !selectedTpl ? (
                    <List disablePadding>
                        {templates.length === 0 && <Box sx={{ p: 6, textAlign: "center" }}><Typography color="text.secondary">No hay plantillas registradas.</Typography></Box>}
                        {templates.map((tpl, i) => {
                            const unavailable = !!onQuickReply && !windowOpen && !tpl.is_official;
                            return (
                                <Box key={tpl.id}>
                                    <ListItemButton onClick={() => choose(tpl)} disabled={unavailable} sx={{ py: 2, px: 3 }}>
                                        <Box sx={{ mr: 2, color: tpl.is_official ? "primary.main" : "text.secondary" }}>{tpl.is_official ? <VerifiedRounded /> : <MessageRounded />}</Box>
                                        <ListItemText
                                            primary={
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                                    <Typography fontWeight={700}>{tpl.label}</Typography>
                                                    {unavailable && (
                                                        <Box component="span" sx={{ fontSize: "0.65rem", bgcolor: alpha(theme.palette.error.main, 0.12), color: "error.main", px: 0.8, py: 0.2, borderRadius: 1 }}>
                                                            No disponible
                                                        </Box>
                                                    )}
                                                </Box>
                                            }
                                            secondary={<Typography variant="body2" color="text.secondary" noWrap>{tpl.body}</Typography>}
                                        />
                                    </ListItemButton>
                                    {i < templates.length - 1 && <Divider />}
                                </Box>
                            );
                        })}
                    </List>
                ) : (
                    <Box sx={{ p: 4 }}>
                        <Button size="small" onClick={() => setSelectedTpl(null)} sx={{ mb: 3, textTransform: "none", fontWeight: 700 }}>← Volver a la lista</Button>
                        <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>{selectedTpl.label}</Typography>
                        {fields.length > 0 && (
                            <Stack spacing={2} sx={{ mb: 3 }}>
                                {fields.map(({ key, label, inHeader }) => (
                                    <TextField key={key} label={label} variant="outlined" fullWidth value={tplVars[key] ?? ""} onChange={(e) => setTplVars((p) => ({ ...p, [key]: e.target.value }))}
                                        error={emptyVars.includes(key) || (inHeader && titleTooLong)} helperText={helpFor(key, inHeader)}
                                        sx={{ "& .MuiOutlinedInput-root": { borderRadius: "10px" } }} />
                                ))}
                            </Stack>
                        )}
                        <Box sx={{ p: 2, bgcolor: alpha(theme.palette.primary.main, 0.05), border: "1px solid", borderColor: alpha(theme.palette.primary.main, 0.1), borderRadius: "12px" }}>
                            <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ display: "block", mb: 1 }}>Vista previa del mensaje</Typography>
                            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{buildPreview(selectedTpl, tplVars)}</Typography>
                        </Box>
                    </Box>
                )}
            </DialogContent>
            <DialogActions sx={{ p: 2.5, borderTop: "1px solid", borderColor: "divider" }}>
                <Button onClick={onClose} color="inherit" sx={{ fontWeight: 700, textTransform: "none" }}>Cancelar</Button>
                {selectedTpl && (
                    <Button variant="contained" onClick={handleSendTemplate} disabled={sending || emptyVars.length > 0 || titleTooLong} startIcon={sending ? <CircularProgress size={16} color="inherit" /> : <SendRounded />} sx={{ borderRadius: "8px", textTransform: "none", fontWeight: 700, px: 3 }}>
                        Enviar Plantilla
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
};
