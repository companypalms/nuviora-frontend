// src/components/store-form/shopifyPermit.ts
// El «Permiso de Shopify» (dueño, 23/12/2026; ficha guias/trabajo/FICHA-PERMISO-DE-SHOPIFY.md): cómo se dice el estado de la firma
// de cada dominio. La firma nunca llega aquí: el servidor solo manda cómo está.

export type PermitState = "none" | "expired" | "refused" | "ok" | "untested";

export interface ShopifyPermit {
    host: string;
    /** Cuántas landings con anuncios encendidos tiene */
    landings: number;
    state: PermitState;
    /** «2027-03-23», o null sin firma */
    expires_on: string | null;
    left: number | null;
    /** Cuándo se vio por última vez, ya con su hora y su zona */
    seen: string | null;
}

/** «Probar ahora»: qué pasó. «open»: abre con la firma, pero Shopify hoy no está frenando y no se sabe si la acepta. */
export type PermitResult = "works" | "open" | "moved" | "refused" | "busy" | "failed" | "none";

/** El color es solo señal: verde bien, ámbar hay que hacer algo, gris no hace falta o no se sabe. Siempre va con su palabra. */
export const permitStatus = (p: ShopifyPermit): { tone: "green" | "amber" | "gray"; word: string } => {
    switch (p.state) {
        case "ok": return (p.left ?? 99) <= 7 ? { tone: "amber", word: "Por vencer" } : { tone: "green", word: "Puesto" };
        case "untested": return { tone: "gray", word: "Puesto, sin probar" };
        case "refused": return { tone: "amber", word: "Shopify no lo acepta" };
        case "expired": return { tone: "amber", word: "Venció" };
        default: return p.landings > 0 ? { tone: "amber", word: "Falta" } : { tone: "gray", word: "Sin permiso" };
    }
};

const dmy = (ymd: string) => ymd.split("-").reverse().join("/");

/** «Vence el 23/03/2027 (en 90 días).» */
export const permitDate = (p: ShopifyPermit): string => {
    if (!p.expires_on) return "";
    if (p.state === "expired") return `Venció el ${dmy(p.expires_on)}.`;
    const left = p.left ?? 0;
    return `Vence el ${dmy(p.expires_on)} (${left <= 0 ? "hoy" : left === 1 ? "mañana" : `en ${left} días`}).`;
};

/** Cómo le fue la última vez que el sistema abrió una landing con la firma. */
export const permitSeen = (p: ShopifyPermit): string =>
    p.state === "ok" && p.seen ? `La última vez abrió: ${p.seen}.` : p.state === "refused" && p.seen ? `Shopify no lo aceptó: ${p.seen}.` : "";

export const permitLandings = (n: number): string => (n === 0 ? "Sin anuncios encendidos" : n === 1 ? "1 landing con anuncios" : `${n} landings con anuncios`);

/** Una sola frase arriba: cuántos dominios con anuncios están listos. */
export const permitSummary = (list: ShopifyPermit[]): string => {
    const live = list.filter((p) => p.landings > 0);
    const ready = live.filter((p) => p.state === "ok" || p.state === "untested").length;
    if (live.length === 0) return "No hay landings con anuncios encendidos";
    return ready === live.length ? (live.length === 1 ? "Puesto en tu dominio con anuncios" : `Puesto en tus ${live.length} dominios con anuncios`)
        : `Puesto en ${ready} de ${live.length} ${live.length === 1 ? "dominio" : "dominios"} con anuncios`;
};

export const permitSteps = (host: string): string[] => [
    "En Shopify, entra a la tienda de este dominio y abre «Tienda online» › «Preferencias» › «Acceso de rastreadores».",
    `Toca «Crear firma» y elige exactamente ${host} (con «www.» y sin «www.» son distintos) y 90 días.`,
    "Copia los dos valores con su botón de copiar y pégalos aquí. No se los mandes a nadie, tampoco por el chat.",
];
