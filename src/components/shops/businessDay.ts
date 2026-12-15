// pedidos-8: lo que comparten la ventana del cierre (CloseDayDialog) y «Reabrir jornada» (ReopenDayBox) en «Tiendas».

export const NO_ANSWER = "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.";

/** Lo que contestan las rutas de la jornada. */
export type ApiBody<T> = { status?: boolean; message?: string; data?: T };

/** El cuerpo de la respuesta, o null si no llegó o no es JSON (request devuelve un objeto vacío sin conexión). */
export const readJson = async <T = unknown>(response: { json?: () => Promise<unknown> } | null | undefined): Promise<ApiBody<T> | null> => {
    try {
        return ((await response?.json?.()) as ApiBody<T> | undefined) ?? null;
    } catch {
        return null;
    }
};

/** Lo que haría el cierre ahora (GET /business/close-preview). */
export type ClosePreview = { to_new: number; to_cancel: number; to_tomorrow: number; released: number };

/** La jornada de hoy de una tienda (GET /business/today?shop_id=…). */
export type BusinessStatus = {
    is_open: boolean;
    open_at: string | null;
    close_at: string | null;
    closed_at_text: string | null;
    reopened_at: string | null;
    can_reopen: boolean;
    reopen_blocked: string | null;
    closed_summary: { moved: number; cancelled: number } | null;
    /** Cuántos pedidos de la tienda recuperaron stock con ella cerrada y salen de «Sin Stock» al reabrir (eso sí avisa al cliente). */
    waiting_open?: number;
};
