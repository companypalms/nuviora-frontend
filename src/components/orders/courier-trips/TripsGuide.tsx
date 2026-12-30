// src/components/orders/courier-trips/TripsGuide.tsx
// Las ventanitas que enseñan los viajes sobre la pantalla de verdad (dueño, 30/12/2026: «que ellos entiendan perfecto este nuevo
// funcionamiento»). La barra no es una ventana: esperan a que no haya ningún aviso ni cuadro abierto, para no salir debajo.
import { useEffect, useState, type FC } from "react";
import { useUserStore } from "../../../store/user/UserStore";
import { useAnnouncementsDone } from "../../announcements/announcements";
import { Guide } from "../../guide/Guide";
import { GUIDES, useGuideStore } from "../../guide/stops";

const LOOK = 700;

/** hold: la agencia está haciendo algo en la barra (saliendo un viaje, mirando una lista). moment: cambia cuando cambian las tarjetas. */
export const TripsGuide: FC<{ hold: boolean; moment: string }> = ({ hold, moment }) => {
    const userId = useUserStore((s) => s.user?.id);
    const load = useGuideStore((s) => s.load);
    const left = useGuideStore((s) => GUIDES.viajes.some((g) => s.pending.includes(g.key)));
    const noNotices = useAnnouncementsDone((s) => !!userId && s.userId === userId);
    const waiting = left && noNotices && !hold;
    const [clear, setClear] = useState(false);

    useEffect(() => { if (userId) void load(userId); }, [load, userId]);

    useEffect(() => {
        if (!waiting) return;
        const timer = setInterval(() => setClear(!document.querySelector(".MuiDialog-root")), LOOK);
        return () => { clearInterval(timer); setClear(false); };
    }, [waiting]);

    return waiting && clear ? <Guide guide="viajes" moment={moment} /> : null;
};
