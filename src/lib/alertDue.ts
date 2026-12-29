const DAY = 24 * 60 * 60 * 1000;
const REST = 2 * 60 * 60 * 1000;

type Alert = {
    /** El instante en que toca avisar */
    at: number;
    /** Cuándo se abrió o cerró el último aviso de ese pedido (0 si nunca) */
    dismissedAt: number;
    /** ¿Sigue ese mismo aviso en la campanita? */
    saved: boolean;
    /** Solo en un recordatorio puesto por una persona: ¿ya sonó el de esta hora? */
    rung?: boolean;
};

/**
 * ¿Toca avisar ahora? Avisa desde su hora y durante 24 horas; tras abrir o cerrar un aviso, el pedido descansa 2 horas.
 * Un recordatorio que no ha sonado no espera ese descanso: uno nuevo o cambiado siempre suena a su hora (antes, el que se
 * ponía al atender otro aviso se quedaba callado).
 */
export const alertDue = ({ at, dismissedAt, saved, rung }: Alert, now = Date.now()): boolean => {
    if (!(now >= at && now - at < DAY)) return false;
    if (rung === false) return true;
    return !saved && dismissedAt < now - REST;
};
