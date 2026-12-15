// src/components/company-accounts/MoveOrdersDialog.tsx
// Plan «.236» (dinero-17, dueño 14/12/2026: «al desactivar una cuenta, botón «Pasar sus órdenes abiertas a otra cuenta»»): las
// órdenes abiertas que siguen con una cuenta de pago móvil desactivada pasan a otra cuenta, todas de una vez. Solo el Admin
// (cambiar la cuenta de una orden es suyo). Las que ya le pagaron a esa cuenta se quedan con ella (lo decide el servidor).
import { FC, useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, useMediaQuery } from "@mui/material";
import { Theme } from "@mui/material/styles";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { ICompanyAccount } from "../../interfaces/company-account.types";
import { PAGO_MOVIL_KIND } from "../../lib/paymentAccount";
import { cardSx, geist, inkSx, plural, tapSx, useTokens } from "../ui/design";

type Props = {
    /** La cuenta desactivada, con open_orders. */
    account: ICompanyAccount;
    /** Todas las cuentas de la empresa (de aquí salen las de pago móvil activas). */
    accounts: ICompanyAccount[];
    onClose: () => void;
    /** Se pasaron: la pantalla vuelve a cargar las cuentas. */
    onDone: () => void;
};

/** «spread»: repartir entre las que reciben órdenes; si no, el id de la cuenta elegida. */
type Choice = "spread" | number;

export const MoveOrdersDialog: FC<Props> = ({ account, accounts, onClose, onDone }) => {
    const t = useTokens();
    const phone = useMediaQuery((th: Theme) => th.breakpoints.down("sm"));
    const active = accounts.filter((a) => a.method === PAGO_MOVIL_KIND && a.is_active && a.id !== account.id);
    const receiving = active.filter((a) => a.takes_orders !== false);
    const [choice, setChoice] = useState<Choice | null>(receiving.length > 0 ? "spread" : active[0]?.id ?? null);
    const [saving, setSaving] = useState(false);
    const open = account.open_orders ?? 0;

    const move = async () => {
        if (choice === null) return;
        setSaving(true);
        try {
            const { status, response } = await request(`/company-accounts/${account.id}/move-open-orders`, "POST", { to: choice === "spread" ? null : choice });
            const json = await response.json().catch(() => ({}));
            if (status === 200) {
                toast.success(json.message ?? "Listo.");
                onDone();
            } else {
                toast.error(json.message ?? "No se pudieron pasar las órdenes.");
            }
        } catch (error) {
            console.error(error);
            toast.error("Error al conectar con el servidor");
        } finally {
            setSaving(false);
        }
    };

    const option = (value: Choice, title: string, note?: string) => (
        <Box component="label" key={String(value)} sx={{ ...cardSx(t), display: "block", p: "12px 14px", cursor: "pointer", borderColor: choice === value ? t.ink : t.line, "&:focus-within": { outline: `2px solid ${t.ink}` } }}>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minHeight: 28 }}>
                <input type="radio" name="cuenta-destino" checked={choice === value} onChange={() => setChoice(value)} style={{ width: 18, height: 18, accentColor: t.ink, margin: 0, flex: "none" }} />
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{title}</Typography>
                    {note && <Typography sx={{ fontSize: 13, color: t.muted }}>{note}</Typography>}
                </Box>
            </Stack>
        </Box>
    );

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={phone} PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Pasar sus órdenes abiertas a otra cuenta</DialogTitle>
            <DialogContent>
                <Stack spacing={1.25}>
                    <Typography sx={{ fontSize: 15, overflowWrap: "anywhere" }}>
                        «{account.name}» está desactivada y la {open === 1 ? "tiene 1 orden abierta" : `tienen ${open} órdenes abiertas`}.
                    </Typography>
                    <Typography sx={{ fontSize: 14, color: t.muted, overflowWrap: "anywhere" }}>
                        Las que ya le pagaron a «{account.name}» se quedan con ella. Cada orden lo anota en su historial.
                    </Typography>
                    {active.length === 0 ? (
                        <Alert severity="warning">No hay otra cuenta de pago móvil activa: activa una o crea otra.</Alert>
                    ) : (
                        <>
                            <Typography sx={{ fontSize: 13, fontWeight: 600, color: t.muted, pt: 0.5 }}>¿A qué cuenta?</Typography>
                            {receiving.length > 0 && option("spread", "Repartir entre las que reciben órdenes", "Cada una va a la que menos Bs lleva hoy.")}
                            {active.map((a) => option(a.id, `${a.name}${a.takes_orders === false ? " (pausada)" : ""}`))}
                        </>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
                <Button onClick={onClose} disabled={saving} sx={{ color: t.muted, ...tapSx }}>Ahora no</Button>
                <Button variant="contained" disableElevation onClick={move} disabled={saving || choice === null || open === 0} sx={{ ...inkSx(t), ...tapSx }}>
                    Pasar {plural(open, "orden", "órdenes")}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
