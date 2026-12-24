// src/common/courierPayments.ts
// «Pagado a MRW y Zoom» (dueño, 22/12/2026; FICHA-COSTOS-ENCOMIENDAS, paso 3): lo que manda GET /finance/courier-payments y cómo
// se lee. Las guías, las sumas y qué se puede pagar las decide el servidor; aquí solo los textos y las cuentas de la caja que sirven.

export type CourierCompany = "MRW" | "Zoom";
type OutCurrency = "VES" | "USD" | "USDT";

export type PayGuide = {
    order_id: number; order: string; guide_number: string | null; usd: number; ves: number | null; source_label: string;
    /** «no»: el pedido no se entregó. Lo que cobraron de verdad igual resta en la ganancia (dueño, 23/12/2026). */
    counts: "yes" | "later" | "no";
    /** El otro pedido que tiene ese mismo número de guía. */
    same_guide_as: string | null;
    /** Si esta madrugada sale sola de la cuenta elegida; y si no, por qué (null = no hay cuenta elegida). */
    alone: boolean; why: string | null;
    /** Aunque todavía no haya cuenta: podría ser el mismo cobro que otra (doubt), o se anuló su pago (skip). */
    doubt: string | null; skip: string | null;
};
/** Una guía que el dueño dijo que pagó aparte: no está por registrar. */
export type ApartGuide = Pick<PayGuide, "order_id" | "order" | "guide_number" | "usd" | "ves" | "doubt"> & { company: CourierCompany; day: string };
/** De qué cuenta sale solo lo de una empresa. problem: por qué esa cuenta ya no sirve. */
export type AutoAccount = { id: number; name: string | null; currency: string | null; problem: string | null };
/** auto = null: falta su migración y todo se registra a mano. adjusted: el último «Ajuste de saldo» desde que se registran estos pagos. */
export type AutoPay = { accounts: Record<CourierCompany, AutoAccount | null>; info: { id: number; opening: string; adjusted: string | null }[] };
/** Las guías listas de una empresa y un día: se pagan juntas. ves = null si a alguna le falta la tasa. */
export type PayGroup = {
    company: CourierCompany; day: string; usd: number; ves: number | null; ves_approx: string[]; not_delivered_usd: number; guides: PayGuide[];
};
export type HeldGuide = {
    order_id: number; order: string; company: string | null; day: string; reading: boolean; text: string; profit_usd?: number | null;
    guide_number?: string | null; apart?: boolean; skip?: string | null;
    /** Es de otra empresa (como Tealca): no se paga aquí. */
    not_ours?: boolean;
};
/** Un pago ya hecho cuyas guías cambiaron. Con review, primero hay que revisar esos pedidos y no se sabe la suma de hoy. */
export type ChangedPayment = {
    id: number; company: CourierCompany; day: string; account: string | null; currency: OutCurrency; amount: number; amount_usd: number;
    now_amount: number | null; now_usd: number | null; review: { order_id: number; order: string; text: string; paid_usd: number }[];
    /** Lo hizo el sistema y esta madrugada se ajusta solo. */
    alone: boolean;
    /** Por qué no se puede ajustar ni a mano. */
    note?: string | null;
};
export type CourierPayments = {
    ready: true; start: string; today: string; groups: PayGroup[]; held: HeldGuide[]; changed: ChangedPayment[];
    last_accounts: Record<CourierCompany, number | null>; auto: AutoPay | null; apart: ApartGuide[];
};
export type CourierPaymentsResponse = CourierPayments | { ready: false };

/** El tipo de movimiento de estos pagos, en «Movimientos» de Finanzas › «Caja». */
export const COURIER_PAYMENT = "courier_payment";

const num2 = (v: number) => new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
const usd = (v: number) => `$${num2(v)}`;
const inMoney = (v: number, currency: OutCurrency) => (currency === "VES" ? `Bs ${num2(v)}` : currency === "USDT" ? `${num2(v)} USDT` : usd(v));
const dm = (ymd: string) => `${Number(ymd.slice(8, 10))}/${Number(ymd.slice(5, 7))}`;
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`);

export const guidesText = (n: number) => `${n} ${n === 1 ? "guía" : "guías"}`;
/** «hoy» o «22/12». */
export const dayText = (day: string, today: string) => (day === today ? "hoy" : dm(day));
/**
 * El período de «Ver los pagos»: desde que se empezaron a registrar (o el mes pasado, si fue hace poco) hasta hoy. El pago lleva la fecha de
 * sus guías, que puede ser de otro mes: con solo el mes actual parecería que no se guardó.
 */
export const paymentsPeriod = (start: string, today: string): [string, string] => {
    const [y, m] = today.split("-").map(Number);
    const lastMonth = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
    return [start < lastMonth ? start : lastMonth, today];
};
export const sameGroup = (a: { company: string; day: string }, b: { company: string; day: string }) => a.company === b.company && a.day === b.day;

/** Las cuentas de la caja de las que puede salir: en Bs, dólares o USDT; en Bs, solo si se sabe cuántos bolívares son. */
export const payAccounts = <T extends { currency: string }>(accounts: T[], ves: number | null) =>
    accounts.filter((a) => a.currency === "USD" || a.currency === "USDT" || (a.currency === "VES" && ves !== null));

/** Lo que sale de esa cuenta: los bolívares si es en Bs; si no, los dólares. Es lo que se le confirma al servidor. */
export const amountFrom = (group: Pick<PayGroup, "usd" | "ves">, currency: string) => (currency === "VES" ? group.ves : group.usd);

/** «Salen Bs 3.600,00 (= $18,00)». Con «≈» si alguna guía está en dólares y la cuenta es en Bs. Sin cuenta elegida, solo cuánto suman. */
export const outText = (group: Pick<PayGroup, "usd" | "ves" | "ves_approx">, currency: string | null): { main: string; aside: string } => {
    if (currency === "VES" && group.ves !== null) {
        return { main: `Salen ${group.ves_approx.length > 0 ? "≈ " : ""}${inMoney(group.ves, "VES")}`, aside: `(= ${usd(group.usd)})` };
    }
    return { main: currency === null || currency === "VES" ? `Suman ${usd(group.usd)}` : `Salen ${inMoney(group.usd, currency as OutCurrency)}`, aside: "" };
};

/** Los avisos de «Registrar pago», solo los que aplican. */
export const payNotes = (group: PayGroup, currency: string | null): string[] => {
    const notes: string[] = [];
    if (group.not_delivered_usd > 0) {
        notes.push(`${usd(group.not_delivered_usd)} son de pedidos que no se entregaron: ya restan en la ganancia, igual que su carrera.`);
    }
    // Si las dos guías repetidas están en este pago, se dice una sola vez
    const said = new Set<string>();
    for (const g of group.guides) {
        if (!g.same_guide_as || said.has(`${g.same_guide_as}|${g.order}`)) continue;
        said.add(`${g.order}|${g.same_guide_as}`);
        notes.push(`${g.order} tiene la misma guía que ${g.same_guide_as}. Revisa que no sea el mismo cobro.`);
    }
    if (currency === "VES" && group.ves_approx.length > 0) {
        const one = group.ves_approx.length === 1;
        notes.push(`${list(group.ves_approx)} ${one ? "está" : "están"} en dólares: sus bolívares son aproximados, a la Binance de ese día. `
            + `Si salieron otros, corrige ${one ? "ese pedido" : "esos pedidos"} en bolívares.`);
    }
    return notes;
};

/** «#101 · guía 0012345 · $6,50», y «no se entregó» si aplica. */
export const guideText = (g: PayGuide) =>
    [g.order, g.guide_number ? `guía ${g.guide_number}` : "guía sin número", usd(g.usd), g.counts === "no" ? "no se entregó" : null].filter(Boolean).join(" · ");

/** Los avisos de un pago que ya no coincide: uno por pedido por revisar (order_id: el que se abre), o el de la suma. */
export const changedLines = (c: ChangedPayment): { text: string; order_id: number | null; order: string | null }[] => {
    const who = `${c.company} · ${dm(c.day)}`;
    if (c.review.length > 0) {
        return c.review.map((r) => ({ text: `${who}: revisa ${r.order}. ${r.text} Pagaste ${usd(r.paid_usd)}.`, order_id: r.order_id, order: r.order }));
    }
    const sum = c.now_usd === c.amount_usd && c.now_amount !== null // cambiaron unos bolívares que no llegan a un centavo de dólar
        ? `salieron ${inMoney(c.amount, c.currency)} y sus guías suman ${inMoney(c.now_amount, c.currency)}`
        : `salieron ${usd(c.amount_usd)} y sus guías suman ${usd(c.now_usd ?? 0)}`;
    return [{ text: `${who}: ${sum}.${c.alone ? " Se ajusta sola esta madrugada." : c.note ? ` ${c.note}` : ""}`, order_id: null, order: null }];
};

// Versión D (dueño, 23/12/2026): cada madrugada el pago se registra solo, de la cuenta que eligió una vez para cada empresa.

export const COMPANIES: CourierCompany[] = ["MRW", "Zoom"];

/** «Sale solo de Banesco cada madrugada.», «Lo registras tú.» o lo que le pasa a la cuenta (alert). */
export const autoText = (a: AutoAccount | null): { text: string; alert: boolean } =>
    a === null ? { text: "lo registras tú", alert: false }
        : a.problem ? { text: a.problem, alert: true }
            : { text: `sale solo de ${a.name}, cada madrugada`, alert: false };

/** Cómo va una fila por registrar: sale sola, le falta algo a alguna guía, o hay que registrarla (y si es de otro día, se avisa). */
export const groupState = (g: PayGroup, today: string): { text: string; alert: boolean } => {
    const stay = g.guides.filter((x) => !!x.why).length;
    if (stay > 0) return {
        text: (stay === g.guides.length ? "" : `${stay} de ${g.guides.length} `) + (stay === 1 ? "no sale sola: revísala" : "no salen solas: revísalas"), alert: true,
    };
    if (g.guides.every((x) => x.alone)) return { text: `${g.guides.length === 1 ? "sale sola" : "salen solas"} ${g.day < today ? "esta madrugada" : "cuando termine el día"}`, alert: false };
    return g.day < today ? { text: "sin registrar", alert: true } : { text: "", alert: false };
};

export type PendingGuide = Pick<PayGuide, "order_id" | "order" | "guide_number" | "doubt" | "skip"> & {
    day: string; usd: number | null; ves: number | null; apart: boolean;
    /** Por qué todavía no se puede pagar: se está leyendo o está por revisar. */
    held: "reading" | "review" | null;
};
/** Lo que se ve al elegir la cuenta de una empresa: sus guías por registrar, las que pagó aparte y las que están por revisar, de la más vieja a la más nueva. */
export const pendingGuides = (d: Pick<CourierPayments, "groups" | "apart" | "held">, company: CourierCompany): PendingGuide[] => [
    ...d.groups.filter((g) => g.company === company).flatMap((g) => g.guides.map((x) => ({ ...x, day: g.day, apart: false, held: null }))),
    ...d.apart.filter((g) => g.company === company).map((x) => ({ ...x, skip: null, apart: true, held: null })),
    ...d.held.filter((h) => !h.not_ours && (h.company === company || h.company === null)).map((h) => ({
        order_id: h.order_id, order: h.order, guide_number: h.guide_number ?? null, day: h.day, usd: null, ves: null, doubt: null, skip: h.skip ?? null, apart: !!h.apart, held: h.reading ? "reading" as const : "review" as const,
    })),
].sort((a, b) => a.day.localeCompare(b.day) || a.order_id - b.order_id);

/** on: marcada. apart: ya la pagó aparte y sale de la lista. off: su pago se anuló y se queda como está. */
export type PendingChoice = "on" | "apart" | "off";
/** Cómo empieza cada una: la de un pago anulado solo sale otra vez si la marca. */
export const startsAs = (g: PendingGuide): PendingChoice => (g.apart ? "apart" : g.skip ? "off" : "on");

/** Por qué una guía marcada no saldría sola de esa cuenta. Quién decide es el servidor: esto es solo para que el dueño lo vea al elegir. */
export const staysBecause = (g: PendingGuide, account: { currency: string; opening: string }): string | null => {
    if (g.day <= account.opening) return "Ya está en el saldo inicial de esa cuenta.";
    if (g.held) return g.held === "reading" ? "Se está leyendo la guía." : "Está por revisar.";
    if (g.doubt) return g.doubt;
    return account.currency === "VES" && g.ves === null ? "Falta la tasa Binance de ese día." : null;
};

/** Lo que se dice debajo de cada guía al elegir la cuenta (null = sale, sin más). */
export const pendingNote = (g: PendingGuide, choice: PendingChoice, account: { currency: string; opening: string }): string | null => {
    if (choice === "on") { const stays = staysBecause(g, account); return stays ? `No sale sola todavía. ${stays}` : null; }
    return choice === "off" ? "Se anuló su pago. Márcala solo si debe salir otra vez." : "La pagaste aparte: no sale.";
};

/** Lo que se guarda: las que ya pagó aparte y las anuladas que quiere que salgan otra vez. */
export const choiceOf = (guides: PendingGuide[], choice: (g: PendingGuide) => PendingChoice) => ({
    order_ids: guides.map((g) => g.order_id),
    apart_ids: guides.filter((g) => choice(g) === "apart").map((g) => g.order_id),
    again_ids: guides.filter((g) => choice(g) === "on" && !!g.skip).map((g) => g.order_id),
});

/** «Van a salir Bs 3.600,00 por 3 guías.» */
export const autoSum = (guides: Pick<PendingGuide, "usd" | "ves">[], currency: string): string => {
    if (guides.length === 0) return "Por ahora no sale nada: empieza con las próximas guías.";
    const total = guides.reduce((sum, g) => sum + Math.round(((currency === "VES" ? g.ves : g.usd) ?? 0) * 100), 0) / 100;
    return `Van a salir ${inMoney(total, currency as OutCurrency)} por ${guidesText(guides.length)}.`;
};

export const adjustedText = (name: string, day: string) =>
    `Le hiciste un ajuste de saldo a ${name} el ${dm(day)}. Si ya contaba alguna de estas guías, desmárcala.`;
export const apartText = (n: number) => (n === 1 ? "1 guía la pagaste aparte: no sale de la caja." : `${n} guías las pagaste aparte: no salen de la caja.`);

/** Lo que va a pasar con «Actualizar la caja». ok = false: no se puede todavía. */
export const refreshText = (c: ChangedPayment): { text: string; ok: boolean } => {
    if (c.note) return { text: c.note, ok: false };
    if (c.now_amount === null) return { text: "Falta la tasa Binance de ese día.", ok: false };
    const from = c.account ?? "esa cuenta";
    const before = inMoney(c.amount, c.currency);
    if (c.now_amount === 0) return { text: `Esas guías quedaron en $0: se anula el pago y ${before} vuelven a ${from}.`, ok: true };
    return { text: `Saldrán ${inMoney(c.now_amount, c.currency)} de ${from} en vez de ${before}.`, ok: true };
};

/** Las detenidas: las que hay que revisar y las que se están leyendo (esas no hay que tocarlas). */
export const splitHeld = (held: HeldGuide[]) => ({ review: held.filter((h) => !h.reading), reading: held.filter((h) => h.reading).length });
export const heldText = (n: number) => (n === 1 ? "1 guía por revisar: no está en la suma." : `${n} guías por revisar: no están en la suma.`);
export const readingText = (n: number) => (n === 1 ? "1 guía se está leyendo." : `${n} guías se están leyendo.`);
export const heldTitle = (h: HeldGuide) => `${h.order} · ${h.company ?? "sin empresa"} · ${dm(h.day)}`;

/**
 * El aviso de «Registrar gasto»: lo que ya se anota en otra parte contaría dos veces. Primero, lo de traer una compra (aunque la
 * trajera MRW o Zoom); si no, el envío de un pedido. No frena nada. La misma condición está en ExpenseTool, del asistente.
 */
export const expenseHint = (concept: string): string | undefined => {
    const courier = /\b(mrw|zoom)\b/i.test(concept);
    if (/flete|aduana|agente|nacionaliz/i.test(concept) || (courier && /compra|mercanc|proveedor/i.test(concept))) {
        return "¿Es de una compra? Va en «Costos de traerla» de esa compra (al registrarla o recibirla, o en Finanzas › «Proveedores» › «Corregir costo»). Si lo anotas aquí, cuenta dos veces.";
    }
    return courier
        ? "¿Es el envío de un pedido? Ya está en cada pedido: regístralo en Finanzas › «Caja» › «Pagado a MRW y Zoom». Si lo anotas aquí, cuenta dos veces. Si trajo una compra, va en «Costos de traerla» de esa compra."
        : undefined;
};
