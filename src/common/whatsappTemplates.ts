// src/common/whatsappTemplates.ts
// .240 (whatsapp-14): lo de las plantillas de WhatsApp que comparten «WhatsApp CRM» y el chat del pedido (TemplateSendDialog).
// extractVars y buildPreview salieron tal cual de CrmChatArea.tsx.

export interface ITemplate {
    id: number;
    name: string;
    label: string;
    body: string;
    is_official: boolean;
    meta_components?: { type?: string; text?: string }[];
}

/** Los números de las casillas {{n}} del encabezado y del cuerpo, en orden. */
export const extractVars = (tpl: ITemplate): string[] => {
    let allText = tpl.body;
    tpl.meta_components?.forEach((c) => { if (c.text) allText += " " + c.text; });
    const matches = allText.match(/\{\{\d+\}\}/g) || [];
    const nums = [...new Set(matches.map((m) => m.replace(/\D/g, "")))].sort((a, b) => +a - +b);
    return nums;
};

/** Cómo le queda el mensaje al cliente (con las casillas llenas en negrita). */
export const buildPreview = (tpl: ITemplate, vars: Record<string, string>) => {
    let full = "";
    const header = tpl.meta_components?.find((c) => c.type === "HEADER")?.text;
    if (header) full += header.replace(/\{\{(\d+)\}\}/g, (_: string, n: string) => vars[n] ? `*${vars[n]}*` : `{{${n}}}`) + "\n\n";
    full += tpl.body.replace(/\{\{(\d+)\}\}/g, (_: string, n: string) => vars[n] ? `*${vars[n]}*` : `{{${n}}}`);
    return full;
};

/** Lo que dice la regla 32 de diseño cuando no llega la respuesta. */
export const NO_RESPONSE = "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.";

/**
 * Lo que contestó el servidor ({ message, window_closed }), o null si no llegó la respuesta (request() devuelve entonces un
 * objeto vacío en vez de la respuesta).
 */
export const readReply = async (response: unknown): Promise<{ message?: string; window_closed?: boolean } | null> => {
    if (!response || typeof (response as Response).json !== "function") return null;
    try {
        return await (response as Response).json();
    } catch {
        return {};
    }
};
