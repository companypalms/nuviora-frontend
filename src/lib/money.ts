export const fmtMoney = (
  value: number | string,
  currency: string = "USD",
  locale: string = "es-VE" // o "en-US" según tu preferencia
): string => {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "—";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};

/** Euros, como se escriben en todo el panel: "€40,00". */
export const euros = (value: number | string): string => {
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  const n = new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(num));
  return `${num < 0 ? "−" : ""}€${n}`;
};

/** El método de pago cuyo monto se cobra en euros: €1 por cada $1 del pedido (dueño, 16/12/2026). */
export const isEuros = (method?: string | null): boolean => method === "EUROS_EFECTIVO";

type PaidRow = { method?: string | null; amount?: number | string | null };

/** Lo que va en euros de unos pagos. */
export const eurosOf = (payments?: PaidRow[] | null): number =>
  (payments ?? []).filter((p) => isEuros(p.method)).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

/** Lo recibido con sus monedas, sin sumarlas: "€50,00" o "$20,00 y €30,00" (en el total, los euros cuentan €1 por $1). */
export const receivedText = (total: number | string, inEuros: number): string => {
  const dollars = (Number(total) || 0) - inEuros;
  const usd = `$${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(dollars)}`;
  if (inEuros <= 0) return usd;
  return dollars > 0.005 ? `${usd} y ${euros(inEuros)}` : euros(inEuros);
};
