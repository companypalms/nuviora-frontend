// src/components/guide/stops.ts
// La guía de los editores (PLAN-CALIDAD-DE-CREATIVOS, paso 3; dueño: «que tanto al editor como al editor líder… se le muestre un
// pop-up o varios pop-up guiando paso a paso qué es lo que debe hacer»): ventanitas cortas encima de la pantalla de verdad.
// Aquí, sus paradas y quién ya las vio (servidor: App\Services\Announcements\Announcements::GUIDES, con las mismas claves).
// Para una parada nueva: una línea aquí, otra en el servidor, y data-guide="…" en lo que señala.
import { create } from "zustand";
import { request } from "../../common/request";
import { markAnnouncementRead } from "../announcements/announcements";

export type CalendarGuide = "calendario-dia" | "calendario-semana" | "calendario-mes" | "calendario-tarea" | "calendario-nota";
export type GuideName = "entregar" | "revisar" | "viajes" | CalendarGuide;
/** key: la del servidor («guia-entregar-subir»). Lo que señala lleva data-guide="entregar-subir". Máximo dos frases. */
export type GuideStop = { key: string; target: string; text: string; /** Al líder, si a él se le dice distinto. */ leader?: string };

const stop = (target: string, text: string, leader?: string): GuideStop => ({ key: `guia-${target}`, target, text, leader });

/** Los de los editores los aprobó el dueño (22/12/2026). Los del calendario son para él (24/12/2026: «pop-ups que me vayan guiando»). */
export const GUIDES: Record<GuideName, GuideStop[]> = {
    entregar: [
        stop("entregar-corregir", "Aquí ves qué corregir. Toca el segundo y tu video se abre ahí."),
        stop("entregar-cuida", "Esto es lo que más te conviene cuidar. Toca uno y mira un ejemplo."),
        stop("entregar-subir", "Sube aquí tu video. Se guarda solo: puedes cerrar y seguir después."),
        stop("entregar-avisos", "Miramos tu video y te decimos lo que vimos, con su segundo. Corregirlo ahora no cuenta en contra."),
        stop("entregar-origen", "Cuéntanos de dónde salió la idea y qué formato es. Así sabemos qué funciona."),
        stop("entregar-etapa", "Toca para quién es. Si es BOFU, tu líder te dice si la acepta: márcalo antes de editar.", "Toca para quién es. Si es BOFU, te preguntamos si estás seguro."),
        stop("entregar-mirar", "Míralo completo, con sonido. Toca el botón grande cuando empiece cada parte: así tú mismo ves si falta una."),
        stop("entregar-checklist", "Toca cada punto cuando lo hayas revisado. Si no pudiste cumplir uno, avísale a tu líder y cuéntale por qué.",
            "Toca cada punto cuando lo hayas revisado. Si no pudiste cumplir uno, avísale al dueño y cuéntale por qué."),
        stop("entregar-boton", "Cuando todo esté listo, entrega aquí. Si falta algo, te decimos qué es."),
    ],
    revisar: [
        stop("revisar-proposito", "Lo primero: si la IA ve que cumple lo que se pidió. Dinos si acertó: no frena nada."),
        stop("revisar-corregir", "Esto es lo que se pidió cambiar la vez pasada. Toca un segundo para ver cómo estaba."),
        stop("revisar-grave", "Esto es lo más grave. Dinos si se queda así o si hay que corregirlo."),
        stop("revisar-orden", "Esto es lo que se pidió. Con esto en la mente, el resto es fácil de juzgar."),
        stop("revisar-comparar", "Compáralos rápido: aquí ves los dos a la vez, o solo la parte que tenía que cambiar."),
        stop("revisar-puntos", "Toca solo lo que no cumple. El segundo donde va el video se guarda solo."),
        stop("revisar-etapa", "Aquí ves para quién es. Si es BOFU, o la IA lo ve así, dinos si lo aceptas."),
        stop("revisar-origen", "Abre el original y dinos si es verdad. Se comprueba una sola vez por referencia."),
        stop("revisar-avisos", "Esto te avisó quien la hizo, con su porqué."),
        stop("revisar-prueba", "El sistema está aprendiendo a encontrar esto. Dinos si acertó: no frena nada."),
        stop("revisar-boton", "Este botón siempre te dice qué sigue. Si falta algo, te lleva ahí."),
    ],
    "calendario-dia": [
        stop("dia-vistas", "Aquí eliges qué ver: tu día, tu semana o tu mes. La primera vez que entres a cada uno, te lo explico."),
        stop("dia-frase", "Esta frase es tuya. Tócala y escribe la que quieras ver cada mañana."),
        stop("dia-anotar", "Anota aquí lo que tengas que hacer. Le pones hora y cada cuánto se repite."),
        stop("dia-entrevista", "Empieza aquí tu mañana: cinco preguntas, hablando o escribiendo, y te propongo el día según tus metas. Si hoy no quieres, toca «Hoy no»."),
        stop("dia-asistente", "Tu asistente te dice qué va primero, qué hacer con calma y qué puede esperar. Nada se mueve solo: tú tocas el botón."),
        stop("dia-ahora", "Esto es lo que te toca ahora. Toca «Empezar» y el reloj te avisa cuando se acabe el tiempo."),
        stop("dia-acomodar", "Elige a qué hora empiezas hoy y toca «Acomodar mi día»: todo queda con su hora. Si no te gusta, se deshace."),
        stop("dia-sin-hora", "Lo que no tiene hora espera aquí. Arrástralo a una hora, o a otro grupo para cambiarle la prioridad."),
        stop("dia-horas", "Estas son tus horas, y al lado, lo que hace la IA mientras tanto. Suelta una tarea sobre otra para hacerlas juntas."),
        stop("dia-automatizar", "Aquí la IA te propone qué dejar de hacer tú, y cómo. Anota lo que quieras quitarte de encima."),
        stop("dia-opciones", "Aquí están tus recordatorios fijos, como el día de cada pago, y tu hora: Venezuela o Portugal."),
        stop("dia-ayuda", "¿Se te olvidó algo? Toca aquí y te vuelvo a explicar lo que estés viendo."),
    ],
    "calendario-semana": [
        stop("semana-dias", "Aquí ves cuánto trabajo tiene cada día. Toca un día y sale su lista completa."),
        stop("semana-sin-hora", "Lo que no tiene hora espera aquí, en su día. Lo de todos los días va junto, en gris."),
        stop("semana-arrastrar", "Arrastra una tarea a otra hora, o una nota a otro día: si choca con algo, lo demás se corre. Toca un hueco vacío para anotar ahí."),
        stop("semana-tocar", "Toca una tarea para cambiarle la hora. Si es una nota tuya, también el día."),
        stop("semana-acomodar", "Toca aquí y todo lo que no tiene hora la recibe, sin cambiar de día. Si no te gusta, se deshace."),
        stop("semana-flechas", "Con las flechas ves otras semanas: las que pasaron y las que vienen."),
    ],
    "calendario-mes": [
        stop("mes-dia", "Cada fecha enseña solo lo especial: pagos, revisiones y tus notas. Tócala y sale todo lo de ese día."),
        stop("mes-nota", "Arrastra una nota a otra fecha y conserva su hora. Los pagos y las revisiones del sistema se quedan en su día."),
        stop("mes-colores", "El color es la prioridad: rojo es urgente y amarillo es alta."),
    ],
    "calendario-tarea": [
        stop("tarea-hora", "Elige la hora. Si es una nota tuya, también puedes pasarla a otro día."),
        stop("tarea-dias", "Decide si el cambio es solo para ese día o para siempre."),
        stop("tarea-minutos", "Di cuánto te toma. Con eso se calcula cuánto trabajo tiene tu día."),
        stop("tarea-alarma", "Suena al empezar y al terminar, mientras Nuviora esté abierta. Aquí la cambias o la quitas."),
    ],
    "calendario-nota": [
        stop("nota-repetir", "Elige cada cuánto se repite: todos los días, de lunes a viernes o los días que tú marques."),
    ],
    // Los dos viajes de encomiendas, para la agencia (dueño, 30/12/2026; FICHA-FONDO-DE-ENVIOS, parte A)
    viajes: [
        stop("viajes-tarjeta", "Aquí está tu viaje. Toca «Ver la lista» para saber qué paquetes lleva."),
        stop("viajes-sale", "Cuando el motorizado esté listo, toca aquí y elige quién va. Salen todas juntas."),
        stop("viajes-guias", "Cuando vuelva, sube aquí la foto de cada guía. El pedido se entrega solo."),
    ],
};

/** Las que son del dueño. La de los viajes es de la agencia y las demás, de los editores (el dueño usa la misma ventana de revisar y no las ve). */
export const isCalendarGuide = (g: GuideName): g is CalendarGuide => g.startsWith("calendario-");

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
