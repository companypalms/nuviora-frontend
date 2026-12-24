import { useEffect, useRef } from "react";
import { useSocketStore } from "../../../store/sockets/SocketStore";
import { useUserStore } from "../../../store/user/UserStore";
import { toast } from "react-toastify";
import { useOrdersStore } from "../../../store/orders/OrdersStore";
import { useNotificationStore, AppNotification, AppWhatsAppNotification } from "../../../store/notifications/NotificationStore";
import {
    AssignmentIndRounded,
    NewReleasesRounded,
    CheckCircleRounded,
    ScheduleRounded,
    TimerRounded,
    WarningAmberRounded,
    WhatsApp
} from "@mui/icons-material";

import { request } from "../../../common/request";
import { CUSTODY_EVENT } from "../../orders/custody/custodyApi";
import { loadClientHistory, seesClientHistory } from "../../orders/clientHistory";
import { IResponse } from "../../../interfaces/response-type";
import { OrderDialog } from "../../orders/OrderDialog"; // Import OrderDialog if we need to mount it here? No, better mounted in Layout or Orders.tsx

export const BroadcastMonitor = () => {
    const { echo, setSocket } = useSocketStore();
    const { user } = useUserStore();
    const { updateOrderInColumns, setSelectedOrder, setIncomingWhatsappMessage } = useOrdersStore();
    const { addNotification, dismissNotification, addWhatsAppNotification } = useNotificationStore();
    // cadenas-4: el grupo que dirige la líder (su canal en vivo, orders.group.{id})
    const leaderGroupId = user?.leader_group?.id ?? null;

    useEffect(() => {
        if (!echo) {
            setSocket();
        }
    }, [echo, setSocket]);

    useEffect(() => {
        if (!echo || !user?.id) return;

        console.log("📡 Connecting to channel: App.Models.User." + user.id);
        const channelName = `App.Models.User.${user.id}`;

        const channel = echo.private(channelName);

        channel.notification(async (notification: any) => {
            console.log("🔔 Broadcast received:", notification);

            // 1. Play Sound
            try {
                const soundName = notification.sound || 'notification_sound';
                const soundFile = `/${soundName}.mp3`;
                console.log("🔊 Playing sound:", soundFile);
                const audio = new Audio(soundFile);
                await audio.play();
            } catch (e) {
                console.warn('Audio autoplay blocked or file not found', e);
            }

            // 2. Select Icon and Color based on type
            let Icon = <AssignmentIndRounded />;
            let bgColor = user?.color || '#0073ff';

            switch (notification.type) {
                case 'novelty':
                    Icon = <NewReleasesRounded />;
                    bgColor = '#d32f2f'; // Error red
                    break;
                case 'novelty_resolved':
                    Icon = <CheckCircleRounded />;
                    bgColor = '#2e7d32'; // Success green
                    break;
                case 'scheduled':
                    Icon = <ScheduleRounded />;
                    bgColor = '#0288d1'; // Info blue
                    break;
                case 'waiting_location':
                    Icon = <TimerRounded />;
                    bgColor = '#ed6c02'; // Warning orange
                    break;
                case 'saturation':
                    // Alerta de saturación de una vendedora (spec de la Líder §9)
                    Icon = <WarningAmberRounded />;
                    bgColor = '#e65100';
                    break;
                case 'meta_ready':
                    // .89: un batch llegó a la banca y una ciudad lo necesita ya (al dueño)
                    Icon = <CheckCircleRounded />;
                    bgColor = '#2e7d32';
                    break;
                case 'editor_late':
                    // .89: un batch atrasado que se necesita (al editor líder)
                    Icon = <WarningAmberRounded />;
                    bgColor = '#d32f2f';
                    break;
                case 'meta_alert':
                    // .189: Meta rechazó, restringió o desactivó algo, o se arregló (al dueño); al tocarlo, "Tu día en Meta Ads"
                    Icon = <WarningAmberRounded />;
                    bgColor = '#d32f2f';
                    break;
                case 'piece_returned':
                    // Al editor: le devolvieron una pieza y qué corregir; al tocarlo, «Mis encargos»
                    Icon = <WarningAmberRounded />;
                    bgColor = '#e65100';
                    break;
                case 'bofu_ask':
                case 'bofu_no':
                    // Al editor líder: una BOFU espera su «sí». Al editor: su líder prefiere que no sea BOFU
                    Icon = <WarningAmberRounded />;
                    bgColor = '#e65100';
                    break;
                case 'bofu_yes':
                case 'piece_clean':
                    // Al editor: se aprobó en su primera entrega, sin nada que corregir
                    Icon = <CheckCircleRounded />;
                    bgColor = '#2e7d32';
                    break;
                case 'store_down':
                    // tienda-11: una landing con campañas prendidas no abre (a los Admin): frenar pérdidas, en rojo
                    Icon = <WarningAmberRounded />;
                    bgColor = '#d32f2f';
                    break;
                case 'store_blind':
                    // Shopify frena la revisión automática de las landings (a los Admin): no es una caída, en ámbar
                    Icon = <WarningAmberRounded />;
                    bgColor = '#ed6c02';
                    break;
                case 'courier_campaign':
                    // nunca «Agotado»: no hay para mandar por encomienda y la campaña del Resto de Venezuela sigue prendida (a los
                    // Admin): frenar pérdidas, en rojo
                    Icon = <WarningAmberRounded />;
                    bgColor = '#d32f2f';
                    break;
                case 'store_domain':
                    // tienda-11: el dominio de la tienda vence en 30, 7 o 1 día (a los Admin), en ámbar
                    Icon = <WarningAmberRounded />;
                    bgColor = '#ed6c02';
                    break;
                case 'store_chat_all':
                    // el chat en las landings: vende igual o más con el chat y pasó solo a todas las visitas (a los Admin), en verde
                    Icon = <CheckCircleRounded />;
                    bgColor = '#2e7d32';
                    break;
                case 'store_chat_off':
                    // el chat en las landings: con el chat vendía menos y se apagó solo en ese producto, en rojo
                    Icon = <WarningAmberRounded />;
                    bgColor = '#d32f2f';
                    break;
                case 'store_chat_wait':
                case 'store_chat_cap':
                    // el chat en las landings: 30 días sin muestra (decide el dueño) o llegó al tope del día, en ámbar
                    Icon = <WarningAmberRounded />;
                    bgColor = '#ed6c02';
                    break;
            }

            // 3. Add to store (for the bell)
            const newNotif: AppNotification = {
                id: Date.now() + (notification.order_id || 0),
                orderId: notification.order_id || 0,
                orderName: notification.order_name || 'Nueva',
                type: notification.type === 'novelty' ? 'novedad' : (notification.type === 'scheduled' ? 'scheduled' : 'reminder'),
                message: notification.message,
                time: new Date().toISOString(),
                createdAt: Date.now()
            };
            addNotification(newNotif);

            // 4. Show Toast
            const toastId = toast.info(notification.message, {
                icon: (
                    <div style={{
                        backgroundColor: bgColor,
                        borderRadius: '50%',
                        width: 32,
                        height: 32,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        flexShrink: 0
                    }}>
                        {Icon}
                    </div>
                ),
                autoClose: false,
                closeOnClick: false,
                position: "top-right",
                onClick: () => {
                    if (!notification.order_id && notification.url) {
                        toast.dismiss(toastId);
                        window.location.href = notification.url;
                        return;
                    }
                    if (notification.order_id) {
                        dismissNotification(notification.order_id);

                        // Fetch fresh order data logic is already in "Refresh Specific Order Data" below?
                        // No, we need to open the dialog. Fetching data updates the columns, but opening dialog requires data.
                        // Ideally we fetch and then set selected order.

                        const fetchAndOpen = async () => {
                            try {
                                const { status, response }: IResponse = await request(`/orders/${notification.order_id}`, 'GET');
                                if (status === 200) {
                                    const data = await response.json();
                                    const fullOrder = data.order || data;
                                    updateOrderInColumns(fullOrder);
                                    setSelectedOrder(fullOrder, 'detail'); // Open the dialog

                                }
                            } catch (e) {
                                console.error("Error opening order from notification", e);
                            }
                        };
                        fetchAndOpen();
                        toast.dismiss(toastId);
                    }
                }
            });

            // 5. Refresh Specific Order Data
            if (notification.order_id) {
                try {
                    const { status, response }: IResponse = await request(`/orders/${notification.order_id}`, 'GET');
                    if (status) {
                        const data = await response.json();
                        updateOrderInColumns(data.order || data);
                    }
                } catch (err) {
                    console.error("Error fetching updated order", err);
                }
            }
        });

        return () => {
            channel.stopListening('.Illuminate\\Notifications\\Events\\BroadcastNotificationCreated');
            echo.leave(channelName);
        };
    }, [echo, user?.id, updateOrderInColumns, addNotification, dismissNotification, setSelectedOrder]);

    // 🆕 LISTENER GLOBAL DE ORDENES (KANBAN)
    useEffect(() => {
        if (!echo || !user?.id) return;

        const role = user.role?.description?.toLowerCase() || '';
        // .93: los editores (líder, video y landings) no ven órdenes ni WhatsApp: no se conectan (el servidor igual los rechaza)
        if (role.startsWith('editor')) return;
        let channelName = 'orders';

        if (role.includes('agencia')) {
            channelName = `orders.agency.${user.id}`;
        } else if (role.includes('vendedor')) {
            channelName = `orders.agent.${user.id}`;
        } else if (role.includes('repartidor')) {
            channelName = `orders.deliverer.${user.id}`;
        }

        console.log("📡 Connecting to global channel:", channelName);

        const channel = echo.private(channelName);

        channel.listen('.App\\Events\\OrderUpdated', (e: any) => {
            console.log("♻️ Order Updated Event Received:", e);
            if (e.order) {
                // Actualizamos la orden en el store/kanban directamente
                updateOrderInColumns(e.order);
                // negocio-3: si la tarjeta quedó en el tablero sin el historial del cliente (era nueva aquí), se pide aparte
                if (seesClientHistory(user.role?.description)) {
                    const card = Object.values(useOrdersStore.getState().columns).flatMap((c) => c.items).find((o) => o.id === e.order.id);
                    if (card && card.client_history === undefined) {
                        loadClientHistory(e.order.id).then((h) => { if (h !== undefined) useOrdersStore.getState().setClientHistory(e.order.id, h); });
                    }
                }
                // .202: un pedido de la agencia cambió: la columna «Por devolver» se pone al día
                if (role.includes('agencia')) window.dispatchEvent(new Event(CUSTODY_EVENT));
                console.log(`✅ Order #${e.order.id} updated via WebSocket`);
            }
        });

        // cadenas-4: la líder escucha además el canal de su grupo (solo ella entra). Lo que llega mueve su Kanban solo si en
        // «Órdenes», arriba en «Ver», eligió «Todo mi grupo» (filters.scope = 'group') o una vendedora (entonces, solo los de
        // esa vendedora); lo suyo ya llega por su propio canal. La página «Mi grupo» del menú (/mi-grupo) es otra: no usa el Kanban y no se mueve en vivo
        const groupChannelName = role.includes('vendedor') && leaderGroupId ? `orders.group.${leaderGroupId}` : null;
        const groupChannel = groupChannelName ? echo.private(groupChannelName) : null;
        groupChannel?.listen('.App\\Events\\OrderUpdated', (e: { order?: { id: number; agent_id?: number | null } }) => {
            const order = e?.order;
            if (!order) return;
            const { filters } = useOrdersStore.getState();
            if (filters.scope !== 'group') return;
            if (filters.seller_id && String(order.agent_id) !== String(filters.seller_id)) return;
            if (String(order.agent_id) === String(user.id)) return;
            updateOrderInColumns(order);
        });

        if (!role.includes('agencia')) {
            channel.listen('.App\\Events\\WhatsappMessageReceived', (e: any) => {
                console.log("💬 WhatsApp Message Received:", e);
                const msg = e.message || e;

                // 🛑 SECURITY FALLBACK: Strict Multi-Agent Isolation
                const currentUserRole = user?.role?.description?.toLowerCase() || '';
                if (currentUserRole.includes('vendedor') && msg.agent_id && String(msg.agent_id) !== String(user?.id)) {
                    console.warn(`[Security] Ignored external message intended for agent ${msg.agent_id}`);
                    return;
                }
                if (currentUserRole.includes('agencia') && msg.agency_id && String(msg.agency_id) !== String(user?.id)) {
                    return;
                }

                // Dispatch to global store so OrderWhatsApp.tsx reacts instantly
                setIncomingWhatsappMessage(msg);

                if (msg.is_from_client) {
                    addWhatsAppNotification({
                        id: msg.id || Date.now(),
                        orderId: msg.order_id,
                        orderName: msg.order_id ? String(msg.order_id) : 'Unknown',
                        message: msg.body ? (msg.body.length > 50 ? msg.body.substring(0, 50) + '...' : msg.body) : 'Media file...',
                        time: new Date().toLocaleTimeString(),
                        createdAt: Date.now()
                    });

                     // 1. Toast Notification
                    const toastText = msg.body 
                        ? `WhatsApp: "${msg.body.substring(0, 40)}${msg.body.length > 40 ? '...' : ''}"` 
                        : `WhatsApp: 📷 Archivo recibido`;
                    const toastId = toast.info(toastText, {
                        icon: <div style={{ backgroundColor: '#25D366', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                            <WhatsApp sx={{ fontSize: '1.2rem' }} />
                        </div>,
                        autoClose: 10000,
                        position: "top-right",
                        onClick: async () => {
                            try {
                                const { status, response }: IResponse = await request(`/orders/${msg.order_id}`, 'GET');
                                if (status === 200) {
                                    const data = await response.json();
                                    setSelectedOrder(data.order || data, 'whatsapp');
                                }
                            } catch (err) {
                                console.error("Error opening order from WhatsApp toast", err);
                            }
                            toast.dismiss(toastId);
                        }
                    });

                    // 2. CRITICAL: Optimistic Global Store Update for Kanban Bubble!
                    // Find the current unread count dynamically across lists
                    let currentCount = 0;
                    const stateCols = useOrdersStore.getState().columns;
                    for (const colKey in stateCols) {
                        const found = stateCols[colKey].items.find((o: any) => String(o.id) === String(msg.order_id));
                        if (found) { 
                            currentCount = found.whatsapp_unread_count || 0; 
                            break; 
                        }
                    }

                    // Push partial object. updateOrderInColumns parses IDs natively.
                    updateOrderInColumns({ 
                        id: msg.order_id, 
                        whatsapp_unread_count: currentCount + 1 
                    });
                }
            });
        }



        return () => {
            channel.stopListening('.App\\Events\\OrderUpdated');
            channel.stopListening('.App\\Events\\WhatsappMessageReceived');
            echo.leave(channelName);
            if (groupChannel && groupChannelName) {
                groupChannel.stopListening('.App\\Events\\OrderUpdated');
                echo.leave(groupChannelName);
            }
        };

    }, [echo, user?.id, leaderGroupId, updateOrderInColumns, setIncomingWhatsappMessage, setSelectedOrder]);

    return null;
};
