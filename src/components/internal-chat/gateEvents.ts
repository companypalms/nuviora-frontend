// src/components/internal-chat/gateEvents.ts
// pedidos-13: el candado del chat de la agencia se soltó (estaba bloqueada y el servidor ya la deja pasar). Lo que no cargó
// mientras estaba bloqueada (el 423 con «Tienes mensajes del chat interno sin responder…») se vuelve a pedir solo: «Órdenes»,
// la vista simple e «Inventario Global» escuchan este aviso. Lo manda AgencyChatGateModal.

const GATE_UNLOCKED = "agency-chat-gate:unlocked";

/** Avisa a la pantalla abierta que la agencia ya no está bloqueada. */
export const notifyGateUnlocked = () => window.dispatchEvent(new Event(GATE_UNLOCKED));

const CHAT_READ = "internal-chat:read";

/** Revisión en pantalla (16/12/2026): se contestó (y leyó) una conversación: la campanita del chat vuelve a contar. */
export const notifyChatRead = () => window.dispatchEvent(new Event(CHAT_READ));

/** Llama a fn cuando se leyó una conversación; devuelve cómo dejar de escuchar. */
export const onChatRead = (fn: () => void) => {
    window.addEventListener(CHAT_READ, fn);
    return () => window.removeEventListener(CHAT_READ, fn);
};

/** Llama a fn cuando el candado se suelta; devuelve cómo dejar de escuchar (para el return de un useEffect). */
export const onGateUnlocked = (fn: () => void) => {
    window.addEventListener(GATE_UNLOCKED, fn);
    return () => window.removeEventListener(GATE_UNLOCKED, fn);
};
