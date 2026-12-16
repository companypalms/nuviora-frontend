// src/components/orders/clientHistory.ts
// negocio-3 (dueño, 14/12/2026): el historial del cliente de una tarjeta («3 pedidos antes: 1 entregado, 2 rechazados en la
// puerta» y, si rechazó, el aviso). Lo traen las listas de «Órdenes» y de la vista simple (client_history de cada pedido) y el
// chat de «WhatsApp CRM» (history). Una tarjeta que llega en vivo no lo trae (el evento también va al canal de la agencia): el
// panel lo pide aparte, una sola vez por pedido (GET /orders/{id}/client-history). Lo ven la vendedora, el Admin, el Gerente y
// el Master; la agencia y el repartidor no.
import { request } from "../../common/request";

export type ClientHistory = {
    total: number;
    delivered: number;
    rejected: number;
    cancelled: number;
    open: number;
    text: string;
    warning: string | null;
};

const ROLES = ["Admin", "Gerente", "Master", "Vendedor"];

export const seesClientHistory = (role?: string | null) => ROLES.includes(role ?? "");

const asked = new Set<number>();

/**
 * El historial de un pedido que llegó en vivo. undefined si ya se pidió antes o falló (no cambia nada en la tarjeta); null si el
 * cliente no tiene otros pedidos.
 */
export const loadClientHistory = async (orderId: number): Promise<ClientHistory | null | undefined> => {
    if (!orderId || asked.has(orderId)) return undefined;
    asked.add(orderId);
    try {
        const { status, response } = await request(`/orders/${orderId}/client-history`, "GET");
        if (status !== 200) return undefined;
        const data = await response.json();
        return (data?.client_history as ClientHistory | null) ?? null;
    } catch {
        return undefined;
    }
};
