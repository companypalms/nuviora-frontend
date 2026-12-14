// src/components/orders/custody/StatementDialog.tsx
// .206 El justificante de un faltante (dueño, 05/12/2026): el saldo firmado y, desde ahí, cada cambio con su prueba (lo que
// entró contado y firmado, cada pedido que salió con el motorizado, cada devolución confirmada…), lo que debería haber, lo que
// contó la agencia y lo que falta al precio de venta. De una devolución o una recepción, su historial. Lo ve el dueño y la
// agencia (solo lo suyo), y se descarga en PDF.
// .224: de una devolución, también quién la tenía («Lo tenía el motorizado: Pedro»), como en el PDF.
import { useEffect, useState } from "react";
import { Box, Button, Dialog, Skeleton, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { geist, inkSx, lineSx, plural, tapSx, useTokens } from "../../ui/design";
import { download } from "../../agency-closures/closures";
import { custodyApi, type Statement } from "./custodyApi";

const money = (v: number) => `$${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`;

export const StatementDialog = ({ caseId, onClose }: { caseId: number; onClose: () => void }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [s, setS] = useState<Statement | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        custodyApi.statement(caseId).then((r) => (r.ok && r.data ? setS(r.data) : setError(r.message ?? "No se pudo abrir")));
    }, [caseId]);

    const row = (left: React.ReactNode, qty: React.ReactNode, opts: { when?: string; strong?: boolean; red?: boolean; key?: string } = {}) => (
        <Box component="tr" key={opts.key} sx={{ borderTop: `1px solid ${opts.strong ? t.ink : t.line}`, "& td": { py: 0.9, verticalAlign: "top" } }}>
            <Box component="td" sx={{ color: t.muted, fontSize: 12, whiteSpace: "nowrap", pr: 1.5, width: 1 }}>{opts.when ?? ""}</Box>
            <Box component="td" sx={{ fontWeight: opts.strong ? 600 : 400, color: opts.red ? t.red : t.ink }}>{left}</Box>
            <Box component="td" sx={{ textAlign: "right", fontWeight: opts.strong ? 600 : 400, color: opts.red ? t.red : t.ink, whiteSpace: "nowrap", pl: 1.5 }}>{qty}</Box>
        </Box>
    );

    return (
        <Dialog open onClose={onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="statement-title"
            PaperProps={{ sx: { ...geist, borderRadius: phone ? 0 : "12px" } }}>
            <Box sx={{ p: { xs: 2, sm: 3 }, display: "flex", flexDirection: "column", gap: 1.5, minHeight: 0 }}>
                <Typography id="statement-title" component="h2" sx={{ fontSize: 20, fontWeight: 600 }}>Justificante</Typography>
                {error ? <Typography sx={{ color: t.red, fontSize: 14 }}>{error}</Typography> : !s ? <Skeleton variant="rounded" height={160} /> : (
                    <>
                        <Box>
                            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{s.piece} · {s.agency}</Typography>
                            <Typography sx={{ fontSize: 13, color: t.muted }}>{s.why}</Typography>
                            {s.rider && <Typography sx={{ fontSize: 13, color: t.ink }}>Lo tenía el motorizado: <b>{s.rider}</b></Typography>}
                        </Box>
                        {s.kind === "count" && s.explanation && (
                            <Typography sx={{ fontSize: 14, bgcolor: t.soft, borderRadius: "8px", px: 1.5, py: 1 }}>{s.explanation}</Typography>
                        )}
                        <Box sx={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
                            <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: 14, fontFeatureSettings: '"tnum"' }}>
                                <Box component="tbody">
                                    {s.kind === "count" ? (
                                        <>
                                            {row(<><b>Saldo firmado</b> · {s.balance.text}</>, s.balance.qty)}
                                            {s.lines.map((l, i) => row(l.text, l.qty > 0 ? `+${l.qty}` : l.qty, { when: l.at, key: `l${i}` }))}
                                            {row("Debería haber", s.expected, { strong: true })}
                                            {row(s.counted_text, s.counted)}
                                            {row(`Faltan: ${plural(s.missing, "pieza", "piezas")} × ${money(s.price)} (precio de venta)`, money(s.value), { strong: true, red: true })}
                                        </>
                                    ) : (
                                        <>
                                            {s.history.map((h, i) => row(h.text, "", { when: h.when, key: `h${i}` }))}
                                            {row(`No volvió: ${plural(s.missing, "pieza", "piezas")} × ${money(s.price)} (precio de venta)`, money(s.value), { strong: true, red: true })}
                                        </>
                                    )}
                                </Box>
                            </Box>
                        </Box>
                        <Typography sx={{ fontSize: 12, color: t.muted }}>Cada línea sale de lo que quedó registrado en el sistema: quién lo marcó y cuándo.</Typography>
                    </>
                )}
                <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end">
                    <Button onClick={onClose} variant="outlined" sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Cerrar</Button>
                    <Button disabled={!s} disableElevation variant="contained" sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}
                        onClick={() => download(`/custody/cases/${caseId}/statement?pdf=1`, `justificante-${caseId}.pdf`)}>
                        Descargar PDF
                    </Button>
                </Stack>
            </Box>
        </Dialog>
    );
};
