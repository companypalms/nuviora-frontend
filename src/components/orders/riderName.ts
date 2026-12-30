// .224 El motorizado de cada salida (dueño, 14/12/2026: «debe ser algo muy utilizable, muy fácil de entender, muy visible,
// que el motorizado no ha devuelto»): cuando la agencia pasa un pedido a «Asignado a repartidor» o a «En ruta», dice qué
// motorizado lo lleva. Sin nombre no sale (el servidor responde 422 «Elige el motorizado que lleva el pedido.»). Así, si
// la pieza no vuelve, la barra de arriba dice quién la tiene. Lo pregunta sendOrderStatus (common/orderStatus.ts) desde
// cualquier pantalla (el menú de la tarjeta, la ventana del pedido, la vista simple); la ventana es RiderNamePrompt,
// montada una vez en App, como la del motivo de cancelación.
import { create } from "zustand";
import { ORDER_STATUS } from "../../constants/OrderStatus";

/** Los estados en los que el pedido sale con el motorizado. */
export const RIDER_STATUSES: string[] = [ORDER_STATUS.ASIGNADO_REPARTIDOR, ORDER_STATUS.EN_RUTA];

/** El largo máximo que acepta el servidor (OrderController: «máximo 60 letras»). */
export const RIDER_NAME_MAX = 60;

/** Sin espacios de más ni invisibles (el servidor también lo limpia y le pone la mayúscula inicial). */
export const cleanRiderName = (raw: string) => raw.replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim();

/** Lo que dice la barra de una pieza sin nombre (AgencyRiders::NONE): no vale como nombre. */
const NO_RIDER_KEY = "sin motorizado anotado";

/**
 * Revisión de la .224: lo que tiene de malo un nombre ya limpio, con el mismo texto que el servidor (AgencyRiders::problem),
 * o null si sirve. «x», «.», «123» o «-» no dicen quién lo lleva.
 */
export const riderNameProblem = (clean: string): string | null => {
    if (clean.length > RIDER_NAME_MAX) return `El nombre del motorizado es muy largo (máximo ${RIDER_NAME_MAX} letras).`;
    if ((clean.match(/\p{L}/gu) ?? []).length < 2) return "Escribe el nombre del motorizado (al menos 2 letras).";
    if (clean.toLocaleLowerCase("es") === NO_RIDER_KEY) return "Escribe el nombre del motorizado que lo lleva (no «Sin motorizado anotado»).";
    return null;
};

export type RiderAsk = {
    orderId: number | string;
    /** «Asignado a repartidor» o «En ruta» */
    status: string;
    /** El nombre que ya traía (si el servidor lo rechazó, para corregirlo) */
    current?: string | null;
    /** S6: el de «Mis motorizados» que ya traía */
    currentId?: number | null;
    /** Lo que dijo el servidor (por ejemplo, «El nombre del motorizado es muy largo…») */
    error?: string | null;
    /** 30/12/2026: es un viaje de encomiendas (salen todas juntas); orderId es la primera, solo para pedir la lista de la agencia */
    trip?: { company: string; count: number };
};

/**
 * S6: lo que se eligió. Uno de «Mis motorizados» (id), o solo un nombre (uno nuevo, o uno de antes que todavía no está en la
 * lista): el servidor lo agrega a la lista solo (dueño, 15/12/2026: «simplemente el nombre del motorizado»).
 */
export type RiderChoice = { name: string; id: number | null };

type PromptState = {
    ask: RiderAsk | null;
    resolve: ((choice: RiderChoice | null) => void) | null;
};

export const useRiderPrompt = create<PromptState>(() => ({ ask: null, resolve: null }));

/** Abre «¿Qué motorizado lo lleva?» y espera: el elegido, o null si la agencia volvió sin elegir (no cambia nada). */
export const askRiderName = (ask: RiderAsk): Promise<RiderChoice | null> => {
    if (useRiderPrompt.getState().ask) return Promise.resolve(null);
    return new Promise((resolve) => useRiderPrompt.setState({ ask, resolve }));
};

/**
 * S6: lo elegido va en el cambio de estado: rider_name siempre, y rider_id si es uno de «Mis motorizados». Con el motorizado
 * solo con su nombre, el panel de antes y este mandan lo mismo: no hace falta ninguna marca para el servidor.
 */
export const putRiderChoice = (body: URLSearchParams, choice: RiderChoice) => {
    body.set("rider_name", choice.name);
    if (choice.id !== null) body.set("rider_id", String(choice.id)); else body.delete("rider_id");
};
