import { create } from "zustand";
import { sendOrderStatus } from "../../common/orderStatus";
import { toast } from "react-toastify";
import { keepPayerPhones } from "../../lib/payerPhone";
import { applyHistory, applyOrder, refreshedColumns, removeOrder, type BoardAnswer, type BoardChange, type ColumnState } from "./boardRefresh";
import { withPrepaidBox } from "../../components/orders/payment_method/prepaidToCash";
import type { ClientHistory } from "../../components/orders/clientHistory";

// El tablero se pone al día solo (30/12/2026): lo que pasa en las columnas mientras viaja una respuesta se anota para repetirlo encima
// (boardRefresh.ts). La marca cambia con cada carga que pide la persona: una respuesta automática de antes ya no se aplica
let watching: BoardChange[] | null = null;
let mark = 0;
const note = (change: BoardChange) => { watching?.push(change); };
export const boardMark = () => mark;
/** Empieza a anotar los cambios (solo hay una carga automática a la vez). */
export const watchBoard = () => {
    const changes: BoardChange[] = [];
    watching = changes;
    return { changes, stop: () => { if (watching === changes) watching = null; } };
};

interface OrdersState {
    // Mapa de columnas: key = status description
    columns: Record<string, ColumnState>;

    // Estado global
    selectedOrder: any | null;
    selectedAgentId: number | null;
    searchTerm: string;
    filters: {
        city_id: string;
        agency_id: string;
        seller_id: string;
        date_from: string;
        date_to: string;
        /** 'group': la Líder ve las órdenes de su grupo (el servidor lo valida). */
        scope: '' | 'group';
    };
    refreshSignal: number;
    /** diseno-3: no se pudo cargar el tablero entero (/kanban-data); lo que se ve puede no estar al día. */
    boardError: string | null;
    activeModal: {
        type: "assign_agent" | "assign_deliverer" | "postpone" | "assign_agency" | "novelty" | "resolve_novelty" | "mark_delivered" | "order_details" | null;
        data?: any;
    };
    initialTabId: string;
    incomingWhatsappMessage: any | null;



    // Actions
    setFilters: (filters: Partial<OrdersState['filters']>) => void;
    setColumnsOrder: (status: string, orders: any[], isAppend?: boolean, hasMore?: boolean, total?: number, nextCursor?: string | null, requestedAfter?: string | null) => void;
    setColumnLoading: (status: string, loading: boolean) => void;
    /** diseno-3: la columna no cargó (o no cargó más, con more): se dice el motivo, sin borrar sus tarjetas. */
    setColumnError: (status: string, message: string, more?: boolean) => void;
    /**
     * diseno-3: el tablero entero no cargó: cada columna lo dice, sin borrar sus tarjetas (null lo limpia). Con clear, las
     * tarjetas se sacan: eran de otros filtros o de otra búsqueda y dejarlas haría creer que el cambio se aplicó.
     */
    setBoardError: (message: string | null, clear?: boolean) => void;
    /** El tablero no pudo ponerse al día solo: se dice arriba, sin marcar las columnas (cargaron bien, pero pueden estar viejas). */
    setBoardNotice: (message: string) => void;
    /** El tablero se pone al día solo: une la respuesta con lo que cambió mientras viajaba (boardRefresh.ts). No toca el pedido abierto. */
    refreshColumns: (answer: BoardAnswer, changes: BoardChange[]) => void;
    /** La persona actualizó esta columna con su botón (trae más que el tablero): al ponerse al día sola no se le encoge. */
    keepColumn: (status: string) => void;

    updateOrderInColumns: (order: any) => void; // Para realtime updates o ediciones
    /** negocio-3: el historial del cliente de una tarjeta que llegó en vivo sin él (lo pide clientHistory.ts) */
    setClientHistory: (orderId: number, history: ClientHistory | null) => void;
    /** .222 (pedidos-6): el pedido ya no es de quien lo mira (se repartió a otra): sale del tablero */
    removeOrderFromColumns: (orderId: number) => void;
    moveOrder: (orderId: number, fromStatus: string, toStatus: string, orderData: any) => void; // Optimistic UI

    setSelectedOrder: (order: any | null, initialTab?: string) => void;
    setInitialTabId: (id: string) => void;
    setIncomingWhatsappMessage: (msg: any) => void;

    setSelectedAgentId: (id: number | null) => void;
    setSearchTerm: (term: string) => void;
    setRefreshSignal: (signal: number) => void;
    setActiveModal: (type: OrdersState['activeModal']['type'], data?: any) => void;
    setBulkColumns: (data: Record<string, { items: any[], total: number, next_cursor?: string | null }>) => void;
    changeStatus: (orderId: number, status: string, extraData?: any) => Promise<boolean>;
    registerNovelty: (orderId: number, type: string, description: string) => Promise<boolean>;
}

export const useOrdersStore = create<OrdersState>((set, get) => ({
    columns: {},
    selectedOrder: null,
    selectedAgentId: null,
    searchTerm: "",
    filters: {
        city_id: '',
        agency_id: '',
        seller_id: '',
        date_from: '',
        date_to: '',
        scope: ''
    },
    refreshSignal: 0,
    boardError: null,
    activeModal: { type: null },
    initialTabId: 'detail',
    incomingWhatsappMessage: null,



    setFilters: (newFilters) => set((state) => ({ filters: { ...state.filters, ...newFilters } })),

    setColumnsOrder: (status, orders, isAppend = false, hasMore = true, total = 0, nextCursor, requestedAfter) => {
        mark++;
        set((state) => {
            const currentCol = state.columns[status] || { id: status, items: [], cursor: null, hasMore: true, isLoading: false, total: 0, error: null, errorMore: false };

            // .222: si mientras se pedían más la columna se volvió a cargar (otro cursor), esa respuesta ya no sigue a
            // la última tarjeta: pegarla dejaría un hueco. Se descarta y el próximo scroll pide desde el cursor de ahora
            if (isAppend && requestedAfter !== undefined && currentCol.cursor !== requestedAfter) {
                return { columns: state.columns };
            }

            // Deduplicación simple
            const existingIds = new Set(isAppend ? currentCol.items.map(o => o.id) : []);
            const newItems = isAppend
                ? orders.filter(o => !existingIds.has(o.id))
                : orders;

            const nextItems = isAppend ? [...currentCol.items, ...newItems] : orders; // Si no es append, reemplaza todo

            return {
                columns: {
                    ...state.columns,
                    [status]: {
                        ...currentCol,
                        items: nextItems,
                        // Al agregar, sigue desde el cursor nuevo (o el de antes, si no vino); al reemplazar, desde el que vino
                        cursor: isAppend ? (nextCursor ?? currentCol.cursor) : (nextCursor ?? null),
                        hasMore: hasMore,
                        isLoading: false,
                        total: total || (isAppend ? currentCol.total : orders.length),
                        error: null,
                        errorMore: false,
                        extended: isAppend || currentCol.extended
                    }
                }
            };
        });
    },

    keepColumn: (status) =>
        set((state) => state.columns[status] ? { columns: { ...state.columns, [status]: { ...state.columns[status], extended: true } } } : {}),

    setColumnLoading: (status, loading) =>
        set((state) => {
            const currentCol = state.columns[status] || { id: status, items: [], cursor: null, hasMore: true, isLoading: false, total: 0, error: null, errorMore: false };
            return {
                columns: {
                    ...state.columns,
                    [status]: { ...currentCol, isLoading: loading }
                }
            };
        }),

    setColumnError: (status, message, more = false) =>
        set((state) => {
            const currentCol = state.columns[status] || { id: status, items: [], cursor: null, hasMore: true, isLoading: false, total: 0, error: null, errorMore: false };
            return {
                columns: {
                    ...state.columns,
                    [status]: { ...currentCol, isLoading: false, error: message, errorMore: more }
                }
            };
        }),

    setBoardError: (message, clear = false) => {
        mark++;
        set((state) => {
            if (message === null) return { boardError: null };
            const newColumns: Record<string, ColumnState> = {};
            Object.keys(state.columns).forEach((status) => {
                newColumns[status] = clear
                    ? { ...state.columns[status], items: [], total: 0, hasMore: false, cursor: null, error: message, errorMore: false }
                    : { ...state.columns[status], error: message, errorMore: false };
            });
            return { boardError: message, columns: newColumns };
        });
    },

    setBoardNotice: (message) => set({ boardError: message }),

    refreshColumns: (answer, changes) => set((state) => ({ columns: refreshedColumns(state.columns, answer, changes), boardError: null })),

    updateOrderInColumns: (order) =>
        set((state) => {
            note({ kind: "order", order });
            const newCols = applyOrder(state.columns, order);

            // Tambien actualizar selectedOrder si es el mismo
            const newSelected = state.selectedOrder?.id === order.id
                ? { ...state.selectedOrder, ...withPrepaidBox(state.selectedOrder, keepPayerPhones(state.selectedOrder, order)) } // «Ya pagó» al día; 2A: el aviso no trae el teléfono del pago
                : state.selectedOrder;

            return { columns: newCols, selectedOrder: newSelected };
        }),

    setClientHistory: (orderId, history) =>
        set((state) => {
            note({ kind: "history", orderId, history });
            const newCols = applyHistory(state.columns, orderId, history);
            const selectedOrder = state.selectedOrder?.id === orderId ? { ...state.selectedOrder, client_history: history } : state.selectedOrder;
            return { columns: newCols, selectedOrder };
        }),

    removeOrderFromColumns: (orderId) =>
        set((state) => {
            note({ kind: "remove", orderId });
            return { columns: removeOrder(state.columns, orderId) };
        }),

    moveOrder: (orderId, fromStatus, toStatus, orderData) =>
        set((state) => {
            const newCols = { ...state.columns };

            // 1. Remove from source
            if (newCols[fromStatus]) {
                newCols[fromStatus] = {
                    ...newCols[fromStatus],
                    items: newCols[fromStatus].items.filter(o => o.id !== orderId)
                };
            }

            // 2. Add to destination (al principio o ordenado por fecha)
            if (!newCols[toStatus]) {
                // Si la columna destino no está inicializada aún en el store
                newCols[toStatus] = { id: toStatus, items: [], cursor: null, hasMore: true, isLoading: false, total: 0, error: null, errorMore: false };
            }

            // Asumimos que queremos verlo arriba de todo por ahora para feedback inmediato
            const targetItems = [orderData, ...newCols[toStatus].items];
            newCols[toStatus] = { ...newCols[toStatus], items: targetItems, total: newCols[toStatus].total + 1 };

            // Si venía de otra columna, bajar el anterior
            if (fromStatus && newCols[fromStatus]) {
                newCols[fromStatus] = { ...newCols[fromStatus], total: Math.max(0, newCols[fromStatus].total - 1) };
            }

            return { columns: newCols };
        }),

    setSelectedOrder: (order, initialTab) => set((state) => {
        const isNewOrder = order?.id !== state.selectedOrder?.id;
        let nextTabId = state.initialTabId;

        if (initialTab !== undefined) {
            nextTabId = initialTab;
        } else if (isNewOrder) {
            nextTabId = 'detail';
        }

        return {
            selectedOrder: order,
            initialTabId: nextTabId
        };
    }),
    setInitialTabId: (id) => set({ initialTabId: id }),
    setIncomingWhatsappMessage: (msg) => set({ incomingWhatsappMessage: msg }),


    setSelectedAgentId: (id) => set({ selectedAgentId: id }),
    setSearchTerm: (term) => set({ searchTerm: term }),
    setRefreshSignal: (signal) => set({ refreshSignal: signal }),
    setActiveModal: (type, data) => set({ activeModal: { type, data } }),
    setBulkColumns: (data) => {
        mark++;
        set((state) => {
            const newColumns: Record<string, ColumnState> = { ...state.columns };
            if (!data || typeof data !== 'object') return { columns: state.columns };

            // 1. Reset all existing columns to empty state (prevents zombie cards when filtering)
            Object.keys(newColumns).forEach((status) => {
                newColumns[status] = {
                    ...newColumns[status],
                    items: [],
                    total: 0,
                    hasMore: false,
                    cursor: null,
                    isLoading: false,
                    error: null,
                    errorMore: false,
                    extended: false
                };
            });

            // 2. Fill with new data
            Object.keys(data).forEach((status) => {
                newColumns[status] = {
                    id: status,
                    items: data[status].items,
                    cursor: data[status].next_cursor ?? null,
                    hasMore: data[status].total > data[status].items.length,
                    isLoading: false,
                    total: data[status].total,
                    error: null,
                    errorMore: false,
                };
            });
            return { columns: newColumns, boardError: null };
        });
    },
    changeStatus: async (orderId, status, extraData = null) => {
        const body = new URLSearchParams();
        body.append("status", status);
        if (extraData) {
            Object.keys(extraData).forEach(key => {
                body.append(key, extraData[key]);
            });
        }

        try {
            const sent = await sendOrderStatus(orderId, body);
            if (!sent) return false; // ya hay un cambio de esta orden en camino (doble toque)
            const { ok, response } = sent;
            const data = await response.json();
            if (ok) {
                get().updateOrderInColumns(data.order);
                toast.success(data.message || `Estado actualizado a ${status} ✅`);
                return true;
            } else {
                toast.error(data.message || "Error al actualizar estado ❌");
                return false;
            }
        } catch (e) {
            console.error(e);
            toast.error("Error de conexión 🚨");
            return false;
        }
    },
    registerNovelty: async (orderId, type, description) => {
        const body = new URLSearchParams();
        body.append("status", "Novedades");
        body.append("novedad_type", type);
        body.append("novedad_description", description);

        try {
            const sent = await sendOrderStatus(orderId, body);
            if (!sent) return false;
            const { ok, response } = sent;
            const data = await response.json();
            if (ok) {
                // esta respuesta no trae el Delivery Express (solo lo manda la ventana del pedido): queda el que ya se leyó
                const seen = get().selectedOrder;
                get().setSelectedOrder(seen?.id === data.order?.id ? { ...data.order, express_fee: seen?.express_fee } : data.order);
                get().updateOrderInColumns(data.order);
                toast.success(`Novedad registrada: ${type} ✅`);
                return true;
            } else {
                toast.error(data.message || "No se pudo registrar la novedad ❌");
                return false;
            }
        } catch (e) {
            console.error(e);
            toast.error("Error de conexión 🚨");
            return false;
        }
    }
}));