// El tablero de «Órdenes» se pone al día solo (dueño, 30/12/2026; ficha guias/trabajo/FICHA-TABLERO-AL-DIA-SOLO.md). Los avisos en vivo que
// se pierden en un corte no vuelven: hay que pedir el tablero otra vez, sin ruedita, sin perder lo que la persona ya bajó y sin que una
// respuesta que salió antes pise un cambio que llegó mientras viajaba. Aquí, solo las cuentas (se prueban con node):
// tests/boardRefresh.test.js. Cuándo y cómo se pide: hooks/useBoardAutoRefresh.ts.
import { keepPayerPhones } from "../../lib/payerPhone.ts"; // con .ts: así las pruebas de node lo leen sin compilar

/** Una tarjeta del tablero (sin más tipo que lo que se usa aquí, como en el resto del tablero). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Card = any;

// Estructura de cada columna
export interface ColumnState {
    id: string; // "Nuevo", "Asignado a vendedor", etc.
    items: Card[];
    /** .222 (diseno-1): updated_at|id de la última tarjeta que mandó el servidor; al bajar, la columna sigue desde ahí */
    cursor: string | null;
    hasMore: boolean;
    isLoading: boolean;
    total: number;
    /** diseno-3: por qué no cargó (en español, de common/loadError.ts), o null si cargó bien. Nunca se confunde con «vacía». */
    error: string | null;
    /** El error fue al pedir más (al bajar): la columna conserva lo que ya tenía y «Reintentar» pide más otra vez. */
    errorMore: boolean;
    /** La persona bajó en esta columna: al ponerse al día sola, conserva las que ya tenía */
    extended?: boolean;
}

export type Columns = Record<string, ColumnState>;
/** Lo que manda GET /kanban-data por columna, y (con extended) lo de GET /orders de una columna donde se bajó. */
export type BoardAnswer = Record<string, { items: Card[]; total: number; next_cursor?: string | null; has_more?: boolean }>;

/** Lo que cambió en el tablero mientras viajaba la respuesta: se repite encima de ella, en el mismo orden. */
export type BoardChange =
    | { kind: "order"; order: Card }
    | { kind: "remove"; orderId: number }
    | { kind: "history"; orderId: number; history: unknown };

/** Un pedido cambió (un aviso en vivo o algo que hizo la persona): su tarjeta se actualiza o pasa a su columna nueva. */
export const applyOrder = (columns: Columns, order: Card): Columns => {
    const newCols = { ...columns };
    const newStatus = order.status?.description; // Estatus actualizado
    let moved = false;
    let updated = false;
    // negocio-3: lo que llega en vivo no trae el historial del cliente: la tarjeta conserva el que tenía al cambiar de columna
    let previous = null as Card | null;

    // 1. Buscar order en todas las columnas
    Object.keys(newCols).forEach(colKey => {
        const col = newCols[colKey];
        const idx = col.items.findIndex(o => o.id === order.id);

        if (idx !== -1) {
            // Encontramos la orden en la columna 'colKey'
            previous = previous ?? col.items[idx];

            // Caso A: El status cambió y ya no pertenece a esta columna
            if (newStatus && newStatus !== colKey) {
                // Remover de esta columna
                const newItems = col.items.filter(o => o.id !== order.id);
                newCols[colKey] = { ...col, items: newItems, total: Math.max(0, col.total - 1) };
                moved = true; // Marcamos para insertar en la nueva
            }
            // Caso B: El status sigue igual (o es update parcial sin cambio de columna)
            else {
                const newItems = [...col.items];
                newItems[idx] = { ...newItems[idx], ...keepPayerPhones(newItems[idx], order) };
                newCols[colKey] = { ...col, items: newItems };
                updated = true;
            }
        }
    });

    // 2. Si se movió (se quitó de la vieja), hay que intentar ponerla en la nueva
    // O SI ES NUEVA EN EL BOARD (no estaba en ningún lado antes, ej: asignación inicial)
    if ((moved || !updated) && newStatus) {
        // Si la columna destino existe en memoria, la agregamos
        if (newCols[newStatus]) {
            // Insertar al principio para feedback inmediato
            const card = order.client_history === undefined && previous?.client_history !== undefined
                ? { ...order, client_history: previous.client_history } : order;
            const targetItems = [card, ...newCols[newStatus].items];
            // Validar unicidad por si acaso (aunque acabamos de limpiar)
            const uniqueItems = Array.from(new Map(targetItems.map(item => [item.id, item])).values());

            // Ordenar por updated_at descendente para mantener consistencia
            uniqueItems.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

            // .222: si vino de otra columna, el número de arriba también sube (el de la vieja ya bajó)
            const isNewHere = uniqueItems.length > newCols[newStatus].items.length;
            newCols[newStatus] = {
                ...newCols[newStatus],
                items: uniqueItems,
                total: moved && isNewHere ? newCols[newStatus].total + 1 : newCols[newStatus].total
            };
        }
        // Si no existe la columna destino en memoria (ej. no scrolleada aun), no hacemos nada,
        // cuando el usuario vaya allá, se cargará.
    }

    return newCols;
};

/** .222 (pedidos-6): el pedido ya no es de quien lo mira: sale del tablero. */
export const removeOrder = (columns: Columns, orderId: number): Columns => {
    const newCols = { ...columns };
    Object.keys(newCols).forEach(colKey => {
        const col = newCols[colKey];
        if (col.items.some(o => o.id === orderId)) {
            newCols[colKey] = { ...col, items: col.items.filter(o => o.id !== orderId), total: Math.max(0, col.total - 1) };
        }
    });
    return newCols;
};

/** negocio-3: el historial del cliente que se pidió aparte para una tarjeta. */
export const applyHistory = (columns: Columns, orderId: number, history: unknown): Columns => {
    const newCols = { ...columns };
    Object.keys(newCols).forEach(colKey => {
        const col = newCols[colKey];
        if (col.items.some(o => o.id === orderId)) {
            newCols[colKey] = { ...col, items: col.items.map(o => o.id === orderId ? { ...o, client_history: history } : o) };
        }
    });
    return newCols;
};

const time = (card: Card) => new Date(card?.updated_at).getTime();
const findCard = (columns: Columns, id: number): Card | undefined => {
    for (const key of Object.keys(columns)) {
        const card = columns[key].items.find((o) => o.id === id);
        if (card) return card;
    }
    return undefined;
};

/** Repite un cambio encima de la respuesta, salvo que la respuesta ya traiga algo más nuevo de ese pedido. */
const replay = (columns: Columns, change: BoardChange): Columns => {
    if (change.kind === "remove") return removeOrder(columns, change.orderId);
    const id = change.kind === "history" ? change.orderId : change.order.id;
    const card = findCard(columns, id);
    if (change.kind === "history") return card && card.client_history === undefined ? applyHistory(columns, id, change.history) : columns;

    const { order } = change;
    if (card && time(card) > time(order)) return columns; // sin fecha (un aviso parcial) la comparación da falso y se repite
    // El aviso de WhatsApp solo trae el contador, sumado a lo que se veía: nunca baja el que contó el servidor (un 0 sí: ya se leyó)
    if (card && !order.status && order.whatsapp_unread_count > 0 && card.whatsapp_unread_count > order.whatsapp_unread_count) {
        return applyOrder(columns, { ...order, whatsapp_unread_count: card.whatsapp_unread_count });
    }
    return applyOrder(columns, order);
};

/**
 * Las columnas nuevas: manda la respuesta (también para sacar lo que ya no viene) y encima se repite lo que cambió mientras viajaba.
 * Las columnas de más abajo se piden una por una, después: si un pedido se movió entre medias, sale en dos y se deja en la más nueva.
 */
export const refreshedColumns = (current: Columns, answer: BoardAnswer, changes: BoardChange[]): Columns => {
    let columns: Columns = {};
    for (const status of new Set([...Object.keys(current), ...Object.keys(answer)])) {
        const got = answer[status];
        columns[status] = {
            id: status, items: got?.items ?? [], cursor: got?.next_cursor ?? null, total: got?.total ?? 0,
            hasMore: got ? got.has_more ?? got.total > got.items.length : false,
            isLoading: false, error: null, errorMore: false, extended: current[status]?.extended ?? false,
        };
    }

    // Solo entre tarjetas que están en la columna de su propio estado («Programado para otro dia» puede traer otras: regla 14)
    const newest = new Map<number, { key: string; at: number }>();
    for (const key of Object.keys(columns)) {
        for (const card of columns[key].items) {
            if (card.status?.description !== key) continue;
            const seen = newest.get(card.id);
            if (!seen || time(card) > seen.at) newest.set(card.id, { key, at: time(card) });
        }
    }
    for (const key of Object.keys(columns)) {
        const items = columns[key].items.filter((c) => c.status?.description !== key || newest.get(c.id)?.key === key);
        const gone = columns[key].items.length - items.length;
        if (gone) columns[key] = { ...columns[key], items, total: Math.max(0, columns[key].total - gone) };
    }

    for (const change of changes) columns = replay(columns, change);
    return columns;
};

/** Las que trae el tablero por columna, y hasta cuántas conserva una columna donde se bajó. */
const FIRST = 15;
const MOST = 100;

/** Las columnas donde la persona bajó, con cuántas tarjetas pedir para no quitarle ninguna. */
export const extendedColumns = (columns: Columns): { status: string; perPage: number }[] =>
    Object.values(columns)
        .filter((c) => c.extended && c.items.length > FIRST)
        .map((c) => ({ status: c.id, perPage: Math.min(MOST, c.items.length) }));

/** /kanban-data arma esta columna con pedidos de cualquier estado (regla 14); /orders, solo con los de ese estado. */
const MIXED = "Programado para otro dia";

/** Lo de una columna donde se bajó (GET /orders) reemplaza sus primeras 15, salvo en la que mezcla estados: ahí se suman. */
export const longerColumn = (status: string, first: BoardAnswer[string] | undefined, page: BoardAnswer[string]): BoardAnswer[string] => {
    if (status !== MIXED || !first) return page;
    const seen = new Set(first.items.map((c) => c.id));
    const items = [...first.items, ...page.items.filter((c) => !seen.has(c.id))].sort((a, b) => time(b) - time(a));
    return { ...page, items, total: first.total };
};

type Filters = { city_id: string; agency_id: string; seller_id: string; date_from: string; date_to: string; scope: string };

/** Los filtros y la búsqueda de ese momento, como los piden /kanban-data y /orders. */
export const boardQuery = (filters: Filters, searchTerm: string): string => {
    const params = new URLSearchParams();
    if (filters.city_id) params.append("city_id", filters.city_id);
    if (filters.agency_id) params.append("agency_id", filters.agency_id);
    if (filters.seller_id) params.append("seller_id", filters.seller_id);
    if (filters.scope) params.append("scope", filters.scope);
    if (filters.date_from) params.append("date_from", filters.date_from);
    if (filters.date_to) params.append("date_to", filters.date_to);
    if (searchTerm) params.append("search", searchTerm);
    return params.toString();
};

/** El respaldo, con la pestaña a la vista. Una sola cifra para subirla si pesa. */
export const EVERY = 2 * 60_000;
/** Al volver a la pestaña no se pide si lo que se ve es más nuevo que esto. */
export const RECENT = 30_000;

export interface RefreshClock {
    now: number;
    visible: boolean;
    searching: boolean;
    /** Cuándo cargó bien el tablero por última vez */
    lastGood: number;
    /** El respaldo de esta vuelta: EVERY con unos segundos al azar */
    every: number;
    /** Volvió la conexión en vivo: a partir de cuándo pedir (o null) */
    reconnectAt: number | null;
    /** Volvió a la pestaña con algo viejo a la vista */
    returned: boolean;
    /** Falló o no se pudo aplicar: antes de esto no se intenta otra vez */
    notBefore: number;
}

/** ¿Toca ponerse al día? Con la pestaña oculta, nunca: lo pendiente espera a que vuelva. */
export const refreshDue = (c: RefreshClock): boolean => {
    if (!c.visible || c.now < c.notBefore) return false;
    if (c.reconnectAt !== null && c.now >= c.reconnectAt) return true;
    if (c.returned) return true;
    return !c.searching && c.now - c.lastGood >= c.every;
};

/** Tras fallos seguidos: 10, 20, 40… segundos, hasta 2 minutos. */
export const retryDelay = (fails: number): number => Math.min(EVERY, 10_000 * 2 ** Math.max(0, fails - 1));
