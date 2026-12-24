// src/components/replenishment/orders.ts
// Lo que comparten las piezas de Reabastecimiento › Pedidos (24/12/2026): qué contestó cada proveedor y lo que falta buscar con otro.
export type Size = { variant_id: number; title: string | null; quantity: number };
export type Answer = "all" | "less" | "none" | "silent";
export type BatchItem = {
    purchase_id: number; product: string; quantity: number; sizes: string; warehouse: string | null; status: string;
    answer: Answer | null; hour: string | null; expected_at: string | null; can_answer: boolean; by_size: Size[];
};
export type Shortage = {
    id: number; product_id: number; product: string; quantity: number; sizes: Size[]; sizes_text: string; reason: Answer; supplier: string; warehouse: string | null;
    unit_cost_usd: number; max_unit_usd: number; trip_date: string | null;
    others: { supplier_id: number; supplier: string; last_cost: number | null; said_no: boolean; over_max: boolean; whatsapp_url: string | null }[];
};

/** "2026-12-09" → "09/12" */
export const dayMonth = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "—");
