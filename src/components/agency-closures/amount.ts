// src/components/agency-closures/amount.ts
/**
 * El monto que se escribió: «1.500,50», «1,500.50», «1500,5», «1500.50» o «1.500» (mil quinientos). Con coma y punto, el último es el
 * decimal. Si no se entiende (más de dos decimales, dos comas…), NaN: la casilla sale en rojo en vez de guardar otro monto.
 */
export const readAmount = (text: string): number => {
    const s = text.trim();
    const comma = s.lastIndexOf(","), dot = s.lastIndexOf(".");
    let plain = s;
    if (comma >= 0 && dot >= 0) plain = comma > dot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    else if (comma >= 0) plain = s.replace(",", ".");
    else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) plain = s.replace(/\./g, "");
    return /^\d+(\.\d{1,2})?$/.test(plain) ? Number(plain) : NaN;
};
