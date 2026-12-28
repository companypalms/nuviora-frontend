import React, { useEffect, useRef } from "react";
import { useOrdersStore } from "../../../store/orders/OrdersStore";
import { useNotificationStore, AppNotification } from "../../../store/notifications/NotificationStore";
import { toast } from "react-toastify";
import { useUserStore } from "../../../store/user/UserStore";
import { orderNo } from "../../../lib/functions";
import { alertDue } from "../../../lib/alertDue";
import { serverTime } from "../../../lib/serverTime";

export const NotificationMonitor = () => {
    const { columns, setSelectedOrder } = useOrdersStore();
    const { addNotification, dismissedOrderIds, rungReminders, notifications, dismissNotification } = useNotificationStore();
    const user = useUserStore(s => s.user);
    const toastedRef = useRef<Set<number | string>>(new Set());

    useEffect(() => {
        const checkReminders = () => {
            const now = Date.now();
            let newFound = false;

            // Gather all currently loaded orders from all columns
            const allLoadedOrders = Object.values(columns).flatMap(col => col.items);

            allLoadedOrders.forEach(order => {
                const processAlert = (timeStr: string, type: AppNotification['type'], label: string, reminder = false) => {
                    if (!timeStr) return;
                    const at = serverTime(timeStr);
                    // Los avisos del sistema también usan el tipo «reminder»: el de una persona se reconoce por su hora
                    const saved = notifications.some(n => n.orderId === order.id && n.type === type && n.reminderAt === (reminder ? at : undefined));
                    const rung = reminder ? rungReminders[order.id] === at : undefined;

                    if (alertDue({ at, dismissedAt: dismissedOrderIds[order.id] || 0, saved, rung }, now)) {
                        const newNotif: AppNotification = {
                            id: Date.now() + order.id + (reminder ? 0.5 : 0), // los dos avisos de un pedido pueden salir a la vez
                            orderId: order.id,
                            orderName: order.name,
                            type,
                            message: `${label}: ${orderNo(order.name)}`,
                            time: timeStr,
                            createdAt: Date.now(),
                            ...(reminder ? { reminderAt: at } : {})
                        };

                        addNotification(newNotif);
                        // El cartel sale una vez por pedido; el de un recordatorio, una vez por cada hora que se le ponga
                        const shown = reminder ? `${order.id}@${at}` : order.id;
                        newFound = true;

                        // Mostrar toast solo una vez por sesión para este pedido
                        if (!toastedRef.current.has(shown)) {
                            // Con nombre fijo: si el cartel del recordatorio anterior sigue en pantalla, no sale otro igual
                            const toastIds = [`aviso-${order.id}`, `recordatorio-${order.id}`];
                            toast.warning(`⏰ ${label}: Orden ${orderNo(order.name)}`, {
                                toastId: toastIds[reminder ? 1 : 0],
                                autoClose: false, // Persistente
                                position: "top-right",
                                onClick: () => {
                                    dismissNotification(order.id);
                                    // Trigger global dialog opening
                                    useNotificationStore.getState().setOpenDialogOrderId(order.id);
                                    toastIds.forEach(id => toast.dismiss(id));
                                }
                            });
                            toastedRef.current.add(shown);
                        }
                    }
                };

                if (order.reminder_at) {
                    processAlert(order.reminder_at, "reminder", "Recordatorio", true);
                }

                if (order.scheduled_for && order.status && (order.status.description === 'Programado para mas tarde' || order.status.description === 'Reprogramado para hoy')) {
                    // Filtrar por rol y asignación
                    // Nota: Admin excluido a petición del cliente
                    let canSee = true;
                    if (user.role?.description === 'Admin') canSee = false;
                    else if (user.role?.description === 'Agencia') canSee = false;
                    else if (user.role?.description === 'Vendedor' && order.agent_id !== user.id) canSee = false;

                    if (canSee) {
                        processAlert(order.scheduled_for, "scheduled", "Contacto/Entrega");
                    }
                }
            });

            if (newFound) {
                const audio = new Audio('/notification_sound.mp3');
                audio.play().catch(e => console.log('Audio feedback blocked by browser until user interaction.'));
            }
        };

        const interval = setInterval(checkReminders, 20000); // Revisar cada 20s
        checkReminders();
        return () => clearInterval(interval);
    }, [columns, dismissedOrderIds, rungReminders, addNotification, notifications, dismissNotification, setSelectedOrder, user]);

    return null;
};
