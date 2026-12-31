// src/pages/agency/MyClosures.tsx
// "Cierres / Servicios" de la agencia (documento de Fran del 2026-10-09, Módulo 3, §22, §23 y §38): sus semanas de lunes a
// domingo, en qué punto está cada una y el botón para subir su archivo (Excel, CSV o PDF, en el formato que ya usa).
// La agencia no ve ningún cálculo interno ni el monto aprobado: el backend no se lo manda.
import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, UploadFileRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { Layout } from "../../components/ui/Layout";
import { Loading } from "../../components/ui/content/Loading";
import { DescripcionDeVista } from "../../components/ui/content/DescripcionDeVista";
import { Panel } from "../../components/ui/surface/Panel";
import { useValidateSession } from "../../hooks/useValidateSession";
import { ClosureReminder } from "../../components/agency-closures/ClosureReminder";
import { ACCEPT, CLOSURES_EVENT, MyClosure, MyClosuresResponse, STATUS_COLOR, api, dateTime, day, fileProblem, upload } from "../../components/agency-closures/closures";
import { custodyApi, type AgencyChargeRow } from "../../components/orders/custody/custodyApi";
import { AgencyFundCard } from "../../components/shipping-fund/AgencyFundCard";
import { StatementDialog } from "../../components/orders/custody/StatementDialog";

const ClosureItem: React.FC<{ c: MyClosure; onUploaded: () => void }> = ({ c, onUploaded }) => {
    const [busy, setBusy] = useState(false);
    const send = async (file: File) => {
        const problem = fileProblem(file);
        if (problem) { toast.error(problem); return; }
        setBusy(true);
        try {
            const r = await upload(`/my-closures/${c.id}/upload`, { file });
            toast.success(r.message);
            onUploaded();
            window.dispatchEvent(new Event(CLOSURES_EVENT));
        } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
    };

    return (
        <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} alignItems={{ sm: "center" }} sx={{ p: 2, borderTop: "1px solid", borderColor: "divider" }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle1" fontWeight={600}>Semana {c.week}</Typography>
                <Typography variant="body2" color="text.secondary">
                    {c.file_name ? `Archivo: ${c.file_name} · ${dateTime(c.uploaded_at)}` : `Del ${day(c.period_start)} al ${day(c.period_end)}`}
                </Typography>
                {c.needs_new_file && <Typography variant="body2" color="error">{c.problem ?? "No pudimos leer el archivo. Por favor, sube el Excel de esa semana."}</Typography>}
                {c.paid_at && <Typography variant="body2" color="success.main">Pagado el {day(c.paid_at)}</Typography>}
            </Box>
            <Chip color={STATUS_COLOR[c.status]} label={c.status_label} icon={c.status === "pagado" ? <CheckCircleRounded /> : undefined} />
            {c.can_upload && (
                <Button component="label" variant="contained" startIcon={<UploadFileRounded />} disabled={busy}>
                    {busy ? "Subiendo…" : "Subir archivo"}
                    <input hidden type="file" accept={ACCEPT} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) send(f); }} />
                </Button>
            )}
        </Stack>
    );
};

/** .206: lo que se le descuenta a la agencia por faltantes, cada uno con su justificante. */
const MyCharges: React.FC = () => {
    const [charges, setCharges] = useState<AgencyChargeRow[]>([]);
    const [open, setOpen] = useState<number | null>(null);
    useEffect(() => { custodyApi.charges().then((r) => r.ok && setCharges(r.data ?? [])); }, []);
    if (charges.length === 0) return null;
    const money = (v: number) => `$${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`;

    return (
        <Panel sx={{ p: 0, overflow: "hidden", mt: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ px: 2, pt: 2 }}>Descuentos de tu cierre</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 1 }}>
                Piezas que faltaron y se descuentan de tu cierre, al precio de venta. Cada una trae su justificante: lo que había, lo que entró y salió, y lo que contaste.
                {/* CLIENTE (S5): la venta no reportada y lo retenido, sin decir de dónde salió la prueba */}
                {" "}También las ventas que no se reportaron (se comprobó la entrega) y lo que queda retenido hasta que el dueño decida: si no se cobra, se te paga en el próximo cierre.
            </Typography>
            {charges.map((c) => (
                <Stack key={c.id} direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }} sx={{ px: 2, py: 1.5, borderTop: "1px solid", borderColor: "divider" }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={600}>{c.description}</Typography>
                        <Typography variant="caption" color="text.secondary">{c.created} · {c.status_label}</Typography>
                    </Box>
                    <Typography variant="body2" fontWeight={600}>{c.amount < 0 ? `+${money(-c.amount)}` : `−${money(c.amount)}`}</Typography>
                    {c.case_id && (c.kind ?? "charge") === "charge" && <Button size="small" onClick={() => setOpen(c.case_id)}>Ver justificante</Button>}
                </Stack>
            ))}
            {open && <StatementDialog caseId={open} onClose={() => setOpen(null)} />}
        </Panel>
    );
};

export const MyClosures: React.FC = () => {
    const { loadingSession, isValid } = useValidateSession();
    const [data, setData] = useState<MyClosuresResponse | null>(null);
    const load = useCallback(() => { api<MyClosuresResponse>("/my-closures").then(setData).catch((e) => toast.error(e.message)); }, []);
    useEffect(() => {
        load();
        window.addEventListener(CLOSURES_EVENT, load);
        return () => window.removeEventListener(CLOSURES_EVENT, load);
    }, [load]);

    if (loadingSession || !isValid) return <Loading />;

    return (
        <Layout>
            <Box sx={{ p: { xs: 1, sm: 2 }, maxWidth: 900, mx: "auto" }}>
                <DescripcionDeVista title="Cierres / Servicios" description="Cada semana (de lunes a domingo) sube aquí tu archivo de cierre con las carreras de la semana, en el formato que ya usas. Lo revisamos y procesamos tu pago." />
                <AgencyFundCard />
                {data && <ClosureReminder reminder={data.reminder} showLink={false} sx={{ mt: 2 }} />}
                <Panel sx={{ p: 0, overflow: "hidden", mt: 2 }}>
                    {!data ? <Typography sx={{ p: 2 }}>Cargando…</Typography> : data.closures.length === 0 ? (
                        <Typography sx={{ p: 2 }} color="text.secondary">Todavía no hay semanas por cerrar.</Typography>
                    ) : data.closures.map((c) => <ClosureItem key={c.id} c={c} onUploaded={load} />)}
                </Panel>
                <MyCharges />
            </Box>
        </Layout>
    );
};
