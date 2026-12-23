// src/common/whatsappTemplates.ts
// .240 (whatsapp-14): lo de las plantillas de WhatsApp que comparten «WhatsApp CRM» y el chat del pedido (TemplateSendDialog).
// 23/12/2026: las casillas del título van aparte de las del mensaje (templateFields) y el título tiene su tope (HEADER_MAX).

export interface ITemplate {
    id: number;
    name: string;
    label: string;
    body: string;
    is_official: boolean;
    meta_components?: { type?: string; text?: string }[];
}

/** Las letras que WhatsApp acepta en el título de una plantilla, contando lo fijo (en el servidor, WhatsappTemplate::HEADER_MAX). */
export const HEADER_MAX = 60;

/** Una casilla por llenar. key: «h1» la {{1}} del título, «b1» la {{1}} del mensaje. */
export interface ITemplateField {
    key: string;
    label: string;
    inHeader: boolean;
}

const headerText = (tpl: ITemplate) => tpl.meta_components?.find((c) => c.type === "HEADER")?.text ?? "";

const numbersIn = (text: string): number[] =>
    [...new Set((text.match(/\{\{\d+\}\}/g) || []).map((m) => +m.replace(/\D/g, "")))].sort((a, b) => a - b);

const headerNumbers = (tpl: ITemplate) => numbersIn(headerText(tpl));
const bodyNumbers = (tpl: ITemplate) =>
    numbersIn([tpl.body, ...(tpl.meta_components ?? []).filter((c) => c.type !== "HEADER").map((c) => c.text ?? "")].join(" "));

/**
 * Las casillas de la plantilla, las del título primero. Meta las numera aparte en el título y en el mensaje: los dos pueden tener
 * su {{1}}. Hasta el 23/12/2026 salía una sola para las dos, y el mensaje entero iba también al título (Meta: máximo 60 letras).
 */
export const templateFields = (tpl: ITemplate): ITemplateField[] => {
    const header = headerNumbers(tpl);
    const body = bodyNumbers(tpl);
    return [
        ...header.map((n) => ({ key: `h${n}`, label: header.length > 1 ? `Título (corto) {{${n}}}` : "Título (corto)", inHeader: true })),
        ...body.map((n) => ({
            key: `b${n}`,
            label: header.length === 0 ? `Variable {{${n}}}` : body.length > 1 ? `Mensaje {{${n}}}` : "Mensaje",
            inHeader: false,
        })),
    ];
};

/** Lo que se manda: el dato de la {{n}} va en el lugar n-1. header_vars, solo si el título tiene casillas. */
export const templateValues = (tpl: ITemplate, values: Record<string, string>): { vars: string[]; header_vars?: string[] } => {
    const list = (prefix: string, nums: number[]) => Array.from({ length: Math.max(0, ...nums) }, (_, i) => values[`${prefix}${i + 1}`] ?? "");
    const header = headerNumbers(tpl);
    return { vars: list("b", bodyNumbers(tpl)), ...(header.length > 0 ? { header_vars: list("h", header) } : {}) };
};

const withValues = (text: string, prefix: string, values: Record<string, string>, mark: string) =>
    text.replace(/\{\{(\d+)\}\}/g, (_: string, n: string) => values[prefix + n] ? `${mark}${values[prefix + n]}${mark}` : mark ? `{{${n}}}` : "");

/** Cuántas letras lleva el título con lo escrito, contando lo fijo. */
export const headerLength = (tpl: ITemplate, values: Record<string, string>) => withValues(headerText(tpl), "h", values, "").length;

/** Cómo le queda el mensaje al cliente (con las casillas llenas en negrita). */
export const buildPreview = (tpl: ITemplate, values: Record<string, string>) => {
    const header = headerText(tpl);
    return (header ? withValues(header, "h", values, "*") + "\n\n" : "") + withValues(tpl.body, "b", values, "*");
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
