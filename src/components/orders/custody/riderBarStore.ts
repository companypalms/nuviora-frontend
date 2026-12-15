// src/components/orders/custody/riderBarStore.ts
// .224 «Lo que el motorizado no ha devuelto»: lo que lee la barra fija de la agencia (GET /custody/rider-bar), guardado una
// sola vez para todas sus pantallas. La columna «Por recibir» lo usa para el contador de cada pieza («hace 3 h 20 min sin
// devolver») y para resaltar la tarjeta que se tocó en la barra.
// Revisión de la .224: si la primera consulta falla (sin red, o el servidor respondió con error), la barra no se queda
// callada: «failedFor» dice de qué usuario falló, para mostrar «No pude revisar…» hasta que vuelva a responder.
import { useEffect, useState } from "react";
import { create } from "zustand";
import { custodyApi, type RiderBar } from "./custodyApi";

type State = {
    data: RiderBar | null;
    /** de qué usuario es lo guardado (si entra otra agencia en el mismo navegador, no ve lo de la anterior) */
    forUser: number | null;
    /** la última consulta de este usuario falló (null: respondió bien) */
    failedFor: number | null;
    load: (userId: number) => Promise<void>;
    /**
     * el pedido cuya tarjeta de «Por recibir» hay que resaltar (se tocó su pieza en la barra). Revisión de la S1 (m6): con
     * kind, para resaltar solo su tarjeta si el pedido tiene una «Por confirmar» y otra «Por devolver»
     */
    focus: { orderId: number; at: number; kind?: "street_hold" | "return" } | null;
    setFocus: (orderId: number | null, kind?: "street_hold" | "return") => void;
};

let seq = 0;

export const useRiderBar = create<State>((set) => ({
    data: null,
    forUser: null,
    failedFor: null,
    load: async (userId) => {
        const mine = ++seq;
        const res = await custodyApi.riderBar().catch(() => null);
        // Si mientras tanto salió otra consulta, vale la última. Si falla, queda lo último que se supo (no desaparece).
        if (mine !== seq) return;
        if (!res || !res.ok || !res.data) {
            set({ failedFor: userId });
            return;
        }
        set({ data: res.data, forUser: userId, failedFor: null });
    },
    focus: null,
    setFocus: (orderId, kind) => set({ focus: orderId ? { orderId, at: Date.now(), kind } : null }),
}));

/**
 * Revisión de la S10: la ventana de la mañana (CustodyMorningGate) está abierta. La pregunta de un número (ShelfCheckGate)
 * espera a que se cierre: nunca salen dos ventanas a la vez.
 */
export const useMorningGate = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
    open: false,
    setOpen: (open) => set({ open }),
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
