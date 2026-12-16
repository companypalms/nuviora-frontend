// src/components/orders/DoorReasonPicker.tsx
// panel-y-reportes-12: los 8 motivos de por qué no lo recibió («No tenía el dinero», … «Otro») como botones, uno elegido. Lo
// usan «¿Por qué no lo recibió?» (al marcar «Rechazado») y la ventana de cancelar un pedido que ya salió. Mismo modelo que
// ReturnReasonPicker (.249): el elegido en tinta, los demás con borde, 48 px en el celular y, con el teclado, las flechas.
import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { lineSx, inkSx, tapSx, useTokens } from "../ui/design";
import { DOOR_REASONS, type DoorReason } from "../../common/doorReasons";

type Props = {
    value: DoorReason | "";
    onChange: (value: DoorReason) => void;
    label: string;
    error?: boolean;
    disabled?: boolean;
};

export const DoorReasonPicker: React.FC<Props> = ({ value, onChange, label, error = false, disabled = false }) => {
    const t = useTokens();
    const labelId = React.useId();
    const move = (e: React.KeyboardEvent, i: number) => {
        const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!delta) return;
        e.preventDefault();
        const next = DOOR_REASONS[(i + delta + DOOR_REASONS.length) % DOOR_REASONS.length];
        onChange(next.value);
        const group = (e.currentTarget as HTMLElement).parentElement;
        (group?.querySelectorAll("button")[DOOR_REASONS.indexOf(next)] as HTMLButtonElement | undefined)?.focus();
    };

    return (
        <Box>
            <Typography id={labelId} sx={{ fontSize: 15, fontWeight: 600, mb: 1, color: error ? t.red : t.ink }}>{label}</Typography>
            <Box role="radiogroup" aria-labelledby={labelId} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
                {DOOR_REASONS.map((r, i) => {
                    const on = value === r.value;
                    return (
                        <Button key={r.value} role="radio" aria-checked={on} tabIndex={on || (!value && i === 0) ? 0 : -1} disabled={disabled}
                            variant={on ? "contained" : "outlined"} disableElevation onClick={() => onChange(r.value)} onKeyDown={(e) => move(e, i)}
                            sx={{ ...(on ? inkSx(t) : lineSx(t)), ...tapSx, textTransform: "none", fontSize: 14, lineHeight: 1.2, px: 1.5,
                                justifyContent: "flex-start", textAlign: "left", "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                            {r.label}
                        </Button>
                    );
                })}
            </Box>
        </Box>
    );
};
