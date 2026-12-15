// src/components/orders/ReturnReasonPicker.tsx
// Plan «.238»: los 4 motivos (Talla, Defecto, No era lo que esperaba, Otro) como botones, uno elegido. Lo usan «Generar orden
// de cambio» (ExchangeDialog) y «Registrar devolución» (RefundDialog). El elegido va en tinta; los demás, con borde. Con el
// teclado se elige con las flechas, como un grupo de opciones (regla 40 de diseño).
import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { lineSx, inkSx, tapSx, useTokens } from "../ui/design";
import { RETURN_REASONS, type ReturnReason } from "../../common/returnReasons";

type Props = {
    value: ReturnReason | "";
    onChange: (value: ReturnReason) => void;
    label: string;
    error?: boolean;
    disabled?: boolean;
};

export const ReturnReasonPicker: React.FC<Props> = ({ value, onChange, label, error = false, disabled = false }) => {
    const t = useTokens();
    const labelId = React.useId();
    const move = (e: React.KeyboardEvent, i: number) => {
        const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!delta) return;
        e.preventDefault();
        const next = RETURN_REASONS[(i + delta + RETURN_REASONS.length) % RETURN_REASONS.length];
        onChange(next.value);
        const group = (e.currentTarget as HTMLElement).parentElement;
        (group?.querySelectorAll("button")[RETURN_REASONS.indexOf(next)] as HTMLButtonElement | undefined)?.focus();
    };

    return (
        <Box>
            <Typography id={labelId} sx={{ fontSize: 15, fontWeight: 600, mb: 1, color: error ? t.red : t.ink }}>{label}</Typography>
            <Box role="radiogroup" aria-labelledby={labelId} sx={{ display: { xs: "grid", sm: "flex" }, gridTemplateColumns: "1fr 1fr", flexWrap: "wrap", gap: 1 }}>
                {RETURN_REASONS.map((r, i) => {
                    const on = value === r.value;
                    return (
                        <Button key={r.value} role="radio" aria-checked={on} tabIndex={on || (!value && i === 0) ? 0 : -1} disabled={disabled}
                            variant={on ? "contained" : "outlined"} disableElevation onClick={() => onChange(r.value)} onKeyDown={(e) => move(e, i)}
                            sx={{ ...(on ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", fontSize: 14, lineHeight: 1.2, px: 1.5,
                                "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            {r.label}
                        </Button>
                    );
                })}
            </Box>
        </Box>
    );
};
