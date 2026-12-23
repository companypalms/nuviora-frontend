// src/components/meta-ads/watch.ts
// Verlo completo (PLAN-CALIDAD-DE-CREATIVOS, pasos 9 y 10): cuánto de un video se reprodujo de verdad, con sonido, a 1,5 o menos y
// con la pestaña a la vista. Adelantar no cuenta: se suman los pedazos que se vieron. «video.played» no sirve: no sabe de sonido ni
// de velocidad. Mientras no se recargue la página se acuerda, aunque se cierre la ventana.
import React, { useEffect, useMemo, useRef, useState } from "react";

/** Como en el servidor (PieceViews::MIN). */
export const SEEN_MIN = 95;
const MAX_RATE = 1.5;

type Range = [number, number];
const memory = new Map<number, Range[]>();

const add = (ranges: Range[], from: number, to: number): Range[] => {
    const out: Range[] = [];
    for (const r of [...ranges, [from, to] as Range].sort((a, b) => a[0] - b[0])) {
        const last = out[out.length - 1];
        if (last && r[0] <= last[1] + 0.05) last[1] = Math.max(last[1], r[1]); else out.push([r[0], r[1]]);
    }
    return out;
};

export type Watch = {
    pct: number; done: boolean;
    /** Cuántos segundos faltan para darlo por visto, y dónde está el primer pedazo sin ver. */
    left: number; next: number;
    /** Por qué no está sumando ahora mismo. */
    hint: string | null;
    /** El video no abrió: el navegador no conoce su formato, o se cortó internet o venció su enlace (desde aquí no se distinguen). */
    broken: boolean;
    /** Intentarlo otra vez. */
    retry: () => void;
    video: Pick<React.VideoHTMLAttributes<HTMLVideoElement>, "onTimeUpdate" | "onPlay" | "onPause" | "onSeeking" | "onSeeked" | "onEnded" | "onError" | "onLoadedMetadata" | "onVolumeChange" | "onRateChange">;
};

/** "id": el archivo (null: no se cuenta). "onDone": la primera vez que llega al 95 %. */
export const useWatch = (id: number | null, onDone?: (pct: number) => void): Watch => {
    const [state, setState] = useState({ id, pct: 0, left: 0, next: 0, hint: null as string | null, broken: false });
    const last = useRef<number | null>(null);
    const el = useRef<HTMLVideoElement | null>(null);
    const told = useRef<number | null>(null);
    const done = useRef(onDone);
    useEffect(() => { done.current = onDone; });
    // Otro archivo: se empieza de nuevo (o desde lo que ya se vio de ese)
    if (state.id !== id) setState({ id, pct: 0, left: 0, next: 0, hint: null, broken: false });
    // Si se va a otra pestaña, se pausa: no se puede estar viendo
    useEffect(() => {
        if (id === null) return;
        const hide = () => { if (document.hidden) el.current?.pause(); };
        document.addEventListener("visibilitychange", hide);
        return () => { document.removeEventListener("visibilitychange", hide); last.current = null; told.current = null; };
    }, [id]);

    const video = useMemo<Watch["video"]>(() => {
        if (id === null) return {};
        const hintOf = (v: HTMLVideoElement) => (v.muted || v.volume === 0 ? "Súbele el sonido: sin sonido no cuenta." : v.playbackRate > MAX_RATE ? "A esa velocidad no cuenta: ponlo en 1,5 o menos." : null);
        const count = (v: HTMLVideoElement, extend = false) => {
            // Lo grabado en el navegador (webm) no dice cuánto dura hasta que termina: lo que se va viendo se guarda igual
            const known = Number.isFinite(v.duration) && v.duration > 0;
            const total = known ? v.duration : v.currentTime;
            let ranges = memory.get(id) ?? [];
            const now = extend ? total : v.currentTime;
            const good = !hintOf(v) && !document.hidden;
            if (good && last.current !== null && now > last.current && now - last.current < 2) ranges = add(ranges, last.current, now);
            memory.set(id, ranges);
            last.current = good && !v.paused ? now : null;
            if (total <= 0 || (!known && !extend)) {
                const hint = v.paused ? null : hintOf(v);
                setState((s) => (s.id === id && s.hint === hint && !s.broken ? s : { ...s, id, hint, broken: false }));
                return;
            }
            const seen = ranges.reduce((n, [a, b]) => n + b - a, 0);
            const pct = Math.min(100, Math.floor((seen / total) * 100 + 0.01));
            const left = Math.max(0, Math.ceil((total * SEEN_MIN) / 100 - seen));
            const next = ranges.length && ranges[0][0] <= 0.3 ? ranges[0][1] : 0;
            const hint = v.paused ? null : hintOf(v);
            setState((s) => (s.id === id && s.pct === pct && s.left === left && s.hint === hint && Math.abs(s.next - next) < 1 ? s : { id, pct, left, next, hint, broken: false }));
            if (pct >= SEEN_MIN && told.current !== id) { told.current = id; done.current?.(pct); }
        };
        const on = (fn: (v: HTMLVideoElement) => void) => (e: React.SyntheticEvent<HTMLVideoElement>) => { el.current = e.currentTarget; fn(e.currentTarget); };
        return {
            // Hay archivos que suenan pero no se ven: el navegador no conoce su formato
            onLoadedMetadata: on((v) => { if (v.videoWidth === 0) setState((s) => ({ ...s, broken: true })); else count(v); }),
            onPlay: on((v) => { last.current = v.currentTime; count(v); }),
            onTimeUpdate: on((v) => count(v)),
            onPause: on((v) => { count(v); last.current = null; }),
            onSeeking: on(() => { last.current = null; }),
            onSeeked: on((v) => { last.current = v.paused ? null : v.currentTime; }),
            onEnded: on((v) => { count(v, true); last.current = null; }),
            onVolumeChange: on((v) => count(v)),
            onRateChange: on((v) => count(v)),
            onError: on(() => setState((s) => ({ ...s, broken: true }))),
        };
    }, [id]);

    const retry = () => { setState((s) => ({ ...s, broken: false })); el.current?.load(); };

    return { ...state, done: state.pct >= SEEN_MIN, video, retry };
};
