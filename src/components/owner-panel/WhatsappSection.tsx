// src/components/owner-panel/WhatsappSection.tsx
// Panel del dueño › WhatsApp (whatsapp-11 y n8n-11; dueño, 14/12/2026). La pregunta de esta sección:
// «¿Se atiende a quien escribe por WhatsApp y sirven los mensajes automáticos?»
// Dos tarjetas con el diseño nuevo (una pieza nueva dentro de una pantalla de antes): las personas que escribieron, con su
// marcador de 3 («Sin vendedora», «Nadie les contestó», «Compraron»), y cada mensaje automático con cuántos salieron,
// contestaron y se entregaron. Los números y sus explicaciones vienen del backend (Metrics\Rules\WhatsappRules); el tiempo
// de respuesta de cada vendedora está en Equipo › Vendedoras. Solo lee.
import React, { FC } from "react";
import { Box, Button, Skeleton, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import { cardSx, geist, inkSx, plural, tapSx, useTokens, type Tokens } from "../ui/design";
import { Dot, Scoreboard, Section } from "../ui/designParts";
import { SectionTitle } from "./parts";
import { MetricCardData, WhatsappResponse, WhatsappTemplateRow, count, pct } from "./ownerPanel";

/** El % de un número sobre otro, con un decimal (null sin base). */
const share = (n: number, total: number) => (total > 0 ? Math.round((n * 1000) / total) / 10 : null);

/** Lo que dice el cursor de una tarjeta: qué es, de cuántos y cómo estaba antes. */
const tileHelp = (c: MetricCardData, compareLabel: string) => {
    const before = c.previous === null ? "—" : count(c.previous);
    const change = c.change === null ? "" : ` (${c.change > 0 ? "+" : c.change < 0 ? "−" : ""}${pct(Math.abs(c.change))})`;
    const still = c.neutral ? " Este período todavía puede cambiar: se compara en gris." : "";
    return `${c.help} ${c.detail ?? ""}. ${compareLabel}: ${before}${change}.${still}`;
};

/** Debajo del número: cómo estaba antes y, si todavía puede cambiar, hacia dónde. */
const tileFoot = (c: MetricCardData, t: Tokens) => (
    <Box component="span" sx={{ display: "block", fontSize: 12, fontWeight: 400, color: t.muted, mt: 0.25 }}>
        antes {c.previous === null ? "—" : count(c.previous)}
        {c.neutral && (c.key === "bought" ? " · todavía puede subir" : " · todavía puede bajar")}
    </Box>
);

const Persons: FC<{ data: WhatsappResponse }> = ({ data }) => {
    const t = useTokens();
    const p = data.persons;
    const compareLabel = data.previous.label;
    const tiles = data.cards.map((c) => {
        // «Sin vendedora» y «Nadie les contestó» en rojo solo si pasan de 0, con su palabra al lado; «Compraron», en tinta
        const red = c.better === "lower" && (c.value ?? 0) > 0;
        const s = share(c.value ?? 0, p.wrote);
        return {
            label: <Stack direction="row" alignItems="center" gap={0.75} component="span">{red && <Dot color={t.red} size={8} />}{c.label}</Stack>,
            value: <>{count(c.value)}{s !== null && ` · ${pct(s)}`}{tileFoot(c, t)}</>,
            help: tileHelp(c, compareLabel),
            color: red ? t.red : t.ink,
        };
    });

    return (
        <Box sx={{ ...cardSx(t), p: { xs: 2, sm: 2.5 }, minWidth: 0 }}>
            <Section name="Personas que escribieron" mt={0}>
                {p.wrote === 0 ? (
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>Nadie escribió por WhatsApp en estas fechas.</Typography>
                ) : (
                    <>
                        <Tooltip title={p.help}>
                            <Typography tabIndex={0} sx={{ fontSize: 14, mt: 0.25, cursor: "help", "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                <Box component="b" sx={{ fontSize: 20, fontWeight: 600 }}>{count(p.wrote)}</Box>{" "}
                                {p.wrote === 1 ? "persona escribió" : "personas escribieron"} por WhatsApp en estas fechas{" "}
                                <Box component="span" sx={{ color: t.muted }}>(antes: {count(p.wrote_before)})</Box>
                            </Typography>
                        </Tooltip>
                        <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.5 }}>
                            De ellas, {plural(p.new, "nueva", "nuevas")}: nunca {p.new === 1 ? "había" : "habían"} hecho un pedido.
                        </Typography>
                        <Scoreboard tiles={tiles} />
                    </>
                )}
                {p.filters_note && <Typography sx={{ fontSize: 13, color: t.muted, mt: 1.25 }}>{p.filters_note}</Typography>}
            </Section>
        </Box>
    );
};

/** El encabezado de una columna: su nombre y, al pasar el cursor o con el teclado, su cuenta. */
const Head: FC<{ label: string; help: string; open?: boolean }> = ({ label, help, open }) => {
    const t = useTokens();
    return (
        <TableCell align="right" sx={{ verticalAlign: "bottom", whiteSpace: "nowrap" }}>
            <Tooltip title={help}>
                <Box component="span" tabIndex={0} sx={{ cursor: "help", fontWeight: 600, "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>{label}</Box>
            </Tooltip>
            {open && <Box sx={{ fontSize: 12, fontWeight: 400, color: t.muted }}>todavía puede subir</Box>}
        </TableCell>
    );
};

const TemplateRow: FC<{ r: WhatsappTemplateRow; repliesOpen: boolean; maturing: boolean }> = ({ r, repliesOpen, maturing }) => {
    const t = useTokens();
    const deliveredHelp = r.replied_orders > 0
        ? `De los ${plural(r.replied_orders, "pedido que contestó", "pedidos que contestaron")}: ${count(r.delivered_replied)} entregados (${pct(share(r.delivered_replied, r.replied_orders))}).`
        : "Ningún pedido de este mensaje contestó.";
    return (
        <TableRow>
            <TableCell sx={{ minWidth: 190 }}>
                <Typography sx={{ fontSize: 14 }}>{r.label}</Typography>
                <Typography sx={{ fontSize: 12, color: t.muted, overflowWrap: "anywhere" }}>{r.template}</Typography>
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                {count(r.sent)}
                {r.failed > 0 && (
                    <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={0.5} sx={{ fontSize: 12, color: t.amber }}>
                        <Dot color={t.amber} size={7} />{count(r.failed)} no {r.failed === 1 ? "salió" : "salieron"}
                    </Stack>
                )}
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap", color: repliesOpen ? t.muted : undefined }}>
                {count(r.replied)} · {pct(r.replied_pct)}
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap", color: maturing ? t.muted : undefined }}>
                <Tooltip title={deliveredHelp}>
                    <Box component="span" tabIndex={0} sx={{ cursor: "help", "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                        {count(r.delivered)} de {count(r.orders)} · {pct(r.delivered_pct)}
                    </Box>
                </Tooltip>
            </TableCell>
        </TableRow>
    );
};

const Templates: FC<{ data: WhatsappResponse }> = ({ data }) => {
    const t = useTokens();
    const tpl = data.templates;
    return (
        <Box sx={{ ...cardSx(t), p: { xs: 2, sm: 2.5 }, minWidth: 0 }}>
            <Section name="Mensajes automáticos" mt={0}>
                <Tooltip title={tpl.help}>
                    <Typography tabIndex={0} sx={{ fontSize: 13, color: t.muted, cursor: "help", display: "inline-block",
                        "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                        Cada plantilla que mandaron n8n y el sistema en estas fechas.
                    </Typography>
                </Tooltip>
                {tpl.rows.length === 0 ? (
                    <Typography sx={{ fontSize: 14, color: t.muted, mt: 1.5 }}>En estas fechas no salió ningún mensaje automático.</Typography>
                ) : (
                    // En el celular la tabla se mueve de lado dentro de su tarjeta, nunca la página
                    <Box sx={{ overflowX: "auto", mt: 1 }}>
                        <Table size="small" aria-label="Mensajes automáticos" sx={{ minWidth: 520, "& td, & th": { borderColor: t.line, px: 1.25, fontSize: 14, color: t.ink } }}>
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ verticalAlign: "bottom", fontWeight: 600 }}>Mensaje</TableCell>
                                    <Head label="Salieron" help={tpl.columns.sent} />
                                    <Head label="Contestaron" help={tpl.columns.replied} open={tpl.replies_open} />
                                    <Head label="Entregados" help={tpl.columns.delivered} open={data.maturing} />
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {tpl.rows.map((r) => <TemplateRow key={r.template} r={r} repliesOpen={tpl.replies_open} maturing={data.maturing} />)}
                            </TableBody>
                        </Table>
                    </Box>
                )}
            </Section>
        </Box>
    );
};

/** Mientras carga: la forma de las dos tarjetas. */
const Loading: FC = () => {
    const t = useTokens();
    return (
        <Stack spacing={2} aria-busy="true" aria-label="Cargando WhatsApp">
            {[0, 1].map((i) => (
                <Box key={i} sx={{ ...cardSx(t), p: { xs: 2, sm: 2.5 } }}>
                    <Skeleton width={180} height={22} />
                    <Skeleton width="70%" height={26} />
                    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, mt: 2 }}>
                        {[0, 1, 2].map((k) => <Skeleton key={k} variant="rounded" height={58} />)}
                    </Box>
                </Box>
            ))}
        </Stack>
    );
};

export const WhatsappSection: FC<{ data: WhatsappResponse | null; loading: boolean; error: string | null; onRetry: () => void }> = ({ data, loading, error, onRetry }) => {
    const t = useTokens();
    return (
        <Stack spacing={2} sx={{ opacity: loading && data ? 0.55 : 1, transition: "opacity .2s" }}>
            <SectionTitle title="WhatsApp" />
            <Stack spacing={2} sx={geist}>
                {error && (
                    <Box role="alert" sx={{ ...cardSx(t), p: { xs: 2, sm: 2.5 } }}>
                        <Stack direction="row" alignItems="center" gap={1}>
                            <Dot color={t.red} />
                            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>No se pudo cargar.</Typography>
                        </Stack>
                        <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.5 }}>
                            Revisa tu conexión y vuelve a intentar.{data ? " Abajo quedan los números de la última vez." : ""}
                        </Typography>
                        <Typography sx={{ fontSize: 12, color: t.faint, mt: 0.5, overflowWrap: "anywhere" }}>{error}</Typography>
                        <Button variant="contained" disableElevation onClick={onRetry} disabled={loading} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", mt: 1.5 }}>
                            {loading ? "Cargando…" : "Reintentar"}
                        </Button>
                    </Box>
                )}
                {!data && !error && <Loading />}
                {data && (
                    <>
                        <Persons data={data} />
                        <Templates data={data} />
                        {data.since_note && <Typography sx={{ fontSize: 13, color: t.muted }}>{data.since_note}</Typography>}
                        <Typography sx={{ fontSize: 13, color: t.muted }}>
                            El tiempo de respuesta de cada vendedora está en Equipo › Vendedoras («Tiempo de respuesta en WhatsApp»). Cuenta solo con
                            alguna tienda abierta, también el día que ella libra: el sistema no sabe qué días libra cada una.
                        </Typography>
                    </>
                )}
            </Stack>
        </Stack>
    );
};
