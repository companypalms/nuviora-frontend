// src/components/calendar/automation.ts
// «Qué automatizar» (24/12/2026): lo que manda el servidor (Calendar\Automation\AutomationBoard) y las llamadas. Las horas las
// cuenta el servidor; la pantalla solo las muestra. Los minutos llegan sumados al mes.
import { api } from "../finance/finance";

export type Way = "ia" | "sistema" | "persona";
export type Answer = "yes" | "later" | "mine" | null;

export type Rec = {
    id: string;
    title: string;
    source: "system" | "note" | "idea";
    /** Lo que conviene; null: por resolver (la tasa, o lo que la IA no pudo decidir). */
    best: Way | null;
    times: number | null;
    minutes: number | null;
    /** true: medido con el reloj; false: estimado. */
    clock: boolean;
    total: number | null;
    /** Los minutos al mes que devolvería; null si todavía no se sabe. */
    back: number | null;
    why: string; ia: string; sistema: string; persona: string; first: string; care: string; you: string;
};

export type AutomationData = {
    ready: boolean;
    days: number;
    needed_days: number;
    recs: Rec[];
    more: number;
    chosen: { id: string; title: string; best: Way | null }[];
    waiting: { id: string; title: string }[];
    time: { total: number; free: number; previous: number | null; estimated: boolean } | null;
    mine: { id: string | null; title: string; total: number }[];
    idea_max: number;
};

export const WAY_LABEL: Record<Way, string> = { ia: "La IA", sistema: "Un sistema", persona: "Una persona" };

export const fetchAutomation = () => api<AutomationData>("/calendar/automation");
export const answerAutomation = (id: string, answer: Answer) => api<{ message: string }>("/calendar/automation/answer", "POST", { id, answer });
export const addIdea = (text: string) => api<{ message: string; id: string }>("/calendar/automation/ideas", "POST", { text });
export const adviseIdea = (id: string) => api<{ ok: boolean; message: string }>("/calendar/automation/ideas/advise", "POST", { id });
export const removeIdea = (id: string) => api<{ message: string }>("/calendar/automation/ideas", "DELETE", { id });

/** «6 h 30 min», sin partirse en dos líneas. Desde una hora, de 5 en 5 minutos: son cuentas de un mes, no exactas al minuto. */
export const hoursText = (minutes: number): string => {
    const n = minutes >= 60 ? Math.round(minutes / 5) * 5 : Math.round(minutes);
    const [h, m] = [Math.floor(n / 60), n % 60];
    return (h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`).replace(/ /g, "\u00a0");
};
