// src/components/calendar/interview.ts
// «Tu entrevista de la mañana» (24/12/2026): tipos y llamadas. Los pasos, las horas y lo que opina la IA los lleva el servidor
// (Services\Calendar\Interview); aquí solo se muestran. Cada llamada devuelve cómo quedó la entrevista.
import { api } from "../finance/finance";

export type InterviewStep = "metas" | "todo" | "top" | "falta" | "suma" | "dia";
export type InterviewGroup = "suma" | "debe" | "no";
export type InterviewWhen = "today" | "other" | "drop";

export type InterviewTask = {
    id: string; title: string; minutes: number;
    /** mine: algo suyo (se puede pasar o quitar); said: lo dijo hoy; fixed: un pago o algo del sistema; once: de un solo día. */
    mine: boolean; said: boolean; fixed: boolean; once: boolean; late: boolean;
    earliest: number | null; venezuela: boolean;
    group: InterviewGroup; goal: string | null; why: string; when: InterviewWhen; top: boolean;
    /** Su hora en la propuesta (null: no cabe) y si la puso él. */
    start: number | null; held: boolean;
};
export type InterviewQuestion = { id: string; kind: "tiempo" | "persona"; title: string; minutes: number | null; answer: number | boolean | null };

export type InterviewState = {
    status: "new" | "open" | "done" | "skipped"; step: InterviewStep;
    ai: boolean;
    /** Aquí se puede contestar hablando. */
    voice: boolean;
    /** La IA dijo qué suma; si no, lo marca él. */
    judged: boolean;
    notice: string | null;
    goals: { own: string[]; month: { name: string; pace: string | null }[]; due: boolean };
    said: string; questions: InterviewQuestion[]; tasks: InterviewTask[];
    /** Desde qué hora se acomoda, a qué hora abren en Venezuela (en la hora del dueño) y cuál es el próximo día de trabajo. */
    from: number; opens: number; next: string;
};

/** Lo que «Tu día» sabe de la entrevista de hoy (null: hoy no toca). */
export type InterviewBrief = {
    status: InterviewState["status"]; step: InterviewStep | null; ai: boolean; goals: string[];
    /** Ya puesta en su día: minutos que suman a sus metas y cuántos ya hizo, lo más importante, la meta de cada tarea y cómo deshacer. */
    day: { adds: number; done: number; top: { id: string; title: string; done: boolean } | null; marks: Record<string, string | null>; undo: string | null } | null;
};

const URL = "/calendar/interview";
export const beginInterview = () => api<InterviewState>(URL, "POST");
export const skipInterview = () => api<{ message: string }>(`${URL}/skip`, "POST");
export const saveGoals = (goals: string[]) => api<InterviewState>(`${URL}/goals`, "PUT", { goals });
export const sendSaid = (said: string) => api<InterviewState>(`${URL}/said`, "PUT", { said });
/** Lo que dijo al micrófono, escrito (el audio no se guarda). «for»: lo que tiene en la cabeza, o una meta. */
export const sendVoice = (audio: File, seconds: number, target: "todo" | "meta") => {
    const form = new FormData();
    form.append("audio", audio, audio.name);
    form.append("seconds", String(seconds));
    form.append("for", target);
    return api<{ text: string; example: boolean }>(`${URL}/voice`, "POST", form);
};
export const sendTop = (id: string) => api<InterviewState>(`${URL}/top`, "PUT", { id });
export const sendAnswers = (answers: Record<string, number | boolean>) => api<InterviewState>(`${URL}/answers`, "PUT", { answers });
export type TaskPatch = { when?: InterviewWhen; adds?: boolean; venezuela?: boolean; start?: number | null; minutes?: number };
export const patchTask = (id: string, patch: TaskPatch) => api<InterviewState>(`${URL}/task`, "PUT", { id, ...patch });
export const goStep = (step: InterviewStep) => api<InterviewState>(`${URL}/step`, "PUT", { step });
export const saveInterview = () => api<{ message: string; undo: string }>(`${URL}/save`, "POST");
export const undoInterview = (undo: string) => api<{ message: string }>(`${URL}/undo`, "POST", { undo });
export const saveInterviewAi = (on: boolean) => api<{ message: string }>(`${URL}/ai`, "PUT", { on });
/** Si una tarea espera la respuesta de alguien en Venezuela (desde su ventana). */
export const saveWaits = (itemKey: string, on: boolean) => api<{ message: string }>("/calendar/venezuela", "PUT", { item_key: itemKey, on });

/** En qué pregunta va, de 5 (las metas son parte de la primera). */
export const NUMBER: Record<InterviewStep, number> = { metas: 1, todo: 1, top: 2, falta: 3, suma: 4, dia: 5 };
