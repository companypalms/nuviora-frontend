import { Box, Button, CircularProgress, Fab, IconButton, Stack, Tooltip } from "@mui/material";
import React, { useEffect, useState, useCallback, useRef } from "react";
import { DescripcionDeVista } from "../components/ui/content/DescripcionDeVista";
import { Loading } from "../components/ui/content/Loading";
import { Layout } from "../components/ui/Layout";
import { useUserStore } from "../store/user/UserStore";
import { request } from "../common/request";
import { loadErrorMessage, readJson, UNREADABLE } from "../common/loadError";
import { LoadError } from "../components/ui/LoadError";
import { onGateUnlocked } from "../components/internal-chat/gateEvents";
import { IResponse } from "../interfaces/response-type";
import { useOrdersStore } from "../store/orders/OrdersStore";
import { OrderList } from "../components/orders/OrderList";
import { ReturnsColumn } from "../components/orders/custody/ReturnsColumn";
import { CourierTripsBar } from "../components/orders/courier-trips/CourierTripsBar";
import { LeaderAlarmColumn } from "../components/clients/LeaderAlarms";
import { toast } from "react-toastify";
import { ProductSearchDialog } from "../components/products/ProductsSearchDialog";
import { SearchRounded } from "@mui/icons-material";
import { KanbanFilters } from "../components/orders/KanbanFilters";
import { OrderDialog } from "../components/orders/OrderDialog";
import { CreateOrderDialog } from "../components/orders/CreateOrderDialog";
import { BankAccountsDialog } from "../components/orders/BankAccountsDialog";
import { DailyRatesDialog } from "../components/orders/DailyRatesDialog";
import { AssignAgentDialog } from "../components/orders/AssignAgentDialog";
import { AssignDelivererDialog } from "../components/orders/AssignDelivererDialog";
import { PostponeOrderDialog } from "../components/orders/PostponeOrderDialog";
import { RelocateDialog } from "../components/orders/RelocateDialog";
import { NoveltyDialog } from "../components/orders/NoveltyDialog";
import { ResolveNovedadDialog } from "../components/orders/ResolveNovedadDialog";
import { MarkDeliveredDialog } from "../components/orders/MarkDeliveredDialog";
import { AccountBalanceRounded, AddCircleOutline, CurrencyExchange } from "@mui/icons-material";
import { usePermissions } from "../hooks/usePermissions";
import { useBoardAutoRefresh, type BoardLoads } from "../hooks/useBoardAutoRefresh";
import { boardQuery } from "../store/orders/boardRefresh";
import { ORDER_STATUS } from "../constants/OrderStatus";

import { useLocation } from "react-router-dom";

/** Los botones redondos del encabezado (cuentas bancarias, tasas). */
const actionButtonSx = { bgcolor: "background.paper", border: "1px solid", borderColor: "divider" } as const;

export const Orders = () => {
    const { isAdmin, isSupervisor, canCreateOrders, userRole, isAgent, isAgency, isDeliverer } = usePermissions();
    const userStore = useUserStore();
    const location = useLocation();
    const { searchTerm, selectedOrder, setSelectedOrder, filters, activeModal, setActiveModal, setBulkColumns, changeStatus, registerNovelty, boardError, setBoardError } = useOrdersStore();
    const validateToken = useUserStore((state) => state.validateToken);

    const [openSearch, setOpenSearch] = useState(false);
    const [cities, setCities] = useState<any[]>([]);
    const [agencies, setAgencies] = useState<any[]>([]);
    const [sellers, setSellers] = useState<any[]>([]);

    const [visibleColumns, setVisibleColumns] = useState<string[] | null>(null);
    // Revisión en pantalla (16/12/2026): mientras no llegan sus columnas, no se dibujan las de respaldo (eran otras y saltaban)
    const [columnsReady, setColumnsReady] = useState(false);
    const [openBankDialog, setOpenBankDialog] = useState(false);
    const [openRatesDialog, setOpenRatesDialog] = useState(false);
    const [openCreateDialog, setOpenCreateDialog] = useState(false);
    const [prefillData, setPrefillData] = useState<any>(null);

    useEffect(() => {
        if (location.state?.createNewOrder) {
            setPrefillData({
                name: location.state.prefillName,
                phone: location.state.prefillPhone
            });
            setOpenCreateDialog(true);
            // Clear location state to avoid re-opening on manual refresh
            window.history.replaceState({}, document.title);
        } else if (location.state?.openOrderId) {
            setSelectedOrder({ id: location.state.openOrderId });
            // Clear location state
            window.history.replaceState({}, document.title);
        }
    }, [location.state, setSelectedOrder]);



    const handlePickProduct = (product: any) => {
        toast.info(`Seleccionaste: ${product.name ?? product.title}`);
        setOpenSearch(false);
    };

    const fetchFiltersData = async () => {
        try {
            const [citiesRes, agenciesRes, sellersRes] = await Promise.all([
                request("/cities", "GET"),
                // Filtros: también las cuentas desactivadas, para encontrar sus órdenes (paso 6)
                request("/users/role/Agencia?include_inactive=1", "GET"),
                request("/users/role/Vendedor?include_inactive=1", "GET")
            ]);
            if (citiesRes.status) setCities(await citiesRes.response.json());
            if (agenciesRes.status) {
                const data = await agenciesRes.response.json();
                setAgencies(data.data);
            }
            if (sellersRes.status) {
                const data = await sellersRes.response.json();
                setSellers(data.data);
            }
        } catch (e) {
            console.error("Error fetching filters data", e);
        }
    };

    // NOTA: La carga de órdenes ahora es responsabilidad de cada columna (OrderList)
    // Orders.tsx solo gestiona los filtros globales.

    // Las columnas que la configuración del flujo le muestra a este rol (si no hay, las de siempre)
    const fetchFlowConfig = useCallback(() => {
        request('/config/flow', 'GET').then(async ({ status, response }) => {
            if (status === 200) {
                try {
                    const data = await response.json();
                    if (data && data.visible_columns) {
                        setVisibleColumns(data.visible_columns);
                    }
                } catch (e) {
                    console.error("Error parsing flow config", e);
                }
            }
        }).catch(() => undefined).finally(() => setColumnsReady(true));
    }, []);

    useEffect(() => {
        const validate = async () => {
            const result = await validateToken();
            if (!result.status) {
                toast.error("Sesión expirada, inicia sesión nuevamente.");
                return (window.location.href = "/");
            }
            if (isSupervisor) {
                fetchFiltersData();
            } else {
                fetchFlowConfig();
            }
        };

        validate();
    }, []);

    // diseno-3: el aviso de arriba dice «Reintentando…» mientras se pide el tablero; boardCleared: lo que se veía era de otros
    // filtros u otra búsqueda y se sacó. loadedQueryRef: con qué filtros y búsqueda cargó bien la última vez; boardSeqRef: la
    // última carga pedida (una respuesta vieja no pisa a la nueva)
    const [boardLoading, setBoardLoading] = useState(false);
    const [boardCleared, setBoardCleared] = useState(false);
    const loadedQueryRef = useRef<string | null>(null);
    const boardSeqRef = useRef(0);
    // Para ponerse al día solo: cuándo cargó bien y si hay una carga de la persona en camino
    const loadsRef = useRef<BoardLoads>({ lastGood: Date.now(), busySince: null });

    // diseno-3: si el tablero no carga (sin conexión, un error del servidor o una respuesta en HTML), se dice arriba con
    // «Reintentar» y cada columna lo dice también; nunca «Sin órdenes». Lo que ya mostraba se deja si es de los mismos
    // filtros y la misma búsqueda («puede no estar al día»); si se acababa de cambiar un filtro o la búsqueda, se saca: no es
    // lo que se pidió (como en la vista simple)
    const fetchKanbanData = useCallback(async () => {
        const seq = ++boardSeqRef.current;
        let queryString = '';
        const fail = (message: string) => {
            if (seq !== boardSeqRef.current) return;
            const stale = loadedQueryRef.current !== null && loadedQueryRef.current !== queryString;
            setBoardError(message, stale);
            setBoardCleared((was) => was || stale);
        };
        loadsRef.current.busySince = Date.now();
        setBoardLoading(true);
        try {
            queryString = boardQuery(filters, searchTerm);
            const res = await request(`/kanban-data${queryString ? `?${queryString}` : ""}`, 'GET');
            if (seq !== boardSeqRef.current) return;
            if (!res.ok) {
                fail(await loadErrorMessage(res));
                return;
            }
            const result = await readJson<{ data?: Parameters<typeof setBulkColumns>[0] }>(res);
            if (seq !== boardSeqRef.current) return;
            if (result?.data && typeof result.data === 'object') {
                setBulkColumns(result.data);
                loadedQueryRef.current = queryString;
                loadsRef.current.lastGood = Date.now();
                setBoardCleared(false);
            } else {
                fail(UNREADABLE);
            }
        } catch (e) {
            console.error(e);
            fail(UNREADABLE);
        } finally {
            if (seq === boardSeqRef.current) {
                loadsRef.current.busySince = null;
                setBoardLoading(false);
            }
        }
    }, [filters, searchTerm, setBulkColumns, setBoardError]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchKanbanData();
        }, 500); // 500ms debounce
        return () => clearTimeout(timer);
    }, [fetchKanbanData]);

    // pedidos-13: la agencia contestó y el candado se soltó: el tablero (y sus columnas configuradas, que tampoco cargaron)
    // se vuelve a pedir solo; antes seguía diciendo «Respóndelos…» hasta tocar «Reintentar»
    useEffect(() => onGateUnlocked(() => {
        if (!isSupervisor) fetchFlowConfig();
        fetchKanbanData();
    }), [isSupervisor, fetchFlowConfig, fetchKanbanData]);

    // El tablero se pone al día solo (30/12/2026): al volver la conexión, al volver a la pestaña y cada 2 minutos. Solo los roles que lo
    // usan: a los demás (el operador logístico que escribe la dirección) el servidor les dice que no, y el reloj lo repetiría
    const onAutoRefreshed = useCallback((query: string) => {
        loadedQueryRef.current = query;
        setBoardCleared(false);
        // Una carga de la persona que quedó colgada ya no puede pisar esto con algo más viejo
        boardSeqRef.current++;
        loadsRef.current.busySince = null;
        setBoardLoading(false);
    }, []);
    useBoardAutoRefresh(isSupervisor || isAgent || isAgency, loadsRef, onAutoRefreshed);

    // 30/12/2026: los viajes de encomiendas se vuelven a pedir cuando una encomienda del tablero cambia de columna
    const courierKey = useOrdersStore((s) => Object.values(s.columns).flatMap((c) => c.items).filter((o) => o?.courier_shipment)
        .map((o) => `${o.id}:${o.status?.description ?? ""}:${o.courier_company ?? ""}:${o.prepaid_at ? 1 : 0}:${o.courier_guide_photo ? 1 : 0}`).sort().join("|"));

    if (!userStore.user.token) return <Loading />;

    return (
        <Layout>
            {/* El Kanban ocupa el alto de la ventana: encabezado, filtros y un tablero donde cada columna baja por su cuenta.
                .224: menos el alto de la barra de la agencia (lo que el motorizado no ha devuelto), si la tiene */}
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, height: "calc(100dvh - 32px - var(--nx-agency-bar, 0px))", minHeight: 560 }}>
                <Stack direction="row" alignItems="flex-end" justifyContent="space-between" gap={2} flexWrap="wrap">
                    <DescripcionDeVista title="Kanban de órdenes" description="Gestiona el flujo de entregas y novedades" />
                    <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 2 }}>
                        <Tooltip title="Cuentas bancarias">
                            <IconButton aria-label="Cuentas bancarias" onClick={() => setOpenBankDialog(true)} sx={actionButtonSx}>
                                <AccountBalanceRounded color="primary" />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title="Tasas del día">
                            <IconButton aria-label="Tasas del día" onClick={() => setOpenRatesDialog(true)} sx={actionButtonSx}>
                                <CurrencyExchange color="success" />
                            </IconButton>
                        </Tooltip>
                        {canCreateOrders && (
                            <Button variant="contained" disableElevation startIcon={<AddCircleOutline />} onClick={() => setOpenCreateDialog(true)}>
                                Crear orden
                            </Button>
                        )}
                    </Stack>
                </Stack>

                {boardError && (
                    <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: "10px", bgcolor: "background.paper", px: 1.5 }}>
                        <LoadError compact
                            title={boardCleared
                                ? "No se pudo cargar el tablero con estos filtros o esta búsqueda."
                                : "No se pudo cargar el tablero. Lo que ves puede no estar al día."}
                            detail={boardError} onRetry={fetchKanbanData} retrying={boardLoading} />
                    </Box>
                )}

                <KanbanFilters
                    isSupervisor={isSupervisor}
                    cities={cities.map((c) => ({ id: c.id, name: c.name }))}
                    agencies={agencies.map((a) => ({ id: a.id, name: a.names }))}
                    sellers={sellers.map((v) => ({ id: v.id, name: v.names }))}
                />

                {(isAgency || isSupervisor) && (
                    <CourierTripsBar isAgency={isAgency} isAdmin={isAdmin} onOpenOrder={(id) => setSelectedOrder({ id })} onChanged={fetchKanbanData} refreshKey={courierKey} />
                )}

                <Box
                    sx={{
                        flex: 1,
                        minHeight: 0,
                        display: "flex",
                        gap: 2,
                        overflowX: "auto",
                        overflowY: "hidden",
                        pb: 1.5,
                        "&::-webkit-scrollbar": { height: 10 },
                        "&::-webkit-scrollbar-track": { borderRadius: 5, bgcolor: "action.hover" },
                        "&::-webkit-scrollbar-thumb": { borderRadius: 5, bgcolor: "primary.main" },
                    }}
                >
                    {/* .202: lo que el motorizado tiene que devolver, siempre la primera columna de la agencia */}
                    {isAgency && <ReturnsColumn />}
                    {/* CLIENTE (S4): la líder de vendedoras ve primero, en rojo, las alarmas «el cliente dice que sí lo recibió» */}
                    <LeaderAlarmColumn />
                    {!isSupervisor && !columnsReady ? (
                        <Box sx={{ flex: 1, display: "flex", justifyContent: "center", pt: 6 }} role="status" aria-label="Cargando tus columnas">
                            <CircularProgress size={28} />
                        </Box>
                    ) : visibleColumns && visibleColumns.length > 0 ? (
                        // 🌟 Renderizado Dinámico basado en Configuración
                        visibleColumns.map((col) => (
                            <OrderList key={col} title={col} />
                        ))
                    ) : (
                        // 🔒 Renderizado Fallback / Admin (Vista Completa Legacy)
                        <>
                            <OrderList title="Novedades" />
                            <OrderList title="Novedad Solucionada" />

                            {isSupervisor && (
                                <>
                                    <OrderList title="Nuevo" />
                                    <OrderList title="Sin Stock" />
                                </>
                            )}

                            {!isAgency && (
                                <>
                                    <OrderList title="Reprogramado para hoy" />
                                    <OrderList title="Asignado a vendedor" />
                                    <OrderList title="Llamado 1" />
                                    <OrderList title="Llamado 2" />
                                    <OrderList title="Llamado 3" />
                                    <OrderList title="Esperando Ubicacion" />
                                    <OrderList title="Confirmado" />
                                </>
                            )}

                            {/* Todas las agencias de la ciudad llenas: se asigna sola al liberarse cupo */}
                            {!isAgency && <OrderList title="Pendiente de asignación a agencia" />}
                            <OrderList title="Asignar a agencia" />

                            {(isSupervisor || isAgency) && (
                                <>
                                    <OrderList title="Asignado a repartidor" />
                                    <OrderList title="En ruta" />
                                </>
                            )}

                            {!isAgency && (
                                <>
                                    <OrderList title="Programado para mas tarde" />
                                    <OrderList title="Programado para otro dia" />
                                </>
                            )}

                            <OrderList title="Entregado" />
                            {!(isAgency || isDeliverer) && (
                                <OrderList title="Cancelado" />
                            )}
                            {/* .241 (pedidos-9): «Rechazado» tiene su columna, la última del Admin, el Gerente y el Master. Las
                                columnas fijas de aquí tienen que coincidir con OrderStatus::SUPERVISOR_COLUMNS del servidor */}
                            {isSupervisor && <OrderList title="Rechazado" />}
                        </>
                    )}
                </Box>
            </Box>

            <ProductSearchDialog open={openSearch} onClose={() => setOpenSearch(false)} onPick={handlePickProduct} />
            <Tooltip title="Buscar productos" placement="left">
                <Fab color="primary" aria-label="Buscar productos" sx={{ position: "fixed", right: 24, bottom: 24 }} onClick={() => setOpenSearch(true)}>
                    <SearchRounded />
                </Fab>
            </Tooltip>
            <BankAccountsDialog open={openBankDialog} onClose={() => setOpenBankDialog(false)} />
            <DailyRatesDialog open={openRatesDialog} onClose={() => setOpenRatesDialog(false)} />
            <CreateOrderDialog
                open={openCreateDialog}
                onClose={() => {
                    setOpenCreateDialog(false);
                    setPrefillData(null);
                }}
                prefillName={prefillData?.name}
                prefillPhone={prefillData?.phone}
            />
            {selectedOrder && (
                <OrderDialog
                    open={!!selectedOrder}
                    setOpen={(val) => {
                        if (!val) setSelectedOrder(null);
                    }}
                    id={selectedOrder.id}
                />
            )}

            {/* Centralized Modals */}
            {activeModal.type === 'assign_agent' && activeModal.data && (
                <AssignAgentDialog
                    open={true}
                    onClose={() => setActiveModal(null)}
                    orderId={activeModal.data.id}
                />
            )}
            {activeModal.type === 'assign_deliverer' && activeModal.data && (
                <AssignDelivererDialog
                    open={true}
                    onClose={() => setActiveModal(null)}
                    orderId={activeModal.data.id}
                />
            )}
            {activeModal.type === 'postpone' && activeModal.data && (
                <PostponeOrderDialog
                    open={true}
                    onClose={() => setActiveModal(null)}
                    orderId={activeModal.data.id}
                    targetStatus={activeModal.data.targetStatus}
                />
            )}
            {/* .149: la misma ventana de "Cambiar ciudad o agencia" (antes salían todas las agencias de todas las ciudades) */}
            {activeModal.type === 'assign_agency' && activeModal.data && (
                <RelocateDialog
                    open={true}
                    onClose={() => setActiveModal(null)}
                    orderId={activeModal.data.id}
                    orderName={activeModal.data.name}
                    sendToAgency={!!activeModal.data.sendToAgency}
                />
            )}
            {activeModal.type === 'novelty' && activeModal.data && (
                <NoveltyDialog
                    open={true}
                    onClose={() => setActiveModal(null)}
                    onSubmit={(type, desc) => {
                        registerNovelty(activeModal.data.id, type, desc);
                        setActiveModal(null);
                    }}
                />
            )}
            {activeModal.type === 'resolve_novelty' && activeModal.data && (
                <ResolveNovedadDialog
                    open={true}
                    onClose={() => setActiveModal(null)}
                    onConfirm={(resolution) => {
                        changeStatus(activeModal.data.id, activeModal.data.pendingStatus?.description, { novedad_resolution: resolution });
                        setActiveModal(null);
                    }}
                />
            )}
            {activeModal.type === 'mark_delivered' && activeModal.data && (
                <MarkDeliveredDialog
                    open={true}
                    onClose={() => setActiveModal(null)}
                    order={activeModal.data}
                    binanceRate={activeModal.data.binance_rate ?? 0}
                    onConfirm={(extraData) => {
                        changeStatus(activeModal.data.id, activeModal.data.pendingStatus?.description, extraData);
                        setActiveModal(null);
                    }}
                />
            )}
        </Layout>
    );
};
