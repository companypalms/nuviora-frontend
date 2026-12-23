// src/pages/admin/ReceiptReview.tsx
// Comprobantes por revisar (Fran, 2026-10-03): los que la IA marcó porque no cuadran con el pago, no se leen,
// tienen dudas o no se pudieron revisar. Fran abre la orden, mira la foto y lo aprueba si está bien.
// .234 (dueño, 14/12/2026 y 15/12/2026). La pregunta: «¿Qué comprobante frena una entrega y cómo lo libero?»
// - Primero, con su punto rojo y «Frena la entrega» (en «observe», ámbar: «Frenaría la entrega»), lo que frena; su filtro va
//   primero. Cada tarjeta trae «Aprobar» en tinta (el pago con la tasa rara o a otra cuenta, solo el Admin). Entran los
//   «Revisando» atascados (filtro «Sin revisar»). «Revisar otra vez» sigue en el pedido.
// - Arriba, el modo de la revisión: lo cambia o lo apaga solo el Admin (P3: manda sobre el servidor; al publicar, «enforce»).
// - Revisión de la .234 (15/12/2026): el comprobante de un pedido ya «Entregado» no frena nada (el servidor lo dice); fuera
//   de «Frena la entrega», si la tasa rara frena alguno, el filtro se llama «Frena o frenaría la entrega»; el diálogo del modo
//   recuerda que la tasa rara frena igual.
// Pantalla de antes: las piezas nuevas van con el diseño nuevo (secciones/diseno › regla 3).
// Efectivo sin validar, paso 1 (dueño, 17/12/2026): el servidor deja fuera de esta cola los pedidos solo en dólares y/o
// bolívares en efectivo; una línea gris bajo el título lo dice.
import React, { useEffect, useState } from "react";
import {
    Box, Button, Card, CardContent, CardMedia, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Stack, TextField,
    ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import { CheckCircleRounded, RefreshRounded } from "@mui/icons-material";
import moment from "moment";
import { toast } from "react-toastify";
import { PageLayout } from "../../components/ui/SectionTabsPage";
import { DescripcionDeVista } from "../../components/ui/content/DescripcionDeVista";
import { Loading } from "../../components/ui/content/Loading";
import { OrderDialog } from "../../components/orders/OrderDialog";
import { request } from "../../common/request";
import { useValidateSession } from "../../hooks/useValidateSession";
import { orderNo } from "../../lib/functions";
import { useUserStore } from "../../store/user/UserStore";
import { cardSx, inkSx, lineSx, tapSx, useTokens } from "../../components/ui/design";
import { Dot } from "../../components/ui/designParts";
import { approvable, ReceiptCheckView, statusMeta, useCanApprove } from "../../components/orders/receipt-checks/receiptChecks";
import { ApproveReceiptDialog } from "../../components/orders/receipt-checks/ReceiptCheckViews";

type Row = ReceiptCheckView & {
    created_at: string | null;
    receipt_url: string | null;
    /** .234: frena (o frenaría, en «observe») la entrega; blocks_now: la frena hoy */
    blocks?: boolean;
    blocks_now?: boolean;
    order: { id: number; name: string; status: string | null; agent: string | null; agency: string | null; total: number };
};

type Mode = "enforce" | "observe" | "off";
type ModeState = { mode: Mode; chosen: Mode | null; env: string; key: boolean; since: string | null };

type Filter = "blocks" | "all" | "fail" | "unreadable" | "warning" | "error";

const MODE_TEXT: Record<Mode, { label: string; line: string }> = {
    enforce: { label: "Frena la entrega", line: "La revisión frena «Entregado» si el comprobante no está bien." },
    observe: { label: "Solo avisa", line: "La revisión marca los comprobantes, pero no frena la entrega por ellos." },
    off: { label: "Apagada", line: "La revisión automática de comprobantes está apagada: nadie los lee ni los compara." },
};

/** .234: el modo de la revisión, arriba. Solo el Admin lo cambia (queda en la auditoría). */
const ModeCard: React.FC<{ state: ModeState; onChanged: (s: ModeState) => void }> = ({ state, onChanged }) => {
    const t = useTokens();
    const isAdmin = useUserStore((s) => s.user.role?.description) === "Admin";
    const [next, setNext] = useState<Mode | null>(null);
    const [busy, setBusy] = useState(false);
    const color = state.mode === "enforce" ? t.red : state.mode === "observe" ? t.amber : t.gray;
    const save = async () => {
        if (!next) return;
        setBusy(true);
        try {
            const { status, response } = await request("/receipt-checks/mode", "PUT", { mode: next });
            const data = await response.json().catch(() => null);
            if (status === 200) {
                toast.success(data?.message ?? "Listo");
                onChanged(data.mode_state);
                setNext(null);
            } else {
                toast.error(data?.message ?? "No se guardó");
            }
        } catch {
            toast.error("Error de conexión");
        } finally {
            setBusy(false);
        }
    };
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, mt: 2 }}>
            <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} alignItems={{ sm: "center" }} justifyContent="space-between">
                <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" gap={0.75} alignItems="center">
                        <Dot color={color} />
                        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Revisión de comprobantes: {MODE_TEXT[state.mode].label}</Typography>
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                        {MODE_TEXT[state.mode].line}
                        {state.since && state.chosen ? ` Desde el ${moment(state.since).format("DD/MM hh:mm A")}.` : ""}
                        {!state.key && " Falta la clave de OpenAI: queda apagada aunque elijas otra cosa."}
                        {" "}La tasa rara del formulario frena la entrega en cualquier modo.
                    </Typography>
                </Box>
                {isAdmin && (
                    <TextField select size="small" label="Cambiar" value={state.chosen ?? ""} onChange={(e) => setNext(e.target.value as Mode)}
                        sx={{ minWidth: 200, "& .MuiInputBase-root": { borderRadius: "10px" } }} SelectProps={{ displayEmpty: true }}>
                        {state.chosen === null && <MenuItem value="" disabled>Lo que diga el servidor ({state.env})</MenuItem>}
                        {(["enforce", "observe", "off"] as Mode[]).map((m) => <MenuItem key={m} value={m}>{MODE_TEXT[m].label}</MenuItem>)}
                    </TextField>
                )}
            </Stack>
            <Dialog open={!!next} onClose={() => setNext(null)} fullWidth maxWidth="xs">
                <DialogTitle>¿Pasar la revisión a «{next ? MODE_TEXT[next].label : ""}»?</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">{next ? MODE_TEXT[next].line : ""}</Typography>
                    {/* revisión de la .234 (15/12/2026): lo que no cambia con el modo */}
                    {next && next !== "enforce" && (
                        <Typography variant="body2" sx={{ mt: 1 }}>La tasa rara del formulario sigue frenando «Entregado» hasta que apruebes el pago.</Typography>
                    )}
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Vale al instante, para todos, y queda en la auditoría.</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setNext(null)} sx={{ ...lineSx(t), ...tapSx }} variant="outlined">Cancelar</Button>
                    <Button onClick={save} disabled={busy} variant="contained" disableElevation sx={{ ...inkSx(t), ...tapSx }}>Cambiar</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export const ReceiptReview: React.FC<{ isEmbedded?: boolean }> = ({ isEmbedded }) => {
    const { loadingSession, isValid } = useValidateSession();
    const t = useTokens();
    const canApprove = useCanApprove();
    const [rows, setRows] = useState<Row[]>([]);
    const [mode, setMode] = useState("off");
    const [modeState, setModeState] = useState<ModeState | null>(null);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState<Filter | null>(null);
    const [openOrderId, setOpenOrderId] = useState<number | null>(null);
    const [approving, setApproving] = useState<Row | null>(null);

    const load = async () => {
        setLoading(true);
        try {
            const { status, response } = await request("/receipt-checks", "GET");
            if (status === 200) {
                const data = await response.json();
                const list: Row[] = data.checks ?? [];
                setRows(list);
                setMode(data.mode ?? "off");
                setModeState(data.mode_state ?? null);
                // .234: arranca en «Frena la entrega» si hay alguno
                setFilter((f) => f ?? (list.some((r) => r.blocks) ? "blocks" : "all"));
            } else {
                toast.error("No se pudieron cargar los comprobantes");
            }
        } catch {
            toast.error("Error de conexión");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isValid) load();
    }, [isValid]);

    if (loadingSession || !isValid) return <Loading />;

    const enforce = mode === "enforce";
    // revisión de la .234 (15/12/2026): fuera de «Frena la entrega», la tasa rara frena igual (en rojo): el filtro lo dice
    const someNow = rows.some((r) => r.blocks_now);
    const blockLabel = enforce ? "Frena la entrega" : someNow ? "Frena o frenaría la entrega" : "Frenaría la entrega";
    // «Sin revisar» incluye los «Revisando» atascados
    const statusOf = (r: Row) => (r.status === "pending" ? "error" : r.status);
    const matches = (r: Row, f: Filter) => (f === "all" ? true : f === "blocks" ? !!r.blocks : statusOf(r) === f);
    const filters: { value: Filter; label: string }[] = [
        { value: "blocks", label: blockLabel },
        { value: "all", label: "Todos" },
        { value: "fail", label: "No cuadran" },
        { value: "unreadable", label: "No se leen" },
        { value: "warning", label: "Con dudas" },
        { value: "error", label: "Sin revisar" },
    ];
    const current = filter ?? "all";
    const shown = rows.filter((r) => matches(r, current));

    return (
        <PageLayout isEmbedded={isEmbedded}>
            <Box sx={{ p: 2 }}>
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <DescripcionDeVista
                            title="Comprobantes por revisar"
                            description="La IA lee cada comprobante y lo compara con el pago y con las cuentas de la empresa. Primero, los que frenan una entrega (en rojo) o la frenarían si la revisión frenara (en ámbar). Si el pago está bien, toca «Aprobar»; para ver el pedido o revisarlo otra vez, toca su número."
                        />
                        {/* Efectivo sin validar (paso 1, regla 106 de secciones/dinero): la línea gris bajo el título */}
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: -1.5, mb: 2 }}>
                            Los pedidos pagados solo en dólares o bolívares en efectivo no pasan por aquí. Los de euros en efectivo, tampoco, si los lleva una agencia.
                        </Typography>
                    </Box>
                    <Button startIcon={<RefreshRounded />} onClick={load} disabled={loading} sx={{ textTransform: "none", flexShrink: 0 }}>
                        Actualizar
                    </Button>
                </Box>

                {modeState && <ModeCard state={modeState} onChanged={(s) => { setModeState(s); load(); }} />}

                <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={current}
                    onChange={(_, v) => v && setFilter(v)}
                    sx={{ mt: 2, flexWrap: "wrap", "& .MuiToggleButton-root": { textTransform: "none" } }}
                    aria-label="Filtrar comprobantes"
                >
                    {filters.map((f) => (
                        <ToggleButton key={f.value} value={f.value}>
                            {f.value === "blocks" && <Box component="span" sx={{ mr: 0.75, display: "inline-flex" }}><Dot color={enforce || someNow ? t.red : t.amber} size={8} /></Box>}
                            {f.label} ({rows.filter((r) => matches(r, f.value)).length})
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>

                {loading && rows.length === 0 ? (
                    <Loading />
                ) : shown.length === 0 ? (
                    <Box role="status" sx={{ textAlign: "center", py: 10, opacity: 0.6 }}>
                        <CheckCircleRounded color="success" sx={{ fontSize: 56, mb: 1 }} />
                        <Typography variant="h6">{current === "blocks" ? "Ningún comprobante frena una entrega." : "No hay comprobantes por revisar"}</Typography>
                    </Box>
                ) : (
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        {shown.map((r) => {
                            const meta = statusMeta(r);
                            const stuck = r.status === "pending" && !!r.stuck;
                            const canDo = approvable(r) && canApprove(r);
                            return (
                                <Grid key={r.id} size={{ xs: 12, md: 6, xl: 4 }}>
                                    <Card elevation={0} sx={{ borderRadius: 3, border: "1px solid", borderColor: "divider", height: "100%", display: "flex" }}>
                                        {r.receipt_url && (
                                            <CardMedia
                                                component="img"
                                                image={r.receipt_url}
                                                alt={`Comprobante de ${orderNo(r.order.name)}`}
                                                onClick={() => window.open(r.receipt_url!, "_blank")}
                                                sx={{ width: 96, minWidth: 96, objectFit: "cover", cursor: "zoom-in", bgcolor: "action.hover" }}
                                            />
                                        )}
                                        <CardContent sx={{ flex: 1, minWidth: 0 }}>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                                                <Button onClick={() => setOpenOrderId(r.order.id)} sx={{ p: 0, minWidth: 0, textTransform: "none", fontWeight: "bold", fontSize: "1.05rem" }}>
                                                    {orderNo(r.order.name)}
                                                </Button>
                                                <Chip size="small" color={stuck ? "default" : meta.color} label={stuck ? "Revisando (atascado)" : meta.short} />
                                                {r.kind_label && <Chip size="small" variant="outlined" label={r.kind_label} />}
                                            </Box>
                                            {r.blocks && (
                                                <Stack direction="row" gap={0.75} alignItems="center" sx={{ mt: 0.5 }}>
                                                    <Dot color={r.blocks_now ? t.red : t.amber} size={8} />
                                                    <Typography sx={{ fontSize: 13, fontWeight: 600, color: r.blocks_now ? t.red : t.ink }}>
                                                        {r.blocks_now ? "Frena la entrega" : "Frenaría la entrega"}
                                                    </Typography>
                                                </Stack>
                                            )}
                                            <Typography variant="caption" color="text.secondary" display="block">
                                                {[r.order.status, r.order.agent && `Vendedora: ${r.order.agent}`, r.order.agency && `Agencia: ${r.order.agency}`].filter(Boolean).join(" · ")}
                                            </Typography>
                                            <Stack component="ul" spacing={0.25} sx={{ m: 0, mt: 1, pl: 2.5 }}>
                                                {stuck && <Typography component="li" variant="body2">Lleva más de 5 minutos revisándose.</Typography>}
                                                {(r.error ? [{ level: "warning", text: r.error }] : r.issues).map((issue, i) => (
                                                    <Typography component="li" variant="body2" key={i} fontWeight={issue.level === "fail" ? 600 : 400}>
                                                        {issue.text}
                                                    </Typography>
                                                ))}
                                            </Stack>
                                            {r.created_at && (
                                                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                                                    Subido el {moment(r.created_at).format("DD/MM hh:mm A")}
                                                </Typography>
                                            )}
                                            {canDo && (
                                                <Button variant="contained" disableElevation onClick={() => setApproving(r)} sx={{ ...inkSx(t), ...tapSx, mt: 1.25, textTransform: "none" }}>
                                                    Aprobar
                                                </Button>
                                            )}
                                            {approvable(r) && !canDo && r.admin_only_approve && (
                                                <Typography sx={{ fontSize: 13, color: t.muted, mt: 1 }}>{r.admin_only_approve}</Typography>
                                            )}
                                        </CardContent>
                                    </Card>
                                </Grid>
                            );
                        })}
                    </Grid>
                )}
            </Box>

            <ApproveReceiptDialog orderId={approving?.order.id ?? null} check={approving} onClose={() => setApproving(null)} onApproved={load} />

            {openOrderId && (
                <OrderDialog
                    id={openOrderId}
                    open={!!openOrderId}
                    setOpen={(val) => {
                        if (!val) {
                            setOpenOrderId(null);
                            load();
                        }
                    }}
                />
            )}
        </PageLayout>
    );
};
