// src/components/calendar/CalendarTimerMonitor.tsx
// .108 "Tu día" (dueño, 2026-11-06: "notificaciones de que se agotó el tiempo"; eligió "pantalla + notificación + sonido"):
// el que avisa, en cualquier pantalla de Nuviora (va en Layout, solo el Admin). Escucha cada "hoy" que llega (onToday) y:
// - cuando se acaba el reloj que corre: un aviso que se queda (Hecho / 5 min más / Más tarde), la notificación del
//   navegador si está permitida, un "ding" y la pestaña dice "⏰ Se acabó…". El reloj sigue en rojo en Tu día.
// - 24/12/2026 (dueño: «con alarmas»): cuando empieza un bloque de horas (en "Tu hora": la zona que eligió el dueño), con "Empezar" /
//   "En 15 minutos" / "Más tarde", y cuando termina, con "Hecho" / "15 min más" / "Más tarde". Un aviso por bloque, aunque junte varias
//   tareas, y cada tarea elige: al empezar y al terminar, solo al terminar o sin alarma. Si su reloj ya corre, avisa solo el reloj.
// Cada aviso sale una sola vez aunque haya dos pestañas abiertas (se anota en este navegador). Con Nuviora cerrado no hay
// avisos (harían falta notificaciones push).
import React, { FC, useEffect, useRef } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { playNotificationSound } from "../../lib/sound";
import { useUserStore } from "../../store/user/UserStore";
import { CalendarItem, TodayResponse, VENEZUELA, fetchToday, isClosed, isDecisions, locked, markItem, notifyCalendarChanged, onToday, planKey, payTarget, teamTarget, timerAction } from "./calendar";
import { blocksOf, groupKey, hourPad, hourText, longestOf, quarterAfter, saveHours, stretched } from "./hours";
import { minuteIn, zonedMs } from "./timer";

/** Una vez por aviso: en este navegador (todas sus pestañas) y, si no se puede guardar, en esta pestaña. */
const seen = new Set<string>();
const once = (key: string) => {
    const k = `tudia.aviso.${key}`;
    try {
        if (localStorage.getItem(k)) return false;
        localStorage.setItem(k, String(Date.now()));
    } catch {
        if (seen.has(k)) return false;
    }
    seen.add(k);
    return true;
};


/** El título de la pestaña antes del aviso y los avisos en pantalla (fuera del componente: cada pantalla monta su Layout). */
let savedTitle: string | null = null;
const onScreen = new Set<string>();
/** Cada aviso tiene su propio cuadro (dos seguidos no se tapan). */
const toastId = (key: string) => `tudia-${key}`;

const AlertCard: FC<{ title: string; text: string; buttons: { label: string; main?: boolean; run: () => void }[] }> = ({ title, text, buttons }) => (
    <Box>
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{title}</Typography>
        <Typography sx={{ fontSize: 13, mt: 0.25 }}>{text}</Typography>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
            {buttons.map((b) => (
                <Button key={b.label} size="small" variant={b.main ? "contained" : "outlined"} disableElevation onClick={(e) => { e.stopPropagation(); b.run(); }}
                    sx={{ borderRadius: "8px", minHeight: 36, ...(b.main ? { bgcolor: "#1C2230", "&:hover": { bgcolor: "#1C2230" } } : { color: "inherit", borderColor: "currentColor" }) }}>
                    {b.label}
                </Button>
            ))}
        </Stack>
    </Box>
);

export const CalendarTimerMonitor: FC = () => {
    const isAdmin = useUserStore((s) => s.user.role?.description === "Admin");
    const navigate = useNavigate();
    const timers = useRef<number[]>([]);

    useEffect(() => {
        if (!isAdmin) return;
        const clear = () => { timers.current.forEach((id) => window.clearTimeout(id)); timers.current = []; };
        // el título vuelve cuando ya no queda ningún aviso en pantalla
        const restoreTitle = () => { if (savedTitle !== null && onScreen.size === 0) { document.title = savedTitle; savedTitle = null; } };
        const closed = (id: string) => { onScreen.delete(id); restoreTitle(); };
        const refresh = () => fetchToday(true).then(() => notifyCalendarChanged()).catch(() => undefined);
        const act = (key: string, run: () => Promise<unknown>) => () => {
            toast.dismiss(toastId(key));
            closed(toastId(key));
            run().then(refresh).catch((e: Error) => toast.error(e.message));
        };

        // sticky: si ya avisó (otra pantalla u otra pestaña), el aviso vuelve a la pantalla sin sonido hasta que se resuelva
        const alert = (key: string, head: string, text: string, buttons: { label: string; main?: boolean; run: () => void }[], sticky = false) => {
            const first = once(key);
            if (!first && !sticky) return;
            if (savedTitle === null) savedTitle = document.title;
            document.title = `⏰ ${head}`;
            const id = toastId(key);
            if (!toast.isActive(id)) {
                onScreen.add(id);
                toast.info(<AlertCard title={head} text={text} buttons={buttons} />, { toastId: id, autoClose: false, closeOnClick: false, icon: false, onClose: () => closed(id) });
            }
            if (!first) return;
            playNotificationSound();
            try {
                if ("Notification" in window && Notification.permission === "granted") {
                    const n = new Notification(head, { body: text, tag: "tudia-tiempo", requireInteraction: true });
                    n.onclick = () => { window.focus(); navigate("/calendario"); n.close(); };
                }
            } catch { /* algunos teléfonos no dejan crear notificaciones así: queda el aviso de la pantalla */ }
        };

        const plan = (d: TodayResponse) => {
            clear();
            const offset = d.clock_offset ?? 0;
            const byKey: Record<string, CalendarItem> = Object.fromEntries([...d.overdue, ...d.items].map((i) => [planKey(i), i]));
            const running = Object.entries(d.timers ?? {}).find(([, t]) => t.started_at && t.ends_at && !t.finished);
            // lo que ya no está en pantalla (se cerró en otra) deja de contar para el título
            onScreen.forEach((id) => { if (!toast.isActive(id)) onScreen.delete(id); });
            restoreTitle();

            // Se acabó el tiempo del reloj que corre
            if (running && byKey[running[0]]) {
                const [key, t] = running;
                const item = byKey[key];
                const at = Date.parse(t.ends_at!) - offset;
                const fire = () => {
                    const pay = payTarget(item);
                    const k = `fin.${key}.${t.ends_at}`;
                    // .250: un pago al equipo se registra en «Tu día»; sin nada que pagar todavía no hay «Hecho» (se tilda sola)
                    const main = isDecisions(item)
                        ? [{ label: "Ver las decisiones", main: true, run: act(k, async () => navigate("/calendario")) }]
                        : pay !== null || teamTarget(item)
                        ? [{ label: "Registrar pago", main: true, run: act(k, async () => navigate("/calendario")) }]
                        : locked(item) ? [] : [{ label: "Hecho", main: true, run: act(k, () => markItem(item, "done")) }];
                    alert(k, `Se acabó el tiempo: ${item.title}`, `Tenía ${t.minutes + t.extra_minutes} min. ¿Terminaste?`, [
                        ...main,
                        { label: "5 min más", run: act(k, () => timerAction("extend", item)) },
                        { label: "Más tarde", run: act(k, () => timerAction("later", item)) },
                    ], true);
                };
                if (at <= Date.now()) fire();
                else timers.current.push(window.setTimeout(fire, at - Date.now()));
            }

            // Las alarmas de cada bloque de horas (24/12/2026), en "Tu hora": una al empezar y otra al terminar, según lo que pide cada tarea
            const zone = d.zone ?? VENEZUELA;
            const when = (m: number) => zonedMs(d.date, hourPad(m), zone.key) - offset;
            const minuteNow = () => minuteIn(Date.now() + offset, zone.key, d.date);
            const program = (at: number, fire: () => void) => {
                const late = Date.now() - at;
                if (late >= 0 && late < 2 * 60_000) fire();
                else if (late < 0 && -late < 24 * 3600_000) timers.current.push(window.setTimeout(fire, -late));
            };
            const alive = new Set<string>();
            const open = [...d.overdue, ...d.items].filter((i) => !isClosed(i) && i.start != null);
            for (const block of blocksOf(open, d.choices ?? [])) {
                const list = block.items;
                if (list.some((i) => d.timers?.[planKey(i)]?.started_at)) continue; // su reloj ya corre: avisa él
                const longest = longestOf(list);
                const names = list.map((i) => i.title).join(block.either ? " o " : " y ");
                const id = `${d.date}.${block.start}.${groupKey(list)}`;
                const [kStart, kEnd] = [`hora.${id}`, `finhora.${id}.${block.end}`];
                alive.add(toastId(kStart)).add(toastId(kEnd));
                const day = () => navigate("/calendario");
                const later = (k: string) => ({ label: "Más tarde", run: act(k, () => saveHours(longest, d.date, "day", { start: null }, { whole: true, join: false })) });
                const helper = (d.agent ?? []).find((a) => a.start < block.end && a.start + a.minutes > block.start);
                const meanwhile = helper ? ` Mientras tanto, la IA: ${helper.title.charAt(0).toLowerCase()}${helper.title.slice(1)}${helper.asks ? " (espera tu «sí»)" : ""}.` : "";

                if (list.some((i) => (i.alarm ?? "both") === "both")) {
                    program(when(block.start), () => alert(kStart, `Ya es la hora: ${names}`,
                        `${hourText(block.start)} a ${hourText(block.end)} (hora de ${zone.label}).${list.length > 1 ? (block.either ? " Haz una u otra." : " Van a la vez.") : ""}${meanwhile}`, [
                            { label: "Empezar", main: true, run: act(kStart, () => timerAction("start", longest).then(day)) },
                            { label: "En 15 minutos", run: act(kStart, () => saveHours(longest, d.date, "day", { start: quarterAfter(minuteNow()) }, { whole: true, join: false })) },
                            later(kStart),
                        ]));
                }
                if (list.some((i) => (i.alarm ?? "both") !== "none")) {
                    // Lo que se paga o se decide no se da por hecho desde un aviso: se abre «Tu día»
                    const plain = list.filter((i) => !isDecisions(i) && payTarget(i) === null && teamTarget(i) === null && !locked(i));
                    const main = plain.length < list.length ? [{ label: "Abrir Tu día", main: true, run: act(kEnd, async () => day()) }]
                        : list.length === 1 ? [{ label: "Hecho", main: true, run: act(kEnd, () => markItem(longest, "done")) }]
                        : block.either ? list.slice(0, 3).map((i) => ({ label: `Hice: ${i.title}`, main: true, run: act(kEnd, () => markItem(i, "done")) }))
                        : [{ label: list.length === 2 ? "Hice las dos" : "Las hice todas", main: true, run: act(kEnd, () => Promise.all(list.map((i) => markItem(i, "done")))) }];
                    program(when(block.end), () => {
                        toast.dismiss(toastId(kStart));
                        closed(toastId(kStart));
                        alert(kEnd, `Terminó el tiempo de: ${names}`, `Era hasta las ${hourText(block.end)}. ¿Cómo te fue?`, [
                            ...main,
                            { label: "15 min más", run: act(kEnd, () => saveHours(longest, d.date, "day", { minutes: stretched(longest.minutes, block.end, minuteNow()) })) },
                            later(kEnd),
                        ]);
                    });
                }
            }
            // El aviso de un bloque que ya se hizo, empezó o cambió de hora se quita solo
            onScreen.forEach((id) => { if (/^tudia-(fin)?hora\./.test(id) && !alive.has(id)) { toast.dismiss(id); closed(id); } });
        };

        const off = onToday(plan);
        return () => { off(); clear(); };
    }, [isAdmin, navigate]);

    return null;
};
