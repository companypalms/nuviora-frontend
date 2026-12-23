// src/components/store-form/landingLook.ts
// «Copiar los colores de mi landing» (dueño, 22/12/2026: «los colores y la tipografía no son los mismos que el resto de la
// landing»): el panel abre la landing en otra ventana con ?nvf_colores=<un número al azar>; `cargador.js` lee ahí sus colores, su
// letra y sus esquinas y se los manda a esta pantalla. Aquí, lo que revisa la dirección y lo que llega: nada se guarda solo.
import type { StoreFormDesign } from "./storeForm";

export interface LandingLook {
    colors: Record<string, string>;
    /** null = la de la página (el formulario la hereda) */
    font: string | null;
    /** null = la página no tiene esquinas para copiar: quedan las de antes */
    radius: number | null;
}

/** Cuánto se espera a la landing. */
export const LANDING_WAIT = 20000;

const rgb = (hex: string) => {
    const h = hex.length === 4 ? hex.slice(1).replace(/./g, "$&$&") : hex.slice(1);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};
const lum = (hex: string) => {
    const [r, g, b] = rgb(hex).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** `a` con un poco de `b` (k de 0 a 1), en #RRGGBB, como en `cargador.js`. */
export const mix = (a: string, b: string, k: number) => {
    const y = rgb(b);
    return `#${rgb(a).map((x, i) => Math.round((x + (y[i] - x) * k) * 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
};
/** Cuánto se distingue un color de otro (WCAG, de 1 a 21), como en `cargador.js`. */
export const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
/** El color, más oscuro o más claro solo lo necesario para leerse con ese otro, como en `cargador.js`. */
export const readable = (hex: string, back: string, min: number) => {
    const to = lum(back) > 0.18 ? "#000000" : "#FFFFFF";
    for (let k = 0; k <= 1; k += 0.05) {
        const c = mix(hex, to, k);
        if (contrast(c, back) >= min) return c;
    }
    return to;
};

const parse = (url: string) => { try { return new URL(url.trim()); } catch { return null; } };

/** Por qué no se puede abrir esa dirección (null = se puede). Solo https y de «Direcciones de tu tienda» (como el servidor, http en esta PC). */
export const landingProblem = (url: string, origins: string[]): string | null => {
    if (!url.trim()) return "Pega la dirección de tu landing.";
    const u = parse(url);
    const local = u?.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname);
    if (!u || (u.protocol !== "https:" && !local) || u.username || u.password) return "Pega la dirección completa, con https://";
    if (!origins.some((o) => parse(o)?.origin === u.origin)) return `${u.host} no está en «Direcciones de tu tienda» («Ajustes»). Agrégala, guarda y prueba otra vez.`;
    return null;
};

/** La dirección que se abre: la del dueño (con su ?view=), sin las marcas de los anuncios y con el número. */
export const landingWithNonce = (url: string, nonce: string) => {
    const u = new URL(url.trim());
    for (const k of [...u.searchParams.keys()]) if (/^(utm_.*|fbclid|gclid|nvf_.*)$/i.test(k)) u.searchParams.delete(k);
    u.searchParams.set("nvf_colores", nonce);
    u.hash = "";
    return u.toString();
};

/** Un número al azar (32 letras y números) que solo conocen esta pantalla y la ventana que abrió. */
export const newNonce = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Lo que mandó la landing: null si no es la respuesta a este número; ok false si no pudo leerla; si no, los colores, la letra y
 * las esquinas ya revisados. Todo tiene que venir bien: con un color raro no se toma nada.
 */
export const readLanding = (data: unknown, nonce: string, keys: string[]): { ok: false } | { ok: true; look: LandingLook } | null => {
    if (!data || typeof data !== "object") return null;
    const m = data as Record<string, unknown>;
    if (m.nvf_colores !== nonce) return null;
    if (m.ok !== true || !m.colors || typeof m.colors !== "object") return { ok: false };
    const colors: Record<string, string> = {};
    for (const k of keys) {
        const v = Object.hasOwn(m.colors, k) ? (m.colors as Record<string, unknown>)[k] : null;
        if (typeof v !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(v)) return { ok: false };
        colors[k] = v.toUpperCase();
    }
    const font = typeof m.font === "string" && /^[A-Za-z0-9 ]{2,60}$/.test(m.font) ? m.font : null;
    const radius = typeof m.radius === "number" && Number.isInteger(m.radius) && m.radius >= 0 && m.radius <= 30 ? m.radius : null;
    return { ok: true, look: { colors, font, radius } };
};

/** El borrador del diseño con lo de la landing. Un color igual al de siempre no se anota (el servidor no lo guarda); los textos y el estilo propio no se tocan. */
export const withLanding = (d: StoreFormDesign, look: LandingLook, base: Record<string, string>): StoreFormDesign => ({
    ...d,
    colors: Object.fromEntries(Object.entries(look.colors).filter(([k, v]) => v !== (base[k] ?? "").toUpperCase())),
    font: look.font,
    radius: look.radius ?? d.radius,
});
