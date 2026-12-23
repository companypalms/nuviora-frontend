// src/components/driver/practice.ts
// .295: el viaje de práctica, con cajas de mentira. Usa las mismas reglas que un viaje de verdad (trip.ts) y no manda nada al
// servidor. La agencia la hace el teléfono: la primera vez cuenta una menos, para que practique también «Cuenten juntos otra vez».
import { type Trip, dropsAt } from "./trip";

export const practiceTrip = (): Trip => ({
    id: 0, status: "planned", date: "", notice: null, can_undo: false,
    items: [
        { item: "1|0", product: "Cajas rojas de mentira", size: null, image: null },
        { item: "2|0", product: "Cajas azules de mentira", size: null, image: null },
    ],
    lines: [
        { item: "1|0", pickup: 1, drop: 2, planned: 5, taken: null, left: false, handed: false, gone: false },
        { item: "2|0", pickup: 1, drop: 2, planned: 3, taken: null, left: false, handed: false, gone: false },
    ],
    stops: [
        { id: 1, city: "Valencia", place: "Casa de práctica", address: "Es de mentira. No tienes que ir.", maps: null, agency: true, arrived: false, done: false, acked: false, recounted: false,
            wait: "signed", expect: { "1|0": 5, "2|0": 3 }, counted: {} },
        { id: 2, city: "Caracas", place: "Otra casa de práctica", address: "Es de mentira. No tienes que ir.", maps: null, agency: true, arrived: false, done: false, acked: false, recounted: false,
            wait: "signed", expect: {}, counted: {} },
    ],
});

/** La agencia de mentira cuenta: la primera vez, una menos; la segunda, lo mismo que lleva. */
export const practiceCount = (t: Trip): Trip => ({
    ...t,
    stops: t.stops.map((s) => {
        const drops = dropsAt(t, s);
        if (!s.arrived || s.done || drops.length === 0 || s.wait === "signed") return s;
        const second = s.recounted;
        const counted: Record<string, number> = {};
        drops.forEach((l, i) => { counted[l.item] = (counted[l.item] ?? 0) + (l.taken ?? 0) - (!second && i === 0 ? 1 : 0); });
        return { ...s, wait: second ? "signed" as const : "recount" as const, counted };
    }),
});
