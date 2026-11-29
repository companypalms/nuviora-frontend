// src/components/meta-ads/MetaAlerts.tsx
// .189 (dueño, 2026-11-29: "avisarme si alguna campaña o ads ha sido bloqueado o restringido, al igual que una CP o BM"):
// lo que Meta rechazó, restringió o desactivó, arriba de "Tu día en Meta Ads" y en Conexiones. Lo arma la lectura de cada
// 30 minutos (Alerts\MetaAlerts en el servidor); aquí solo se muestra: qué pasó, dónde, lo que dice Meta, qué hacer y el
// enlace para arreglarlo. Rojo si frena la venta, ámbar si puede frenarla; lo arreglado en las últimas 48 horas, en chico.
import React, { useCallback, useEffect, useState } from "react";
import { Box, Link, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, OpenInNewRounded } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { api, dateTime } from "./metaAds";
import { appear, cardSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";

export type MetaAlertRow = {
    id: number;
    kind: string;
    level: "red" | "amber";
    open: boolean;
    where: string | null;
    title: string;
    reason: string | null;
    steps: string | null;
    link: { label: string; url: string; internal: boolean } | null;
    opened_at: string;
    closed_at: string | null;
};

/** Cuántos se ven sin abrir la lista. */
const SHOWN = 3;
/** Cada cuánto se vuelve a mirar (la lectura de Meta es cada 30 minutos). */
const EVERY_MS = 10 * 60 * 1000;

const AlertItem: React.FC<{ r: MetaAlertRow }> = ({ r }) => {
    const t = useTokens();
    const linkSx = { fontSize: 13, color: t.ink, textUnderlineOffset: 3, display: "inline-block", mt: 0.5 };
    return (
        <Stack direction="row" spacing={1.25} alignItems="flex-start">
            <Box sx={{ pt: "5px" }}><Dot color={r.level === "red" ? t.red : t.amber} /></Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 500, overflowWrap: "anywhere" }}>{r.title}</Typography>
                <Typography sx={{ fontSize: 13, color: t.muted }}>{[r.where, `Desde ${dateTime(r.opened_at)}`].filter(Boolean).join(" · ")}</Typography>
                {r.reason && <Typography sx={{ fontSize: 13, mt: 0.5, overflowWrap: "anywhere" }}>{r.reason}</Typography>}
                {r.steps && <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>{r.steps}</Typography>}
                {r.link && (r.link.internal ? (
                    <Link component={RouterLink} to={r.link.url} sx={linkSx}>{r.link.label}</Link>
                ) : (
                    <Link href={r.link.url} target="_blank" rel="noopener noreferrer" sx={linkSx}>
                        {r.link.label} <OpenInNewRounded aria-label="se abre en otra pestaña" sx={{ fontSize: 13, verticalAlign: "-2px" }} />
                    </Link>
                ))}
            </Box>
        </Stack>
    );
};

/** Los problemas de Meta de ahora y lo que se arregló hace poco. Si no hay nada, no ocupa lugar. */
export const MetaAlerts: React.FC<{ mt?: number }> = ({ mt = 2 }) => {
    const t = useTokens();
    const [rows, setRows] = useState<MetaAlertRow[]>([]);
    const [all, setAll] = useState(false);
    const load = useCallback(() => {
        api<{ alerts: MetaAlertRow[] }>("/meta/alerts").then((r) => setRows(r.alerts)).catch(() => undefined);
    }, []);
    useEffect(() => {
        load();
        const id = setInterval(load, EVERY_MS);
        return () => clearInterval(id);
    }, [load]);

    const open = rows.filter((r) => r.open);
    const solved = rows.filter((r) => !r.open);
    if (!open.length && !solved.length) return null;
    const shown = all ? open : open.slice(0, SHOWN);
    const red = open.some((r) => r.level === "red");

    return (
        <Box role={open.length ? "alert" : "status"}
            sx={{ ...cardSx(t), p: "14px 16px", mt, ...appear, borderColor: open.length ? (red ? t.red : t.amber) : t.line }}>
            {open.length > 0 && (
                <>
                    <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                        {open.length === 1 ? "Meta tiene un problema que resolver" : `Meta tiene ${open.length} problemas que resolver`}
                    </Typography>
                    <Stack spacing={1.75} sx={{ mt: 1.25 }}>
                        {shown.map((r) => <AlertItem key={r.id} r={r} />)}
                    </Stack>
                    {open.length > SHOWN && (
                        <TextAction sx={{ mt: 1.5, fontSize: 13 }} onClick={() => setAll((v) => !v)}>
                            {all ? "Ver menos" : `Ver los ${open.length}`}
                        </TextAction>
                    )}
                </>
            )}
            {solved.length > 0 && (
                <Stack spacing={0.5} sx={{ mt: open.length ? 1.5 : 0 }}>
                    {solved.slice(0, SHOWN).map((r) => (
                        <Stack key={r.id} direction="row" spacing={0.75} alignItems="center">
                            <CheckCircleRounded sx={{ fontSize: 16, color: t.green }} />
                            <Typography sx={{ fontSize: 13, color: t.muted, overflowWrap: "anywhere" }}>Solucionado: {r.title}</Typography>
                        </Stack>
                    ))}
                    {solved.length > SHOWN && <Typography sx={{ fontSize: 13, color: t.muted }}>y {solved.length - SHOWN} más</Typography>}
                </Stack>
            )}
        </Box>
    );
};
