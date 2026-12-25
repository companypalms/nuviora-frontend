// src/common/panelVersion.ts
// «Hay una versión nueva» (dueño, 25/12/2026; ficha guias/trabajo/FICHA-AVISO-VERSION-NUEVA.md). El navegador guarda una copia de la
// página de entrada de CADA dirección y la muestra sin preguntar si cambió: después de publicar, una pantalla podía seguir con el panel
// de antes (y recargar una no arregla las demás). Aquí se compara el archivo del panel que está en uso con el que entrega el servidor:
//  - al abrir: si es viejo y nadie tocó nada todavía, se recarga sola, una sola vez;
//  - ya abierto: solo avisa (components/ui/VersionBar.tsx). Nunca recarga sola mientras alguien trabaja.
import { create } from "zustand";

const EVERY = 5 * 60_000;
const LATER = 60 * 60_000;
/** Al volver a la pantalla se mira otra vez, pero no más de una vez por minuto. */
const NOT_BEFORE = 60_000;
/** Una respuesta que llega más tarde que esto ya no recarga sola: la persona puede estar leyendo. */
const OPENING = 5_000;
const PATIENCE = 8_000;
const FILE = /\/assets\/index-[\w-]+\.js/;

/** El archivo del panel que está en uso. Con el panel de desarrollo no hay, y entonces no se avisa nada. */
const running = () => [...document.scripts].map((s) => s.src.match(FILE)?.[0]).find(Boolean) ?? null;

/** El que entrega el servidor ahora. null: no contestó, o contestó otra cosa (un error, la página de un wifi…). */
const live = async (): Promise<string | null> => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
        const r = await fetch("/", { cache: "no-store", signal: stop.signal });
        return r.ok ? (await r.text()).match(FILE)?.[0] ?? null : null;
    } catch { return null; } finally { clearTimeout(timer); }
};

/** Recarga una sola vez por dirección y por versión: si no se logra, no se queda recargando en círculo. */
const reloadOnce = (version: string) => {
    const key = `nx-version:${window.location.pathname}`;
    try {
        if (sessionStorage.getItem(key) === version) return false;
        sessionStorage.setItem(key, version);
        if (sessionStorage.getItem(key) !== version) return false;
    } catch { return false; } // sin dónde anotarlo no se arriesga: sale la barra
    window.location.reload();
    return true;
};

interface State {
    /** Lo que está en uso ya no es lo que entrega el servidor. */
    old: boolean;
    laterUntil: number;
    /** Se vuelve a mirar en cada revisión: «Más tarde» vence solo. */
    show: boolean;
    check: () => Promise<string | null>;
    later: () => void;
    /** false: no se pudo (sin conexión o el servidor no contestó) y no se recargó. */
    update: () => Promise<boolean>;
}

let checked = 0;

export const usePanelVersion = create<State>((set, get) => ({
    old: false,
    laterUntil: 0,
    show: false,
    check: async () => {
        checked = Date.now();
        const mine = running();
        if (!mine) return null;
        const now = await live();
        const old = now ? now !== mine : get().old; // sin respuesta, queda como estaba
        set({ old, show: old && Date.now() >= get().laterUntil });
        return old ? now : null;
    },
    later: () => set({ laterUntil: Date.now() + LATER, show: false }),
    update: async () => {
        // primero se comprueba que el servidor contesta: recargar sin conexión deja a la persona sin pantalla
        if (!(await live())) return false;
        window.location.reload();
        return true;
    },
}));

/** Se llama una vez, al arrancar el panel (main.tsx). */
export const watchPanelVersion = () => {
    if (!running()) return;
    const { check } = usePanelVersion.getState();
    const opened = Date.now();
    let touched = false;
    const touch = () => { touched = true; };
    const signs = ["pointerdown", "keydown", "input"] as const;
    signs.forEach((s) => window.addEventListener(s, touch, { capture: true, once: true, passive: true }));

    void check().then((version) => {
        signs.forEach((s) => window.removeEventListener(s, touch, { capture: true }));
        if (version && !touched && Date.now() - opened < OPENING) reloadOnce(version);
    });

    // Una parte del panel que se baja aparte y ya no está en el servidor (la quitó la versión nueva): sin ella la pantalla queda en blanco
    window.addEventListener("vite:preloadError", () => { void live().then((now) => { if (now && now !== running()) reloadOnce(now); }); });

    const look = () => { if (document.visibilityState === "visible" && Date.now() - checked >= NOT_BEFORE) void check(); };
    window.setInterval(look, EVERY);
    document.addEventListener("visibilitychange", look);
};
