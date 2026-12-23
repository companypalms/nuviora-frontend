/** Lo que se avisa antes de aprobar el cierre de una agencia (dueño, 23/12/2026, FICHA-CINCO-ARREGLOS-DE-DINERO, versión C). */
type Part = { count: number; amount: number };

/** Un servidor sin actualizar no lo manda. */
export type ApproveWarnings = { voided: Part; unlinked: Part };

const usd = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** «Aprobar lo de la agencia» también paga las carreras anuladas que siguen abiertas. */
export const agencyNotes = (w: ApproveWarnings | undefined): string[] => {
    const v = w?.voided;
    if (!v?.count) return [];
    return [`Incluye ${v.count === 1 ? '1 carrera anulada' : `${v.count} carreras anuladas`} por ${usd(v.amount)}. Si no ${v.count === 1 ? 'la' : 'las'} quieres pagar, resuélve${v.count === 1 ? 'la' : 'las'} antes en la lista.`];
};

/** Con otro monto: qué hace con la ganancia, y lo que no se reparte. */
export const manualNotes = (w: ApproveWarnings | undefined, tripsWithoutRow: number | undefined): string[] => {
    const u = w?.unlinked;
    const t = tripsWithoutRow ?? 0;
    return [
        'La ganancia usará este monto, repartido entre los pedidos del cierre. No restes aquí los descuentos por faltantes: van aparte.',
        ...(u?.count ? [`Hay ${u.count === 1 ? '1 fila sin pedido' : `${u.count} filas sin pedido`} por ${usd(u.amount)}: lo que pagues se reparte entre los demás.`] : []),
        ...(t > 0 ? [`Hay ${t === 1 ? '1 carrera que la agencia no cobró: sigue' : `${t} carreras que la agencia no cobró: siguen`} contando en la ganancia con el costo que calcula el sistema, aparte de este monto.`] : []),
    ];
};
