/**
 * El instante de una fecha del servidor. Las que llegan sin zona («2026-12-28 15:07:35») están en hora de Venezuela (UTC-4 todo
 * el año, config/app.php del servidor); las que ya traen la suya («…Z», «-04:00») se leen tal cual. Con new Date() solo, el
 * aparato las toma por suyas: desde Portugal, un pedido sumaba 4 o 5 horas de atraso que no existían (28/12/2026).
 */
export const serverTime = (value: string): number => {
    const text = value.trim().replace(" ", "T");
    if (/(Z|[+-]\d{2}:?\d{2})$/i.test(text.slice(10))) return Date.parse(text);
    return Date.parse(`${text.length === 10 ? `${text}T00:00:00` : text}-04:00`);
};

const VENEZUELA = "America/Caracas";
const CLOCK = { hour: "2-digit", minute: "2-digit" } as const;
const DATE = { day: "2-digit", month: "2-digit" } as const;
const isoDay = (at: number, timeZone?: string) => new Date(at).toLocaleDateString("en-CA", { timeZone });

/** La hora de Venezuela de una fecha del servidor, escrita como en el resto del panel («15:00» o «03:00 p. m.», según el aparato). */
export const veTime = (value: string): string => new Date(serverTime(value)).toLocaleTimeString([], { ...CLOCK, timeZone: VENEZUELA });
/** El día de Venezuela: «28/12». */
export const veDay = (value: string): string => new Date(serverTime(value)).toLocaleDateString([], { ...DATE, timeZone: VENEZUELA });
/** El día y la hora de Venezuela, con el año si hace falta. */
export const veDateTime = (value: string, year = false): string =>
    new Date(serverTime(value)).toLocaleString([], { ...DATE, ...CLOCK, ...(year ? { year: "numeric" } : {}), timeZone: VENEZUELA });
/** ¿Cae hoy en Venezuela? */
export const isTodayVe = (value: string, now = Date.now()): boolean => isoDay(serverTime(value), VENEZUELA) === isoDay(now, VENEZUELA);

/** Un instante como lo pide una casilla de fecha y hora («2026-12-28T15:00»), en hora de Venezuela. */
export const veInput = (at: number): string =>
    `${isoDay(at, VENEZUELA)}T${new Date(at).toLocaleTimeString("en-GB", { ...CLOCK, hourCycle: "h23", timeZone: VENEZUELA })}`;

/** Lo que propone «Recordatorio» al abrirse: el que ya tiene, si no ha pasado; si no, una hora después de la hora actual de Venezuela. */
export const reminderStart = (current?: string | null, now = Date.now()): string => {
    const at = current ? serverTime(current) : NaN;
    return veInput(at > now ? at : now + 60 * 60 * 1000);
};

/** La ayuda de una casilla que se escribe en hora de Venezuela; si el aparato está en otra hora, dice también la suya. */
export const veHint = (value: string): string => {
    const at = value ? serverTime(value) : NaN;
    if (Number.isNaN(at) || new Date(at).getTimezoneOffset() === 240) return "Hora de Venezuela.";
    const here = new Date(at);
    const otherDay = isoDay(at) !== isoDay(at, VENEZUELA) ? ` del ${here.toLocaleDateString([], DATE)}` : "";
    return `Hora de Venezuela. En este aparato serán las ${here.toLocaleTimeString([], CLOCK)}${otherDay}.`;
};
