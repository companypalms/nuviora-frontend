// src/components/shipping-fund/AgencyFundCard.tsx
// «Fondo de envíos» de la agencia, arriba en «Cierres / Servicios» (dueño, 30/12/2026: «que ellos entiendan que tienen esa cantidad de dinero
// destinada para eso… lo más transparente para ambas partes»). La pregunta que responde: «¿Cuánto me queda para pagar los envíos?». Ella no
// anota nada: sube la foto de cada guía donde siempre. Aquí contesta si la carga le llegó y, si una guía no sirve, sube la nueva. FundLine es la línea junto a sus viajes.
import { useState, type FC } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { api, download, errorMessage } from "../finance/finance";
import { cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { LoadError } from "../ui/LoadError";
import { CourierGuidePhoto } from "../orders/CourierGuidePhoto";
import { FundBalance, FundEntries, ReceiptDialog } from "./FundParts";
import { balanceText, bs, date, useFund, type AgencyFund } from "./shippingFund";

type Mine = { fund: AgencyFund | null };
const small = { ...tapSx, fontSize: 13 } as const;
const isOff = (j: Mine) => !j.fund;
const isReading = (j: Mine) => (j.fund?.waiting.reading ?? 0) > 0;

export const AgencyFundCard: FC = () => {
    const t = useTokens();
    const [limit, setLimit] = useState(10);
    const { data, off, error, loading, load, replace } = useFund<Mine>(`/shipping-fund?limit=${limit}`, isOff, isReading);
    const [photo, setPhoto] = useState<{ id: number; amount: number; reference: string } | null>(null);
    const [answering, setAnswering] = useState<number | null>(null);
    const fund = data?.fund ?? null;

    // sin fondo no se muestra nada; mientras no se sabe (o si no se pudo saber), tampoco: quizás no tiene
    if (off || !fund) return null;

    const answer = async (id: number, received: boolean) => {
        if (answering !== null) return;
        setAnswering(id);
        try {
            const r = await api<Mine & { message: string }>(`/shipping-fund/topups/${id}/answer?limit=${limit}`, "POST", { received });
            toast.success(r.message);
            replace(r);
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setAnswering(null);
        }
    };

    return (
        <Box component="section" aria-label="Fondo de envíos" sx={{ ...geist, ...cardSx(t), color: t.ink, p: { xs: "12px 12px", sm: "14px 16px" }, mt: 2 }}>
            <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>Fondo de envíos</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25, mb: 1.5 }}>Con este dinero pagas en MRW y Zoom. Sube la foto de cada guía y se descuenta sola.</Typography>
            {fund.to_confirm.map((c) => (
                <Box key={c.id} role="group" aria-label={`Carga de ${bs(c.amount)}`} sx={{ bgcolor: t.soft, borderRadius: "8px", p: 1.5, mb: 1.5 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{c.answer === "missing" ? `Dijiste que no te llegaron ${bs(c.amount)}` : `Te mandamos ${bs(c.amount)}. ¿Te llegó?`}</Typography>
                    <Typography sx={{ fontSize: 13, color: t.muted }}>
                        {c.answer === "missing" ? "Ya le avisamos al dueño. " : ""}Pago móvil del {date(c.paid_on)}, referencia {c.reference}.
                    </Typography>
                    <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1, "& > .MuiButton-root": { flex: { xs: "1 1 120px", sm: "none" } } }}>
                        <Button variant="contained" disableElevation onClick={() => answer(c.id, true)} disabled={answering !== null} sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600 }}>
                            {c.answer === "missing" ? "Ya me llegó" : "Sí, me llegó"}
                        </Button>
                        {c.answer === null && <Button variant="outlined" onClick={() => answer(c.id, false)} disabled={answering !== null} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>No me llegó</Button>}
                        <TextAction onClick={() => setPhoto(c)} sx={small}>Ver la captura</TextAction>
                    </Stack>
                </Box>
            ))}
            <FundBalance fund={fund} owner={false} lowText="Ya le avisamos al dueño." />
            {error && <LoadError compact title="Puede no estar al día." detail={error} onRetry={load} retrying={loading} />}
            <TextAction onClick={() => download("/shipping-fund/excel", "fondo-de-envios.xlsx")} sx={{ ...small, mt: 0.5 }}>Descargar Excel</TextAction>
            <FundEntries fund={fund} loading={loading} onMore={() => setLimit(limit + 20)} onPhoto={setPhoto}
                topupActions={(e) => e.voided ? null : (
                    <Typography component="span" sx={{ fontSize: 13, color: t.muted }}>{e.answer === "received" ? "Te llegó" : e.answer === "missing" ? "No te llegó" : "Falta que digas si te llegó"}</Typography>
                )}
                guideActions={(e) => e.new_photo ? (
                    <CourierGuidePhoto compact orderId={e.order_id} canUpload onSaved={load} buttonProps={{ variant: "outlined", sx: { ...lineSx(t), ...tapSx, textTransform: "none" } }} />
                ) : null} />
            {photo && <ReceiptDialog url={`/shipping-fund/topups/${photo.id}/receipt`} title={`${bs(photo.amount)} · referencia ${photo.reference}`} onClose={() => setPhoto(null)} />}
        </Box>
    );
};

/** «Fondo de envíos: quedan Bs 18.700,00», junto a los viajes de la agencia. Sin fondo, nada. */
export const FundLine: FC<{ refreshKey?: unknown }> = ({ refreshKey }) => {
    const t = useTokens();
    const navigate = useNavigate();
    const { data } = useFund<Mine>("/shipping-fund?limit=5", isOff, isReading, refreshKey);
    const fund = data?.fund;
    if (!fund) return null;
    return (
        <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={1} sx={{ ...geist, color: t.ink, fontSize: 13, flex: "none" }}>
            {fund.low && <Dot color={t.red} size={8} />}
            <span>Fondo de envíos: {fund.balance < 0 ? "en contra" : "quedan"} <b>{bs(Math.abs(fund.balance))}</b>{fund.low ? ". Queda poco." : ""}</span>
            <TextAction onClick={() => navigate("/cierres")} aria-label={`Ver el fondo de envíos. ${balanceText(fund, false)}`} sx={small}>Ver</TextAction>
        </Stack>
    );
};
