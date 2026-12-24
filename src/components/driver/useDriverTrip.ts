// src/components/driver/useDriverTrip.ts
// .298: el viaje del chofer, también sin internet. Cada toque se anota en el teléfono y cambia la pantalla en el momento; se manda
// en orden y, si no hay señal, espera guardado (también si se apaga el teléfono). Cada toque lleva su clave: mandado dos veces,
// el servidor lo cuenta una. Lo que dice el servidor manda; lo que falta por mandar se pone encima.
// No usa useValidateSession: sin señal, esa saca a la persona a la entrada. Aquí solo sale si el servidor dice que la clave ya no vale.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCookieValue } from "../../lib/functions";
import { agencyPhoto } from "./photos";
import { type Action, type Trip, applyAction, screenOf } from "./trip";

type Saved = Action & { key: string; at: number };
type Data = { trip: Trip | null; next_date: string | null; call: { name: string; phone: string } };
type Memory = { data: Data | null; queue: Saved[] };
export type Access = "loading" | "ok" | "login" | "forbidden" | "offline";

const MEMORY = "nx-chofer";
/** La entrada del sistema manda directo a su viaje al teléfono que ya entró (Login.tsx). */
export const DRIVER_PHONE = "nx-chofer-telefono";
export const forgetDriver = () => { try { [MEMORY, DRIVER_PHONE].forEach((k) => localStorage.removeItem(k)); } catch { /* nada */ } };
const LATER = 12_000; // sin señal no se queda esperando: en 12 segundos lo guarda y sigue
const LATER_PHOTO = 45_000; // con una foto y poca señal tarda más

const read = (): Memory => {
    try {
        const m: Memory = { data: null, queue: [], ...JSON.parse(localStorage.getItem(MEMORY) ?? "{}") };
        // lo guardado antes de que hubiera piezas malas
        if (m.data?.trip && !m.data.trip.bad) m.data.trip.bad = [];
        return m;
    } catch { return { data: null, queue: [] }; }
};
const write = (m: Memory) => { try { localStorage.setItem(MEMORY, JSON.stringify(m)); } catch { /* sin espacio: sigue en memoria */ } };

/** status 0: no llegó al servidor. */
const send = async (url: string, body?: Partial<Action> & Record<string, unknown>): Promise<{ status: number; json: { message?: string; data?: Data } }> => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), body?.photo ? LATER_PHOTO : LATER);
    try {
        const r = await fetch(`${import.meta.env.VITE_BACKEND_API_URL}${url}`, {
            method: body ? "POST" : "GET", signal: stop.signal,
            headers: { Accept: "application/json", Authorization: `Bearer ${getCookieValue("token")}`, ...(body ? { "Content-Type": "application/json" } : {}) },
            body: body ? JSON.stringify(body) : undefined,
        });
        return { status: r.status, json: await r.json() };
    } catch { return { status: 0, json: {} }; } finally { clearTimeout(timer); }
};

export const useDriverTrip = () => {
    const memory = useRef<Memory>(read());
    const [, redraw] = useState(0);
    const [access, setAccess] = useState<Access>(memory.current.data ? "ok" : "loading");
    const [online, setOnline] = useState(true);
    const [message, setMessage] = useState<string | null>(null);
    const busy = useRef(false);

    const keep = useCallback((patch: Partial<Memory>) => {
        memory.current = { ...memory.current, ...patch };
        write(memory.current);
        redraw((n) => n + 1);
    }, []);

    /** true: el servidor contestó algo que sirve para seguir */
    const understand = useCallback((status: number) => {
        const reached = status > 0 && status < 500 && status !== 429;
        setOnline(reached);
        if (status === 401) setAccess("login");
        else if (status === 403) { setAccess("forbidden"); forgetDriver(); } // el teléfono lo usa otra persona: no lo manda más a /chofer
        else if (status === 200) { setAccess("ok"); try { localStorage.setItem(DRIVER_PHONE, "1"); } catch { /* nada */ } }
        else if (!reached) setAccess((a) => (a === "loading" ? "offline" : a));
        return reached;
    }, []);

    const sync = useCallback(async () => {
        if (busy.current) return;
        busy.current = true;
        try {
            while (memory.current.queue.length > 0) {
                const { at, ...first } = memory.current.queue[0];
                const { status, json } = await send("/driver/act", { ...first, trip_id: memory.current.data?.trip?.id, ago: Math.max(0, Math.round((Date.now() - at) / 1000)) });
                if (status === 403) { keep({ data: null, queue: [] }); break; } // lo guardado era de otro chofer: se pregunta por el suyo
                if (!understand(status) || status === 401) return;
                if (status === 200 && json.data) {
                    keep({ data: json.data, queue: memory.current.queue.filter((q) => q.key !== first.key) });
                } else { // no se pudo: vale lo que dice el servidor, y sigue desde ahí
                    keep({ data: json.data ?? memory.current.data, queue: [] });
                    setMessage(json.message ?? "Eso no se guardó. Mira la pantalla y sigue desde aquí.");
                }
            }
            const { status, json } = await send("/driver/trip");
            // si tocó algo mientras llegaba, lo nuevo se manda en la próxima vuelta y se pone encima
            if (understand(status) && status === 200 && json.data) keep({ data: json.data });
        } finally { busy.current = false; }
        if (memory.current.queue.length > 0) void sync();
    }, [keep, understand]);

    const { data, queue } = memory.current;
    const trip = useMemo(() => (data?.trip ? queue.reduce<Trip>(applyAction, data.trip) : null), [data, queue]);
    const waiting = ["wait", "recount", "bad_talk"].includes(screenOf(trip).kind);

    useEffect(() => {
        const look = () => { if (document.visibilityState === "visible") void sync(); };
        look();
        const timer = setInterval(look, waiting ? 8_000 : 25_000);
        window.addEventListener("online", look);
        document.addEventListener("visibilitychange", look);
        return () => { clearInterval(timer); window.removeEventListener("online", look); document.removeEventListener("visibilitychange", look); };
    }, [sync, waiting]);

    // las fotos se piden todas de una vez, para que estén cuando no haya señal
    const photos = [...(data?.trip?.items ?? []), ...(data?.trip?.bad ?? [])].map((i) => i.image ?? "").join("|");
    useEffect(() => { photos.split("|").filter(Boolean).forEach((src) => { new Image().src = src; }); }, [photos]);

    const agencyPhotos = (data?.trip?.bad ?? []).filter((b) => b.agency_photo && ["waiting", "asking"].includes(b.state)).map((b) => b.id).join("|");
    useEffect(() => { agencyPhotos.split("|").filter(Boolean).forEach((id) => { void agencyPhoto(Number(id)); }); }, [agencyPhotos]);

    const act = useCallback((a: Action) => {
        setMessage(null);
        const { queue: q } = memory.current;
        // «Me equivoqué» de algo que todavía no salió del teléfono: se quita y ya
        if (a.action === "undo" && q.length > (busy.current ? 1 : 0)) keep({ queue: q.slice(0, -1) });
        else keep({ queue: [...q, { ...a, key: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`, at: Date.now() }] });
        void sync();
    }, [keep, sync]);

    return {
        access, online, trip, message, act, sync,
        nextDate: data?.next_date ?? null, call: data?.call ?? { name: "", phone: "" },
        saved: !online && queue.length > 0, undoing: queue.some((q) => q.action === "undo"),
    };
};
