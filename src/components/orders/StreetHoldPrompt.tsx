// S1 «Antes de salir» (dueño, 15/12/2026, con la opción recomendada: «Volver a salir otro día pide confirmar primero»): la
// ventana chica que sale cuando la agencia vuelve a sacar un pedido que volvió de la calle sin que nadie confirmara su pieza.
// La pregunta: ¿está aquí la pieza? «Sí, está aquí» la confirma y el pedido sale con ella. «No ha vuelto» se la pasa al dueño
// como pieza que no volvió (la tiene el motorizado de antes) y el pedido sale igual. «Volver» no cambia nada. Se monta una
// sola vez, en App; la abre askStreetHold (streetHold.ts) desde sendOrderStatus.
// Revisión de la S1 (15/12/2026): también antes de marcar «Entregado» la re-entrega desde «Novedad Solucionada» (delivering:
// «¿volvió a la bodega?»); cada pieza dice lo que la agencia respondió antes en la ventana de la mañana; y si no hay otra pieza
// de esa talla en el estante, no se ofrece «No ha vuelto»: el pedido sale cuando el motorizado traiga la suya.
import { Box, Button, Dialog, Stack, Typography } from "@mui/material";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { NO_RIDER } from "./custody/custodyApi";
import { useStreetHoldPrompt, type StreetHoldAnswer } from "./streetHold";

export const StreetHoldPrompt = () => {
    const t = useTokens();
    const { ask, resolve } = useStreetHoldPrompt();

    const finish = (answer: StreetHoldAnswer | null) => {
        useStreetHoldPrompt.setState({ ask: null, resolve: null });
        resolve?.(answer);
    };

    if (!ask) return null;
    const many = ask.pieces.length > 1 || ask.pieces.some((p) => p.quantity > 1);
    const delivering = !!ask.delivering;
    const canNotBack = ask.notBack !== false;
    const who = ask.pieces[0]?.rider ?? "el motorizado";

    return (
        <Dialog open onClose={() => finish(null)} fullWidth maxWidth="xs" aria-labelledby="street-hold-title" aria-describedby="street-hold-help"
            PaperProps={{ sx: { ...geist, borderRadius: "12px", p: { xs: 2, sm: 3 }, m: 2, width: "calc(100% - 32px)" } }}>
            <Typography id="street-hold-title" component="h2" sx={{ fontSize: 20, fontWeight: 600, overflowWrap: "anywhere" }}>{ask.message}</Typography>
            <Typography id="street-hold-help" sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                Este pedido ya salió y volvió sin entregarse, y nadie confirmó que {many ? "sus piezas regresaron" : "su pieza regresó"} a la bodega.
                {delivering
                    ? ` Antes de marcarlo entregado, dinos si ${many ? "volvieron" : "volvió"} después de la novedad.`
                    : ` Antes de que salga otra vez, dinos si ${many ? "están" : "está"} aquí.`}
            </Typography>

            <Box component="ul" aria-label="Piezas por confirmar" sx={{ listStyle: "none", p: 0, m: 0, mt: 1.5 }}>
                {ask.pieces.map((p) => (
                    <Box component="li" key={p.case_id} sx={{ borderTop: `1px solid ${t.line}`, py: 1 }}>
                        <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>
                            {p.product}{p.size ? ` · talla ${p.size}` : ""}{p.quantity > 1 ? ` · ${p.quantity} piezas` : ""}
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: t.ink, overflowWrap: "anywhere" }}>
                            {p.rider ? <>Salió con <b>{p.rider}</b></> : NO_RIDER}{p.left ? ` · ${p.left}` : ""}
                        </Typography>
                        {p.said && (
                            <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>Antes respondiste: {p.said}.</Typography>
                        )}
                    </Box>
                ))}
            </Box>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2 }}>
                <Button variant="contained" disableElevation onClick={() => finish("here")} fullWidth
                    sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                    {delivering ? `Sí, ${many ? "volvieron" : "volvió"}` : `Sí, ${many ? "están aquí" : "está aquí"}`}
                </Button>
                {canNotBack && (
                    <Button variant="outlined" onClick={() => finish("not_back")} fullWidth
                        sx={{ ...lineSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                        No ha vuelto
                    </Button>
                )}
            </Stack>
            <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ mt: 1.5 }}>
                <Box sx={{ mt: "5px" }}><Dot color={t.amber} size={8} /></Box>
                <Typography sx={{ fontSize: 13, color: t.ink }}>
                    {!canNotBack
                        ? `No hay otra de esa talla en el estante: si ${who} todavía no la trae, el pedido sale cuando la traiga. Cuando llegue, responde «Sí».`
                        : delivering
                            ? `Si no ha vuelto, se entregó con otra pieza del estante: le avisamos al dueño que ${who} todavía tiene la suya.`
                            : `Si no ha vuelto, el pedido sale igual con otra pieza del estante, y le avisamos al dueño que ${who} todavía tiene la suya.`}
                </Typography>
            </Stack>
            <Box sx={{ mt: 1.5, textAlign: "right" }}>
                <TextAction onClick={() => finish(null)} sx={{ fontSize: 13 }}>Volver sin cambiar nada</TextAction>
            </Box>
        </Dialog>
    );
};
