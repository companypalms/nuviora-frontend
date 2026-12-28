// src/components/inventory/counts/DeliveredQuestion.tsx
// «¿Se lo entregaron al cliente?» (dueño, 26/12/2026: el cierre del 23/12 devolvió a la vendedora pedidos que ya se habían entregado). Un
// paso de ReadyGate: un pedido a la vez, con tres botones. «Sí» marca «Entregado» por el camino de siempre (MarkDeliveredDialog y
// sendOrderStatus); «No» recibe cada pieza y el pedido vuelve a la vendedora; «La tiene el motorizado» lo deja pendiente.
import { useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { sendOrderStatus } from "../../../common/orderStatus";
import { request } from "../../../common/request";
import { geist, inkSx, lineSx, useTokens } from "../../ui/design";
import { TextAction } from "../../ui/designParts";
import { ConditionPicker } from "../../orders/custody/ConditionPicker";
import { CUSTODY_EVENT, custodyApi, type Condition } from "../../orders/custody/custodyApi";
import { MarkDeliveredDialog } from "../../orders/MarkDeliveredDialog";
import { countsApi, type ReadyQuestion } from "./countsApi";

// El aviso queda debajo de los botones: en el teléfono, que se vea sin bajar
const toView = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center", behavior: "smooth" });
const pieceName = (p: ReadyQuestion["pieces"][number]) => `${p.piece}${p.quantity > 1 ? ` · ${p.quantity} piezas` : ""}`;

export const DeliveredQuestion = ({ questions, onOpenOrder, onSaved }: { questions: ReadyQuestion[]; onOpenOrder: (id: number) => void; onSaved: () => Promise<void> }) => {
    const t = useTokens();
    const [picked, setPicked] = useState<number | null>(null);
    const [later, setLater] = useState<number[]>([]); // «Contestar este después»: que uno que espera no trabe a los demás
    // De últimos, los que esperan que la vendedora corrija el pago y los que dejó para después
    const turn = (x: ReadyQuestion) => (later.includes(x.order_id) ? 2 + later.indexOf(x.order_id) : x.payment_first ? 1 : 0);
    const pending = questions.filter((q) => !q.with_rider).sort((a, b) => turn(a) - turn(b));
    const waiting = questions.filter((q) => q.with_rider);
    const q = questions.find((x) => x.order_id === picked) ?? pending[0];

    return (
        <>
            {q && <Question key={q.order_id} q={q} left={pending.length} onLater={pending.length > 1 && !q.with_rider ? () => { setPicked(null); setLater((l) => [...l.filter((id) => id !== q.order_id), q.order_id]); } : undefined}
                onOpenOrder={onOpenOrder} onSaved={async () => { setPicked(null); await onSaved(); }} />}
            {waiting.filter((x) => x.order_id !== q?.order_id).length > 0 && (
                <Box sx={{ mt: q ? 2 : 0 }}>
                    <Typography sx={{ fontSize: 14, color: t.muted }}>La tiene el motorizado. Pídele que la traiga y contesta otra vez:</Typography>
                    <Box component="ul" aria-label="Pedidos con el motorizado" sx={{ listStyle: "none", p: 0, m: 0, mt: 0.5 }}>
                        {waiting.filter((x) => x.order_id !== q?.order_id).map((x) => (
                            <Stack component="li" key={x.order_id} direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ borderTop: `1px solid ${t.line}`, py: 1 }}>
                                <Typography sx={{ fontSize: 15, fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>{x.order} · {x.rider}</Typography>
                                <Button variant="outlined" onClick={() => setPicked(x.order_id)} aria-label={`Contestar ${x.order}`} sx={{ ...lineSx(t), flex: "none", minHeight: 48, textTransform: "none" }}>Contestar</Button>
                            </Stack>
                        ))}
                    </Box>
                </Box>
            )}
        </>
    );
};

const Question = ({ q, left, onLater, onOpenOrder, onSaved }: { q: ReadyQuestion; left: number; onLater?: () => void; onOpenOrder: (id: number) => void; onSaved: () => Promise<void> }) => {
    const t = useTokens();
    const [saving, setSaving] = useState<"yes" | "no" | "rider" | null>(null);
    const [back, setBack] = useState(false);
    const [conditions, setConditions] = useState<Record<number, Condition | undefined>>({});
    const [photos, setPhotos] = useState<Record<number, "uploading" | "ok" | undefined>>({});
    const [error, setError] = useState<{ text: string; open?: boolean } | null>(null);
    const [order, setOrder] = useState<Record<string, unknown> | null>(null);

    const run = async (what: "yes" | "no" | "rider", job: () => Promise<string | null>) => {
        setSaving(what);
        setError(null);
        try {
            const done = await job();
            if (!done) return;
            toast.success(done);
            window.dispatchEvent(new Event(CUSTODY_EVENT));
            await onSaved();
        } catch {
            setError({ text: "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar." });
        } finally {
            setSaving(null);
        }
    };
    const deliver = (extra: Record<string, unknown> = {}) => run("yes", async () => {
        const body = new URLSearchParams({ status: "Entregado" });
        Object.entries(extra).forEach(([k, v]) => { if (v !== null && v !== undefined) body.append(k, String(v)); });
        const res = await sendOrderStatus(q.order_id, body);
        if (!res) return null;
        if (res.status === 200) return `Listo: ${q.order} quedó entregado.`;
        const data = await res.response.json().catch(() => null);
        setError({ text: data?.message ?? "No se pudo guardar. Inténtalo otra vez.", open: !data?.payment_first });
        return null;
    });
    const yes = () => {
        if (q.payment_first) return deliver(); // el servidor le avisa a la vendedora y dice qué falta
        return run("yes", async () => {
            const { status, response } = await request(`/orders/${q.order_id}`, "GET");
            const data = status === 200 ? await response.json() : null;
            if (!data?.order) setError({ text: "No se pudo abrir el pedido. Inténtalo otra vez." });
            else if (!data.order.payment_receipt && !data.order.is_return && !data.order.is_exchange) {
                setError({ text: "Falta el comprobante de pago. Abre el pedido, súbelo y vuelve a tocar «Sí, se entregó».", open: true });
            } else setOrder(data.order);
            return null;
        });
    };
    const send = async (answer: "no" | "rider", done: string) => {
        const res = await countsApi.readyOrder(q.order_id, answer, answer === "no" ? q.pieces.map((p) => ({ case_id: p.case_id, condition: conditions[p.case_id]! })) : undefined);
        if (res.ok) return done;
        setError({ text: res.message ?? "No se pudo guardar. Inténtalo otra vez." });
        return null;
    };
    const upload = async (id: number, file?: File) => {
        if (!file) return;
        setPhotos((p) => ({ ...p, [id]: "uploading" }));
        const res = await custodyApi.photo(id, file);
        setPhotos((p) => ({ ...p, [id]: res.ok ? "ok" : undefined }));
        if (!res.ok) setError({ text: res.message ?? "No se pudo subir la foto. Inténtalo otra vez." });
    };
    const complete = q.pieces.every((p) => conditions[p.case_id] === "good" || (conditions[p.case_id] === "bad" && (photos[p.case_id] === "ok" || p.photo_fresh)));
    const big = { minHeight: 48, fontSize: 16, textTransform: "none", fontWeight: 600 } as const;

    return (
        <Box sx={geist}>
            {left > 1 && <Typography sx={{ fontSize: 13, color: t.muted }}>Uno por uno. Quedan {left}.</Typography>}
            <Typography component="h3" sx={{ fontSize: 18, fontWeight: 600, lineHeight: 1.3 }}>{q.order}: {back ? "la mercancía volvió" : "¿se lo entregaron al cliente?"}</Typography>
            <Typography sx={{ fontSize: 14, color: t.muted, mt: 0.25, overflowWrap: "anywhere" }}>
                {[q.client, q.rider.startsWith("Sin ") ? q.rider : `lo llevó ${q.rider}`, q.since ? `salió ${q.since}` : ""].filter(Boolean).join(" · ")}
            </Typography>
            {!back && q.pieces.map((p) => <Typography key={p.case_id} sx={{ fontSize: 15, mt: 0.5, overflowWrap: "anywhere" }}>{pieceName(p)}</Typography>)}
            {back ? (
                <>
                    <Typography sx={{ fontSize: 15, mt: 1 }}>Con la mercancía en la mano, mira cada pieza.</Typography>
                    {q.pieces.map((p) => (
                        <Box key={p.case_id} sx={{ borderTop: `1px solid ${t.line}`, mt: 1, pt: 1 }}>
                            <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 0.5, overflowWrap: "anywhere" }}>{pieceName(p)}</Typography>
                            <ConditionPicker piece={{ kind: "return", photo_fresh: p.photo_fresh, for_driver: p.for_driver }} name={p.piece} value={conditions[p.case_id]} disabled={!!saving}
                                onChange={(v) => setConditions((c) => ({ ...c, [p.case_id]: v }))} photo={photos[p.case_id]} onPhoto={(file) => upload(p.case_id, file)} />
                        </Box>
                    ))}
                    <Button fullWidth variant="contained" disableElevation disabled={!!saving || !complete} sx={{ ...inkSx(t), ...big, mt: 1.5 }}
                        onClick={() => run("no", () => send("no", `Listo: la mercancía de ${q.order} está en tu bodega.`))}>{saving === "no" ? "Guardando…" : "Confirmar que volvió"}</Button>
                    <Box sx={{ textAlign: "center", mt: 1 }}><TextAction disabled={!!saving} onClick={() => { setBack(false); setError(null); }} sx={{ minHeight: 48, fontSize: 15 }}>Me equivoqué: ver las tres respuestas</TextAction></Box>
                </>
            ) : (
                <Stack spacing={1} sx={{ mt: 1.5 }}>
                    <Button fullWidth variant="outlined" disabled={!!saving} onClick={yes} sx={{ ...lineSx(t), ...big }}>{saving === "yes" ? "Un momento…" : "Sí, se entregó"}</Button>
                    <Button fullWidth variant="outlined" disabled={!!saving} onClick={() => { setBack(true); setError(null); }} sx={{ ...lineSx(t), ...big }}>No, la mercancía volvió</Button>
                    <Button fullWidth variant="outlined" disabled={!!saving} sx={{ ...lineSx(t), ...big }}
                        onClick={() => run("rider", () => send("rider", "Anotado. Pídele que la traiga y contesta otra vez."))}>{saving === "rider" ? "Guardando…" : "La tiene el motorizado"}</Button>
                </Stack>
            )}
            {error && (
                <Box role="alert" ref={toView} sx={{ mt: 1.5, p: 1.5, borderRadius: "8px", border: `1px solid ${t.red}` }}>
                    <Typography sx={{ fontSize: 15 }}>{error.text}</Typography>
                    {error.open && <Button variant="outlined" onClick={() => onOpenOrder(q.order_id)} sx={{ ...lineSx(t), minHeight: 48, mt: 1, textTransform: "none" }}>Abrir el pedido</Button>}
                </Box>
            )}
            {!back && onLater && <Box sx={{ textAlign: "center", mt: 1 }}><TextAction disabled={!!saving} onClick={onLater} sx={{ minHeight: 48, fontSize: 15 }}>Contestar este después</TextAction></Box>}
            <MarkDeliveredDialog open={!!order} order={order} binanceRate={Number(order?.binance_rate || 0)} onClose={() => setOrder(null)}
                onConfirm={(data) => { setOrder(null); deliver(data); }} />
        </Box>
    );
};
