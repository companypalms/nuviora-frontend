// src/common/courierRun.ts
// La carrera de encomiendas (dueño, 22/12/2026; FICHA-COSTOS-ENCOMIENDAS, paso 2): las encomiendas que una agencia saca el mismo día
// son UNA carrera, repartida en partes iguales entre los pedidos. Aquí, cómo se lee; las cuentas las hace el servidor.
// Desde el 30/12/2026, una por empresa: el viaje a MRW y el viaje a Zoom (company; las de antes no la tienen).

/** El viaje de una carrera. null = no va en ninguno; un servidor sin actualizar no lo manda. */
export type CourierRun = {
    number: number; company?: string; total_usd: number; orders: { id: number; name: string }[]; frozen: boolean;
    /** Los otros viajes de esa agencia ese día; solo le llegan al Admin */
    others?: OtherRun[];
};

export type OtherRun = { number: number; company?: string; orders: string[] };

/** El mismo viaje en un cierre: solo los nombres de los pedidos. */
export type ClosureCourierRun = { number: number; company?: string; total_usd: number; orders: string[] };

type RunTrip = { id: number; order_id: number; agency_id?: number; trip_date: string; voided_at: string | null; courier_run?: CourierRun | null };

const to = (company?: string) => company ? ` a ${company}` : "";

const usd = (v: number) => `$${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`;

/** Lo que pasa al anular, según vaya o no con otras encomiendas. */
export const voidNote = (inRun: boolean) =>
    (inRun ? "Su parte pasa a las demás encomiendas de ese viaje. Si iba sola, ya no se le paga a la agencia" : "Ya no se le paga a la agencia")
    + ", salvo que ya la haya cobrado: eso se decide en el cierre de esa semana.";

/** La línea debajo de cada carrera del pedido; null si está anulada o no va en un viaje. trips = todas las del pedido. */
export const runText = (trip: RunTrip, trips: RunTrip[]): string | null => {
    const run = trip.courier_run;
    if (!run || trip.voided_at) return null;
    const again = trips.some((x) => x.id < trip.id && !x.voided_at && x.courier_run?.number === run.number && x.agency_id === trip.agency_id && x.trip_date === trip.trip_date);
    if (again) return run.company ? `Va en el mismo viaje a ${run.company} de ese día: no suma otra.` : "Va en la misma carrera de encomiendas de ese día: no suma otra.";
    const what = run.company ? `l viaje a ${run.company}` : " la carrera de encomiendas";
    const others = run.orders.filter((o) => o.id !== trip.order_id).map((o) => o.name);
    if (others.length === 0) return `${run.company ? `Viaje a ${run.company}` : "Carrera de encomiendas"}: va sola y carga los ${usd(run.total_usd)}.`;
    return `Su parte de${what}: ${usd(run.total_usd)} entre ${others.length + 1} pedidos (${others.join(", ")} y este).`;
};

type MovableTrip = RunTrip & { order_name?: string; courier_others?: OtherRun[] };

/** Un viaje para elegir en «¿En cuál viaje salió?». run null = otro viaje, ella sola; note = lo que pasa al elegirlo. */
export type RunOption = { key: string; run: number | null; label: string; current: boolean; note: string | null };

const list = (names: string[]) => names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}` : names[0];

/**
 * Los viajes a los que el Admin puede pasar esta carrera, con el de ahora. Vacío = no hay nada que elegir: no es del Admin, está
 * anulada, el cierre ya está aprobado, o va sola y ese día no hubo otro viaje. today = hoy en Venezuela (AAAA-MM-DD).
 */
export const runOptions = (trip: MovableTrip, trips: RunTrip[], today: string): RunOption[] => {
    const run = trip.courier_run ?? null;
    const others = run ? run.others : trip.courier_others;
    if (!others || trip.voided_at || run?.frozen) return [];
    // Sola: ningún otro pedido, ni otra salida de este mismo pedido, va en su viaje
    const alone = !!run && run.orders.length <= 1
        && !trips.some((x) => x.id !== trip.id && !x.voided_at && x.courier_run?.number === run.number && x.agency_id === trip.agency_id && x.trip_date === trip.trip_date);
    if (others.length === 0 && (alone || !run)) return [];
    const named = (n: number, names: string[], company?: string) => `Viaje ${n}${to(company)}, ${names.length ? `con ${list(names)}` : "con este mismo pedido"}`;

    const options: RunOption[] = others.map((o) => ({
        key: `${o.number}`, run: o.number, current: false, label: named(o.number, o.orders.filter((name) => name !== trip.order_name), o.company),
        note: run && !alone ? "Los dos viajes se reparten de nuevo entre sus pedidos." : `Deja de contar como otra carrera: el viaje ${o.number} se reparte de nuevo, también con ella.`,
    }));
    if (run) {
        const mates = run.orders.filter((o) => o.id !== trip.order_id).map((o) => o.name);
        options.push({ key: `${run.number}`, run: run.number, current: true, label: alone ? `Viaje ${run.number}${to(run.company)}, sola` : named(run.number, mates, run.company), note: null });
        options.sort((a, b) => (a.run ?? 0) - (b.run ?? 0));
    }
    if (!alone) {
        options.push({ key: "nuevo", run: null, current: false, label: "En otro viaje, sola", note: !run ? "Cuenta como otra carrera de encomiendas de ese día, ella sola."
            : `Se cuenta otra carrera de ${usd(run.total_usd)}${run.orders.some((o) => o.id !== trip.order_id) ? " y se reparte de nuevo entre las demás." : ": este pedido carga las dos."}${trip.trip_date === today ? " Si la anulas y sale otra vez hoy, vuelve al viaje del día." : ""}` });
    }
    return options;
};

/**
 * Lo que se dice si el cambio no salió bien. Solo un «no» del servidor (4xx) es seguro que no cambió nada; sin respuesta, o si el
 * servidor falló, puede que sí. answered = llegó una respuesta; message = el motivo, que solo viene en español con un 422 o un 403.
 */
export const moveError = (answered: boolean, status: number, message?: string): string => {
    if (!answered || status < 400 || status >= 500) {
        return `${answered ? "El servidor falló" : "No llegó la respuesta del servidor"} y no sabemos si se cambió. Cierra, recarga la página y revisa las carreras antes de intentar otra vez.`;
    }
    return `No se cambió. ${(status === 422 || status === 403) && message ? message : "Recarga la página y vuelve a intentar."}`;
};

/** En «Lo que te deja este pedido»: «Su parte: $3,00 ÷ 4». Sola, carga la carrera entera y no hace falta decirlo. */
export const shareText = (shares: { total: number; orders: number }[] | undefined): string | null => {
    const split = (shares ?? []).filter((s) => s.orders > 1).map((s) => `${usd(s.total)} ÷ ${s.orders}`);
    return split.length ? `Su parte: ${split.join(" + ")}` : null;
};

/** En el cierre: «4 pedidos, $3,00 por el viaje»; sin pedidos, porque todas sus carreras se anularon. */
export const closureRunText = (run: ClosureCourierRun) => run.orders.length === 0 ? `Todas sus carreras se anularon; el viaje${to(run.company)} era de ${usd(run.total_usd)}`
    : `${run.orders.length} ${run.orders.length === 1 ? "pedido" : "pedidos"}, ${usd(run.total_usd)} por el viaje${to(run.company)}`;
