// src/components/calendar/TaskRow.tsx
// .107 "Tu día": una cosa de la lista. El agarre para arrastrarla (si se puede), la casilla, qué es, por qué va ahí y
// cuánto toma ("5 min": se cambia con un toque). "Cómo y por qué" abre lo demás: el detalle, cada vendedora o agencia con
// su monto, los botones de siempre ("Ir a conciliación", "Registrar pago") y por qué importa. En el menú ⋮: hacerla
// ahora, subir o bajar (lo mismo que arrastrar, para quien no puede o no quiere arrastrar), descartarla hoy y editar la nota.
// .250: en los pagos al equipo, cada vendedora (o líder) trae «Registrar pago» o, ya pagada, «Pagado…» con «Anular»;
// la tarea se tilda sola (la casilla abre «Registrar pago» y, sin nada que pagar todavía, queda apagada: «Se tilda sola»).
import React, { FC, useState } from "react";
import { Box, Button, ButtonBase, Checkbox, Collapse, IconButton, ListItemIcon, Menu, MenuItem, Stack, Typography } from "@mui/material";
import CheckRounded from "@mui/icons-material/CheckRounded";
import DragIndicatorRounded from "@mui/icons-material/DragIndicatorRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import FlagRounded from "@mui/icons-material/FlagRounded";
import MoreVertRounded from "@mui/icons-material/MoreVertRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import ArrowUpwardRounded from "@mui/icons-material/ArrowUpwardRounded";
import ArrowDownwardRounded from "@mui/icons-material/ArrowDownwardRounded";
import RemoveRounded from "@mui/icons-material/RemoveRounded";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { request } from "../../common/request";
import { cardSx, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { CalendarItem, TeamPaid, TeamPayTarget, addDays, isAutoDone, isClosed, isDecisions, locked, Priority, markLine, payTarget, shortDate, teamTarget, weekdayOf, whereOf } from "./calendar";

/**
 * Por qué se corrió (como Schedule::movedText del servidor): «El 15/11 cae domingo: se adelantó al sábado». Ajuste del
 * 15/12/2026: un feriado (o un domingo que saltó un feriado) dice a qué día: «El 25/12 es feriado: se adelantó al mié 23/12».
 */
const movedText = (due: string, date: string): string => {
    const day = shortDate(due).split(" ")[1];
    const earlier = date < due;
    if (weekdayOf(due) === 7 && (date === addDays(due, -1) || date === addDays(due, 1))) {
        return `El ${day} cae domingo: ${earlier ? "se adelantó al sábado" : "pasó al lunes"}`;
    }
    return `El ${day} ${weekdayOf(due) === 7 ? "cae domingo" : "es feriado"}: ${earlier ? "se adelantó al" : "pasó al"} ${shortDate(date)}`;
};
import { AngleDecisionDialog } from "./AngleDecisionDialog";
import { OwnerReviewDialog } from "../meta-ads/ownerReview";
import { SecurityAlarmsDialog } from "../inventory/alarms/SecurityAlarmsDialog";
import { ForgottenTransfersDialog } from "./ForgottenTransfersDialog";
import { ItemParts } from "./ItemParts";
import { PlanChip, PlanPatch, PlanPopover, Scope } from "./PlanMenu";

export type RowHandlers = {
    onDone: (item: CalendarItem) => void;
    onUndo: (item: CalendarItem) => void;
    onDismiss: (item: CalendarItem) => void;
    onEdit: (item: CalendarItem) => void;
    onPay: (item: CalendarItem, recurringId: number) => void;
    /** .250: «Registrar pago» a una vendedora o al líder de editores, y «Anular» su pago. */
    onTeamPay: (item: CalendarItem, target: TeamPayTarget) => void;
    onTeamVoid: (item: CalendarItem, paid: TeamPaid, name: string) => void;
    onPlan: (item: CalendarItem, patch: PlanPatch) => void;
    /** 24/12/2026: pasarla a otra prioridad, solo hoy o siempre (también desde Urgente). */
    onStage: (item: CalendarItem, priority: Priority, scope: Scope) => void;
    /** Se está planeando otro día: «Solo ese día» en vez de «Solo hoy». */
    otherDay?: boolean;
    /** 24/12/2026: abre la ventana con su hora, sus minutos, su prioridad y su alarma (HourDialog). */
    onHour?: (item: CalendarItem) => void;
    /** "Hacerla ahora": pasa a la tarjeta grande. */
    onNow?: (item: CalendarItem) => void;
};

type Props = RowHandlers & {
    item: CalendarItem;
    reason?: string;
    busy?: boolean;
    /** La que se está guardando (planKey): apaga los botones de la parte que toca. */
    busyKey?: string | null;
    /** El agarre de arrastrar (dnd-kit): sus eventos y atributos. Sin esto, la fila no se arrastra. */
    handle?: React.HTMLAttributes<HTMLElement> & { ref?: (el: HTMLElement | null) => void };
    /** Subir o bajar un lugar dentro de su grupo (null: no se puede, ya está arriba o abajo). */
    onMove?: ((dir: -1 | 1) => void) | null;
    canUp?: boolean;
    canDown?: boolean;
    /** El cuadro del Dashboard: sin agarre ni "Cómo y por qué". */
    compact?: boolean;
    /** .108: lo de su reloj, en palabras ("En pausa · 3:20", "12 min · a tiempo"). */
    timing?: string;
    dragging?: boolean;
    /** En una columna angosta (la lista al lado de las horas): el botón de la hora va debajo, también en computadora. */
    narrow?: boolean;
};

/** Cuántas líneas del detalle (vendedoras, agencias) se ven antes de "Ver todas". */
const LINES_VISIBLE = 4;

/**
 * Lo que se abre: el detalle, las líneas, los botones y por qué importa (lo mismo en la tarjeta grande). .250: en las
 * líneas de los pagos al equipo, «Registrar pago» (solo con la tarea abierta) o «Pagado…» con «Anular».
 */
export const ItemDetails: FC<{
    item: CalendarItem; busy?: boolean; onDone: (i: CalendarItem) => void; onPay: (i: CalendarItem, id: number) => void; buttons?: boolean;
    onTeamPay?: RowHandlers["onTeamPay"]; onTeamVoid?: RowHandlers["onTeamVoid"];
}> = ({ item, busy, onDone, onPay, buttons = true, onTeamPay, onTeamVoid }) => {
    const t = useTokens();
    const navigate = useNavigate();
    const [all, setAll] = useState(false);
    const [angle, setAngle] = useState<number | null>(null);
    const [review, setReview] = useState(false); // .219: «Revisa los batches nuevos», ahí mismo
    const [security, setSecurity] = useState(false); // S8: «Seguridad del inventario», ahí mismo
    const [retrying, setRetrying] = useState(false); // .234: «Revisar otra vez todos»
    const [transfers, setTransfers] = useState(false); // .249: «Traslados olvidados», ahí mismo
    const closed = isClosed(item);
    // .234 (dinero-3): «Revisar otra vez todos» manda a leer de nuevo los comprobantes «Sin revisar» (solo el Admin)
    const retryReceipts = async () => {
        setRetrying(true);
        try {
            const { response } = await request("/receipt-checks/retry-all", "POST");
            const data = await response.json().catch(() => null);
            if (response.ok) toast.success(data?.message ?? "Listo");
            else toast.error(`No se guardó: ${data?.message ?? "intenta otra vez"}`);
        } catch {
            toast.error("No se guardó: sin conexión");
        } finally {
            setRetrying(false);
        }
    };
    const lines = all ? item.lines : item.lines.slice(0, LINES_VISIBLE);
    const moved = item.date !== item.due_date;
    // .250: «Registrar pago» al equipo va en la línea de cada persona (aquí no se repite)
    const actions = item.actions.filter((a) => (a.link || !closed) && !a.team);
    return (
        <Box sx={{ mt: 1 }}>
            {item.details && <Typography sx={{ fontSize: 14, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{item.details}</Typography>}
            {item.lines.length > 0 && (
                <Box component="ul" sx={{ m: 0, mt: 0.75, p: 0, listStyle: "none" }}>
                    {lines.map((l, i) => (
                        <Box component="li" key={`${l.label}-${i}`} sx={{ display: "flex", flexWrap: "wrap", columnGap: 1, alignItems: "baseline", py: 0.25, borderTop: i ? `1px solid ${t.line}` : "none" }}>
                            <Typography sx={{ fontSize: 13, fontWeight: 500, minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>
                                {l.order_id
                                    ? <TextAction onClick={() => navigate("/orders", { state: { openOrderId: l.order_id } })} sx={{ fontSize: 13, fontWeight: 600 }} aria-label={`Abrir el pedido ${l.label}`}>{l.label}</TextAction>
                                    : l.label}{l.note && <Box component="span" sx={{ color: t.muted, fontWeight: 400 }}> · {l.note}</Box>}
                            </Typography>
                            <Typography sx={{ fontSize: 13, fontWeight: 600, flex: "none" }}>{l.value}</Typography>
                            {/* .250: el pago de cada persona del equipo */}
                            {l.pay && !closed && onTeamPay && (
                                <Box sx={{ flexBasis: "100%", mt: 0.5, mb: 0.5 }}>
                                    <Button variant="outlined" size="small" disabled={busy} onClick={() => onTeamPay(item, l.pay!)} sx={{ ...lineSx(t), ...tapSx, fontSize: 13 }}
                                        aria-label={`Registrar pago a ${l.pay.name}`}>
                                        Registrar pago
                                    </Button>
                                </Box>
                            )}
                            {l.paid && (
                                <Stack direction="row" alignItems="center" columnGap={0.75} flexWrap="wrap" sx={{ flexBasis: "100%", mb: 0.25 }}>
                                    <Dot color={t.green} size={8} />
                                    <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>{l.paid.text}</Typography>
                                    {onTeamVoid && (
                                        <TextAction onClick={() => onTeamVoid(item, l.paid!, l.label)} disabled={busy} sx={{ fontSize: 13, color: t.muted }}
                                            aria-label={`Anular el pago a ${l.label}`}>
                                            Anular
                                        </TextAction>
                                    )}
                                </Stack>
                            )}
                        </Box>
                    ))}
                    {item.lines.length > LINES_VISIBLE && (
                        <TextAction onClick={() => setAll(!all)} sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{all ? "Ver menos" : `Ver todas (${item.lines.length})`}</TextAction>
                    )}
                </Box>
            )}
            {(item.group === null && item.repeat_label) && (
                <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>
                    {item.repeat_label}
                    {moved && ` · ${item.moved_by_owner ? `La pasaste del ${shortDate(item.due_date)}` : movedText(item.due_date, item.date)}`}
                </Typography>
            )}
            {item.help && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75, overflowWrap: "anywhere" }}>Por qué importa: {item.help}</Typography>}
            {item.source === "assistant" && <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.5 }}>La anotó tu asistente.</Typography>}
            {buttons && actions.length > 0 && (
                <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 1.25 }}>
                    {actions.map((a) => (
                        <Button key={a.label} variant="outlined" size="small" disabled={busy || retrying} sx={{ ...lineSx(t), minHeight: 36, fontSize: 13 }}
                            onClick={() => (a.retry ? retryReceipts() : a.transfers ? setTransfers(true) : a.security ? setSecurity(true) : a.review ? setReview(true) : a.angle ? setAngle(a.angle) : a.pay ? onPay(item, a.pay) : a.mark ? onDone(item) : a.link && navigate(a.link))}>
                            {a.label}
                        </Button>
                    ))}
                </Stack>
            )}
            {angle !== null && <AngleDecisionDialog id={angle} onClose={() => setAngle(null)} />}
            {review && <OwnerReviewDialog open={review} onClose={() => setReview(false)} />}
            {security && <SecurityAlarmsDialog open={security} onClose={() => setSecurity(false)} />}
            {transfers && <ForgottenTransfersDialog open={transfers} onClose={() => setTransfers(false)} />}
        </Box>
    );
};

export const TaskRow: FC<Props> = ({ item, reason, busy, busyKey, handle, onMove, canUp, canDown, compact, dragging, timing, narrow, onHour, onDone, onUndo, onDismiss, onEdit, onPay, onTeamPay, onTeamVoid, onPlan, onStage, otherDay, onNow }) => {
    const t = useTokens();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [planAt, setPlanAt] = useState<HTMLElement | null>(null);
    // 24/12/2026: una línea que junta varias («Decisiones de hoy»): se abre y se resuelve una por una
    const parts = item.children ?? [];
    const left = parts.filter((c) => !isClosed(c));
    const decisions = isDecisions(item);
    const done = item.status === "done";
    const dismissed = item.status === "dismissed";
    const closed = isClosed(item);
    const auto = isAutoDone(item);
    const pay = payTarget(item);
    // .250: los pagos al equipo se tildan solos con los pagos; sin nada que pagar todavía, la casilla queda apagada
    const team = teamTarget(item);
    const lock = locked(item) && !done;
    // Con pagos ya registrados, una tarea cerrada igual deja ver quién cobró (y anular un pago)
    const paidLines = item.lines.some((l) => l.paid);
    const close = () => setAnchor(null);
    // Un gasto fijo se tilda registrando su pago (así la caja queda al día), no con la casilla sola
    const check = () => (decisions ? (compact ? navigate("/calendario") : setOpen((o) => !o)) : done ? onUndo(item) : team ? onTeamPay(item, team) : pay !== null ? onPay(item, pay) : onDone(item));
    const box = { width: 22, height: 22, borderRadius: "6px", display: "flex", alignItems: "center", justifyContent: "center" } as const;
    const late = item.status === "overdue" && !reason ? `Atrasada: era del ${shortDate(item.date).split(" ")[1]}` : null;
    const inside = left.length === 0 ? null : `${left.slice(0, 2).map((c) => c.title).join(" · ")}${left.length > 2 ? ` y ${left.length - 2} más` : ""}`;
    const line = closed ? [markLine(item), timing].filter(Boolean).join(" · ")
        : [late, item.freed_by ? `Quedó libre: hiciste «${item.freed_by}»` : null, timing, reason, decisions ? (open ? null : inside) : inside ? `con ${left.length === 1 ? "1 parte más" : `${left.length} partes más`}` : narrow ? null : whereOf(item), item.time && !narrow && item.status !== "overdue" ? `a las ${item.time}` : null,
            lock ? "Se tilda sola al registrar los pagos" : null].filter(Boolean).join(" · ");

    const more = !compact && (!closed || paidLines || parts.length > 0) && (
        <TextAction onClick={() => setOpen((o) => !o)} aria-expanded={open} sx={{ color: t.muted, fontSize: 13 }}>{open ? "Ocultar" : paidLines && closed ? "Ver los pagos"
            : decisions ? (closed ? "Ver cuáles" : left.length === 1 ? "Verla" : `Ver las ${left.length}`) : closed ? "Ver las partes" : "Cómo y por qué"}</TextAction>
    );
    const chipRow = narrow && !closed; // en la lista angosta, el detalle está en la ventana que abren el título y el botón de la hora

    return (
        <Box sx={{ ...cardSx(t), display: "flex", flexWrap: "wrap", gap: { xs: 0.75, sm: 1 }, alignItems: "flex-start", p: { xs: "8px 8px 8px 4px", sm: "10px 10px 10px 6px" }, mb: 0.75,
            bgcolor: t.card, ...(dragging ? { boxShadow: "0 10px 28px rgba(0,0,0,.18)", borderColor: t.ink } : {}),
            ...(item.status === "overdue" ? { borderLeft: `3px solid ${t.red}` } : {}) }}>
            {handle ? (
                <Box {...handle} role="button" tabIndex={0} aria-label={`Arrastrar ${item.title} para cambiarla de lugar (o usa espacio y las flechas)`}
                    sx={{ flex: "none", width: 24, minHeight: 40, display: "flex", alignItems: "center", justifyContent: "center", color: t.faint, cursor: "grab",
                        touchAction: "none", borderRadius: "6px", "&:hover": { color: t.ink }, "&:focus-visible": { outline: `2px solid ${t.ink}` }, "&:active": { cursor: "grabbing" } }}>
                    <DragIndicatorRounded sx={{ fontSize: 20 }} />
                </Box>
            ) : <Box sx={{ width: { xs: 4, sm: 6 }, flex: "none" }} />}
            {decisions && !closed ? (
                // No se tilda entera: en el lugar de la casilla va la flecha que las abre
                <IconButton onClick={check} disableRipple aria-expanded={compact ? undefined : open} aria-label={`${open ? "Ocultar" : "Ver"} lo que hay por decidir: ${item.title}`}
                    sx={{ width: 40, height: 40, m: "-9px", mt: 0, flex: "none", color: t.ink, borderRadius: "8px", "&.Mui-focusVisible": { outline: `2px solid ${t.ink}` } }}>
                    <ExpandMoreRounded sx={{ fontSize: 24, transition: "transform 150ms", transform: open ? "none" : "rotate(-90deg)" }} />
                </IconButton>
            ) : <Checkbox checked={done} indeterminate={dismissed} onChange={check} disabled={busy || auto || dismissed || lock || decisions} disableRipple sx={{ p: "9px", m: "-9px", mt: "0px", flex: "none" }}
                inputProps={{ "aria-label": decisions ? item.title : done ? `Deshacer: ${item.title}` : team || pay !== null ? `Registrar el pago: ${item.title}`
                    : lock ? `Se tilda sola al registrar los pagos: ${item.title}` : `Hecho: ${item.title}` }}
                icon={<Box sx={{ ...box, border: `1.5px solid ${t.faint}` }} />}
                checkedIcon={<Box sx={{ ...box, bgcolor: auto ? t.green : t.ink, color: t.onInk }}><CheckRounded sx={{ fontSize: 16 }} /></Box>}
                indeterminateIcon={<Box sx={{ ...box, bgcolor: t.soft, border: `1.5px solid ${t.faint}`, color: t.muted }}><RemoveRounded sx={{ fontSize: 16 }} /></Box>} />}
            <Box sx={{ flex: 1, minWidth: 0, pt: "9px", ml: { xs: 0.5, sm: 1 } }}>
                <Typography sx={{ fontSize: 15, fontWeight: closed ? 400 : 500, lineHeight: 1.35, overflowWrap: "anywhere",
                    color: closed ? t.faint : t.ink, textDecoration: done ? "line-through" : "none" }}>
                    {chipRow && onHour && !decisions
                        ? <ButtonBase onClick={() => onHour(item)} disableRipple sx={{ font: "inherit", textAlign: "left", borderRadius: "4px", "&:hover": { textDecoration: "underline", textUnderlineOffset: 3 }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{item.title}</ButtonBase>
                        : item.title}
                </Typography>
                <Typography component="div" sx={{ fontSize: 13, color: item.status === "overdue" ? t.red : t.muted, mt: 0.25, overflowWrap: "anywhere" }}>
                    {line}
                    {more && !chipRow && <>{line && " · "}{more}</>}
                    {!closed && item.freed_by && <> · <TextAction onClick={() => onDismiss(item)} disabled={busy} sx={{ color: t.muted }}>Hoy ya no</TextAction></>}
                </Typography>
                {/* En el celular el botón de minutos va debajo, para que el título tenga lugar */}
                {!closed && <Box sx={{ display: { xs: "flex", sm: narrow ? "flex" : "none" }, flexWrap: "wrap", alignItems: "center", columnGap: 1.25, mt: 0.5 }}><PlanChip item={item} onHour={onHour} onSave={onPlan} onStage={onStage} otherDay={otherDay} disabled={busy} />{chipRow && decisions && more}</Box>}
                {!compact && (
                    <Collapse in={open && !decisions && (!closed || paidLines)} unmountOnExit>
                        <ItemDetails item={item} busy={busy} onDone={onDone} onPay={onPay} onTeamPay={onTeamPay} onTeamVoid={onTeamVoid} />
                    </Collapse>
                )}
            </Box>
            <Stack direction="row" alignItems="center" sx={{ flex: "none", pt: "4px" }}>
                {!closed && !narrow && <Box sx={{ display: { xs: "none", sm: "flex" } }}><PlanChip item={item} onHour={onHour} onSave={onPlan} onStage={onStage} otherDay={otherDay} disabled={busy} /></Box>}
                {!auto && !(decisions && done) && (
                    <IconButton size="small" aria-label={`Más opciones de ${item.title}`} onClick={(e) => setAnchor(e.currentTarget)} disabled={busy} sx={{ width: 36, height: 36, color: t.muted }}>
                        <MoreVertRounded fontSize="small" />
                    </IconButton>
                )}
            </Stack>
            {/* Lo que va adentro, a todo el ancho de la tarjeta */}
            {!compact && parts.length > 0 && (
                <Collapse in={open} unmountOnExit sx={{ flexBasis: "100%", minWidth: 0, pl: { xs: 1, sm: "72px" }, pr: { xs: 0, sm: 1 } }}>
                    <ItemParts item={item} busy={busyKey} openFirst={decisions && left.length === 1} {...{ onDone, onUndo, onDismiss, onPay, onTeamPay, onTeamVoid }} />
                </Collapse>
            )}
            <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={close}>
                {!closed && onNow && <MenuItem onClick={() => { close(); onNow(item); }}><ListItemIcon><PlayArrowRounded fontSize="small" /></ListItemIcon>Hacerla ahora</MenuItem>}
                {!closed && onMove && canUp && <MenuItem onClick={() => { close(); onMove(-1); }}><ListItemIcon><ArrowUpwardRounded fontSize="small" /></ListItemIcon>Subir</MenuItem>}
                {!closed && onMove && canDown && <MenuItem onClick={() => { close(); onMove(1); }}><ListItemIcon><ArrowDownwardRounded fontSize="small" /></ListItemIcon>Bajar</MenuItem>}
                {!closed && <MenuItem onClick={() => { if (onHour) onHour(item); else setPlanAt(anchor); close(); }}><ListItemIcon><FlagRounded fontSize="small" /></ListItemIcon>{onHour ? "Ponerle hora o cambiar la prioridad" : "Cambiar la prioridad"}</MenuItem>}
                {closed
                    ? <MenuItem onClick={() => { close(); onUndo(item); }}>Deshacer (vuelve a quedar pendiente)</MenuItem>
                    : <MenuItem onClick={() => { close(); onDismiss(item); }}>{decisions ? "Descartar todas por hoy" : "Descartar hoy"}</MenuItem>}
                {item.note_id !== null && <MenuItem onClick={() => { close(); onEdit(item); }}>Editar o borrar la nota</MenuItem>}
            </Menu>
            {!closed && <PlanPopover item={item} anchor={planAt} onClose={() => setPlanAt(null)} onSave={onPlan} onStage={onStage} otherDay={otherDay} />}
        </Box>
    );
};

/**
 * El botón principal de una cosa: "Registrar pago" si es un gasto fijo o un pago al equipo (.250); si no, "Hecho". Un pago
 * al equipo sin nada que pagar todavía no se tilda a mano: "Se tilda sola", apagado.
 */
export const DoneButton: FC<{
    item: CalendarItem; busy?: boolean; onDone: (i: CalendarItem) => void; onPay: (i: CalendarItem, id: number) => void; onTeamPay?: RowHandlers["onTeamPay"];
}> = ({ item, busy, onDone, onPay, onTeamPay }) => {
    const t = useTokens();
    const pay = payTarget(item);
    const team = teamTarget(item);
    const lock = locked(item);
    const navigate = useNavigate();
    // 24/12/2026: las decisiones se resuelven una por una, en «Tu día»
    if (isDecisions(item)) {
        const n = (item.children ?? []).filter((c) => !isClosed(c)).length;
        return (
            <Button variant="contained" disableElevation sx={{ ...inkSx(t), minHeight: { xs: 48, sm: 40 } }} onClick={() => navigate("/calendario")}>
                {n === 1 ? "Ver la decisión" : `Ver las ${n} decisiones`}
            </Button>
        );
    }
    return (
        <Button variant="contained" disableElevation disabled={busy || lock} startIcon={<CheckRounded />} sx={{ ...inkSx(t), minHeight: { xs: 48, sm: 40 } }}
            onClick={() => (team ? onTeamPay?.(item, team) : pay !== null ? onPay(item, pay) : onDone(item))}>
            {team || pay !== null ? "Registrar pago" : lock ? "Se tilda sola" : "Hecho"}
        </Button>
    );
};
