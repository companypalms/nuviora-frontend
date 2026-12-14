// src/components/orders/custody/riderBarStore.ts
// .224 «Lo que el motorizado no ha devuelto»: lo que lee la barra fija de la agencia (GET /custody/rider-bar), guardado una
// sola vez para todas sus pantallas. La columna «Por recibir» lo usa para el contador de cada pieza («hace 3 h 20 min sin
// devolver») y para resaltar la tarjeta que se tocó en la barra.
import { useEffect, useState } from "react";
import { create } from "zustand";
import { custodyApi, type RiderBar } from "./custodyApi";

type State = {
    data: RiderBar | null;
    /** de qué usuario es lo guardado (si entra otra agencia en el mismo navegador, no ve lo de la anterior) */
    forUser: number | null;
    load: (userId: number) => Promise<void>;
    /** el pedido cuya tarjeta de «Por recibir» hay que resaltar (se tocó su pieza en la barra) */
    focus: { orderId: number; at: number } | null;
    setFocus: (orderId: number | null) => void;
};

let seq = 0;

export const useRiderBar = create<State>((set) => ({
    data: null,
    forUser: null,
    load: async (userId) => {
        const mine = ++seq;
        const res = await custodyApi.riderBar();
        // Si mientras tanto salió otra consulta, vale la última. Si falla, queda lo último que se supo (no desaparece).
        if (mine !== seq || !res.ok || !res.data) return;
        set({ data: res.data, forUser: userId });
    },
    focus: null,
    setFocus: (orderId) => set({ focus: orderId ? { orderId, at: Date.now() } : null }),
}));

/** La hora de ahora, que se pone al día sola (para los contadores «hace 3 h 20 min»). */
export const useNow = (everyMs = 30_000) => {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), everyMs);
        return () => window.clearInterval(timer);
    }, [everyMs]);
    return now;
};
