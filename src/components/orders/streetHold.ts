// S1 «Las novedades también se confirman» (dueño, 15/12/2026, con la opción recomendada: «Volver a salir otro día pide
// confirmar primero»): si un pedido volvió de la calle (novedad o reprogramado) y nadie tocó «Llegó», antes de pasarlo otra vez
// a «Asignado a repartidor» o «En ruta» la agencia responde si la pieza está en la bodega. El servidor lo pide (422 con
// street_hold_required y las piezas); sendOrderStatus (common/orderStatus.ts) abre la ventana StreetHoldPrompt, montada una
// vez en App, y vuelve a mandar el cambio con la respuesta. El mismo día con el mismo motorizado no pregunta: es la misma pieza.
import { create } from "zustand";

/** Una pieza por confirmar, como la manda el servidor (CustodyCases::holdQuestion; sin montos). */
export type StreetHoldPiece = {
    case_id: number;
    product: string;
    size: string | null;
    quantity: number;
    /** el motorizado que la tenía (null: «Sin motorizado anotado») */
    rider: string | null;
    /** cuándo salió con él («hoy 10:00 a. m.», «ayer…», «05/12…») */
    left: string | null;
};

/** «here»: «Sí, está aquí» (la confirma); «not_back»: «No ha vuelto» (se le pasa al dueño y el pedido sale igual). */
export type StreetHoldAnswer = "here" | "not_back";

export type StreetHoldAsk = {
    orderId: number | string;
    /** «Asignado a repartidor» o «En ruta» */
    status: string;
    /** «Antes de salir: ¿está aquí la Wake Easy del #55600?» */
    message: string;
    pieces: StreetHoldPiece[];
};

type PromptState = {
    ask: StreetHoldAsk | null;
    resolve: ((answer: StreetHoldAnswer | null) => void) | null;
};

export const useStreetHoldPrompt = create<PromptState>(() => ({ ask: null, resolve: null }));

/** Abre la pregunta y espera la respuesta, o null si la agencia vuelve sin responder (no cambia nada). */
export const askStreetHold = (ask: StreetHoldAsk): Promise<StreetHoldAnswer | null> => {
    if (useStreetHoldPrompt.getState().ask) return Promise.resolve(null);
    return new Promise((resolve) => useStreetHoldPrompt.setState({ ask, resolve }));
};
