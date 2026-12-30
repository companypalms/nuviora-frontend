import { useEffect, type RefObject } from "react";
import { request } from "../common/request";
import { loadErrorMessage, readJson, UNREADABLE } from "../common/loadError";
import { boardMark, useOrdersStore, watchBoard } from "../store/orders/OrdersStore";
import { boardQuery, EVERY, extendedColumns, longerColumn, RECENT, refreshDue, retryDelay, type BoardAnswer } from "../store/orders/boardRefresh";
import { useSocketStore } from "../store/sockets/SocketStore";

/** Lo que Orders.tsx sabe de sus propias cargas (las que pide la persona: abrir, filtrar, buscar o «Reintentar»). */
export interface BoardLoads {
    /** Cuándo cargó bien por última vez */
    lastGood: number;
    /** Desde cuándo hay una en camino (o null). Si se quedó colgada, no espera para siempre */
    busySince: number | null;
}

/** Una petición que no contesta se corta: si no, bloquearía todas las siguientes. */
const PATIENCE = 20_000;
/** No se pudo aplicar (la persona estaba en algo): se vuelve a intentar enseguida. */
const SOON = 10_000;
/** Con tantos fallos seguidos se dice arriba que lo que se ve puede no estar al día. */
const FAILS_TO_TELL = 3;

type Result = "ok" | "wait" | "locked" | { error: string };

/** GET con tiempo máximo, contando también la lectura de la respuesta. */
const get = async <T,>(url: string, stops: Set<AbortController>): Promise<{ data: T } | { error: string; status: number }> => {
    const stop = new AbortController();
    stops.add(stop);
    const timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
        const res = await request(url, "GET", undefined, stop.signal);
        if (!res.ok) return { error: await loadErrorMessage(res), status: res.status };
        const data = await readJson<T>(res);
        return data ? { data } : { error: UNREADABLE, status: res.status };
    } finally {
        clearTimeout(timer);
        stops.delete(stop);
    }
};

type ColumnPage = { data: unknown[]; meta: { has_more: boolean; total: number; next_cursor: string | null } };

/** Un menú de una tarjeta (o de un filtro) abierto: si su tarjeta sale de la columna, se cerraría en la mano. */
const menuOpen = () => !!document.querySelector(".MuiMenu-root, .MuiPopover-root, .MuiAutocomplete-popper");
const columnsBusy = () => Object.values(useOrdersStore.getState().columns).some((c) => c.isLoading);

/** Pide el tablero sin que se note y lo une con lo que hay. Todo o nada: si algo falla, no se toca nada. */
const refreshBoard = async (busy: () => boolean, stops: Set<AbortController>, alive: () => boolean): Promise<Result> => {
    if (busy() || columnsBusy() || menuOpen()) return "wait";
    const { filters, searchTerm, columns } = useOrdersStore.getState();
    const query = boardQuery(filters, searchTerm);
    const mark = boardMark();
    const watch = watchBoard();
    const longer = extendedColumns(columns);
    // Lo que haga la persona gana siempre: otra carga, otros filtros u otra búsqueda, bajar más o un menú abierto
    const mayApply = () => {
        const now = useOrdersStore.getState();
        // Empezó a bajar en otra columna: solo se pidieron sus 15 primeras
        if (extendedColumns(now.columns).some((c) => !longer.some((l) => l.status === c.status))) return false;
        return alive() && mark === boardMark() && query === boardQuery(now.filters, now.searchTerm) && !busy() && !columnsBusy() && !menuOpen();
    };
    try {
        const board = await get<{ data?: BoardAnswer }>(`/kanban-data${query ? `?${query}` : ""}`, stops);
        if ("error" in board) return board.status === 423 ? "locked" : { error: board.error };
        const answer = board.data.data;
        if (!answer || typeof answer !== "object") return { error: UNREADABLE };

        for (const { status, perPage } of longer) {
            if (!mayApply()) return "wait";
            const params = new URLSearchParams(query);
            params.set("status", status);
            params.set("page", "1");
            params.set("per_page", String(perPage));
            const page = await get<ColumnPage>(`/orders?${params.toString()}`, stops);
            if ("error" in page) return page.status === 423 ? "locked" : { error: page.error };
            if (!Array.isArray(page.data.data) || !page.data.meta) return { error: UNREADABLE };
            const { total, has_more, next_cursor } = page.data.meta;
            answer[status] = longerColumn(status, answer[status], { items: page.data.data, total, has_more, next_cursor });
        }

        if (!mayApply()) return "wait";
        useOrdersStore.getState().refreshColumns(answer, watch.changes);
        return "ok";
    } finally {
        watch.stop();
    }
};

/**
 * El tablero se pone al día solo (dueño, 30/12/2026): al volver la conexión en vivo, al volver a la pestaña y cada 2 minutos.
 * Los avisos que se pierden en un corte no vuelven solos (pusher-js solo se conecta otra vez). Un reloj de 1 segundo mira si toca
 * (refreshDue); así, si coinciden varios motivos, sale una sola carga. onRefreshed: cargó bien con esos filtros.
 */
export const useBoardAutoRefresh = (enabled: boolean, loads: RefObject<BoardLoads>, onRefreshed: (query: string) => void) => {
    useEffect(() => {
        if (!enabled) return;
        let alive = true;
        let running = false;
        let fails = 0;
        let failedAt = 0;
        let notBefore = 0;
        let reconnectAt: number | null = null;
        let returned = false;
        const stops = new Set<AbortController>();
        const jitter = () => EVERY + (Math.random() * 30_000 - 15_000);
        let every = jitter();
        const busy = () => { const since = loads.current.busySince; return since !== null && Date.now() - since < PATIENCE; };

        const tick = async () => {
            const { searchTerm, boardError, setBoardNotice } = useOrdersStore.getState();
            const visible = !document.hidden;
            if (running || !refreshDue({ now: Date.now(), visible, searching: !!searchTerm, lastGood: loads.current.lastGood, every, reconnectAt, returned, notBefore })) return;
            running = true;
            const startedAt = Date.now();
            // Si la carga sale antes de su hora (tocaba por otro motivo), los canales pueden no estar listos: falta la suya
            const served = reconnectAt !== null && startedAt >= reconnectAt ? reconnectAt : null;
            const query = boardQuery(useOrdersStore.getState().filters, searchTerm);
            const result = await refreshBoard(busy, stops, () => alive).catch((): Result => ({ error: UNREADABLE }));
            running = false;
            if (!alive) return;
            if (result === "ok") {
                loads.current.lastGood = Date.now();
                fails = 0;
                notBefore = 0;
                returned = false;
                every = jitter();
                if (served !== null && reconnectAt === served) reconnectAt = null; // si hubo otro corte mientras tanto, falta otra vuelta
                onRefreshed(query);
            } else if (result === "wait") {
                notBefore = Date.now() + SOON;
            } else if (result === "locked") {
                notBefore = Date.now() + EVERY; // el candado del chat: al soltarse, Orders.tsx lo pide solo
            } else {
                // «Seguidos»: si la persona cargó bien entre un fallo y otro, la cuenta empieza de nuevo
                if (loads.current.lastGood > failedAt) fails = 0;
                failedAt = Date.now();
                if (loads.current.lastGood >= startedAt) return;
                fails++;
                notBefore = Date.now() + retryDelay(fails);
                if (fails >= FAILS_TO_TELL && !boardError) setBoardNotice(result.error);
            }
        };

        const onVisible = () => {
            if (document.hidden) return;
            returned = returned || Date.now() - loads.current.lastGood > RECENT;
            if (returned && fails > 0) notBefore = 0;
            void tick();
        };
        // De 2 a 10 segundos al azar: cuando el servidor se reinicia vuelven todos a la vez
        const offSocket = useSocketStore.subscribe((now, before) => {
            if (now.reconnects <= before.reconnects) return;
            reconnectAt = Date.now() + 2_000 + Math.random() * 8_000;
            // La espera por los fallos de antes ya no vale; y el respaldo no se adelanta: sale una sola carga, a su hora
            fails = 0;
            notBefore = reconnectAt;
        });
        const timer = setInterval(() => void tick(), 1_000);
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            alive = false;
            clearInterval(timer);
            offSocket();
            document.removeEventListener("visibilitychange", onVisible);
            stops.forEach((s) => s.abort());
        };
    }, [enabled, loads, onRefreshed]);
};
