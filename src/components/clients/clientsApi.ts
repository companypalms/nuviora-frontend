// src/components/clients/clientsApi.ts
// CLIENTE (S4 + S5 + S9 del estudio de la seguridad del inventario, dueño 15/12/2026): «¿Te lo entregaron?», la venta no
// reportada y «Antes de recibir». Las reglas viven en el servidor (app/Services/Clients): aquí solo se leen y se mandan las
// decisiones. La agencia nunca usa nada de esto.
import { request } from "../../common/request";

export type TemplateState = { name: string; active: boolean; status: string };

export type ClientSwitch = {
    key: "question" | "pay";
    label: string;
    on: boolean;
    since: string | null;
    templates: TemplateState[];
    /** Encendido y con todas sus plantillas «Activa» en Meta: manda de verdad. */
    ready: boolean;
    /** CLIENTE (revisión 2): las preguntas de los últimos 7 días que no salieron porque n8n todavía tiene el flujo viejo. */
    n8n_old?: number;
};

export type AlarmMessage = { at: string | null; body: string; media: { link: string | null; type: string | null } | null };

/** Una alarma: el cliente tocó «Sí, me lo entregaron» en un pedido que se canceló (o se rechazó) después de salir. */
export type DeliveryAlarm = {
    id: number;
    order_id: number;
    order: string;
    client: string;
    phone: string | null;
    products: string | null;
    agency: string | null;
    rider: string | null;
    seller: string | null;
    trigger: string;
    cancel_reason: string | null;
    novelty: string | null;
    left_at: string | null;
    cancelled_at: string | null;
    asked_at: string | null;
    answered_at: string | null;
    alarm_at: string | null;
    thanks: string | null;
    piece: string | null;
    piece_back: boolean | null;
    messages: AlarmMessage[];
    leader_finding: string | null;
    leader_finding_label: string | null;
    leader_note: string | null;
    leader_done_at: string | null;
    leader: string | null;
};

/** Lo que ve el dueño para decidir (S5). */
export type UnreportedSale = DeliveryAlarm & {
    signals: { key: string; label: string }[];
    can_charge: boolean;
    sale_price: number;
    payments: { methods: string[]; receipts: number; receipt_status: string[] };
    can_deliver: boolean;
    decision: string | null;
    wait_until: string | null;
    /** Revisión: lo que se cobra si no lo cambias: venta + carreras de una semana ya aprobada − lo ya cobrado por la pieza. */
    suggested?: { sale: number; trips: number; already: number; total: number };
};

/** Un cobro de venta no reportada que todavía no se pagó (se puede deshacer, salvo el que también cerró la pieza). */
export type ChargedSale = { charge_id: number; order: string; agency: string | null; amount: number; can_undo: boolean };

export type OwnerSales = {
    items: UnreportedSale[];
    waiting: UnreportedSale[];
    charged?: ChargedSale[];
    recovered_month: number;
    charged_month: number;
    decisions: Record<string, string>;
};

export type LeaderAlarms = { data: DeliveryAlarm[]; steps: string[]; findings: { key: string; label: string }[] };

export type OrderClientMessages = {
    question: {
        status: "scheduled" | "sent" | "failed" | "skipped";
        due_at: string | null;
        /** CLIENTE (revisión 2): cuándo sale de verdad («cerca de las 14:20», «hoy, al abrir», «al abrir el próximo día de trabajo»). */
        due_label?: string | null;
        sent_at: string | null;
        skip_reason: string | null;
        answer: "yes" | "no" | "wants" | "none" | null;
        answer_label: string | null;
        answered_at: string | null;
        client_wrote: boolean;
        alarm: boolean;
        leader_finding_label: string | null;
        decision: string | null;
        /** .229: el cliente tocó «Todavía lo quiero» y quien lo mira lo puede reabrir en «Llamado 1» (la vendedora del pedido, o el dueño). */
        can_reopen?: boolean;
        /** .229: hasta cuándo, solo para la vendedora del pedido (las 72 horas de la pregunta, «18/12 13:00»); el dueño no tiene plazo. */
        reopen_until?: string | null;
    } | null;
    pay_notice: { status: "pending" | "sent" | "failed" | "skipped"; sent_at: string | null; account: string | null; reason: string | null } | null;
};

type Result<T> = { ok: boolean; data?: T; message?: string; json?: Record<string, unknown> };

const call = async <T,>(url: string, method: "GET" | "POST", body?: unknown): Promise<Result<T>> => {
    try {
        const { status, response } = await request(url, method, body as Record<string, unknown> | undefined);
        const json = await response.json?.().catch(() => ({})) ?? {};
        const ok = status >= 200 && status < 300;

        return { ok, data: json.data, json, message: json.message ?? (ok ? undefined : "No se pudo guardar. Revisa tu conexión e inténtalo otra vez.") };
    } catch {
        return { ok: false, message: "Sin conexión. Revisa tu internet e inténtalo otra vez." };
    }
};

/** Cuando algo cambia (una decisión, «Soltar»), las pantallas que lo muestran se ponen al día. */
export const CLIENTS_EVENT = "nx-clients-changed";
export const clientsChanged = () => window.dispatchEvent(new Event(CLIENTS_EVENT));

export const clientsApi = {
    switches: () => call<{ question: ClientSwitch; pay: ClientSwitch }>("/clients/switches", "GET"),
    toggle: (key: "question" | "pay", on: boolean) => call<ClientSwitch>("/clients/switches", "POST", { key, on }),
    leader: async (): Promise<Result<LeaderAlarms>> => {
        const r = await call<DeliveryAlarm[]>("/delivery-checks/leader", "GET");
        const json = (r.json ?? {}) as Partial<LeaderAlarms>;
        return { ok: r.ok, message: r.message, data: r.ok ? { data: json.data ?? [], steps: json.steps ?? [], findings: json.findings ?? [] } : undefined };
    },
    leaderDone: (id: number, finding: string, note?: string) => call<null>(`/delivery-checks/${id}/leader-done`, "POST", { finding, note }),
    owner: () => call<OwnerSales>("/delivery-checks/owner", "GET"),
    decide: (id: number, decision: string, note?: string, amount?: number | null) =>
        call<null>(`/delivery-checks/${id}/decide`, "POST", { decision, note, ...(amount !== null && amount !== undefined ? { amount } : {}) }),
    release: (chargeId: number) => call<null>(`/agency-holds/${chargeId}/release`, "POST"),
    /** Deshacer el cobro de una venta no reportada (mientras su cierre no se pague): vuelve a «por decidir». */
    undoCharge: (chargeId: number) => call<null>(`/custody/charges/${chargeId}/cancel`, "POST", { reason: "El dueño deshizo el cobro de la venta no reportada" }),
    forOrder: (orderId: number) => call<OrderClientMessages>(`/orders/${orderId}/client-messages`, "GET"),
};
