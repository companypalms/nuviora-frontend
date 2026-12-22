// src/common/courierRun.ts
// La carrera de encomiendas (dueño, 22/12/2026; FICHA-COSTOS-ENCOMIENDAS, paso 2): las encomiendas que una agencia saca el mismo día
// son UNA carrera, repartida en partes iguales entre los pedidos. Aquí, cómo se lee; las cuentas las hace el servidor.

/** El viaje de una carrera. null = no va en ninguno; un servidor sin actualizar no lo manda. */
export type CourierRun = { number: number; total_usd: number; orders: { id: number; name: string }[]; frozen: boolean };

/** El mismo viaje en un cierre: solo los nombres de los pedidos. */
export type ClosureCourierRun = { number: number; total_usd: number; orders: string[] };

type RunTrip = { id: number; order_id: number; agency_id?: number; trip_date: string; voided_at: string | null; courier_run?: CourierRun | null };

const usd = (v: number) => `$${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`;

/** Lo que pasa al anular, según vaya o no con otras encomiendas. */
export const voidNote = (inRun: boolean) =>
    inRun ? "Su parte pasa a las demás encomiendas de ese viaje. Si iba sola, esa carrera ya no se paga." : "Ya no se le pagará a la agencia.";

/** La línea debajo de cada carrera del pedido; null si está anulada o no va en un viaje. trips = todas las del pedido. */
export const runText = (trip: RunTrip, trips: RunTrip[]): string | null => {
    const run = trip.courier_run;
    if (!run || trip.voided_at) return null;
    const again = trips.some((x) => x.id < trip.id && !x.voided_at && x.courier_run?.number === run.number && x.agency_id === trip.agency_id && x.trip_date === trip.trip_date);
    if (again) return "Va en la misma carrera de encomiendas de ese día: no suma otra.";
    const others = run.orders.filter((o) => o.id !== trip.order_id).map((o) => o.name);
    if (others.length === 0) return `Carrera de encomiendas: va sola y carga los ${usd(run.total_usd)}.`;
    return `Su parte de la carrera de encomiendas: ${usd(run.total_usd)} entre ${others.length + 1} pedidos (${others.join(", ")} y este).`;
};

/** En «Lo que te deja este pedido»: «Su parte: $3,00 ÷ 4». Sola, carga la carrera entera y no hace falta decirlo. */
export const shareText = (shares: { total: number; orders: number }[] | undefined): string | null => {
    const split = (shares ?? []).filter((s) => s.orders > 1).map((s) => `${usd(s.total)} ÷ ${s.orders}`);
    return split.length ? `Su parte: ${split.join(" + ")}` : null;
};

/** En el cierre: «4 pedidos, $3,00 por el viaje»; sin pedidos, porque todas sus carreras se anularon. */
export const closureRunText = (run: ClosureCourierRun) => run.orders.length === 0 ? `Todas sus carreras se anularon; el viaje era de ${usd(run.total_usd)}`
    : `${run.orders.length} ${run.orders.length === 1 ? "pedido" : "pedidos"}, ${usd(run.total_usd)} por el viaje`;
