// src/components/store-form/PermitCard.tsx
// «Permiso de Shopify» (dueño, 23/12/2026, «Sí, prográmalo»), en «Formulario de la tienda» › «Ajustes»: responde «¿puede el sistema
// ver mis landings aunque Shopify frene a los robots?». Cada dominio con anuncios, con su firma: se pega, se prueba y no se vuelve a
// mostrar. Guarda aparte de «Guardar ajustes», al momento.
import React, { useState } from "react";
import { Box, Button, Stack, TextField, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { api } from "../meta-ads/metaAds";
import { cardSx, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { Dot, NumberedSteps, TextAction } from "../ui/designParts";
import { permitDate, permitLandings, PermitResult, permitSeen, permitStatus, permitSteps, permitSummary, ShopifyPermit } from "./shopifyPermit";

const PERMIT_API = "/store-form/shopify-permit";
type Note = { host: string; text: string; tone: "green" | "amber" | "gray"; error?: boolean };

const Row: React.FC<{ p: ShopifyPermit; first: boolean; busy: string | null; note: Note | null; run: (host: string, what: "save" | "test" | "remove", body?: object) => Promise<boolean> }> = ({ p, first, busy, note, run }) => {
    const t = useTokens();
    const [open, setOpen] = useState(false);
    const [input, setInput] = useState("");
    const [signature, setSignature] = useState("");
    const status = permitStatus(p);
    const has = p.state !== "none";
    const mine = busy?.endsWith(` ${p.host}`) ?? false;
    const close = () => { setOpen(false); setInput(""); setSignature(""); };
    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (await run(p.host, "save", { input, signature })) close();
    };
    const remove = () => {
        if (window.confirm(`¿Quitar el permiso de ${p.host}? Shopify podrá volver a frenar al sistema, y para ponerlo otra vez hay que pegar la firma.`)) run(p.host, "remove");
    };
    const field = (label: string, value: string, set: (v: string) => void) => (
        <TextField size="small" type="password" fullWidth required label={label} value={value} onChange={(e) => set(e.target.value)} autoComplete="new-password"
            placeholder="Pégalo aquí" slotProps={{ inputLabel: { shrink: true, required: false }, htmlInput: { maxLength: 2100, spellCheck: false } }} sx={{ "& .MuiInputBase-root": { minHeight: { xs: 48, sm: 40 } } }} />
    );
    return (
        <Box component="li" sx={{ listStyle: "none", py: 1.5, ...(first ? {} : { borderTop: `1px solid ${t.line}` }) }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" columnGap={1.5} flexWrap="wrap">
                <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>{p.host}</Typography>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13, whiteSpace: "nowrap" }}>
                    <Dot color={t[status.tone]} size={8} /><span>{status.word}</span>
                </Stack>
            </Stack>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>{[`${permitLandings(p.landings)}.`, permitDate(p), permitSeen(p)].filter(Boolean).join(" ")}</Typography>
            {note && (
                <Stack role={note.error ? "alert" : "status"} direction="row" spacing={0.75} alignItems="flex-start" sx={{ fontSize: 14, mt: 1 }}>
                    <Box sx={{ pt: "6px", display: "flex" }}><Dot color={note.error ? t.red : t[note.tone]} size={8} /></Box><span>{note.text}</span>
                </Stack>
            )}
            {open ? (
                <Box component="form" onSubmit={save} sx={{ mt: 1 }}>
                    <NumberedSteps size={14} label={`Cómo crear el permiso de ${p.host}`} steps={permitSteps(p.host)} />
                    <Stack spacing={1.75} sx={{ mt: 1.5 }}>
                        {field("Signature-Input", input, setInput)}
                        {field("Signature", signature, setSignature)}
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.75 }}>Se guarda cifrada y nunca vuelve a mostrarse. {has && "La de antes sigue puesta hasta que esta funcione."}</Typography>
                    <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                        <Button type="submit" variant="contained" disableElevation disabled={busy !== null || !input.trim() || !signature.trim()} sx={{ ...inkSx(t), ...tapSx }}>{mine ? "Probando…" : "Probar y guardar"}</Button>
                        <Button variant="outlined" onClick={close} disabled={mine} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                    </Stack>
                </Box>
            ) : (
                <Stack direction="row" columnGap={2} rowGap={0.5} alignItems="center" flexWrap="wrap" sx={{ mt: 1 }}>
                    {has && p.state !== "expired" && (
                        <Button variant="outlined" onClick={() => run(p.host, "test")} disabled={busy !== null} aria-label={`Probar ahora el permiso de ${p.host}`} sx={{ ...lineSx(t), ...tapSx }}>
                            {busy === `test ${p.host}` ? "Probando…" : "Probar ahora"}
                        </Button>
                    )}
                    {has && p.state !== "expired"
                        ? <TextAction onClick={() => setOpen(true)} disabled={busy !== null} aria-label={`Poner otro permiso en ${p.host}`} sx={{ fontSize: 14, ...tapSx }}>Poner otro</TextAction>
                        : <Button variant="outlined" onClick={() => setOpen(true)} disabled={busy !== null} aria-label={`Poner el permiso de ${p.host}`} sx={{ ...lineSx(t), ...tapSx }}>{has ? "Renovar" : "Poner el permiso"}</Button>}
                    {has && <TextAction onClick={remove} disabled={busy !== null} aria-label={`Quitar el permiso de ${p.host}`} sx={{ fontSize: 14, ...tapSx }}>Quitar</TextAction>}
                </Stack>
            )}
        </Box>
    );
};

export const PermitCard: React.FC<{ list: ShopifyPermit[]; onList: (list: ShopifyPermit[]) => void }> = ({ list, onList }) => {
    const t = useTokens();
    const [busy, setBusy] = useState<string | null>(null);
    const [note, setNote] = useState<Note | null>(null);
    const run = async (host: string, what: "save" | "test" | "remove", body: object = {}): Promise<boolean> => {
        setBusy(`${what} ${host}`);
        setNote(null);
        try {
            const r = await api<{ message: string; result?: PermitResult; permits: ShopifyPermit[] }>(what === "test" ? `${PERMIT_API}/test` : PERMIT_API, what === "save" ? "PUT" : what === "test" ? "POST" : "DELETE", { host, ...body });
            onList(r.permits);
            if (what === "test") setNote({ host, text: r.message, tone: r.result === "works" ? "green" : r.result === "open" ? "gray" : "amber" });
            else toast.success(r.message);
            return true;
        } catch (e) {
            setNote({ host, text: (e as Error).message, tone: "amber", error: true });
            return false;
        } finally { setBusy(null); }
    };
    return (
        <Box id="permiso-de-shopify" sx={{ ...cardSx(t), p: { xs: 1.5, sm: 2 }, mt: 1, scrollMarginTop: 16 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Permiso de Shopify</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                Shopify a veces frena al sistema porque lo toma por un robot. Con este permiso lo deja pasar: te avisa si una landing se cae y el chat puede leerla.
                Dura hasta 90 días; te lo recordamos en «Tu día» antes de que venza.
            </Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 1.25 }}>{permitSummary(list)}</Typography>
            {list.length === 0
                ? <Typography sx={{ fontSize: 14, mt: 0.5 }}>Cuando un anuncio lleve a tu tienda, o la pongas en «Direcciones de tu tienda», su dominio sale aquí.</Typography>
                : <Box component="ul" aria-label="Dominios" sx={{ p: 0, m: 0 }}>{list.map((p, i) => <Row key={p.host} p={p} first={i === 0} busy={busy} note={note?.host === p.host ? note : null} run={run} />)}</Box>}
        </Box>
    );
};
