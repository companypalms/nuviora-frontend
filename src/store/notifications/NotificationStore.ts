import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface AppNotification {
    id: number;
    orderId: number;
    orderName: string;
    type: 'reminder' | 'scheduled' | 'novedad' | 'novelty_resolved' | 'assigned' | 'waiting_location';
    message: string;
    time: string;
    createdAt: number;
    /** Solo en el recordatorio que puso una persona: el instante que se le puso (los avisos del sistema también usan el tipo «reminder») */
    reminderAt?: number;
}

export interface AppWhatsAppNotification {
    id: number;
    orderId: number;
    orderName: string;
    message: string;
    time: string;
    createdAt: number;
}

interface NotificationState {
    notifications: AppNotification[];
    dismissedOrderIds: Record<number, number>; // orderId -> timestamp of last dismissal
    openDialogOrderId: number | null; // GLOBAL STATE FOR DIALOG
    rungReminders: Record<number, number>; // orderId -> el último recordatorio que ya sonó (su instante)
    addNotification: (notification: AppNotification) => void;
    dismissNotification: (orderId: number) => void;
    setOpenDialogOrderId: (id: number | null) => void;
    clearAll: () => void;
    
    // WHATSAPP SPECIFIC STATE
    whatsappNotifications: AppWhatsAppNotification[];
    addWhatsAppNotification: (notification: AppWhatsAppNotification) => void;
    dismissWhatsAppNotification: (orderId: number) => void;
    clearAllWhatsApp: () => void;
}

export const useNotificationStore = create<NotificationState>()(
    persist(
        (set) => ({
            notifications: [],
            dismissedOrderIds: {},
            rungReminders: {},
            openDialogOrderId: null,
            whatsappNotifications: [],
            setOpenDialogOrderId: (id) => set({ openDialogOrderId: id }),
            addNotification: (notification) => set((state) => {
                // El recordatorio de una persona ocupa el lugar del que tenía antes ese pedido; los avisos del sistema se quedan
                if (notification.reminderAt !== undefined) {
                    const others = state.notifications.filter(n => !(n.orderId === notification.orderId && n.reminderAt !== undefined));
                    return {
                        notifications: [notification, ...others].slice(0, 50),
                        rungReminders: { ...state.rungReminders, [notification.orderId]: notification.reminderAt }
                    };
                }
                // Avoid duplicates for same order/type if recently notified
                const exists = state.notifications.find(
                    n => n.orderId === notification.orderId && n.type === notification.type && n.reminderAt === undefined
                );
                if (exists) return state;

                return {
                    notifications: [notification, ...state.notifications].slice(0, 50)
                };
            }),
            dismissNotification: (orderId) => set((state) => ({
                notifications: state.notifications.filter(n => n.orderId !== orderId),
                dismissedOrderIds: {
                    ...state.dismissedOrderIds,
                    [orderId]: Date.now()
                }
            })),
            clearAll: () => set({ notifications: [] }),

            // WHATSAPP ACTIONS
            addWhatsAppNotification: (notification) => set((state) => {
                // Avoid duplicates 
                const exists = state.whatsappNotifications.find(n => n.id === notification.id);
                if (exists) return state;

                // Also remove any older notification for the same order to prevent clutter, 
                // but keep the count of unique unread ones (actually, just replacing it is easier)
                const filtered = state.whatsappNotifications.filter(n => n.orderId !== notification.orderId);

                return {
                    whatsappNotifications: [notification, ...filtered].slice(0, 50)
                };
            }),
            dismissWhatsAppNotification: (orderId) => set((state) => ({
                whatsappNotifications: state.whatsappNotifications.filter(n => n.orderId !== orderId)
            })),
            clearAllWhatsApp: () => set({ whatsappNotifications: [] })
        }),
        { name: "notification-storage" }
    )
);
