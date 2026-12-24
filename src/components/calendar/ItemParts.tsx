// src/components/calendar/ItemParts.tsx
// 24/12/2026 («Tu día» con menos tareas): lo que va adentro de una línea que junta varias: «Decisiones de hoy (3)», y las partes
// de «Revisar el análisis de campañas» y «Revisar la semana pasada». Cada una se abre ahí mismo, con su detalle y sus botones de
// siempre; una abierta a la vez. Las que ya están quedan abajo, plegadas.
import React, { FC, useState } from "react";
import { Box, Button, ButtonBase, Collapse, Stack, Typography } from "@mui/material";
import CheckRounded from "@mui/icons-material/CheckRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import { lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { CalendarItem, isAutoDone, isClosed, isDecisions, markLine, minutesText, planKey } from "./calendar";
import { ItemDetails, RowHandlers } from "./TaskRow";

type Props = Pick<RowHandlers, "onDone" | "onUndo" | "onDismiss" | "onPay" | "onTeamPay" | "onTeamVoid"> & {
    item: CalendarItem;
    /** La que se está guardando (planKey). */
    busy?: string | null;
    /** En la misión de ahora la primera sale abierta: no hace falta otro toque. */
    openFirst?: boolean;
};

export const ItemParts: FC<Props> = ({ item, busy, openFirst, onDone, onUndo, onDismiss, onPay, onTeamPay, onTeamVoid }) => {
    const t = useTokens();
    const parts = item.children ?? [];
    const left = parts.filter((c) => !isClosed(c));
    const closed = parts.filter(isClosed);
    const [chosen, setChosen] = useState<string | null | undefined>(undefined); // undefined: todavía no tocó ninguna
    const [doneOpen, setDoneOpen] = useState(false);
    const opened = chosen !== undefined && (chosen === null || left.some((c) => planKey(c) === chosen)) ? chosen
        : (openFirst || chosen !== undefined) && left[0] ? planKey(left[0]) : null;

    return (
        <Box sx={{ mt: 1.25 }}>
            {left.length > 0 && !isDecisions(item) && <Typography sx={{ fontSize: 13, color: t.muted, mb: 0.5 }}>Incluye también:</Typography>}
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {left.map((c) => {
                    const k = planKey(c);
                    const on = opened === k;
                    return (
                        <Box component="li" key={k} sx={{ borderTop: `1px solid ${t.line}` }}>
                            <ButtonBase onClick={() => setChosen(on ? null : k)} aria-expanded={on}
                                sx={{ width: "100%", minHeight: 48, py: 1, display: "flex", gap: 1, alignItems: "center", justifyContent: "flex-start", textAlign: "left", borderRadius: "6px",
                                    "&:hover": { bgcolor: t.soft }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: -2 } }}>
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography component="span" sx={{ display: "block", fontSize: 15, fontWeight: 500, lineHeight: 1.35, overflowWrap: "anywhere" }}>{c.title}</Typography>
                                    {!on && c.details && (
                                        <Typography component="span" sx={{ display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 13, color: t.muted }}>{c.details}</Typography>
                                    )}
                                </Box>
                                <Typography component="span" sx={{ fontSize: 13, color: t.muted, flex: "none", whiteSpace: "nowrap" }}>{minutesText(c.minutes)}</Typography>
                                <ExpandMoreRounded aria-hidden sx={{ fontSize: 20, color: t.muted, flex: "none", transition: "transform 150ms", transform: on ? "rotate(180deg)" : "none" }} />
                            </ButtonBase>
                            <Collapse in={on} unmountOnExit>
                                <Box sx={{ pb: 1.5 }}>
                                    <Box sx={{ mt: -1 }}><ItemDetails item={c} busy={busy === k} onDone={onDone} onPay={onPay} onTeamPay={onTeamPay} onTeamVoid={onTeamVoid} /></Box>
                                    <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 1.25 }}>
                                        <Button variant="outlined" disabled={busy === k} startIcon={<CheckRounded />} onClick={() => onDone(c)} sx={{ ...lineSx(t), ...tapSx, fontSize: 14 }}
                                            aria-label={`Ya está: ${c.title}`}>Ya está</Button>
                                        <TextAction onClick={() => onDismiss(c)} disabled={busy === k} sx={{ fontSize: 14, color: t.muted, minHeight: 40 }} aria-label={`Descartar hoy: ${c.title}`}>Descartar hoy</TextAction>
                                    </Stack>
                                </Box>
                            </Collapse>
                        </Box>
                    );
                })}
            </Box>
            {closed.length > 0 && (
                <Box sx={{ borderTop: left.length > 0 ? `1px solid ${t.line}` : "none", pt: 0.5 }}>
                    <TextAction onClick={() => setDoneOpen((o) => !o)} aria-expanded={doneOpen} sx={{ fontSize: 13, color: t.muted, minHeight: 32 }}>
                        {doneOpen ? "Ocultar las que ya están" : closed.length === 1 ? "1 ya está" : `${closed.length} ya están`}
                    </TextAction>
                    <Collapse in={doneOpen} unmountOnExit>
                        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
                            {closed.map((c) => (
                                <Box component="li" key={planKey(c)} sx={{ display: "flex", gap: 1, alignItems: "flex-start", py: 0.75 }}>
                                    <CheckRounded aria-hidden sx={{ fontSize: 18, color: c.status === "done" ? t.green : t.faint, mt: "1px", flex: "none" }} />
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                        <Typography sx={{ fontSize: 14, color: t.muted, overflowWrap: "anywhere" }}>{c.title}</Typography>
                                        <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>
                                            {markLine(c)}
                                            {!isAutoDone(c) && !c.closed_with_parent && <> · <TextAction onClick={() => onUndo(c)} sx={{ color: t.muted }} aria-label={`Deshacer: ${c.title}`}>Deshacer</TextAction></>}
                                        </Typography>
                                    </Box>
                                </Box>
                            ))}
                        </Box>
                    </Collapse>
                </Box>
            )}
        </Box>
    );
};
