// src/components/guide/Guide.tsx
// La guía encima de la pantalla de verdad (PLAN-CALIDAD-DE-CREATIVOS, paso 3): una ventanita a la vez que señala la parte de la
// que habla. Va DENTRO de la ventana (Dialog) que explica: afuera, la ventana le quita el foco y no se podría tocar. No tapa ni
// bloquea nada: se puede seguir trabajando con ella abierta. Si lo que señala no está en la pantalla, esa parada no sale ni se
// da por vista. La de entregar y revisar, solo para los editores: el dueño usa la misma ventana de revisar y no la ve.
// 30/12/2026: y la de los viajes de encomiendas, para la agencia.
// 24/12/2026: también la del calendario, solo para el dueño; en una página, la raíz es el data-guide-root que la envuelve.
import React, { useEffect, useId, useRef, useState } from "react";
import { Box, Button, GlobalStyles, Popper, Stack, Typography } from "@mui/material";
import { useUserStore } from "../../store/user/UserStore";
import { EDITOR_ROLES } from "../meta-ads/editorShared";
import { appear, geist, inkSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { GUIDES, GuideName, GuideStop, isCalendarGuide, useGuideStore } from "./stops";

type Tour = { root: HTMLElement; stops: GuideStop[]; at: number };

const find = (root: HTMLElement, stop: GuideStop) => root.querySelector<HTMLElement>(`[data-guide="${stop.target}"]`);
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * "moment": cambia cuando la ventana muestra otra cosa (otra pieza, la lista que sale al subir el archivo): si con eso aparece
 * una parada que todavía no vio, sale en ese momento.
 */
export const Guide: React.FC<{ guide: GuideName; moment?: string | number }> = ({ guide, moment }) => {
    const user = useUserStore((s) => s.user);
    const role = user?.role?.description ?? "";
    return (isCalendarGuide(guide) ? role === "Admin" : guide === "viajes" ? role === "Agencia" : EDITOR_ROLES.includes(role)) && user?.id ? <GuideTour guide={guide} moment={moment} leader={role === "Editor líder"} userId={user.id} /> : null;
};

const GuideTour: React.FC<{ guide: GuideName; moment?: string | number; leader: boolean; userId: number }> = ({ guide, moment, leader, userId }) => {
    const t = useTokens();
    const words = useId();
    const { pending, again, load, seen, shown } = useGuideStore();
    const here = useRef<HTMLSpanElement | null>(null);
    const showed = useRef(new Set<string>()); // las que ya salieron en esta ventana: no se repiten solas
    const popper = useRef<{ update: () => void } | null>(null);
    const [tour, setTour] = useState<Tour | null>(null);
    const replay = again.includes(guide);

    useEffect(() => { void load(userId); }, [load, userId]);

    // Empieza cuando la ventana terminó de aparecer, o cuando la piden otra vez desde «¿Dudas?». Una en marcha no se interrumpe
    const running = tour !== null;
    useEffect(() => {
        const wanted = replay ? GUIDES[guide] : running ? [] : GUIDES[guide].filter((s) => pending.includes(s.key) && !showed.current.has(s.key));
        if (wanted.length === 0) return;
        const timer = window.setTimeout(() => {
            const root = here.current?.closest<HTMLElement>(".MuiDialog-paper, [data-guide-root]");
            const stops = root ? wanted.filter((s) => find(root, s)) : [];
            if (replay) shown(guide);
            if (!root || stops.length === 0) return;
            stops.forEach((s) => showed.current.add(s.key));
            setTour({ root, stops, at: 0 });
        }, 350);
        return () => window.clearTimeout(timer);
    }, [guide, moment, pending, replay, running, shown]);

    const stop = tour?.stops[tour.at] ?? null;

    // Lleva la pantalla a lo que señala
    useEffect(() => {
        if (!tour || !stop) return;
        find(tour.root, stop)?.scrollIntoView({ block: "center", inline: guide === "viajes" ? "center" : "nearest", behavior: calm() ? "auto" : "smooth" });
    }, [guide, tour, stop]);

    // El borde de lo que señala, y la ventanita pegada a eso: en cada cambio de la ventana, por si esa parte se volvió a armar
    useEffect(() => {
        const el = tour && stop ? find(tour.root, stop) : null;
        el?.setAttribute("data-guide-on", "");
        popper.current?.update();
        return () => el?.removeAttribute("data-guide-on");
    });

    if (!tour || !stop) return <span ref={here} hidden />;

    const last = tour.at === tour.stops.length - 1;
    const go = (step: 1 | -1) => {
        if (step === 1) seen(stop.key);
        // La siguiente que siga en la pantalla; si no queda ninguna, terminó
        let at = tour.at + step;
        while (tour.stops[at] && !find(tour.root, tour.stops[at])) at += step;
        if (tour.stops[at]) setTour({ ...tour, at }); else if (step === 1) setTour(null);
    };
    // En una página del teléfono, el menú de la izquierda deja menos sitio que la pantalla entera
    const wide = tour.root.hasAttribute("data-guide-root") ? Math.min(340, tour.root.clientWidth) : "min(340px, calc(100vw - 24px))";
    const skip = () => { GUIDES[guide].forEach((s) => seen(s.key)); setTour(null); };
    // Los viajes van en una fila baja que se desliza: la ventanita sale de ella, para no tapar la tarjeta que señala
    const altBoundary = guide !== "viajes";
    const anchor = {
        getBoundingClientRect: () => (find(tour.root, stop) ?? tour.root).getBoundingClientRect(),
        contextElement: find(tour.root, stop) ?? tour.root,
    };

    return (
        <>
            <span ref={here} hidden />
            <GlobalStyles styles={{ "[data-guide-on]": { outline: `2px solid ${t.ink} !important`, outlineOffset: "4px", borderRadius: "10px" },
                /* Dentro de algo que recorta: el borde, por dentro */ "[data-guide-on][data-guide-in]": { outlineOffset: "-3px" } }} />
            <Popper key={stop.key} open disablePortal popperRef={popper as never} anchorEl={anchor} placement="bottom" style={{ zIndex: guide === "viajes" ? 1250 : 5 /* en el tablero, por encima del botón de buscar */ }}
                popperOptions={{ strategy: "fixed" }}
                modifiers={[
                    { name: "offset", options: { offset: [0, 14] } },
                    { name: "flip", options: { padding: 12, altBoundary, fallbackPlacements: ["top", "right", "left"] } },
                    { name: "preventOverflow", options: { padding: 12, altBoundary, altAxis: true, tether: false } },
                ]}>
                <Box role="dialog" aria-label="Guía" aria-describedby={words}
                    onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); skip(); } }}
                    sx={{ ...geist, ...appear, width: wide, p: 2, bgcolor: t.card, color: t.ink, border: `1px solid ${t.ink}`, borderRadius: "12px",
                        boxShadow: "0 12px 40px rgba(20,23,28,0.22)" }}>
                    {tour.stops.length > 1 && <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.5 }}>{tour.at + 1} de {tour.stops.length}</Typography>}
                    <Typography id={words} sx={{ fontSize: 15, lineHeight: 1.5 }}>{(leader && stop.leader) || stop.text}</Typography>
                    <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1.5 }}>
                        {!last && <TextAction onClick={skip} sx={{ fontSize: 14, color: t.muted, minHeight: 40 }}>Saltar la guía</TextAction>}
                        <Box sx={{ flex: 1 }} />
                        {tour.at > 0 && <Button onClick={() => go(-1)} sx={{ color: t.ink, ...tapSx }}>Atrás</Button>}
                        <Button autoFocus variant="contained" disableElevation onClick={() => go(1)} sx={{ ...inkSx(t), ...tapSx }}>{last ? "Listo" : "Siguiente"}</Button>
                    </Stack>
                </Box>
            </Popper>
        </>
    );
};
