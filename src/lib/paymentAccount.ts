import { fmtMoney } from "./money.ts";
import type { IOrderPaymentAccount } from "../interfaces/company-account.types";

/** .60: el método de pago móvil de la orden y el de la cuenta (Tasa y pagos › Cuentas). */
export const PAGO_MOVIL_METHOD = "PAGOMOVIL";
export const PAGO_MOVIL_KIND = "pago_movil";

/** Lo que se usa de una orden (GET /orders/{id}). */
export interface OrderPaymentInfo {
    payments?: { method: string; amount: number | string; rate?: number | string | null }[];
    binance_rate?: number | string;
    payment_account?: IOrderPaymentAccount | null;
    /** .168: pagó por adelantado (formulario de la tienda; .173: o la encomienda que cobró la vendedora): no se le cobra */
    prepaid?: { at: string | null; state: string; source?: string; receipt_missing?: boolean } | null;
    courier_shipment?: boolean | number | null;
    status?: { description?: string } | null;
}

/** Si la orden se paga (en parte o del todo) por pago móvil. */
export const paysByPagoMovil = (order?: OrderPaymentInfo | null): boolean =>
    (order?.payments ?? []).some((p) => p.method === PAGO_MOVIL_METHOD);

/** Lo que el cliente paga por pago móvil, en Bs: cada pago por su tasa (o la de Binance del día si no tiene). */
export const pagoMovilBs = (order?: OrderPaymentInfo | null): number =>
    (order?.payments ?? [])
        .filter((p) => p.method === PAGO_MOVIL_METHOD)
        .reduce((acc, p) => acc + Number(p.amount) * Number(p.rate || order?.binance_rate || 0), 0);

/**
 * .60: lo que va al final de la plantilla que copia la agencia para el motorizado, solo si la orden se paga por pago
 * móvil: los datos de la cuenta de ESA orden (tal como están en la cuenta, en el mismo orden) y el monto en Bs.
 * missing: se paga por pago móvil pero la orden todavía no tiene cuenta (quien copia ve un aviso).
 * .244 (dinero-17, dueño 14/12/2026: «la plantilla de la agencia nunca muestra una cuenta desactivada»): si la cuenta de
 * la orden está desactivada, en lugar de sus datos dice «pide la cuenta a la vendedora», con el monto (inactive: el aviso).
 */
export const pagoMovilBlock = (order?: OrderPaymentInfo | null): { text: string; missing: boolean; inactive?: boolean } => {
    // .168: ya pagó por adelantado: el motorizado no le cobra (ni le da los datos de la cuenta). .173: también la encomienda
    // que cobró la vendedora, con el método que sea
    // 23/12/2026: si terminó «Cancelado» o «Rechazado», no hay nada que cobrar ni que no cobrar
    if (order?.prepaid && ["Cancelado", "Rechazado"].includes(order.status?.description ?? "")) return { text: "", missing: false };
    // Dueño, 28/12/2026: dice que está pagado y no hay comprobante: no se le dice «NO COBRAR» al motorizado
    if (order?.prepaid?.receipt_missing) {
        return { text: order.courier_shipment ? "\n\n⚠️ *FALTA EL COMPROBANTE DEL PAGO: todavía no la mandes*"
            : "\n\n⚠️ *FALTA EL COMPROBANTE DEL PAGO: pregúntale a la vendedora antes de cobrar*", missing: false };
    }
    if (order?.prepaid) {
        return { text: order.prepaid.source === "seller" ? "\n\n✅ *YA PAGÓ POR ADELANTADO: NO COBRAR*" : "\n\n✅ *YA PAGÓ POR ADELANTADO (pago móvil): NO COBRAR*", missing: false };
    }
    if (!paysByPagoMovil(order)) return { text: "", missing: false };
    const account = order?.payment_account ?? null;
    if (!account) return { text: "", missing: true };
    const bs = pagoMovilBs(order);
    if (!account.is_active) {
        return {
            text: `\n\n📲 *PAGO MÓVIL:* pide la cuenta a la vendedora${bs > 0 ? `\n💰 *Monto a pagar:* ${fmtMoney(bs, "VES")}` : ""}`,
            missing: false,
            inactive: true,
        };
    }
    const lines = account.details.map((d) => `${d.label}: ${d.value}`).join("\n");
    return {
        text: `\n\n📲 *PAGO MÓVIL (datos para el cliente):*\n${lines}${bs > 0 ? `\n💰 *Monto a pagar:* ${fmtMoney(bs, "VES")}` : ""}`,
        missing: false,
    };
};
