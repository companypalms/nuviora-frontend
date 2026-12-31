import React, { useEffect, useState, useCallback, useRef } from 'react';
import { LiteTopBar } from './LiteTopBar';
import { VersionBar } from '../../components/ui/VersionBar';
import { LeaderAlarmBanner } from '../../components/clients/LeaderAlarms';
import { CourierTripsBar } from '../../components/orders/courier-trips/CourierTripsBar';
import { LiteOrderCards, OrderStatusInfo, OrderTabs, StatusChip, WhatsAppBubble } from './LiteOrderCards';
import {
    Box,
    Typography,
    Tabs,
    useTheme,
    alpha,
    Tab,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    IconButton,
    CircularProgress,
    TextField,
    InputAdornment,
    Button,
    Collapse,
    Dialog,
    useMediaQuery
} from '@mui/material';
import { useUserStore } from '../../store/user/UserStore';
import { request } from '../../common/request';
import { loadErrorMessage, readJson, UNREADABLE } from '../../common/loadError';
import { LoadError } from '../../components/ui/LoadError';
import { onGateUnlocked } from '../../components/internal-chat/gateEvents';
import { toast, ToastContainer, Bounce } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
// import { Layout } from '../../components/ui/Layout'; // Removed per request
import { SearchRounded, RefreshRounded } from '@mui/icons-material';
import { orange } from '@mui/material/colors';
import { LiteOrderDialog } from './LiteOrderDialog';
import { LiteNotificationMonitor } from './LiteNotificationMonitor';
import { LiteBroadcastMonitor, LiveOrder } from './LiteBroadcastMonitor';
import { BankAccountsDialog } from '../../components/orders/BankAccountsDialog';
import { CreateOrderDialog } from '../../components/orders/CreateOrderDialog';
import { DailyRatesDialog } from '../../components/orders/DailyRatesDialog';
import { PhoneActionMenu } from '../../components/orders/PhoneActionMenu';
import { useOrdersStore } from '../../store/orders/OrdersStore';
import { withPrepaidBox } from '../../components/orders/payment_method/prepaidToCash';
import { LeaderViewSelect } from '../my-group/LeaderViewSelect';
import { LeaderView, MY_ORDERS, appendLeaderView } from '../my-group/leaderView';
import { orderNo } from "../../lib/functions";
import { RiderBar } from '../../components/orders/custody/RiderBar';
import { CustodyMorningGate } from '../../components/orders/custody/CustodyMorningGate';
import { ShelfCheckGate } from '../../components/orders/custody/ShelfCheckGate';
import { PickupGate } from '../../components/orders/custody/PickupGate';
import { ReadyGate } from '../../components/inventory/counts/ReadyGate';
import { AnnouncementGate } from '../../components/announcements/AnnouncementGate';
import { ClosureGate } from '../../components/agency-closures/ClosureGate';
import { ReturnsColumn } from '../../components/orders/custody/ReturnsColumn';
import { ClientHistoryLine } from '../../components/orders/ClientHistoryLine';
import { keepPayerPhones } from "../../lib/payerPhone";
import { loadClientHistory, seesClientHistory } from '../../components/orders/clientHistory';

// Las 15 pestañas de la vista simple: su nombre y lo que le piden al servidor (un estado, o «Con Comprobante»)
const LITE_TABS = [
    { label: "Reprogramado Hoy", status: "Reprogramado para hoy" },
    { label: "Asignado a Mí", status: "Asignado a vendedor" },
    { label: "Sin Stock", status: "Sin Stock" },
    { label: "Con Comprobante", status: "Con Comprobante" },
    { label: "Llamado 1", status: "Llamado 1" },
    { label: "Llamado 2", status: "Llamado 2" },
    { label: "Llamado 3", status: "Llamado 3" },
    { label: "Esperando Ubicación", status: "Esperando Ubicacion" },
    { label: "Listo para Agencia", status: "Asignar a agencia" },
    { label: "Para Más Tarde", status: "Programado para mas tarde" },
    { label: "Programado otro día", status: "Programado para otro dia" },
    { label: "Novedades", status: "Novedades" },
    { label: "Novedad Solucionada", status: "Novedad Solucionada" },
    { label: "Entregadas", status: "Entregado" },
    { label: "Canceladas", status: "Cancelado" }
];

/** El día (AAAA-MM-DD) de una fecha del servidor en hora de Venezuela, o null. */
const caracasDay = (value?: string | null): string | null => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-CA', { timeZone: 'America/Caracas' });
};

type LiteTabOrder = {
    status?: { description?: string } | null;
    scheduled_for?: string | null;
    updated_at?: string | null;
    change_extra?: { change_receipt?: string | null } | null;
    /** Revisión en pantalla (16/12/2026): en una búsqueda, la entregada o cancelada vieja que ya no sale en su pestaña */
    outside_board?: boolean;
};

/**
 * diseno-6: en qué pestañas sale una orden, con las reglas del servidor (OrderController::index): la de su estado
 * («Programado otro día» solo si la fecha es después de hoy y se programó hoy, en hora de Venezuela) y, si tiene el
 * comprobante del vuelto subido, también «Con Comprobante» (no es un estado: sale en cualquiera).
 */
const liteTabLabels = (order: LiteTabOrder): string[] => {
    const labels: string[] = [];
    // Revisión en pantalla (16/12/2026): las pestañas «Entregadas» y «Canceladas» muestran solo los últimos días
    // (kanban_visible_days): la de antes no sale en ninguna («No sale en ninguna pestaña»)
    if (order.outside_board) return labels;
    const status = order.status?.description;
    const tab = LITE_TABS.find((t) => t.status === status && t.status !== 'Con Comprobante');
    if (tab) {
        const today = caracasDay(new Date().toISOString());
        const scheduled = caracasDay(order.scheduled_for);
        const inTab = tab.status !== 'Programado para otro dia'
            || (!!scheduled && !!today && scheduled > today && caracasDay(order.updated_at) === today);
        if (inTab) labels.push(tab.label);
    }
    if (String(order.change_extra?.change_receipt ?? '').trim() !== '') labels.push('Con Comprobante');
    return labels;
};

/** Lo que manda GET /orders a la vista simple. */
type LitePage = { data: unknown[]; meta: { total: number; last_page: number } };

/** diseno-3: por qué no cargó la bandeja (more: al pedir más, con «Cargar más»; key: de qué bandeja). */
type LiteLoadError = { message: string; more: boolean; key: string };

/**
 * Qué bandeja se pide: la pestaña, la búsqueda y la vista de la Líder. Con búsqueda la pestaña no cuenta (diseno-6: se busca
 * en todas, así que cambiar de pestaña pide lo mismo).
 */
const trayKeyOf = (statusTitle: string, searchTerm: string, leaderView: LeaderView) =>
    `${searchTerm ? '' : statusTitle}|${searchTerm}|${leaderView.scope}|${leaderView.sellerId}`;

// Componente simple de Tabla Lite
const LiteOrderTable = ({ statusTitle, searchTerm, onRefresh, onDataUpdate, leaderView = MY_ORDERS }: any) => {
    const user = useUserStore((state) => state.user);
    const theme = useTheme();
    // En el teléfono, tarjetas: la tabla no cabe (2026-10-03)
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const [orders, setOrders] = useState<any[]>([]);
    // negocio-3: para saber, al llegar un pedido en vivo, si su fila ya tiene el historial del cliente
    const ordersRef = useRef(orders);
    ordersRef.current = orders;
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState<any>(null); // Para abrir el Dialog Lite
    const [openDialog, setOpenDialog] = useState(false);
    // diseno-3: «no cargó» con su motivo, separado de «no hay nada»; diseno-6: cuántas encontró la búsqueda
    const [loadError, setLoadError] = useState<LiteLoadError | null>(null);
    const [total, setTotal] = useState<number | null>(null);
    // De qué bandeja son las filas a la vista: si falla la carga de otra (otra pestaña o búsqueda), no se dejan; y mientras
    // otra carga, no se muestran (ni sus filas ni su total: no son de lo que se pidió)
    const loadedKeyRef = useRef<string | null>(null);
    const [loadedKey, setLoadedKey] = useState<string | null>(null);

    // .197 (dueño, 03/12/2026: "debe ser instantáneo… que no se le tenga que dar a ningún botón de actualizar"): una
    // carga que llega mientras otra está en camino ya no se pierde (antes se descartaba y el cambio no se veía hasta la
    // próxima recarga), y la respuesta vieja no pisa a la nueva (al cambiar de pestaña rápido).
    const loadingRef = useRef(false);
    const pendingReloadRef = useRef(false);
    const seqRef = useRef(0);
    const fetchRef = useRef<(reset?: boolean) => void>(() => {});

    // Fetch data logic
    const fetchOrders = useCallback(async (reset = false) => {
        if (!reset && loadingRef.current) return; // "Cargar más" no se encima con otra carga
        const seq = ++seqRef.current;
        const key = trayKeyOf(statusTitle, searchTerm, leaderView);
        // diseno-3: lo que no cargó se dice; si las filas a la vista son de otra bandeja, se sacan (no son de esta)
        const fail = (message: string) => {
            setLoadError({ message, more: !reset, key });
            if (reset && loadedKeyRef.current !== key) {
                setOrders([]);
                setHasMore(false);
                setTotal(null);
            }
        };
        loadingRef.current = true;
        setLoading(true);
        try {
            const pageToLoad = reset ? 1 : page;
            const params = new URLSearchParams();
            params.append('per_page', '25');
            params.append('page', pageToLoad.toString());
            // diseno-6: con búsqueda, en todas las pestañas (sin la pestaña): cada fila dice en cuál está
            if (searchTerm) params.append('search', searchTerm);
            else params.append('status', statusTitle);
            appendLeaderView(params, leaderView);

            const res = await request(`/orders?${params.toString()}`, 'GET');
            if (seq !== seqRef.current) return; // ya salió otra más nueva: esta no vale
            if (!res.ok) {
                const message = await loadErrorMessage(res);
                if (seq === seqRef.current) fail(message);
                return;
            }
            const data = await readJson<LitePage>(res);
            if (seq !== seqRef.current) return;
            if (!data || !Array.isArray(data.data) || !data.meta) {
                fail(UNREADABLE);
                return;
            }
            if (reset) {
                setOrders(data.data);
                setPage(2);
            } else {
                setOrders(prev => [...prev, ...data.data]);
                setPage(prev => prev + 1);
            }
            setHasMore(data.meta.last_page >= pageToLoad + 1);
            setTotal(typeof data.meta.total === 'number' ? data.meta.total : null);
            setLoadError(null);
            loadedKeyRef.current = key;
            setLoadedKey(key);
        } catch (e) {
            console.error(e);
            if (seq === seqRef.current) fail(UNREADABLE);
        } finally {
            if (seq === seqRef.current) {
                loadingRef.current = false;
                setLoading(false);
                if (pendingReloadRef.current) {
                    pendingReloadRef.current = false;
                    fetchRef.current(true);
                }
            }
        }
    }, [page, statusTitle, searchTerm, leaderView]);

    useEffect(() => {
        fetchRef.current = fetchOrders;
    }, [fetchOrders]);

    // Recarga pedida por un aviso: sale ya o, si hay una en camino, una sola al terminar (nunca se amontonan)
    const reloadSoon = useCallback(() => {
        if (loadingRef.current) {
            pendingReloadRef.current = true;
            return;
        }
        fetchRef.current(true);
    }, []);

    // .197: el aviso en vivo trae la orden completa: la fila se pone al día en el momento (se actualiza, sube arriba o
    // sale de la bandeja), sin recargar toda la lista. Las bandejas que arma el servidor (una búsqueda, la vista del
    // grupo de la Líder, "Con Comprobante" y "Programado otro día") se recargan enseguida.
    const applyLiveOrder = useCallback((incoming: LiveOrder) => {
        if (!incoming?.id) return;
        const builtByServer = !!searchTerm || !!leaderView.scope || !!leaderView.sellerId
            || statusTitle === 'Con Comprobante' || statusTitle === 'Programado para otro dia';
        if (builtByServer) {
            reloadSoon();
            return;
        }
        // Una carga que salió antes del cambio puede llegar después con lo viejo: al terminar, se pide una más
        if (loadingRef.current) pendingReloadRef.current = true;
        const isAgency = user.role?.description === 'Agencia';
        const belongs = incoming.status?.description === statusTitle && !(isAgency && statusTitle === 'Cancelado');
        setOrders(prev => {
            const old = prev.find(o => o.id === incoming.id);
            const rest = prev.filter(o => o.id !== incoming.id);
            if (!belongs) return old ? rest : prev;
            const updated = { ...old, ...keepPayerPhones(old, incoming) }; // 2A: el aviso no trae el teléfono del pago
            if (isAgency) {
                // Como en la lista del servidor: la agencia no ve a la vendedora
                updated.agent = null;
                updated.agent_id = null;
            }
            return [updated, ...rest]; // la lista va de la más reciente a la más vieja
        });
        // negocio-3: una fila nueva que llegó en vivo no trae el historial del cliente: se pide aparte (una vez por pedido)
        if (belongs && seesClientHistory(user.role?.description) && ordersRef.current.find(o => o.id === incoming.id)?.client_history === undefined) {
            loadClientHistory(incoming.id).then((h) => {
                if (h !== undefined) setOrders(prev => prev.map(o => o.id === incoming.id ? { ...o, client_history: h } : o));
            });
        }
    }, [searchTerm, leaderView, statusTitle, user.role?.description, reloadSoon]);

    // .197: un WhatsApp del cliente suma su burbuja al instante, sin recargar la lista
    const bumpUnread = useCallback((orderId: number) => {
        setOrders(prev => prev.map(o => String(o.id) === String(orderId)
            ? { ...o, whatsapp_unread_count: (o.whatsapp_unread_count || 0) + 1 }
            : o));
    }, []);

    // Efecto para cargar al cambiar status, búsqueda o vista de la Líder
    useEffect(() => {
        fetchOrders(true);
    }, [statusTitle, searchTerm, leaderView]);

    // La recarga del padre («Actualizar órdenes», la de cada 45 s, al crear una orden): siempre con lo que se pide ahora
    // (la pestaña, la búsqueda y la vista de la Líder). Antes guardaba la carga de cuando cambió la pestaña: con una
    // búsqueda escrita, volvía a traer la pestaña sin la búsqueda
    useEffect(() => {
        if (onRefresh) onRefresh.current = () => fetchRef.current(true);
    }, [onRefresh]);



    const handleOpenOrder = (order: any, tab?: string) => {
        if (tab) {
            useOrdersStore.getState().setInitialTabId(tab);
        } else {
            useOrdersStore.getState().setInitialTabId('detail');
        }
        setSelectedOrder(order);
        setOpenDialog(true);
    };

    const handleOpenOrderById = useCallback((id: number) => {
        setSelectedOrder({ id });
        setOpenDialog(true);
    }, []);

    const emptyText = searchTerm ? `No encontramos órdenes con «${searchTerm}» en ninguna pestaña.` : 'No hay órdenes en esta bandeja';

    // Lo que se ve es de la bandeja que se pide ahora; mientras llega (otra pestaña o búsqueda), solo la ruedita: las filas y
    // el total de antes no son de esta. El error, solo si es de esta bandeja
    const trayKey = trayKeyOf(statusTitle, searchTerm, leaderView);
    const fresh = loadedKey === trayKey;
    const shownOrders = fresh ? orders : [];
    const error = loadError?.key === trayKey ? loadError : null;
    const waiting = loading || (!fresh && !error);

    return (
        <React.Fragment>
            <LiteNotificationMonitor orders={orders} onOpenOrder={handleOpenOrderById} />
            <LiteBroadcastMonitor
                onReload={() => {
                    reloadSoon();
                    if (onDataUpdate) onDataUpdate();
                }}
                onLiveOrder={(order) => {
                    applyLiveOrder(order);
                    // «Ya pagó» (si se cobra o no) también en la ventana abierta de ese pedido
                    useOrdersStore.setState(({ selectedOrder }) => selectedOrder?.id === order.id && "prepaid_at" in order
                        ? { selectedOrder: { ...selectedOrder, ...withPrepaidBox(selectedOrder, keepPayerPhones(selectedOrder, {
                            prepaid_at: order.prepaid_at as string | null, payment_receipt_missing: order.payment_receipt_missing as boolean | undefined, ...("courier_shipment" in order ? { courier_shipment: order.courier_shipment } : {}), ...("payments" in order ? { payments: order.payments } : {}) })) } } : {});
                    if (onDataUpdate) onDataUpdate();
                }}
                onWhatsappMessage={bumpUnread}
                onOpenOrder={handleOpenOrderById}
            />
            {/* diseno-6: la búsqueda es en todas las pestañas; cada fila dice en cuál está. El total, solo cuando ya es el de
                esta búsqueda (mientras llega, no se muestra el de la pestaña) */}
            {searchTerm && fresh && total !== null && !error && (
                <Typography variant="body2" color="text.secondary" role="status" sx={{ mb: 1, px: 0.5 }}>
                    Resultados de «{searchTerm}» en todas tus pestañas: {total}
                </Typography>
            )}
            {isMobile ? (
                <LiteOrderCards
                    orders={shownOrders}
                    loading={waiting}
                    hasMore={hasMore}
                    userId={user.id}
                    showWhatsApp={user.role?.description !== 'Agencia'}
                    onOpen={handleOpenOrder}
                    onLoadMore={() => fetchOrders(false)}
                    tabsOf={searchTerm ? liteTabLabels : undefined}
                    error={error}
                    onRetry={() => fetchOrders(!error?.more)}
                    emptyText={emptyText}
                />
            ) : (
            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, maxHeight: '70vh', bgcolor: 'background.paper' }}>
                <Table stickyHeader size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>ID / Cliente</TableCell>
                            <TableCell>Detalles</TableCell>
                            <TableCell>Estado</TableCell>
                            <TableCell align="right">Acciones</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {shownOrders.map((order) => (
                            <TableRow key={order.id} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                                <TableCell>
                                    <Typography variant="subtitle2" fontWeight="bold">
                                        {orderNo(order.name)}
                                    </Typography>
                                    {order.agent && order.agent_id !== user.id && (
                                        <Chip size="small" variant="outlined" color="warning" label={`de ${order.agent.names}`} sx={{ height: 20, fontSize: '0.7rem', mb: 0.25 }} />
                                    )}
                                    <Typography variant="body2" color="text.secondary">
                                        {order.client?.first_name} {order.client?.last_name}
                                    </Typography>
                                    {/* negocio-3: los otros pedidos del cliente */}
                                    <ClientHistoryLine history={order.client_history} maxWidth={260} />
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <PhoneActionMenu
                                            phone={order.client.phone}
                                            sx={{ fontSize: '0.75rem', fontWeight: 'bold' }}
                                        />
                                        {user.role?.description !== 'Agencia' && (
                                            <WhatsAppBubble count={order.whatsapp_unread_count || 0} onClick={() => handleOpenOrder(order, 'whatsapp')} />
                                        )}
                                    </Box>
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2" fontWeight="medium">
                                        {order.current_total_price} {order.currency}
                                    </Typography>
                                    {/* Revisión en pantalla (16/12/2026): la lista no manda cuántos productos tiene: sin número, no se dice nada */}
                                    {(order.item_count || order.products?.length) ? (
                                        <Typography variant="caption" color="text.secondary">
                                            {order.item_count || order.products?.length} items
                                        </Typography>
                                    ) : null}
                                </TableCell>
                                <TableCell>
                                    <StatusChip status={order.status?.description} />
                                    {searchTerm && <OrderTabs labels={liteTabLabels(order)} />}
                                    <OrderStatusInfo order={order} onOpenDetail={() => handleOpenOrder(order, 'detail')} />
                                </TableCell>
                                <TableCell align="right">
                                    <Button
                                        variant="contained"
                                        size="small"
                                        onClick={() => handleOpenOrder(order)}
                                        sx={{ borderRadius: 4, textTransform: 'none', px: 2 }}
                                    >
                                        Gestionar
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                        {waiting && (
                            <TableRow>
                                <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                                    <CircularProgress size={24} />
                                </TableCell>
                            </TableRow>
                        )}
                        {/* diseno-3: «no cargó» con su motivo y «Reintentar»; «No hay órdenes…» solo si cargó bien */}
                        {!waiting && error && shownOrders.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={4}>
                                    <LoadError title="No se pudo cargar esta bandeja." detail={error.message} onRetry={() => fetchOrders(true)} />
                                </TableCell>
                            </TableRow>
                        )}
                        {!waiting && error && shownOrders.length > 0 && (
                            <TableRow>
                                <TableCell colSpan={4}>
                                    <LoadError compact title={error.more ? 'No se pudo cargar más.' : 'No se pudo actualizar.'} detail={error.message}
                                        onRetry={() => fetchOrders(!error.more)} />
                                </TableCell>
                            </TableRow>
                        )}
                        {!waiting && !error && shownOrders.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                                    <Typography color="text.secondary">{emptyText}</Typography>
                                </TableCell>
                            </TableRow>
                        )}
                        {!waiting && !error && hasMore && shownOrders.length > 0 && (
                            <TableRow>
                                <TableCell colSpan={4} align="center">
                                    <Button onClick={() => fetchOrders(false)} size="small">Cargar más</Button>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
            )}

            {/* Reemplazo por LiteOrderDialog */}
            {selectedOrder && (
                <LiteOrderDialog
                    open={openDialog}
                    setOpen={setOpenDialog}
                    id={selectedOrder.id}
                    onClose={() => {
                        // Forzamos actualización al cerrar (una sola: antes salían dos iguales)
                        reloadSoon();
                        if (onDataUpdate) onDataUpdate();
                    }}
                />
            )}
        </React.Fragment>
    );
};

export const SalesLite = () => {
    const user = useUserStore((state) => state.user);
    const logout = useUserStore((state) => state.logout);
    const validateToken = useUserStore((state) => state.validateToken);
    const theme = useTheme();
    const [currentTab, setCurrentTab] = useState(0);
    // diseno-6: lo que se escribe (searchInput) se busca medio segundo después de la última letra (searchTerm); al borrarlo,
    // vuelve a la pestaña en el momento
    const [searchInput, setSearchInput] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [commissions, setCommissions] = useState(0);
    const [loadingCommissions, setLoadingCommissions] = useState(false);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const refreshRef = useRef<any>(null);
    const [openBankDialog, setOpenBankDialog] = useState(false);
    const [openRatesDialog, setOpenRatesDialog] = useState(false);
    const [openCreateDialog, setOpenCreateDialog] = useState(false);
    const [showTestPanel, setShowTestPanel] = useState(false);
    // Solo la Líder: ver sus órdenes, las de su grupo o las de una vendedora
    const [leaderView, setLeaderView] = useState<LeaderView>(MY_ORDERS);
    const leaderViewRef = useRef<LeaderView>(MY_ORDERS);
    // Revisión de la .224 (hallazgo roles-y-permisos-14; dueño: «que nunca pase por alto eso»): una agencia con la vista Lite
    // también tiene arriba la barra de lo que el motorizado no ha devuelto y, al día siguiente, la ventana de lo que no volvió.
    // Como aquí no hay Kanban, «Por recibir» se abre en una ventana desde la barra, y un pedido de la barra se abre aquí mismo.
    const isAgency = user.role?.description === 'Agencia';
    const phone = useMediaQuery(theme.breakpoints.down('sm'));
    const [returnsOpen, setReturnsOpen] = useState(false);
    const [barOrderId, setBarOrderId] = useState<number | undefined>(undefined);
    const [barOrderOpen, setBarOrderOpen] = useState(false);

    useEffect(() => {
        leaderViewRef.current = leaderView;
        if (user.id) fetchCounts();
    }, [leaderView]);

    useEffect(() => {
        const term = searchInput.trim();
        const timer = setTimeout(() => setSearchTerm(term), term ? 500 : 0);
        return () => clearTimeout(timer);
    }, [searchInput]);

    useEffect(() => {
        if (!user.id) {
            validateToken();
        } else {
            fetchCommissions();
            fetchCounts();
        }
    }, [user.id, validateToken]);

    // Polling unificado: cada 45s refresca ordenes, contadores y comisiones (el respaldo de los avisos en vivo).
    // .197: con la pestaña escondida no pide nada; al volver a ella se pone al día en el momento.
    useEffect(() => {
        if (!user.id) return;

        const refreshAll = () => {
            // 1. Refrescar Ordenes (si la tab está montada y ref asignada)
            if (refreshRef.current) {
                refreshRef.current();
            }
            // 2. Refrescar Contadores y Comisiones
            fetchCounts();
            fetchCommissions();
        };
        const interval = setInterval(() => {
            if (!document.hidden) refreshAll();
        }, 45000);
        const onVisible = () => {
            if (!document.hidden) refreshAll();
        };
        document.addEventListener('visibilitychange', onVisible);
        // pedidos-13: la agencia con «Vista Lite» contestó y el candado se soltó: la bandeja, que decía «Respóndelos…», se
        // vuelve a pedir sola (sin tocar «Reintentar»)
        const offGate = onGateUnlocked(refreshAll);

        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', onVisible);
            offGate();
        };
    }, [user.id]);

    // .197: los contadores se piden en el momento; si llegan varios cambios juntos, queda uno solo en fila
    const countsInFlightRef = useRef(false);
    const countsPendingRef = useRef(false);
    const fetchCounts = async () => {
        if (countsInFlightRef.current) {
            countsPendingRef.current = true;
            return;
        }
        countsInFlightRef.current = true;
        try {
            const params = new URLSearchParams();
            appendLeaderView(params, leaderViewRef.current);
            const query = params.toString();
            const { status, response } = await request(`/orders/lite/counts${query ? `?${query}` : ''}`, 'GET');
            if (status === 200) {
                const data = await response.json();
                setCounts(data.counts || {});
            }
        } catch (e) {
            console.error("Error fetching counts", e);
        } finally {
            countsInFlightRef.current = false;
            if (countsPendingRef.current) {
                countsPendingRef.current = false;
                fetchCounts();
            }
        }
    };

    const fetchCommissions = async () => {
        if (loadingCommissions) return;
        setLoadingCommissions(true);
        try {
            const { status, response } = await request('/earnings/me', 'GET');
            if (status === 200) {
                const body = await response.json();
                // Backend returns: { status: true, data: { amount_usd: ... } }
                setCommissions(Number(body.data?.amount_usd) || 0);
            }
        } catch (e) {
            console.error("Error fetching commissions", e);
        } finally {
            setLoadingCommissions(false);
        }
    };

    const handleLogout = async () => {
        if (await logout()) {
            window.location.href = "/";
        }
    };

    const triggerTestNoti = async (type: string) => {
        try {
            const body = new URLSearchParams();
            body.append('type', type);
            const { status, response } = await request('/test/notifications', 'POST', body);
            if (status === 200) {
                toast.success(`Disparada: ${type}`);
            } else {
                const data = await response.json();
                toast.error(data.message || "Error al disparar notificación");
            }
        } catch (e) {
            console.error(e);
            toast.error("Error de conexión");
        }
    };

    const getCurrentStatus = () => LITE_TABS[currentTab].status;

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', fontFamily: 'inherit', transition: 'background-color 0.3s' }}>
            {/* Revisión de la .224: la barra de la agencia queda fija debajo de la barra de arriba, como en la vista normal. El
                contenedor es el que queda fijo para todos (la barra de arriba sola dentro de él dejaría de estarlo al bajar). */}
            <Box sx={{ position: 'sticky', top: 0, zIndex: (th) => th.zIndex.appBar, bgcolor: 'background.default' }}>
                <LiteTopBar
                    commissions={commissions}
                    loadingCommissions={loadingCommissions}
                    onRefresh={() => { fetchCommissions(); fetchCounts(); }}
                    onCreate={() => setOpenCreateDialog(true)}
                    onBankAccounts={() => setOpenBankDialog(true)}
                    onRates={() => setOpenRatesDialog(true)}
                    onToggleTestPanel={() => setShowTestPanel((v) => !v)}
                    onLogout={handleLogout}
                />
                <VersionBar sx={{ maxWidth: 1000, mx: 'auto', pb: 1 }} />
                {isAgency && (
                    <Box sx={{ maxWidth: 1000, mx: 'auto', pb: 1 }}>
                        <RiderBar
                            onOpenReturns={() => setReturnsOpen(true)}
                            onOpenOrder={(id) => { setBarOrderId(id); setBarOrderOpen(true); }}
                        />
                    </Box>
                )}
            </Box>
            {/* .225: la agencia con «Vista Lite» también ve, una sola vez, el aviso de «Novedades»; la ventana del día siguiente, después */}
            {/* S10: la pregunta de un número también en la vista Lite (viaja con la barra); revisión de la S10: después del aviso y
                de la ventana de la mañana, nunca a la vez */}
            {isAgency && (
                <AnnouncementGate>
                    <CustodyMorningGate />
                    <ShelfCheckGate />
                    <PickupGate />
                    <ReadyGate onOpenOrder={(id) => { setBarOrderId(id); setBarOrderOpen(true); }} />
                    <ClosureGate />
                </AnnouncementGate>
            )}
            {/* La líder con «Vista Lite» también ve su aviso (23/12/2026) */}
            {!isAgency && <AnnouncementGate />}
            {isAgency && (
                <Dialog open={returnsOpen} onClose={() => setReturnsOpen(false)} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="lite-returns-title"
                    PaperProps={{ sx: { borderRadius: phone ? 0 : '12px' } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, px: 2, pt: 1.5, pb: 1 }}>
                        <Typography id="lite-returns-title" component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>Por recibir</Typography>
                        <Button onClick={() => setReturnsOpen(false)} sx={{ textTransform: 'none', minHeight: { xs: 48, sm: 40 } }}>Cerrar</Button>
                    </Box>
                    <Box sx={{ px: 2, pb: 2 }}>
                        <ReturnsColumn embedded />
                    </Box>
                </Dialog>
            )}
            {isAgency && barOrderId !== undefined && (
                <LiteOrderDialog
                    open={barOrderOpen}
                    setOpen={setBarOrderOpen}
                    id={barOrderId}
                    onClose={() => {
                        setBarOrderId(undefined);
                        if (refreshRef.current) refreshRef.current();
                        fetchCounts();
                    }}
                />
            )}

            {/* CONTENIDO PRINCIPAL */}
            <Box sx={{ maxWidth: 1000, margin: '0 auto', width: '100%', p: { xs: 1, md: 3 } }}>
                {/* CLIENTE (S4): la líder con «Vista Lite» ve arriba, en rojo, las alarmas «el cliente dice que sí lo recibió» */}
                <LeaderAlarmBanner />
                {/* 30/12/2026: los viajes de encomiendas; un pedido de la lista se abre aquí mismo */}
                {isAgency && (
                    <Box sx={{ mb: 2 }}>
                        <CourierTripsBar isAgency isAdmin={false} refreshKey={JSON.stringify(counts)} onOpenOrder={(id) => { setBarOrderId(id); setBarOrderOpen(true); }}
                            onChanged={() => { refreshRef.current?.(); fetchCounts(); }} />
                    </Box>
                )}

                {/* Buscador Integrado */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: { xs: 2, md: 3 }, alignItems: 'center' }}>
                    <TextField
                        sx={{ flex: { xs: '1 1 100%', sm: '1 1 240px' } }}
                        placeholder="Buscar cliente, teléfono o #orden..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchRounded color="action" />
                                </InputAdornment>
                            ),
                            sx: { bgcolor: 'background.paper', borderRadius: 3 }
                        }}
                        variant="outlined"
                        size="small"
                    />
                    {user.leader_group && (
                        <Box sx={{ flex: { xs: '1 1 0', sm: '0 0 220px' }, minWidth: 0 }}>
                            <LeaderViewSelect value={leaderView} onChange={setLeaderView} minWidth={0} fullWidth />
                        </Box>
                    )}
                    <IconButton aria-label="Actualizar órdenes" sx={{ bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', ml: 'auto' }} onClick={() => refreshRef.current && refreshRef.current()}>
                        <RefreshRounded />
                    </IconButton>
                </Box>

                {/* TEST NOTIFICATION PANEL */}
                <Collapse in={showTestPanel}>
                    <Paper sx={{ p: 2, mb: 3, borderRadius: 3, border: '1px dashed orange', bgcolor: alpha(orange[500], 0.05) }}>
                        <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 1, color: orange[800] }}>🛠 PANEL DE PRUEBAS - NOTIFICACIONES</Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                            <Button size="small" variant="outlined" color="primary" onClick={() => triggerTestNoti('assigned')}>Test Asignación</Button>
                            <Button size="small" variant="outlined" color="error" onClick={() => triggerTestNoti('novelty')}>Test Novedad</Button>
                            <Button size="small" variant="outlined" color="success" onClick={() => triggerTestNoti('resolved')}>Test Resuelta</Button>
                            <Button size="small" variant="outlined" color="info" onClick={() => triggerTestNoti('scheduled')}>Test Posponer</Button>
                            <Button size="small" variant="outlined" color="warning" onClick={() => triggerTestNoti('waiting')}>Test Espera</Button>
                        </Box>
                    </Paper>
                </Collapse>

                {/* Tabs de Navegación */}
                <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2, bgcolor: 'background.paper', borderRadius: 2, px: { xs: 0, sm: 2 } }}>
                    <Tabs
                        value={currentTab}
                        onChange={(_, v) => setCurrentTab(v)}
                        variant="scrollable"
                        scrollButtons="auto"
                        allowScrollButtonsMobile
                    >
                        {LITE_TABS.map((tab, idx) => (
                            <Tab
                                key={idx}
                                label={
                                    <Box display="flex" alignItems="center" gap={1}>
                                        {tab.label}
                                        <Chip
                                            label={counts[tab.status] || 0}
                                            size="small"
                                            sx={{
                                                height: 20,
                                                minWidth: 20,
                                                fontSize: '0.7rem',
                                                fontWeight: 'bold',
                                                bgcolor: currentTab === idx ? 'primary.main' : alpha(theme.palette.text.primary, 0.1),
                                                color: currentTab === idx ? 'white' : 'text.primary'
                                            }}
                                        />
                                    </Box>
                                }
                                sx={{ borderRadius: 2, minHeight: 48, textTransform: 'none', fontWeight: 'bold', px: { xs: 1.25, sm: 2 }, minWidth: 0, fontSize: { xs: '0.8rem', sm: '0.875rem' } }}
                            />
                        ))}
                    </Tabs>
                </Box>

                {/* Contenido de la Tabla */}
                {/* Contenido de la Tabla */}
                <LiteOrderTable
                    statusTitle={getCurrentStatus()}
                    searchTerm={searchTerm}
                    onRefresh={refreshRef}
                    onDataUpdate={fetchCounts}
                    leaderView={leaderView}
                />
            </Box>

            {/* Dialogo de Cuentas, Tasas, Crear Orden */}
            <BankAccountsDialog open={openBankDialog} onClose={() => setOpenBankDialog(false)} />
            <DailyRatesDialog open={openRatesDialog} onClose={() => setOpenRatesDialog(false)} />
            <CreateOrderDialog
                open={openCreateDialog}
                onClose={() => setOpenCreateDialog(false)}
                onSuccess={() => {
                    if (refreshRef.current) refreshRef.current();
                    fetchCounts();
                }}
            />

            <ToastContainer
                stacked
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme={user.theme || 'dark'}
                transition={Bounce}
            />
        </Box>
    );
};
