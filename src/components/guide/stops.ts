// src/components/guide/stops.ts
// La guía de los editores (PLAN-CALIDAD-DE-CREATIVOS, paso 3; dueño: «que tanto al editor como al editor líder… se le muestre un
// pop-up o varios pop-up guiando paso a paso qué es lo que debe hacer»): ventanitas cortas encima de la pantalla de verdad.
// Aquí, sus paradas y quién ya las vio (servidor: App\Services\Announcements\Announcements::GUIDES, con las mismas claves).
// Para una parada nueva: una línea aquí, otra en el servidor, y data-guide="…" en lo que señala.
import { create } from "zustand";
import { request } from "../../common/request";
import { markAnnouncementRead } from "../announcements/announcements";

export type GuideName = "entregar" | "revisar";
/** key: la del servidor («guia-entregar-subir»). Lo que señala lleva data-guide="entregar-subir". Máximo dos frases. */
export type GuideStop = { key: string; target: string; text: string; /** Al líder, si a él se le dice distinto. */ leader?: string };

const stop = (target: string, text: string, leader?: string): GuideStop => ({ key: `guia-${target}`, target, text, leader });

/** Los textos los aprobó el dueño (22/12/2026). */
export const GUIDES: Record<GuideName, GuideStop[]> = {
    entregar: [
        stop("entregar-corregir", "Aquí ves qué corregir. Toca el segundo y tu video se abre ahí."),
        stop("entregar-subir", "Sube aquí tu video. Se guarda solo: puedes cerrar y seguir después."),
        stop("entregar-origen", "Cuéntanos de dónde salió la idea y qué formato es. Así sabemos qué funciona."),
        stop("entregar-checklist", "Toca cada punto cuando lo hayas revisado. Si no pudiste cumplir uno, avísale a tu líder y cuéntale por qué.",
            "Toca cada punto cuando lo hayas revisado. Si no pudiste cumplir uno, avísale al dueño y cuéntale por qué."),
        stop("entregar-boton", "Cuando todo esté listo, entrega aquí. Si falta algo, te decimos qué es."),
    ],
    revisar: [
        stop("revisar-grave", "Esto es lo más grave. Dinos si se queda así o si hay que corregirlo."),
        stop("revisar-avisos", "Esto te lo avisó el editor. Míralo primero."),
        stop("revisar-mirar", "Mira la pieza completa. Si algo no va, marca ese segundo y di qué pasa ahí."),
        stop("revisar-decidir", "Di si está bien o si hay que cambiar algo. Hazlo en cada pieza."),
        stop("revisar-puntos", "Pausa el video donde está el problema y toca lo que no cumple. El segundo se guarda solo."),
        stop("revisar-cerrar", "Al final, aprueba o devuelve. El mensaje para el editor se arma solo."),
    ],
};

type GuideStore = {
    /** De quién es lo de abajo: si entra otra persona en el mismo navegador, se pregunta de nuevo. */
    userId: number | null;
    /** Las paradas que todavía no vio. Vacío mientras no se sabe: sin respuesta, la guía no sale y nadie se traba. */
    pending: string[];
    /** Las guías que pidió ver otra vez. */
    again: GuideName[];
    load: (userId: number) => Promise<void>;
    seen: (key: string) => void;
    askAgain: (guides: GuideName[]) => void;
    shown: (guide: GuideName) => void;
};

export const useGuideStore = create<GuideStore>((set, get) => ({
    userId: null, pending: [], again: [],
    load: async (userId) => {
        if (get().userId === userId) return;
        // Pedida desde el botón de abajo antes de abrir ninguna ventana: se conserva (si era de otra persona, no)
        set({ userId, pending: [], again: get().userId === null ? get().again : [] });
        const failed = () => { if (get().userId === userId) set({ userId: null }); }; // se pregunta otra vez la próxima vez que abra
        try {
            const { status, response } = await request("/announcements/guides", "GET");
            const json = status === 200 ? await response.json?.().catch(() => null) : null;
            if (!Array.isArray(json?.data)) return failed();
            if (get().userId === userId) set({ pending: json.data });
        } catch { failed(); }
    },
    seen: (key) => {
        if (!get().pending.includes(key)) return;
        set({ pending: get().pending.filter((k) => k !== key) });
        void markAnnouncementRead(key).catch(() => undefined); // si no llega, le vuelve a salir otro día
    },
    askAgain: (guides) => set({ again: guides }),
    shown: (guide) => set({ again: get().again.filter((g) => g !== guide) }),
}));
