// src/common/loadError.ts
// diseno-3: «no cargó» nunca se ve como «no hay nada» (secciones/diseno › reglas 31 y 32). request() nunca lanza error: sin
// respuesta devuelve ok:false con response {} (y en err, el motivo: un AbortError si la carga se canceló); con respuesta
// (aunque sea un 502 en HTML de nginx) devuelve la respuesta de verdad con ok:false. Estas funciones tampoco lanzan nunca:
// leen el JSON con cuidado y dicen el motivo en español, también si el servidor contesta en inglés (Laravel con APP_DEBUG
// apagado: «Server Error», «Unauthenticated.»…) o en HTML. Lo que se lee de la respuesta se lee una sola vez: no leer su
// cuerpo antes de llamarlas.

/** Lo que devuelve request() (o cualquier llamada con la misma forma). */
export type LoadResult = { ok: boolean; status: number; response: unknown; err?: unknown };

export const NO_RESPONSE = "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.";
export const UNREADABLE = "No se pudo leer la respuesta del servidor.";

/** Los textos que Laravel escribe solo, en inglés: nunca se muestran tal cual. */
const LARAVEL_DEFAULTS = [
    "This action is unauthorized.", "Unauthenticated.", "Unauthorized.", "Forbidden", "Not Found", "Too Many Attempts.",
    "Server Error", "Service Unavailable", "The given data was invalid.",
];

/** Códigos en los que el sistema escribe su propio motivo en español (el 423 del candado, un 403 o 422 del servidor). */
const OWN_MESSAGE = [403, 409, 422, 423];

const asResponse = (res: LoadResult): Response | null => {
    const r = res.response as Response | undefined;
    return r && typeof r.json === "function" ? r : null;
};

/** La carga se canceló (otra más nueva la reemplazó): no es un error y no se muestra nada. */
export const isAborted = (res: LoadResult): boolean =>
    !!res.err && typeof res.err === "object" && (res.err as { name?: string }).name === "AbortError";

/** El JSON de una respuesta, o null si no llegó o no se puede leer (HTML, cuerpo vacío o cortado). */
export const readJson = async <T = unknown>(res: LoadResult): Promise<T | null> => {
    const response = asResponse(res);
    if (!response) return null;
    try {
        return (await response.json()) as T;
    } catch {
        return null;
    }
};

/** El motivo de una carga que falló, en palabras del sistema. */
export const loadErrorMessage = async (res: LoadResult): Promise<string> => {
    try {
        const response = asResponse(res);
        if (!response) return NO_RESPONSE;
        const status = response.status || res.status;
        if (status === 401) return "Tu sesión venció. Vuelve a entrar al sistema.";
        if (status === 429) return "Hiciste muchas consultas seguidas. Espera un minuto y vuelve a intentar.";
        if (OWN_MESSAGE.includes(status) && (response.headers.get("content-type") ?? "").includes("application/json")) {
            const data = await readJson<{ message?: unknown }>(res);
            const message = typeof data?.message === "string" ? data.message.trim() : "";
            if (message && !LARAVEL_DEFAULTS.includes(message)) return message;
        }
        return `El servidor tuvo un problema (error ${status}). Vuelve a intentar en un momento.`;
    } catch {
        return UNREADABLE;
    }
};

/**
 * Efectivo sin validar (paso 1, 17/12/2026): el motivo que el sistema escribió en español en una respuesta ya leída (un 403,
 * 409 o 422 al guardar), o null si no hay o es un texto de Laravel en inglés: los de arriba o una validación («The selected
 * payments.0.method is invalid.», que empiezan todas con «The »). Esos nunca se muestran tal cual: quien llama pone el suyo.
 */
export const ownMessage = (data: unknown): string | null => {
    const raw = data && typeof data === "object" ? (data as { message?: unknown }).message : undefined;
    const message = typeof raw === "string" ? raw.trim() : "";
    if (!message || LARAVEL_DEFAULTS.includes(message) || /^The\s/.test(message)) return null;
    return message;
};
