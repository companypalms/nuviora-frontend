// src/components/driver/photos.ts
// Las fotos de las piezas malas (24/12/2026). La que toma el chofer va achicada dentro del mismo toque: sin internet se guarda en el
// teléfono con todo lo demás. La que tomó la agencia es privada: se pide con su sesión, al recibir el viaje, para tenerla sin señal.
import { getCookieValue } from "../../lib/functions";

const SIDE = 900;

/** La foto lista para mandar (JPEG de unos 100 KB). null: el teléfono no la pudo abrir. */
export const shrink = async (file: File): Promise<string | null> => {
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL("image/jpeg", 0.6);
        return data.startsWith("data:image/jpeg") ? data : null;
    } catch { return null; } finally { URL.revokeObjectURL(url); }
};

const seen = new Map<number, Promise<string | null>>();

/** La foto que tomó la agencia. Si no llega (sin señal), se vuelve a pedir la próxima vez. */
export const agencyPhoto = (piece: number): Promise<string | null> => {
    const known = seen.get(piece);
    if (known) return known;
    const asked = fetch(`${import.meta.env.VITE_BACKEND_API_URL}/driver/bad-pieces/${piece}/photo`, { headers: { Authorization: `Bearer ${getCookieValue("token")}` } })
        .then(async (r) => (r.ok ? URL.createObjectURL(await r.blob()) : null)).catch(() => null);
    seen.set(piece, asked);
    void asked.then((url) => { if (!url) seen.delete(piece); });
    return asked;
};
