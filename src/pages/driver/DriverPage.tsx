// src/pages/driver/DriverPage.tsx
// .298 (dueño, 23/12/2026: «que él tenga un manual en su rol que le explique paso a paso qué debe hacer»; ficha aprobada ese día,
// guias/trabajo/FICHA-CHOFER.md): la página del chofer entre ciudades. La pregunta: «¿Qué hago ahora?». Sin menú y clara siempre,
// para leerla con sol. La primera vez, un viaje de práctica con cajas de mentira.
import { useEffect, useMemo, useState } from "react";
import { ThemeProvider } from "@mui/material";
import { getThemeLight } from "../../common/theme";
import { deleteCookie } from "../../lib/functions";
import { useUserStore } from "../../store/user/UserStore";
import { Forbidden } from "../../components/auth/Forbidden";
import { BigButton, Say, Shell } from "../../components/driver/parts";
import { practiceStep, practiceTrip } from "../../components/driver/practice";
import { TripScreens } from "../../components/driver/TripScreens";
import { type Action, type Trip, applyAction, screenOf } from "../../components/driver/trip";
import { forgetDriver, useDriverTrip } from "../../components/driver/useDriverTrip";

const PRACTICED = "nx-chofer-practica";
const practiced = () => { try { return localStorage.getItem(PRACTICED) === "1"; } catch { return true; } };

const Practice = ({ call, onEnd }: { call: { name: string; phone: string }; onEnd: () => void }) => {
    const [past, setPast] = useState<Trip[]>([practiceTrip()]);
    const trip = past[past.length - 1];
    const now = screenOf(trip);
    const waiting = now.kind === "wait" || (now.kind === "bad_talk" && now.waiting);
    useEffect(() => {
        if (!waiting) return;
        const timer = setTimeout(() => setPast((p) => [...p, practiceStep(p[p.length - 1])]), 4000);
        return () => clearTimeout(timer);
    }, [waiting]);
    const act = (a: Action) => setPast((p) => {
        if (a.action !== "undo") return [...p, applyAction(p[p.length - 1], a)];
        const back = p.slice(0, -1);
        // al volver no se queda en «La agencia está contando», que cambiaría sola otra vez
        while (back.length > 1 && screenOf(back[back.length - 1]).kind === "wait") back.pop();
        return back.length ? back : p;
    });
    return <TripScreens trip={{ ...trip, can_undo: past.length > 1 }} onAct={act} call={call} online practice onPractice={() => setPast([practiceTrip()])} onPracticeEnd={onEnd} />;
};

const DriverHome = () => {
    const d = useDriverTrip();
    const [first, setFirst] = useState(() => !practiced());
    const [practice, setPractice] = useState(false);

    const started = () => { try { localStorage.setItem(PRACTICED, "1"); } catch { /* nada */ } setFirst(false); };
    const leave = async () => {
        await useUserStore.getState().logout().catch(() => false);
        await deleteCookie("token");
        forgetDriver();
        window.location.href = "/";
    };

    if (d.access === "forbidden") return <Forbidden />;
    if (d.access === "login") {
        return (
            <Shell id="login" title="Tienes que entrar otra vez" say="Escribe tu correo y tu clave. Si no la sabes, llama al dueño." call={d.call}
                actions={<BigButton onClick={() => { void deleteCookie("token"); window.location.href = "/"; }}>Entrar</BigButton>}>
                <Say>Escribe tu correo y tu clave. Si no la sabes, llama al dueño.</Say>
            </Shell>
        );
    }
    if (d.access === "loading") return <Shell id="loading" title="Un momento" say="Estoy buscando tu viaje." call={null}><Say>Estoy buscando tu viaje.</Say></Shell>;
    if (d.access === "offline") {
        return (
            <Shell id="offline" title="No hay internet" say="Camina a un sitio con señal y toca el botón." call={null} actions={<BigButton onClick={() => void d.sync()}>Probar otra vez</BigButton>}>
                <Say>Camina a un sitio con señal y toca el botón.</Say>
            </Shell>
        );
    }
    if (practice) return <Practice call={d.call} onEnd={() => { started(); setPractice(false); }} />;
    if (first) {
        return (
            <Shell id="first" title="Hola. Vamos a practicar." say="Primero haces un viaje de mentira, para que veas cómo es. No pasa nada si te equivocas." call={d.call}
                actions={<><BigButton second onClick={started}>Ahora no</BigButton><BigButton onClick={() => { started(); setPractice(true); }}>Practicar</BigButton></>}>
                <Say>Primero haces un viaje de mentira, para que veas cómo es.</Say>
                <Say>No pasa nada si te equivocas.</Say>
                <Say>En cada pantalla, toca «Escuchar» si quieres que te la lea.</Say>
            </Shell>
        );
    }
    return <TripScreens trip={d.trip} onAct={d.act} call={d.call} online={d.online} saved={d.saved} message={d.message} undoing={d.undoing} nextDate={d.nextDate}
        onPractice={() => setPractice(true)} onLeave={leave} />;
};

export const DriverPage = () => {
    const theme = useMemo(() => getThemeLight("#0073ff"), []);
    return <ThemeProvider theme={theme}><DriverHome /></ThemeProvider>;
};
