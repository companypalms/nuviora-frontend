// src/components/orders/custody/ConditionPicker.tsx
// La mercancía mala (dueño, 24/12/2026: «se le debería preguntar a cada agencia: ¿la mercancía llegó buena o llegó mala?… A juro
// debe responderse»): los dos botones de cada pieza que vuelve, en «Por recibir», en la ventana de la mañana y cuando el dueño
// confirma por la agencia. Ninguno viene marcado y el sistema no supone nada: sin respuesta no se confirma (el servidor tampoco).
import { Button, CircularProgress, Stack, Typography } from "@mui/material";
import { CheckRounded, PhotoCameraOutlined } from "@mui/icons-material";
import { inkSx, lineSx, tapSx, useTokens } from "../../ui/design";
import { HOLD, needsPhoto, type Condition, type CustodyPiece } from "./custodyApi";

type PickedPiece = Pick<CustodyPiece, "kind" | "restocks" | "for_driver" | "photo_fresh">;
type PhotoState = "uploading" | "ok" | undefined;

/** Lo que pasa con la pieza según lo que se contesta, en una línea. El dueño, que contesta por la agencia, no toma la foto. */
const whatHappens = (p: PickedPiece, condition: Condition, owner: boolean) => {
    if (owner) {
        if (condition === "good" && p.kind === HOLD) return "Sigue apartada para su pedido.";
        if (condition === "good" && (p.kind !== "exchange" || p.restocks)) return "Vuelve a la venta.";
        return p.for_driver ? "Queda en revisión: no se vende. La revisa el chofer." : "Queda en revisión: no se vende.";
    }
    if (condition === "bad") return p.for_driver ? "Tómale una foto y guárdala aparte. El chofer la revisa y se la lleva." : "Tómale una foto y guárdala aparte. La decide el dueño.";
    if (p.kind === HOLD) return "Sigue apartada para su pedido.";
    if (p.kind !== "exchange") return "Vuelve a la venta.";
    if (p.restocks) return "Tómale una foto. Vuelve a la venta.";
    return p.for_driver ? "Tómale una foto y guárdala aparte. Como el cliente la cambió, el chofer la revisa." : "Tómale una foto y guárdala aparte. Como el cliente la cambió, la revisa el dueño.";
};

export const ConditionPicker = ({ piece, name, value, onChange, disabled, photo, onPhoto, ask = "¿Cómo llegó?" }: {
    piece: PickedPiece; name: string; value: Condition | undefined;
    /** Tocar otra vez la marcada la quita: esa pieza todavía no ha llegado */
    onChange: (v: Condition | undefined) => void;
    disabled?: boolean; photo?: PhotoState;
    /** Sin esto no pide foto (el dueño, que confirma por la agencia) */
    onPhoto?: (file: File | undefined) => void;
    ask?: string;
}) => {
    const t = useTokens();
    const ready = photo === "ok" || !!piece.photo_fresh;
    return (
        <>
            <Typography sx={{ fontSize: 12, color: t.muted, mb: 0.5 }}>{ask}</Typography>
            <Stack direction="row" spacing={1} role="group" aria-label={`${ask} ${name}`}>
                {([["good", "Está buena"], ["bad", "Está mala"]] as const).map(([key, label]) => (
                    <Button key={key} variant={value === key ? "contained" : "outlined"} disableElevation disabled={disabled} aria-pressed={value === key}
                        startIcon={value === key ? <CheckRounded /> : undefined} onClick={() => onChange(value === key ? undefined : key)}
                        sx={{ ...(value === key ? inkSx(t) : lineSx(t)), ...tapSx, flex: 1, minWidth: 0, px: 1, textTransform: "none", whiteSpace: "nowrap", fontSize: 14 }}>
                        {label}
                    </Button>
                ))}
            </Stack>
            {value && <Typography role="status" sx={{ fontSize: 13, color: t.ink, mt: 0.75 }}>{whatHappens(piece, value, !onPhoto)}</Typography>}
            {onPhoto && needsPhoto(piece, value) && (
                <Button component="label" fullWidth variant="outlined" disabled={disabled || photo === "uploading"}
                    startIcon={photo === "uploading" ? <CircularProgress size={14} /> : ready ? <CheckRounded /> : <PhotoCameraOutlined />}
                    sx={{ ...lineSx(t), ...tapSx, textTransform: "none", mt: 0.75 }}>
                    {photo === "uploading" ? "Subiendo la foto…" : ready ? "Foto lista · cambiar" : "Tomar la foto"}
                    <input hidden type="file" accept="image/*" capture="environment" onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ""; }} />
                </Button>
            )}
        </>
    );
};
