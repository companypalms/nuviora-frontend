// src/components/finance/SupplierScoreCard.tsx
// «Cómo cumple» (dueño, 14/12/2026: inventario-19, «del proveedor no se mide lo que importa»): la ficha de un proveedor, arriba
// en su ventana de Finanzas › «Proveedores». Responde una pregunta: ¿este proveedor me entrega completo, a tiempo y al precio?
// Tres números de verdad (el marcador), en tinta y sin colores: todavía no hay cortes decididos de qué es bueno o malo. Se mide
// lo que anotaste «por recibir» antes de que llegara; lo que recibe una agencia contando, con el día en que tocaste «Recibir» y
// lo que la agencia contó y firmó (respuesta del dueño, la recomendada). Solo informa: no cambia el plan de compras.
import React from "react";
import { Box, Typography } from "@mui/material";
import { Scoreboard } from "../ui/designParts";
import { cardSx, geist, plural, useTokens } from "../ui/design";
import { SupplierScore, day, money } from "./finance";

/** 92 → «92»; 2,5 → «2,5». */
const n = (v: number) => (Number.isInteger(v) ? String(v) : v.toLocaleString("es-VE", { maximumFractionDigits: 1 }));

export const SupplierScoreCard: React.FC<{ name: string; score: SupplierScore | null | undefined }> = ({ name, score }) => {
    const t = useTokens();
    if (!score) return null;
    const measured = score.measured;
    return (
        <Box sx={{ ...geist, ...cardSx(t), p: { xs: 2, sm: 2.5 } }}>
            <Typography sx={{ fontSize: 13, color: t.muted }}>¿Te entrega completo, a tiempo y al precio?</Typography>
            <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600, mt: 0.25, overflowWrap: "anywhere" }}>Cómo cumple {name}</Typography>
            {measured === 0 ? (
                <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.75 }}>
                    Todavía no hay compras para medir: se mide cuando anotas una compra «por recibir» (o la aprueba el plan) y después la recibes.
                </Typography>
            ) : (
                <Scoreboard tiles={[
                    {
                        label: "Llega completo", value: `${n(score.complete_pct ?? 0)} %`,
                        help: `De lo que le pediste, cuánto llegó. ${score.short === 0 ? "Todas llegaron completas."
                            : `${score.short} de ${plural(measured, "compra", "compras")} ${score.short === 1 ? "llegó incompleta" : "llegaron incompletas"}.`}`,
                    },
                    {
                        label: "Atraso", value: score.late_avg_days === null ? "A tiempo" : `${n(score.late_avg_days)} ${score.late_avg_days === 1 ? "día" : "días"}`,
                        help: score.late === 0 ? (measured === 1 ? "Llegó a tiempo." : `Llegó a tiempo las ${measured} veces.`)
                            : `Cuando llega tarde, cuántos días en promedio. Llegó tarde ${score.late} de ${plural(measured, "vez", "veces")}.`,
                    },
                    {
                        label: "Precio", value: score.price_pct === null ? "—" : Math.abs(score.price_pct) < 0.5 ? "Igual" : `${score.price_pct > 0 ? "+" : "−"}${n(Math.abs(score.price_pct))} %`,
                        help: score.price_usd === null ? "Sin lo que esperabas pagar en dólares: todavía no se puede comparar."
                            : `Lo que cobró por unidad contra lo que esperabas pagar al anotarla «por recibir»: ${score.price_usd > 0 ? "+" : ""}${money(score.price_usd)} en total.`,
                    },
                ]} />
            )}
            {score.overdue.length > 0 && (
                <Typography sx={{ fontSize: 14, mt: 1.5 }}>
                    Ahora: {score.overdue.length === 1
                        ? `1 compra atrasada ${plural(score.overdue[0].days, "día", "días")} (${score.overdue[0].product}, debía llegar el ${day(score.overdue[0].expected_at)}).`
                        : `${score.overdue.length} compras atrasadas: ${score.overdue.map((o) => `${o.product}, ${plural(o.days, "día", "días")}`).join("; ")}.`}
                </Typography>
            )}
            {measured > 0 && (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>
                    Se miden las compras que anotaste «por recibir» antes de que llegaran ({measured}).
                    {score.unmeasured > 0 && ` Las que registraste al llegar no tienen con qué compararse (${score.unmeasured}).`}
                </Typography>
            )}
        </Box>
    );
};
