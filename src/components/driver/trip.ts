// src/components/driver/trip.ts
// .298 (dueño, 23/12/2026: «Como si fuera para un señor de 80 años que no sabe nada de tecnología»): las reglas del viaje del chofer
// en su teléfono. PHP y teléfono siguen las mismas (DriverTrips::act): con lo que manda el servidor (present) se sabe qué pantalla
// toca (screenOf) y cómo queda después de un toque (applyAction). Así sigue sin internet y la práctica funciona igual que un viaje.

export type TripItem = { item: string; product: string; size: string | null; image: string | null };
export type TripLine = { item: string; pickup: number; drop: number; planned: number; taken: number | null; left: boolean; handed: boolean; gone: boolean };
export type TripStop = {
    id: number; city: string; place: string; address: string | null; maps: string | null; agency: boolean;
    arrived: boolean; done: boolean; acked: boolean; recounted: boolean;
    /** waiting: falta que la agencia cuente; recount: contó y no dio igual; signed: ya firmó (o no hay quien firme) */
    wait: "waiting" | "recount" | "signed";
    expect: Record<string, number>; counted: Record<string, number>;
    /** la última parada: donde se dejan las piezas malas */
    bad_place: boolean;
    /** «Ya las tengo»: la agencia le dio las malas para que las mire */
    bad_asked: boolean;
};
/** Una pieza mala (dueño, 24/12/2026: el chofer «revisa la mercancía», la marca «como que sí está mala» y se la lleva). */
export type BadPiece = {
    id: number; stop: number | null; product: string; size: string | null; image: string | null;
    /** asking: el chofer dice que está buena, o que no se la dieron, y falta la agencia; owner: no se pusieron de acuerdo */
    state: "waiting" | "asking" | "carried" | "delivered" | "owner" | "closed";
    /** una bolsa con cosas que no están en el inventario: product dice qué tiene */
    bag?: boolean;
    /** bad: la agencia dijo que está mala; good: dijo que está buena, pero el cliente la cambió por defecto; null: ya estaba en revisión */
    agency_said: "bad" | "good" | null;
    said: "bad" | "good" | "missing" | null; handled: boolean; agency_photo: boolean; driver_photo: boolean;
    /** por qué dice el chofer que está buena, y qué contestó la agencia */
    why?: string | null; answer?: "yes" | "no" | null; agency_why?: string | null;
    /** sale en «Habla con la agencia» hasta que toca «Seguir» */
    open?: boolean;
    /** no se la habían dado y la agencia dice que la tiene */
    again?: boolean;
};
export type Trip = {
    id: number; status: "planned" | "active" | "done" | "cancelled"; date: string; notice: string | null; can_undo: boolean;
    items: TripItem[]; lines: TripLine[]; stops: TripStop[]; bad: BadPiece[];
};
export type ActionName = "arrive" | "take" | "leave" | "hand" | "recounted" | "next" | "bad_ask" | "bad_say" | "bad_done" | "bad_agree" | "bad_keep" | "bad_leave" | "bad_drop" | "undo";
export type Action = { action: ActionName; stop_id?: number; item?: string; quantity?: number; claimed?: boolean; piece?: number; said?: "bad" | "good" | "missing"; why?: string; photo?: string };

export type Diff = { item: TripItem; mine: number; theirs: number };
export type Row = { item: TripItem; quantity: number };
export type Screen =
    | { kind: "none" }
    | { kind: "done"; delivered: number; bad: number; bags: number; diffs: Diff[] }
    | { kind: "go"; stop: TripStop; drops: number; picks: number; bad: number; bags: number }
    | { kind: "hand"; stop: TripStop; item: TripItem; quantity: number; index: number; total: number }
    | { kind: "wait"; stop: TripStop }
    | { kind: "recount"; stop: TripStop; diffs: Diff[] }
    | { kind: "ok"; stop: TripStop; diffs: Diff[]; counted: boolean }
    | { kind: "count"; stop: TripStop; item: TripItem; expect: number; index: number; total: number }
    | { kind: "leave"; stop: TripStop; rows: Row[]; total: number }
    | { kind: "bad_ask"; stop: TripStop; rows: Row[]; total: number }
    | { kind: "bad_check" | "bad_bag" | "bad_back" | "bad_extra"; stop: TripStop; piece: BadPiece; index: number; total: number }
    | { kind: "bad_talk"; stop: TripStop; pieces: BadPiece[]; waiting: boolean }
    | { kind: "bad_no"; stop: TripStop; piece: BadPiece }
    | { kind: "bad_drop"; stop: TripStop; total: number; bags: number };

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
const unique = (xs: string[]) => [...new Set(xs)];

export const pickupsAt = (t: Trip, s: TripStop) => t.lines.filter((l) => l.pickup === s.id && !l.left && !l.gone);
export const dropsAt = (t: Trip, s: TripStop) => t.lines.filter((l) => l.drop === s.id && l.left && !l.gone && (l.taken ?? 0) > 0);
/** Las malas que le faltan por revisar en esta parada. */
export const badAt = (t: Trip, s: TripStop) => t.bad.filter((b) => b.stop === s.id && b.state === "waiting" && !b.handled);
/** Las que habla con la agencia, hasta que toca «Seguir». */
export const talkAt = (t: Trip, s: TripStop) => t.bad.filter((b) => b.stop === s.id && b.open);
/** Todo lo que le falta con las malas de esta parada (BadPieces::pending). */
const badLeft = (t: Trip, s: TripStop) => badAt(t, s).length + talkAt(t, s).length;
const bagsIn = (list: BadPiece[]) => list.filter((b) => b.bag).length;
export const badOnBoard = (t: Trip) => t.bad.filter((b) => b.state === "carried");
const itemOf = (t: Trip, item: string): TripItem => t.items.find((i) => i.item === item) ?? { item, product: "Producto", size: null, image: null };

/** La primera parada sin terminar que todavía tiene algo que hacer (DriverTrips::currentStop). */
export const currentStop = (t: Trip): TripStop | null =>
    t.status === "done" || t.status === "cancelled" ? null
        : t.stops.find((s) => !s.done && (dropsAt(t, s).length > 0 || pickupsAt(t, s).length > 0 || badLeft(t, s) > 0 || (s.bad_place && badOnBoard(t).length > 0))) ?? null;

/** «Parada 2 de 3»: solo las que tienen algo que hacer. Guardar las malas con él no es una parada. */
export const stopNumber = (t: Trip, s: TripStop) => {
    const real = t.stops.filter((x) => t.lines.some((l) => !l.gone && !(l.left && l.taken === 0) && (l.pickup === x.id || l.drop === x.id))
        || (x.bad_place ? x.address !== null && t.bad.some((b) => ["waiting", "asking", "carried", "delivered"].includes(b.state)) : t.bad.some((b) => b.stop === x.id)));
    return { n: Math.max(1, real.findIndex((x) => x.id === s.id) + 1), of: Math.max(1, real.length) };
};

/** Lo que llevaba contra lo que contaron, solo donde no da igual. */
const diffsAt = (t: Trip, s: TripStop): Diff[] => {
    const lines = dropsAt(t, s);
    return unique(lines.map((l) => l.item)).flatMap((item) => {
        const mine = sum(lines.filter((l) => l.item === item).map((l) => l.taken ?? 0));
        const theirs = s.counted[item];
        return theirs === undefined || theirs === mine ? [] : [{ item: itemOf(t, item), mine, theirs }];
    });
};

/** Qué pantalla toca. Una sola cosa a la vez: primero baja lo de esa parada, espera que lo cuenten, y después recoge. */
export const screenOf = (t: Trip | null): Screen => {
    if (!t || t.status === "cancelled") return { kind: "none" };
    const stop = currentStop(t);
    if (!stop) {
        const handed = t.lines.filter((l) => l.handed && !l.gone);
        return { kind: "done", delivered: sum(handed.map((l) => l.taken ?? 0)), bad: t.bad.filter((b) => b.state === "delivered" && !b.bag).length, bags: bagsIn(t.bad.filter((b) => b.state === "delivered")), diffs: t.stops.filter((s) => s.wait === "signed").flatMap((s) => diffsAt(t, s)) };
    }
    const drops = dropsAt(t, stop);
    const picks = pickupsAt(t, stop);
    if (!stop.arrived) {
        const mine = stop.bad_place ? badOnBoard(t) : badAt(t, stop);
        return { kind: "go", stop, drops: sum(drops.map((l) => l.taken ?? 0)), picks: sum(picks.map((l) => l.planned)), bad: mine.length - bagsIn(mine), bags: bagsIn(mine) };
    }
    if (stop.bad_place) return { kind: "bad_drop", stop, total: badOnBoard(t).length, bags: bagsIn(badOnBoard(t)) };
    if (drops.length > 0 && !stop.acked) {
        const items = unique(drops.map((l) => l.item));
        const pending = items.findIndex((item) => drops.some((l) => l.item === item && !l.handed));
        if (pending >= 0) {
            const item = items[pending];
            return { kind: "hand", stop, item: itemOf(t, item), quantity: sum(drops.filter((l) => l.item === item).map((l) => l.taken ?? 0)), index: pending + 1, total: items.length };
        }
        if (stop.wait === "recount" && !stop.recounted) return { kind: "recount", stop, diffs: diffsAt(t, stop) };
        if (stop.wait !== "signed") return { kind: "wait", stop };
        return { kind: "ok", stop, diffs: diffsAt(t, stop), counted: Object.keys(stop.counted).length > 0 };
    }
    // Las malas, una por una: después de entregar y antes de recoger lo bueno
    const bad = badAt(t, stop).filter((b) => !b.bag);
    if (bad.length > 0) {
        if (!stop.bad_asked) {
            const rows: Row[] = [];
            bad.forEach((b) => {
                const row = rows.find((r) => r.item.product === b.product && r.item.size === b.size);
                if (row) row.quantity += 1;
                else rows.push({ item: { item: `bad:${b.id}`, product: b.product, size: b.size, image: b.image }, quantity: 1 });
            });
            return { kind: "bad_ask", stop, rows, total: bad.length };
        }
        const all = t.bad.filter((b) => b.stop === stop.id && !b.bag && (b.handled || b.state === "waiting"));
        const piece = bad[0];
        return { kind: piece.said === "bad" ? "bad_bag" : piece.said === "good" ? "bad_back" : "bad_check", stop, piece, index: all.findIndex((b) => b.id === piece.id) + 1, total: all.length };
    }
    // Las que no están de acuerdo se hablan con la agencia: contesta en su teléfono
    const talk = talkAt(t, stop);
    const no = talk.find((b) => b.state === "asking" && b.answer === "no");
    if (no) return { kind: "bad_no", stop, piece: no };
    if (talk.length > 0) return { kind: "bad_talk", stop, pieces: talk, waiting: talk.some((b) => b.state === "asking") };
    // Las bolsas con cosas que no están en el inventario
    const bags = badAt(t, stop);
    if (bags.length > 0) return { kind: "bad_extra", stop, piece: bags[0], index: 1, total: bags.length };
    // «expect» 0: el sistema dice que ahí ya no queda ninguna: no se le pregunta
    const items = unique(picks.map((l) => l.item)).filter((item) => (stop.expect[item] ?? 0) > 0);
    const pending = items.findIndex((item) => picks.some((l) => l.item === item && l.taken === null));
    if (pending >= 0) return { kind: "count", stop, item: itemOf(t, items[pending]), expect: stop.expect[items[pending]], index: pending + 1, total: items.length };
    const rows = items.map((item) => ({ item: itemOf(t, item), quantity: sum(picks.filter((l) => l.item === item).map((l) => l.taken ?? 0)) })).filter((r) => r.quantity > 0);
    return { kind: "leave", stop, rows, total: sum(rows.map((r) => r.quantity)) };
};

/** Cómo queda el viaje después de un toque (sin esperar al servidor). «undo» lo resuelve el servidor, o la lista de lo guardado. */
export const applyAction = (t: Trip, a: Action): Trip => {
    const stop = t.stops.find((s) => s.id === a.stop_id);
    if (!stop || stop.done) return t;
    const position = (id: number) => t.stops.findIndex((s) => s.id === id);
    const setStop = (trip: Trip, id: number, patch: Partial<TripStop>): Trip => ({ ...trip, stops: trip.stops.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
    let next: Trip = { ...t, can_undo: true };
    const setPiece = (patch: Partial<BadPiece>) => { next = { ...next, bad: next.bad.map((b) => (b.id === a.piece ? { ...b, ...patch } : b)) }; };
    /** Si era lo último que hacía aquí, la parada queda terminada (DriverTrips::badFinish) */
    const finish = () => { if (badLeft(next, stop) === 0 && pickupsAt(next, stop).length === 0) next = setStop(next, stop.id, { done: true }); };
    switch (a.action) {
        case "arrive":
            next = { ...setStop(next, stop.id, { arrived: true }), status: "active" };
            break;
        case "take": {
            // se reparte primero a la parada más cercana (DriverTrips::take)
            const mine = pickupsAt(t, stop).filter((l) => l.item === a.item).sort((x, y) => position(x.drop) - position(y.drop));
            let left = a.quantity ?? 0;
            const taken = new Map<TripLine, number>();
            mine.forEach((l) => { const n = Math.min(left, l.planned); taken.set(l, n); left -= n; });
            next = { ...next, notice: null, lines: t.lines.map((l) => (taken.has(l) ? { ...l, taken: taken.get(l)! } : l)) };
            break;
        }
        case "leave": {
            const mine = pickupsAt(t, stop);
            next = { ...next, lines: t.lines.map((l) => (mine.includes(l) ? { ...l, taken: l.taken ?? 0, left: true } : l)) };
            next = setStop(next, stop.id, { done: true });
            const goes = new Set(mine.filter((l) => (l.taken ?? 0) > 0).map((l) => l.drop));
            next = { ...next, stops: next.stops.map((s) => (goes.has(s.id) && s.agency ? { ...s, wait: "waiting" as const } : s)) };
            break;
        }
        case "hand":
            next = { ...next, lines: t.lines.map((l) => (l.drop === stop.id && l.item === a.item && l.left ? { ...l, handed: true } : l)) };
            break;
        case "recounted":
            next = setStop(next, stop.id, { recounted: true });
            break;
        case "next":
            next = setStop(next, stop.id, { acked: true, done: pickupsAt(t, stop).length === 0 && badLeft(t, stop) === 0 });
            break;
        case "bad_ask":
            next = setStop(next, stop.id, { bad_asked: true });
            break;
        case "bad_say":
            if (a.said === "missing") {
                const b = t.bad.find((x) => x.id === a.piece);
                // la segunda vez que no se la dan ya no se le pregunta a la agencia; una bolsa se pide en el próximo viaje
                setPiece({ said: "missing", handled: true, state: b?.again ? "owner" : "asking", open: !b?.bag, answer: null, again: false });
                finish();
            } else setPiece({ said: a.said, why: a.why ?? null });
            break;
        case "bad_done": {
            const b = t.bad.find((x) => x.id === a.piece);
            if (b?.bag || b?.said === "bad") setPiece({ handled: true, state: "carried", said: "bad", open: false });
            else if (b?.agency_said === "good") { // los dos dicen que está buena: ya quedó
                setPiece({ handled: true, state: "closed", answer: "yes", open: true, driver_photo: !!a.photo });
                next = { ...next, can_undo: false };
            } else setPiece({ handled: true, state: "asking", answer: null, open: true, driver_photo: !!a.photo });
            finish();
            break;
        }
        case "bad_agree": // «Tienen razón»: a la bolsa
            setPiece({ state: "waiting", said: "bad", handled: false, open: false });
            break;
        case "bad_keep": // lo deciden otros
            setPiece({ state: "owner" });
            next = { ...next, can_undo: false };
            break;
        case "bad_leave":
            next = { ...next, bad: next.bad.map((b) => (b.stop === stop.id && b.open ? { ...b, open: false, state: b.state === "asking" && b.answer === "no" ? "owner" as const : b.state } : b)) };
            finish();
            break;
        case "bad_drop":
            next = { ...setStop(next, stop.id, { done: true }), bad: t.bad.map((b) => (b.state === "carried" ? { ...b, state: "delivered" as const } : b)) };
            break;
        default:
            return t;
    }
    return currentStop(next) ? next : { ...next, status: "done" };
};

export const pieces = (n: number) => `${n} ${n === 1 ? "pieza" : "piezas"}`;
/** «1 pieza mala», «3 piezas malas» */
export const badPieces = (n: number) => (n === 1 ? "1 pieza mala" : `${n} piezas malas`);
/** «3 piezas malas y 1 bolsa»: lo que recoge o deja */
export const badThings = (bad: number, bags: number) => [bad > 0 && badPieces(bad), bags > 0 && (bags === 1 ? "1 bolsa aparte" : `${bags} bolsas aparte`)].filter(Boolean).join(" y ");
export const nameOf = (i: { product: string; size: string | null }) => (i.size ? `${i.product}, talla ${i.size}` : i.product);
