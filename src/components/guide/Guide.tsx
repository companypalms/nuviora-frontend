// src/components/guide/Guide.tsx
// La guía encima de la pantalla de verdad (PLAN-CALIDAD-DE-CREATIVOS, paso 3): una ventanita a la vez que señala la parte de la
// que habla. Va DENTRO de la ventana (Dialog) que explica: afuera, la ventana le quita el foco y no se podría tocar. No tapa ni
// bloquea nada: se puede seguir trabajando con ella abierta. Si lo que señala no está en la pantalla, esa parada no sale ni se
// da por vista. Solo para los editores: el dueño usa la misma ventana de revisar y no la ve.
import React, { useEffect, useRef, useState } from "react";
import { Box, Button, GlobalStyles, Popper, Stack, Typography } from "@mui/material";
import { useUserStore } from "../../store/user/UserStore";
import { EDITOR_ROLES } from "../meta-ads/editorShared";
import { appear, geist, inkSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { GUIDES, GuideName, GuideStop, useGuideStore } from "./stops";

type Tour = { root: HTMLElement; stops: GuideStop[]; at: number };

const find = (root: HTMLElement, stop: GuideStop) => root.querySelector<HTMLElement>(`[data-guide="${stop.target}"]`);
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const Guide: React.FC<{ guide: GuideName }> = ({ guide }) => {
    const user = useUserStore((s) => s.user);
    const mine = EDITOR_ROLES.includes(user?.role?.description ?? "");
    return mine && user?.id ? <GuideTour guide={guide} userId={user.id} /> : null;
};

const GuideTour: React.FC<{ guide: GuideName; userId: number }> = ({ guide, userId }) => {
    const t = useTokens();
    const { pending, again, load, seen, shown } = useGuideStore();
    const here = useRef<HTMLSpanElement | null>(null);
    const started = useRef(false);
    const popper = useRef<{ update: () => void } | null>(null);
    const [tour, setTour] = useState<Tour | null>(null);
    const replay = again.includes(guide);

    useEffect(() => { void load(userId); }, [load, userId]);

    // Empieza una vez por ventana abierta (cuando terminó de aparecer), o cuando la piden otra vez desde «¿Dudas?»
    useEffect(() => {
        const wanted = replay ? GUIDES[guide] : started.current ? [] : GUIDES[guide].filter((s) => pending.includes(s.key));
        if (wanted.length === 0) return;
        const timer = window.setTimeout(() => {
            const root = here.current?.closest<HTMLElement>(".MuiDialog-paper");
            const stops = root ? wanted.filter((s) => find(root, s)) : [];
            if (replay) shown(guide);
            if (!root || stops.length === 0) return;
            started.current = true;
            setTour({ root, stops, at: 0 });
        }, 350);
        return () => window.clearTimeout(timer);
    }, [guide, pending, replay, shown]);

    const stop = tour?.stops[tour.at] ?? null;

    // Lleva la pantalla a lo que señala
    useEffect(() => {
        if (!tour || !stop) return;
        find(tour.root, stop)?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
    }, [tour, stop]);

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
    const skip = () => { tour.stops.forEach((s) => seen(s.key)); setTour(null); };
    const anchor = {
        getBoundingClientRect: () => (find(tour.root, stop) ?? tour.root).getBoundingClientRect(),
        contextElement: find(tour.root, stop) ?? tour.root,
    };

    return (
        <>
            <span ref={here} hidden />
            <GlobalStyles styles={{ "[data-guide-on]": { outline: `2px solid ${t.ink} !important`, outlineOffset: "4px", borderRadius: "10px" } }} />
            <Popper key={stop.key} open disablePortal popperRef={popper as never} anchorEl={anchor} placement="bottom" style={{ zIndex: 5 }}
                popperOptions={{ strategy: "fixed" }}
                modifiers={[
                    { name: "offset", options: { offset: [0, 14] } },
                    { name: "flip", options: { padding: 12, fallbackPlacements: ["top", "right", "left"] } },
                    { name: "preventOverflow", options: { padding: 12, altAxis: true, tether: false } },
                ]}>
                <Box role="dialog" aria-label="Guía" aria-describedby="guia-texto"
                    onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); skip(); } }}
                    sx={{ ...geist, ...appear, width: "min(340px, calc(100vw - 24px))", p: 2, bgcolor: t.card, color: t.ink, border: `1px solid ${t.ink}`, borderRadius: "12px",
                        boxShadow: "0 12px 40px rgba(20,23,28,0.22)" }}>
                    {tour.stops.length > 1 && <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.5 }}>{tour.at + 1} de {tour.stops.length}</Typography>}
                    <Typography id="guia-texto" sx={{ fontSize: 15, lineHeight: 1.5 }}>{stop.text}</Typography>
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
