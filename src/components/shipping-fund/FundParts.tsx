// src/components/shipping-fund/FundParts.tsx
// Las piezas del fondo de envíos que ven igual el dueño y la agencia: cuánto queda, la lista de cargas y guías (con lo que quedó después de
// cada una) y la captura en grande.
import { useEffect, useState, type FC, type ReactNode } from "react";
import { Box, Button, Dialog, Skeleton, Stack, Typography } from "@mui/material";
import { request } from "../../common/request";
import { geist, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { balanceText, bs, date, usePhone, waitingText, when, type Fund, type FundEntry, type FundGuide, type FundTopup } from "./shippingFund";

/** Un punto de color con su palabra al lado. */
export const Signal: FC<{ color: string; children: ReactNode }> = ({ color, children }) => (
    <Stack direction="row" gap={0.75} alignItems="baseline" sx={{ fontSize: 13, minWidth: 0 }}><Dot color={color} size={8} /><Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{children}</Box></Stack>
);

/** Cuánto queda: el número grande, para cuántos envíos alcanza y lo que falta por descontar. */
export const FundBalance: FC<{ fund: Fund; owner: boolean; lowText: string }> = ({ fund, owner, lowText }) => {
    const t = useTokens();
    return (
        <Box aria-live="polite">
            <Typography sx={{ fontSize: 13, color: t.muted }}>{fund.balance < 0 ? "En contra" : "Quedan"}</Typography>
            <Typography sx={{ fontSize: 22, fontWeight: 600, lineHeight: 1.25, overflowWrap: "anywhere" }}>{bs(Math.abs(fund.balance))}</Typography>
            <Typography sx={{ fontSize: 14, mt: 0.25 }}>{balanceText(fund, owner)}</Typography>
            <Stack gap={0.5} sx={{ mt: 1, "&:empty": { display: "none" } }}>
                {fund.low && <Signal color={t.red}><b>{fund.balance <= 0 ? "Hay que cargarlo." : "Queda poco."}</b> {lowText}</Signal>}
                {waitingText(fund).map((w) => (w.alert ? <Signal key={w.text} color={t.amber}>{w.text}</Signal> : <Typography key={w.text} sx={{ fontSize: 13, color: t.muted }}>{w.text}</Typography>))}
            </Stack>
        </Box>
    );
};

const linkSx = { fontSize: 13, ...tapSx } as const;

/** La lista, de lo más nuevo a lo más viejo. */
export const FundEntries: FC<{
    fund: Fund; loading: boolean; onMore: () => void;
    onPhoto: (topup: Pick<FundTopup, "id" | "amount" | "reference" | "movement_id">) => void;
    /** Lo que se puede hacer en cada línea (el dueño y la agencia hacen cosas distintas) */
    topupActions?: (e: FundTopup) => ReactNode; guideActions?: (e: FundGuide) => ReactNode;
}> = ({ fund, loading, onMore, onPhoto, topupActions, guideActions }) => {
    const t = useTokens();
    return (
        <>
            <Box component="ul" aria-label="Cargas y guías" sx={{ m: 0, mt: 1, p: 0, listStyle: "none" }}>
                {fund.entries.map((e) => (
                    <Box component="li" key={e.key} sx={{ borderTop: `1px solid ${t.line}`, py: 1 }}>
                        <Stack direction="row" justifyContent="space-between" gap={1.5} alignItems="baseline">
                            <Typography component="div" sx={{ fontSize: 14, fontWeight: 600, minWidth: 0, overflowWrap: "anywhere", ...(e.voided && { color: t.muted, textDecoration: "line-through" }) }}>
                                {e.kind === "topup" ? "Carga por pago móvil" : `${e.order} · ${e.company}`}
                            </Typography>
                            <Typography component="div" sx={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", ...((e.voided || e.amount === null) && { color: t.muted }), ...(e.voided && { textDecoration: "line-through" }) }}>
                                {e.amount === null ? "Sin descontar" : `${e.kind === "topup" ? "+" : e.amount > 0 ? "−" : ""} ${bs(e.amount)}`}
                            </Typography>
                        </Stack>
                        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" columnGap={1.5} alignItems={{ sm: "baseline" }} sx={{ fontSize: 13, color: t.muted }}>
                            <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{about(e)}</Box>
                            <Box component="span" sx={{ whiteSpace: "nowrap" }}>Quedó {bs(e.after)}</Box>
                        </Stack>
                        <Detail entry={e} />
                        <Stack direction="row" flexWrap="wrap" columnGap={2} alignItems="center" sx={{ "&:empty": { display: "none" } }}>
                            {e.kind === "topup" ? <>
                                <TextAction onClick={() => onPhoto(e)} aria-label={`Ver la captura de ${bs(e.amount)}`} sx={linkSx}>Ver la captura</TextAction>
                                {topupActions?.(e)}
                            </> : <>
                                {e.photo_url && (
                                    <Box component="a" href={e.photo_url} target="_blank" rel="noopener noreferrer" aria-label={`Ver la guía de ${e.order}`}
                                        sx={{ ...linkSx, color: t.ink, textUnderlineOffset: 3, display: "inline-flex", alignItems: "center" }}>Ver la guía</Box>
                                )}
                                {guideActions?.(e)}
                            </>}
                        </Stack>
                    </Box>
                ))}
            </Box>
            {fund.more && <TextAction onClick={onMore} disabled={loading} sx={{ ...linkSx, color: t.muted }}>{loading ? "Un momento…" : "Ver más"}</TextAction>}
        </>
    );
};

const about = (e: FundEntry) => (e.kind === "topup" ? `Referencia ${e.reference} · ${when(e.at)}`
    : [e.guide_number ? `Guía ${e.guide_number}` : "Guía sin número", e.rider, when(e.at)].filter(Boolean).join(" · "));

const Detail: FC<{ entry: FundEntry }> = ({ entry: e }) => {
    const t = useTokens();
    const lines: ReactNode[] = [];
    if (e.voided) lines.push(<Typography key="v" sx={{ fontSize: 13, color: t.muted }}>Anulada: {e.voided}</Typography>);
    else if (e.kind === "topup") {
        if (e.paid_on !== e.at.slice(0, 10)) lines.push(<Typography key="d" sx={{ fontSize: 13, color: t.muted }}>El pago es del {date(e.paid_on)}</Typography>);
    } else {
        if (e.state === "collect" || e.state === "review") lines.push(<Signal key="s" color={t.amber}><b>{e.state === "collect" ? "Cobro a destino." : "Por revisar."}</b> {e.note}</Signal>);
        else if (e.note) lines.push(<Typography key="n" sx={{ fontSize: 13, color: t.muted }}>{e.note}</Typography>);
        if (e.amount !== null && e.previous !== null && e.previous !== e.amount) lines.push(<Typography key="p" sx={{ fontSize: 13, color: t.muted }}>Se corrigió: antes eran {bs(e.previous)}</Typography>);
    }
    return lines.length ? <Box sx={{ mt: 0.25 }}>{lines}</Box> : null;
};

/** La captura en grande. Es privada: se pide con la sesión. */
export const ReceiptDialog: FC<{ url: string; title: string; onClose: () => void }> = ({ url, title, onClose }) => {
    const t = useTokens();
    const phone = usePhone();
    const [photo, setPhoto] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let alive = true;
        let made: string | null = null;
        request(url, "GET").then(async ({ status, response }) => {
            if (status !== 200) throw new Error();
            made = URL.createObjectURL(await response.blob());
            if (alive) setPhoto(made); else URL.revokeObjectURL(made);
        }).catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; if (made) URL.revokeObjectURL(made); };
    }, [url]);

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" fullScreen={phone} aria-labelledby="fund-receipt-title" PaperProps={{ sx: { ...geist, color: t.ink, borderRadius: phone ? 0 : "12px", p: 2 } }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1.5 }}>
                <Typography id="fund-receipt-title" component="h2" sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{title}</Typography>
                <Button variant="outlined" onClick={onClose} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", flex: "none" }}>Cerrar</Button>
            </Stack>
            {failed ? <Typography role="alert" sx={{ fontSize: 14 }}>No se pudo abrir la captura. Cierra y vuelve a intentar.</Typography>
                : photo ? <Box component="img" src={photo} alt="Captura del pago móvil" sx={{ width: "100%", borderRadius: "8px", display: "block" }} />
                    : <Skeleton variant="rounded" height={420} aria-label="Cargando la captura" />}
        </Dialog>
    );
};
