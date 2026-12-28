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
