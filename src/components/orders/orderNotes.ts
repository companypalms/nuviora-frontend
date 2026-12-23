// Qué notas del pedido salen en su «Historial»: las que escribe el equipo y las que el equipo tiene que leer (la duda que un
// cliente dejó en el chat de la tienda), no los avisos del sistema.

/** Los emojis con los que empiezan los avisos del sistema. */
const SYSTEM_EMOJIS = ["➕", "🗑️", "🛠️", "🚨", "✅", "⚠️", "🚛", "📦", "🔔", "📅", "🕒", "⏳"];

/**
 * La marca del sistema va al principio, después del emoji: «🚫 AUTOMÁTICO: …». La palabra en otra parte no esconde la nota: puede
 * venir en la pregunta del cliente («¿El apagado es automático?») o en el nombre del producto. (Fallas viejas 17/12, 1)
 */
const SYSTEM_MARK = /^[^\p{L}\p{N}]*AUTOMÁTICO:/u;

export function isTeamNote(note: { message?: string | null; user?: unknown }): boolean {
    // Sin usuario, es del sistema
    if (!note.user) return false;
    const message = (note.message ?? "").trim();
    return !SYSTEM_MARK.test(message) && !SYSTEM_EMOJIS.some((emoji) => message.startsWith(emoji));
}
