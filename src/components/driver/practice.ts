// src/components/driver/practice.ts
// .298: el viaje de práctica, con cajas de mentira. Usa las mismas reglas que un viaje de verdad (trip.ts) y no manda nada al
// servidor. 24/12/2026: en la segunda casa hay una pieza mala y una buena de mentira, y al final deja la mala.
// La agencia de mentira también contesta por las malas: así practica «Habla con la agencia».
// La agencia la hace el teléfono: la primera vez cuenta una menos, para que practique también «Cuenten juntos otra vez».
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
    bad: [
        { id: 1, stop: 2, product: "Caja rota de mentira", size: null, image: null, state: "waiting", agency_said: "bad", said: null, handled: false, agency_photo: false, driver_photo: false },
        { id: 2, stop: 2, product: "Caja buena de mentira", size: null, image: null, state: "waiting", agency_said: "bad", said: null, handled: false, agency_photo: false, driver_photo: false },
    ],
    stops: [
        { id: 1, city: "Valencia", place: "Casa de práctica", address: "Es de mentira. No tienes que ir.", maps: null, agency: true, arrived: false, done: false, acked: false, recounted: false,
            wait: "signed", expect: { "1|0": 5, "2|0": 3 }, counted: {}, bad_place: false, bad_asked: false },
        { id: 2, city: "Caracas", place: "Otra casa de práctica", address: "Es de mentira. No tienes que ir.", maps: null, agency: true, arrived: false, done: false, acked: false, recounted: false,
            wait: "signed", expect: {}, counted: {}, bad_place: false, bad_asked: false },
        { id: 3, city: "", place: "Piezas malas", address: "Es de mentira. No tienes que ir.", maps: null, agency: false, arrived: false, done: false, acked: false, recounted: false,
            wait: "signed", expect: {}, counted: {}, bad_place: true, bad_asked: false },
    ],
});

/** La agencia de mentira cuenta: la primera vez, una menos; la segunda, lo mismo que lleva. */
const practiceCount = (t: Trip): Trip => ({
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

/** Contesta por las malas: la que no le dieron aparece, la buena está buena, y si dijo que la rota está buena, le dice que no. */
const practiceAnswer = (t: Trip): Trip => ({
    ...t,
    bad: t.bad.map((b) => {
        if (b.state !== "asking" || !b.open || b.answer) return b;
        if (b.said === "missing") return { ...b, state: "waiting" as const, said: null, handled: false, open: false, again: true };
        return b.id === 1 ? { ...b, answer: "no" as const, agency_why: "Está rota por un lado" } : { ...b, state: "closed" as const, answer: "yes" as const };
    }),
});

/** Lo que hace la agencia de mentira unos segundos después. */
export const practiceStep = (t: Trip): Trip => practiceAnswer(practiceCount(t));
