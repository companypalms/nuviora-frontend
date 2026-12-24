// src/components/calendar/useCalendarActions.tsx
// Lo que se puede hacer con una cosa del calendario, igual en el Calendario y en el cuadro "Hoy" del Dashboard: tildar,
// descartar, deshacer y "Registrar pago" de un gasto fijo (la misma ventana de Finanzas, con el vencimiento de ese día).
// .250: también «Registrar pago» a una vendedora o al líder de editores, y «Anular» ese pago.
// Después de cada cambio avisa (notifyCalendarChanged) para que el número de arriba se actualice.
import React, { useCallback, useState } from "react";
import { toast } from "react-toastify";
import { RecurringPayDialog } from "../finance/RecurringPayDialog";
import { TeamPayDialog, TeamVoidDialog } from "../finance/TeamPayDialog";
import { TextAction } from "../ui/designParts";
import type { Scope } from "./PlanMenu";
import { FinanceOptions, RecurringExpense, api } from "../finance/finance";
import { CalendarItem, PRIORITIES, Priority, TeamPaid, TeamPayTarget, markItem, moveItem, notifyCalendarChanged, planKey, undoMove, unmarkItem } from "./calendar";

export const itemKey = (i: CalendarItem) => `${i.item_key}-${i.due_date}`;

export function useCalendarActions(onChanged: () => void) {
    const [busy, setBusy] = useState<string | null>(null);
    const [paying, setPaying] = useState<{ recurring: RecurringExpense; options: FinanceOptions; due: string } | null>(null);
    const [team, setTeam] = useState<{ target: TeamPayTarget; options: FinanceOptions } | null>(null);
    const [voiding, setVoiding] = useState<{ paid: TeamPaid; name: string } | null>(null);

    const changed = useCallback(() => {
        onChanged();
        notifyCalendarChanged();
    }, [onChanged]);

    const run = useCallback(async (item: CalendarItem, action: () => Promise<{ message: string }>) => {
        setBusy(itemKey(item));
        try {
            toast.success((await action()).message, { autoClose: 1500 });
            changed();
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
    }, [changed]);

    const actions = {
        onToggle: (i: CalendarItem) => run(i, () => (i.status === "done" ? unmarkItem(i) : markItem(i, "done"))),
        onDismiss: (i: CalendarItem) => run(i, () => markItem(i, "dismissed")),
        onUndo: (i: CalendarItem) => run(i, () => unmarkItem(i)),
        onPay: async (i: CalendarItem, recurringId: number) => {
            setBusy(itemKey(i));
            try {
                const [options, list] = await Promise.all([
                    api<FinanceOptions>("/finance/options"),
                    api<{ recurring: RecurringExpense[] }>("/finance/recurring-expenses"),
                ]);
                const recurring = list.recurring.find((r) => r.id === recurringId);
                if (!recurring) throw new Error("Ese gasto ya no está en Finanzas. Actualiza la página.");
                setPaying({ recurring, options, due: i.due_date });
            } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
        },
        /** .250: «Registrar pago a {nombre}», con lo que ganó ya puesto (las cuentas de la caja salen de Finanzas). */
        onTeamPay: async (i: CalendarItem, target: TeamPayTarget) => {
            setBusy(itemKey(i));
            try {
                setTeam({ target, options: await api<FinanceOptions>("/finance/options") });
            } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
        },
        /** .250: «Anular el pago a {nombre}», con el motivo. */
        onTeamVoid: (_i: CalendarItem, paid: TeamPaid, name: string) => setVoiding({ paid, name }),
    };

    /**
     * 24/12/2026, la prioridad libre: pasar una cosa a otra prioridad, solo hoy (o solo ese día: date) o siempre. El aviso deja
     * deshacerlo y, si fue solo hoy, dejarlo así siempre. order: el grupo donde se soltó al arrastrar.
     */
    const onStage = async (item: CalendarItem, priority: Priority, scope: Scope, extra: { order?: string[]; date?: string } = {}): Promise<boolean> => {
        const label = PRIORITIES.find((p) => p.key === priority)!.label;
        const once = item.note_fields?.repeat === "none";
        const id = `mover-${planKey(item)}`;
        try {
            const r = await moveItem(item, priority, scope, extra);
            const undo = async () => {
                toast.dismiss(id);
                try { toast.success((await undoMove(r.undo)).message, { autoClose: 1500 }); changed(); } catch (e) { toast.error((e as Error).message); }
            };
            const always = () => { toast.dismiss(id); void onStage(item, priority, "always", extra); };
            const until = scope === "always" ? (once ? "hasta hacerla" : "siempre") : extra.date ? "solo ese día" : "solo hoy";
            toast.dismiss(id);
            toast.success((
                <span>{item.title} va en {label}, {until}.<br />
                    {scope === "today" && <><TextAction onClick={always} sx={{ color: "inherit", fontWeight: 600, minHeight: 32 }}>{once ? "Dejarla hasta hacerla" : "Que sea siempre"}</TextAction> · </>}
                    <TextAction onClick={undo} sx={{ color: "inherit", fontWeight: 600, minHeight: 32 }}>Deshacer</TextAction>
                </span>
            ), { toastId: scope === "today" ? id : `${id}-siempre`, autoClose: 8000, closeOnClick: false });
            changed();
            return true;
        } catch (e) { toast.error((e as Error).message); return false; }
    };

    const payDialog = (
        <>
            {paying && (
                <RecurringPayDialog
                    recurring={paying.recurring}
                    options={paying.options}
                    due={paying.due}
                    onClose={() => setPaying(null)}
                    onSaved={() => { setPaying(null); changed(); }}
                />
            )}
            {team && <TeamPayDialog target={team.target} options={team.options} onClose={() => setTeam(null)} onSaved={() => { setTeam(null); changed(); }} />}
            {voiding && <TeamVoidDialog paid={voiding.paid} name={voiding.name} onClose={() => setVoiding(null)} onDone={() => { setVoiding(null); changed(); }} />}
        </>
    );

    return { busy, actions, onStage, payDialog, changed };
}
