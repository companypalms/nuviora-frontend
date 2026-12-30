import { Box, CircularProgress, IconButton, Tooltip, Typography } from "@mui/material";
import { darken } from "@mui/material/styles";
import { RefreshRounded } from "@mui/icons-material";
import React, { FC, useCallback, useEffect, useRef } from "react";
import { OrderItem, statusColors } from "./OrderItem";
import { useOrdersStore } from "../../store/orders/OrdersStore";
import { useUserStore } from "../../store/user/UserStore";
import { grey } from "@mui/material/colors";
import { request } from "../../common/request";
import { isAborted, loadErrorMessage, NO_RESPONSE, readJson, UNREADABLE } from "../../common/loadError";
import { glowBorder } from "../ui/surface/glow";
import { LoadError } from "../ui/LoadError";

interface OrderListProps {
    title: string;
}

/** Lo que manda GET /orders para una columna (las tarjetas, sin tipo, como en el resto del tablero). */
type ColumnPage = {
    data: unknown[];
    meta: { has_more: boolean; total: number; next_cursor: string | null };
};

export const OrderList: FC<OrderListProps> = ({ title }) => {
    const user = useUserStore((state) => state.user);

    // Selectores Atómicos para evitar re-renders masivos
    const column = useOrdersStore(useCallback((state) => state.columns[title], [title]));
    const filters = useOrdersStore((state) => state.filters);
    const searchTerm = useOrdersStore((state) => state.searchTerm);
    const refreshSignal = useOrdersStore((state) => state.refreshSignal);


    // Acciones (son estables, no causan re-render)
    const setColumnsOrder = useOrdersStore((state) => state.setColumnsOrder);
    const setColumnLoading = useOrdersStore((state) => state.setColumnLoading);
    const setColumnError = useOrdersStore((state) => state.setColumnError);
    const keepColumn = useOrdersStore((state) => state.keepColumn);

    // Derivar estado local de los props obtenidos
    const items = column?.items || [];
    const cursor = column?.cursor ?? null;
    const hasMore = column?.hasMore ?? true;
    const isLoading = column?.isLoading || false;
    // diseno-3: la columna no cargó (con el motivo); «Sin órdenes» solo si cargó bien
    const error = column?.error ?? null;
    const errorMore = column?.errorMore ?? false;

    // Ref para evitar doble fetch en strict mode o race conditions
    const loadingRef = useRef(false);
    // Ref para el AbortController
    const abortControllerRef = useRef<AbortController | null>(null);

    // Función de carga. .222 (diseno-1): «more» sigue desde la última tarjeta que mandó el servidor (after = su cursor),
    // no por páginas, así no se salta pedidos si mientras tanto salen tarjetas de la columna; sin «more», la primera tanda
    const fetchColumnData = useCallback(async (more = false) => {
        if (loadingRef.current && !more) return; // Permitir scroll pero no doble refresh
        const after = more ? useOrdersStore.getState().columns[title]?.cursor : null;
        if (more && !after) return;

        // Cancelar petición anterior si existe
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        const stop = new AbortController();
        abortControllerRef.current = stop;
        // Una petición que no contesta se corta: si no, la columna seguiría «cargando» y el tablero no podría ponerse al día solo
        let timedOut = false;
        const timer = setTimeout(() => { timedOut = true; stop.abort(); }, 20_000);

        loadingRef.current = true;
        setColumnLoading(title, true);

        try {
            const params = new URLSearchParams();
            params.append('per_page', '25');
            if (after) params.append('after', after);
            else params.append('page', '1');

            // Filtros Globales (Leer directamente del store para mantener estable el callback)
            const { filters, searchTerm } = useOrdersStore.getState();

            if (filters.city_id) params.append('city_id', filters.city_id);
            if (filters.agency_id) params.append('agency_id', filters.agency_id);
            if (filters.seller_id) params.append('seller_id', filters.seller_id);
            if (filters.scope) params.append('scope', filters.scope);
            if (filters.date_from) params.append('date_from', filters.date_from);
            if (filters.date_to) params.append('date_to', filters.date_to);

            // Búsqueda Global
            if (searchTerm) params.append('search', searchTerm);

            // Filtro STATUS (Clave para Kanban por columnas)
            params.append('status', title);

            const res = await request(`/orders?${params.toString()}`, 'GET', undefined, stop.signal);
            // diseno-3: lo que no cargó se dice (con el motivo); lo que se canceló (otra carga más nueva) no es un error
            if (res.ok) {
                const data = await readJson<ColumnPage>(res);
                if (data && Array.isArray(data.data) && data.meta) {
                    setColumnsOrder(title, data.data, more, data.meta.has_more, data.meta.total, data.meta.next_cursor, more ? after : undefined);
                } else if (timedOut || !stop.signal.aborted) {
                    setColumnError(title, timedOut ? NO_RESPONSE : UNREADABLE, more);
                }
            } else if (timedOut) {
                setColumnError(title, NO_RESPONSE, more);
            } else if (!isAborted(res)) {
                setColumnError(title, await loadErrorMessage(res), more);
            }
        } catch (e: unknown) {
            if ((e as { name?: string })?.name !== 'AbortError') {
                console.error(e);
                setColumnError(title, UNREADABLE, more);
            }
        } finally {
            clearTimeout(timer);
            setColumnLoading(title, false);
            loadingRef.current = false;
        }
    }, [title, setColumnLoading, setColumnsOrder, setColumnError]);

    // Disparador Inicial (Carga Página 1)
    // OPTIMIZED: Skip initial fetch if store already has item (populated by bulk fetch)
    useEffect(() => {
        const timer = setTimeout(() => {
            // Only fetch if:
            // 1. Column is empty AND (Filters/Search are active OR it's first load)
            // 2. Refresh signal was explicitly triggered
            const isFresh = items.length === 0;
            if (isFresh || refreshSignal > 0) {
                fetchColumnData(false);
            }
        }, 0);

        return () => {
            clearTimeout(timer);
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, [refreshSignal, fetchColumnData]); // Removed filters/searchTerm from here to avoid storm, parent handles bulk refresh

    // --- Polling Logic --- 🔇 DISABLED: Using WebSocket Instead
    /*
    const POLLING_COLS = [
        'Nuevo',
        'Novedades',
        'Novedad Solucionada',
        'Asignado a vendedor',
        'Asignar a agencia',
        'Reprogramado para hoy'
    ];
    const enablePolling = currentPage <= 1 && POLLING_COLS.includes(title);

    // Timer state - Random offset to prevent all columns fetching at exact same time
    const [countdown, setCountdown] = React.useState(30 + Math.floor(Math.random() * 10));

    useEffect(() => {
        if (!enablePolling) return; // Si no es polling col, no timer

        const timer = setInterval(() => {
            setCountdown((prev) => {
                if (prev <= 1) {
                    // Check conditions to Run Refresh:
                    // 1. Not already loading
                    // 2. Tab is visible (save resources)
                    // 3. No Dialog is open (prevent blocking user interaction/network)
                    const isDialogBookingNetwork = document.querySelector('.MuiDialog-root');
                    const isTabVisible = !document.hidden;

                    if (!loadingRef.current && isTabVisible && !isDialogBookingNetwork) {
                        fetchColumnData(1); // Auto-refresh
                    }
                    return 30; // Reset
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [enablePolling, fetchColumnData]);
    */
    const enablePolling = false; // Forced to false - using WebSocket

    const handleManualRefresh = () => {
        fetchColumnData(false);
    };

    // Scroll Infinito Handler
    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const target = e.target as HTMLDivElement;
        // Quien bajó conserva sus tarjetas cuando el tablero se pone al día solo (boardRefresh.ts)
        if (target.scrollTop > 0 && !column?.extended) keepColumn(title);
        const bottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 100; // 100px buffer

        if (bottom && hasMore && !isLoading && !loadingRef.current && cursor) {
            fetchColumnData(true);
        }
    };

    const color = statusColors[title] || grey[500];

    // La columna ocupa el alto del tablero: el encabezado queda fijo y solo baja la lista, así siempre se ve en qué
    // columna estás
    return (
        <Box
            id={`order-list-${title}`}
            component="section"
            aria-label={title}
            sx={(theme) => ({
                ...glowBorder(theme),
                display: "flex",
                flexDirection: "column",
                width: 300,
                flexShrink: 0,
                height: "100%",
                borderRadius: 4,
                overflow: "hidden",
                bgcolor: theme.palette.mode === "dark" ? darken(user.color, 0.82) : "background.paper",
            })}
        >
            <Box
                sx={{
                    display: "flex", alignItems: "center", gap: 1, px: 2, py: 1.25, flexShrink: 0,
                    borderBottom: "1px solid", borderColor: "divider",
                    // Una franja del color del estado, para reconocer la columna de lejos
                    boxShadow: `inset 0 3px 0 ${color}`,
                }}
            >
                <Tooltip title={title} placement="top" enterDelay={600}>
                    <Typography variant="subtitle1" component="h2" noWrap sx={{ flex: 1, minWidth: 0 }}>
                        {title}
                    </Typography>
                </Tooltip>
                {/* Revisión en pantalla (16/12/2026): si la columna no cargó, no se sabe cuántas hay: «—», no «0» */}
                <Box
                    component="span"
                    aria-label={error && items.length === 0 ? "No se sabe cuántas órdenes hay" : `${column?.total || 0} órdenes`}
                    sx={{
                        flexShrink: 0, px: 1, minWidth: 28, height: 22, borderRadius: 11, display: "inline-flex",
                        alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#fff", bgcolor: color,
                    }}
                >
                    {error && items.length === 0 ? "—" : (column?.total || 0) > 999 ? "999+" : column?.total || 0}
                </Box>
                <Tooltip title="Actualizar la lista">
                    <IconButton size="small" onClick={handleManualRefresh} aria-label={`Actualizar ${title}`} sx={{ flexShrink: 0 }}>
                        <RefreshRounded fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Box>
            <Box
                onScroll={handleScroll}
                sx={{
                    flex: 1,
                    minHeight: 0,
                    overflowY: "auto",
                    overflowX: "hidden",
                    p: 1.5,
                    gap: 1.5,
                    display: "flex",
                    flexDirection: "column",
                    "&::-webkit-scrollbar": { width: 6 },
                    "&::-webkit-scrollbar-thumb": { borderRadius: 3, bgcolor: "action.disabled" },
                }}
            >
                {items.map((order: any) => (
                    <OrderItem key={order.id} order={order} />
                ))}

                {isLoading && (
                    <Box py={2} display="flex" justifyContent="center" width="100%">
                        <CircularProgress size={24} />
                    </Box>
                )}

                {!hasMore && !error && items.length > 0 && (
                    <Box py={2} display="flex" justifyContent="center" width="100%">
                        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                            Fin de la lista
                        </Typography>
                    </Box>
                )}

                {/* diseno-3: «no cargó» con su motivo y «Reintentar»; si ya tenía tarjetas, quedan y abajo se dice */}
                {!isLoading && error && items.length === 0 && (
                    <LoadError title="No se pudo cargar esta columna." detail={error} onRetry={() => fetchColumnData(false)} />
                )}
                {!isLoading && error && items.length > 0 && (
                    <LoadError compact title={errorMore ? "No se pudo cargar más." : "No se pudo actualizar."} detail={error}
                        onRetry={() => fetchColumnData(errorMore)} />
                )}

                {!isLoading && !error && items.length === 0 && (
                    <Box py={4} display="flex" justifyContent="center" width="100%">
                        <Typography variant="body2" color="text.secondary">
                            Sin órdenes
                        </Typography>
                    </Box>
                )}
            </Box>
        </Box>
    );
};
