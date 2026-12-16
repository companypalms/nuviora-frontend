// src/components/finance/purchase.ts
// La compra del ingreso de inventario (Módulo 4 de Fran, §9, §16, R6): su estado en el formulario, cuándo está completa,
// lo que se manda al backend y la subida del comprobante. La pantalla es PurchaseFields.tsx.
// inventario-19: «Costos de traerla» (flete, aduana, agente), opcionales al registrar o recibir la compra: con monto, la cuenta
// de donde se pagaron es obligatoria (y la tasa, en bolívares).
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { MoneyValue } from "./MoneyFields";
import { PaymentType, num, toUsd } from "./finance";

export type PurchaseValue = {
    enabled: boolean; supplierId: string; money: MoneyValue; paymentType: PaymentType | ""; dueDate: string; terms: string;
    accountId: string; receipt: File | null;
    landed: MoneyValue; landedAccountId: string; landedNote: string; // inventario-19: los costos de traerla
};

export const emptyLanded = (): MoneyValue => ({ amount: "", currency: "USD", rate: "" });

export const emptyPurchase = (): PurchaseValue => ({
    enabled: true, supplierId: "", money: { amount: "", currency: "USD", rate: "" }, paymentType: "", dueDate: "", terms: "", accountId: "", receipt: null,
    landed: emptyLanded(), landedAccountId: "", landedNote: "",
});

/** Los costos de traerla: vacíos o en 0, nada; con monto, en dólares válidos y con la cuenta de donde se pagaron. */
export const landedReady = (landed: MoneyValue | undefined, accountId: string | undefined) => {
    if (!landed || landed.amount.trim() === "" || num(landed.amount) === 0) return true;
    return num(landed.amount) > 0 && toUsd(landed.amount, landed.currency, landed.rate) !== null && !!accountId;
};

/** Lo que se manda de los costos de traerla (con 0, el servidor los quita). */
export const landedPayload = (landed: MoneyValue | undefined, accountId: string | undefined, note: string | undefined) => {
    if (!landed || landed.amount.trim() === "" || num(landed.amount) === 0) return {};
    return {
        landed_amount: num(landed.amount), landed_currency: landed.currency,
        ...(landed.currency === "VES" ? { landed_rate: num(landed.rate) } : {}),
        ...(accountId ? { landed_account_id: Number(accountId) } : {}),
        ...(note?.trim() ? { landed_note: note.trim() } : {}),
    };
};

/** Si la sección está apagada no pide nada; si está prendida, pide proveedor, costo, tasa en Bs y cómo se paga. */
export const purchaseReady = (v: PurchaseValue) => !v.enabled || (
    v.supplierId !== "" && toUsd(v.money.amount, v.money.currency, v.money.rate) !== null && v.paymentType !== ""
    && (v.paymentType !== "credit" || v.dueDate !== "") && (v.paymentType !== "cash" || v.accountId !== "")
    && landedReady(v.landed, v.landedAccountId)
);

/** Compra por recibir (Módulo 5, §16, R3): proveedor, costo esperado y la fecha en que llega. Sin forma de pago. */
export const pendingPurchaseReady = (v: PurchaseValue, expectedAt: string) =>
    v.supplierId !== "" && toUsd(v.money.amount, v.money.currency, v.money.rate) !== null && expectedAt !== "";

export const pendingPurchasePayload = (v: PurchaseValue, expectedAt: string) => ({
    supplier_id: Number(v.supplierId),
    total_amount: num(v.money.amount),
    currency: v.money.currency,
    ...(v.money.currency === "VES" ? { rate: num(v.money.rate) } : {}),
    expected_at: expectedAt,
});

export const purchasePayload = (v: PurchaseValue) => ({
    supplier_id: Number(v.supplierId),
    total_amount: num(v.money.amount),
    currency: v.money.currency,
    ...(v.money.currency === "VES" ? { rate: num(v.money.rate) } : {}),
    payment_type: v.paymentType,
    ...(v.paymentType === "credit" ? { due_date: v.dueDate, terms: v.terms.trim() || null } : {}),
    ...(v.paymentType === "cash" && v.accountId ? { financial_account_id: Number(v.accountId) } : {}),
    ...landedPayload(v.landed, v.landedAccountId, v.landedNote),
});

/** Después del ingreso: el comprobante de la compra, si el Admin lo adjuntó. */
export const uploadPurchaseReceipt = async (purchaseId: number, file: File) => {
    const body = new FormData();
    body.append("receipt", file);
    const { status } = await request(`/finance/purchases/${purchaseId}/receipt`, "POST", body);
    if (status >= 400) toast.warn("La compra quedó registrada, pero no se pudo subir el comprobante. Súbelo desde Finanzas › Proveedores.");
};
