// src/components/driver/TripScreens.tsx
// .295: las pantallas del viaje, una sola cosa a la vez. La pregunta: «¿Qué hago ahora?». Sirven igual para el viaje de verdad y para
// la práctica: solo cambian el viaje que reciben y lo que hace onAct.
import { useEffect, useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { useTokens } from "../ui/design";
import { ManualScreens } from "./ManualScreens";
import { helpFor } from "./manual";
import { Band, BigButton, BigNumber, Done, Photo, Rows, Say, Shell } from "./parts";
import { type Action, type Diff, type Trip, nameOf, pieces, screenOf, stopNumber } from "./trip";

type Props = {
    trip: Trip | null;
    onAct: (a: Action) => void;
    call: { name: string; phone: string } | null;
    online: boolean;
    /** algo quedó guardado en el teléfono sin mandarse */
    saved?: boolean;
    message?: string | null;
    undoing?: boolean;
    nextDate?: string | null;
    practice?: boolean;
    onPractice?: () => void;
    onPracticeEnd?: () => void;
    onLeave?: () => void;
};

const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-VE", { weekday: "long", day: "numeric", month: "long" });

export const TripScreens = ({ trip, onAct, call, online, saved, message, undoing, nextDate, practice, onPractice, onPracticeEnd, onLeave }: Props) => {
    const t = useTokens();
    const s = screenOf(trip);
    const stop = "stop" in s ? s.stop : null;
    const id = `${s.kind}-${stop?.id ?? 0}-${"item" in s ? s.item.item : ""}`;
    const [help, setHelp] = useState(false);
    const [counting, setCounting] = useState<number | null>(null); // «No son 5»: las que le dieron
    const [undo, setUndo] = useState(false);
    useEffect(() => { setCounting(null); setUndo(false); }, [id]);

    if (help) {
        return <ManualScreens first={helpFor(s, counting !== null)} call={call} onClose={() => setHelp(false)}
            onPractice={onPractice && !practice ? () => { setHelp(false); onPractice(); } : undefined} onLeave={onLeave} />;
    }

    const notice = trip?.notice ?? message;
    const band = (
        <>
            {practice && <Band tone="ink">Práctica: estas cajas son de mentira.</Band>}
            {saved && <Band tone="ink">Quedó guardado. Sigue. No hay internet: no cierres esta página.</Band>}
            {notice && <Band tone="amber">{notice}</Band>}
        </>
    );
    const base = { id, call, band, onHelp: () => setHelp(true) };

    if (undo) {
        return (
            <Shell {...base} id="undo" title="¿Volver al paso de antes?" say="Lo último que tocaste se borra y lo haces otra vez."
                actions={<><BigButton second onClick={() => { setUndo(false); onAct({ action: "undo" }); }}>Sí, volver</BigButton><BigButton onClick={() => setUndo(false)}>No, seguir</BigButton></>}>
                <Say>Lo último que tocaste se borra y lo haces otra vez.</Say>
            </Shell>
        );
    }
    if (undoing) return <Shell {...base} id="undoing" title="Espera un momento" say="Estoy volviendo al paso de antes."><Say>Estoy volviendo al paso de antes.</Say></Shell>;

    const n = trip && stop ? stopNumber(trip, stop) : null;
    const place = stop ? stop.city || stop.place : "";
    const common = { ...base, onUndo: trip?.can_undo ? () => setUndo(true) : undefined, step: n ? `${place} · Parada\u00a0${n.n}\u00a0de\u00a0${n.of}` : undefined };
    const act = (a: Action) => () => onAct({ stop_id: stop?.id, ...a });
    const compare = (diffs: Diff[]) => diffs.map((d) => (
        <Box key={d.item.item} sx={{ mb: 1 }}>
            <Typography sx={{ fontSize: 22, fontWeight: 600 }}>{nameOf(d.item)}</Typography>
            <Rows rows={[["Tú llevabas", d.mine], ["Ellos contaron", d.theirs]]} />
        </Box>
    ));
    const compareSay = (diffs: Diff[]) => diffs.map((d) => `${nameOf(d.item)}: tú llevabas ${d.mine} y ellos contaron ${d.theirs}.`).join(" ");

    switch (s.kind) {
        case "none":
            return (
                <Shell {...base} title="Hoy no tienes viaje" say={nextDate ? `Tu próximo viaje es el ${day(nextDate)}.` : "Cuando tengas uno, sale aquí."}
                    actions={onPractice && <BigButton second onClick={onPractice}>Viaje de práctica</BigButton>}>
                    <Say>{nextDate ? <>Tu próximo viaje es el <b>{day(nextDate)}</b>.</> : "Cuando tengas uno, sale aquí."}</Say>
                    {onPractice && <Say>Si quieres, practica con cajas de mentira.</Say>}
                </Shell>
            );
        case "done": {
            const text = practice ? "Ya sabes hacerlo. En un viaje de verdad es igual." : `Entregaste ${pieces(s.delivered)}.`;
            return (
                <Shell {...base} onUndo={common.onUndo} title={practice ? "Muy bien. Terminaste." : "Terminaste. Gracias."} say={`${text} ${compareSay(s.diffs)}`}
                    actions={practice ? <><BigButton second onClick={() => onPractice?.()}>Practicar otra vez</BigButton><BigButton onClick={() => onPracticeEnd?.()}>Listo</BigButton></> : undefined}>
                    <Done />
                    <Say>{text}</Say>
                    {s.diffs.length > 0 && <><Say>En esto no contaron lo mismo. Lo van a revisar:</Say>{compare(s.diffs)}</>}
                </Shell>
            );
        }
        case "go": {
            const what = [s.drops > 0 && `Ahí entregas ${pieces(s.drops)}.`, s.picks > 0 && `${s.drops > 0 ? "Después" : "Ahí"} te dan ${pieces(s.picks)}.`].filter(Boolean).join(" ");
            return (
                <Shell {...common} step={n ? `Parada\u00a0${n.n}\u00a0de\u00a0${n.of}` : undefined} title={`Ve a ${place}`} say={`${s.stop.place}. ${s.stop.address ?? ""} ${what}`}
                    actions={<>
                        {s.stop.maps && <BigButton second onClick={() => window.open(s.stop.maps!, "_blank", "noopener")}>Ver el mapa</BigButton>}
                        <BigButton onClick={act({ action: "arrive" })}>Ya llegué</BigButton>
                    </>}>
                    {s.stop.place !== place && <Say><b>{s.stop.place}</b></Say>}
                    <Say>{s.stop.address ?? "Si no sabes la dirección, toca «Llamar»."}</Say>
                    <Say><b>{what}</b></Say>
                </Shell>
            );
        }
        case "count":
            if (counting !== null) {
                const step = (d: number) => () => setCounting((c) => Math.min(s.expect, Math.max(0, (c ?? 0) + d)));
                const round = { width: 80, height: 80, borderRadius: "20px", border: `2px solid ${t.ink}`, fontSize: 44, fontWeight: 600, color: t.ink, "&.Mui-disabled": { opacity: 0.3 }, "&.Mui-focusVisible": { outline: `3px solid ${t.ink}`, outlineOffset: "3px" } } as const;
                return (
                    <Shell {...common} id={`${id}-n`} onUndo={() => setCounting(null)} title="¿Cuántas te dieron?" say={`${nameOf(s.item)}. Toca los botones hasta poner las que tienes en la mano.`}
                        actions={<BigButton onClick={act({ action: "take", item: s.item.item, quantity: counting })}>{counting === 0 ? "No me dieron ninguna" : counting === 1 ? "Es 1" : `Son ${counting}`}</BigButton>}>
                        <Say><b>{nameOf(s.item)}</b></Say>
                        <Say>Toca los botones hasta poner las que tienes en la mano.</Say>
                        <Box sx={{ display: "grid", gridTemplateColumns: "80px 1fr 80px", alignItems: "center", my: 2 }}>
                            <ButtonBase onClick={step(-1)} disabled={counting === 0} aria-label="Una menos" sx={round}>−</ButtonBase>
                            <Box role="status" aria-label={pieces(counting)}><BigNumber n={counting} /></Box>
                            <ButtonBase onClick={step(1)} disabled={counting >= s.expect} aria-label="Una más" sx={round}>+</ButtonBase>
                        </Box>
                        <Say>{counting >= s.expect ? `No lleves más de ${s.expect}. Devuelve lo que sobra.` : "Está bien. Puedes seguir."}</Say>
                    </Shell>
                );
            }
            return (
                <Shell {...common} title={nameOf(s.item)} say={`Cuenta con tus manos. Te tienen que dar ${s.expect}. ¿${s.expect === 1 ? "Es" : "Son"} ${s.expect}?`}
                    actions={<>
                        <BigButton second onClick={() => setCounting(Math.max(0, s.expect - 1))}>{s.expect === 1 ? "No me la dieron" : `No son ${s.expect}`}</BigButton>
                        <BigButton onClick={act({ action: "take", item: s.item.item, quantity: s.expect })}>{s.expect === 1 ? "Sí, es 1" : `Sí, son ${s.expect}`}</BigButton>
                    </>}>
                    {s.total > 1 && <Say>Producto {s.index} de {s.total}</Say>}
                    <Photo src={s.item.image} name={nameOf(s.item)} />
                    <Say>Cuenta con tus manos. Te tienen que dar:</Say>
                    <BigNumber n={s.expect} />
                </Shell>
            );
        case "leave":
            if (s.total === 0) {
                return (
                    <Shell {...common} title="De aquí no llevas nada" say="Está bien. Ya quedó anotado. Puedes seguir." actions={<BigButton onClick={act({ action: "leave" })}>Seguir</BigButton>}>
                        <Say>Está bien. Ya quedó anotado. Puedes seguir.</Say>
                    </Shell>
                );
            }
            return (
                <Shell {...common} title="Esto es lo que llevas" say={`${s.rows.map((r) => `${nameOf(r.item)}: ${r.quantity}.`).join(" ")} Son ${pieces(s.total)}. Desde ahora las cuidas tú.`}
                    actions={<BigButton onClick={act({ action: "leave" })}>Sí, me las llevo</BigButton>}>
                    <Rows rows={s.rows.map((r) => [nameOf(r.item), r.quantity])} />
                    <Say>Son <b>{pieces(s.total)}</b>. Desde ahora las cuidas tú.</Say>
                </Shell>
            );
        case "hand":
            return (
                <Shell {...common} title={`Entrega ${s.quantity === 1 ? "esta caja" : "estas cajas"}`} say={`${nameOf(s.item)}: ${s.quantity}.`}
                    actions={<BigButton onClick={act({ action: "hand", item: s.item.item })}>Ya se lo di</BigButton>}>
                    {s.total > 1 && <Say>Producto {s.index} de {s.total}</Say>}
                    <Photo src={s.item.image} name={nameOf(s.item)} />
                    <Say><b>{nameOf(s.item)}</b></Say>
                    <BigNumber n={s.quantity} />
                </Shell>
            );
        case "wait":
            return online ? (
                <Shell {...common} title="La agencia está contando" say="Quédate ahí. No te vayas todavía. Esta pantalla cambia sola cuando terminen.">
                    <Say>Quédate ahí. No te vayas todavía.</Say>
                    <Say>Esta pantalla cambia sola cuando terminen.</Say>
                    <Photo src={null} name="" />
                </Shell>
            ) : (
                <Shell {...common} id={`${id}-off`} title="Quédate mientras cuentan" say="No hay internet. Pregúntales si ya contaron y firmaron en su teléfono. Cuando te digan que sí, toca el botón."
                    actions={<BigButton onClick={act({ action: "next", claimed: true })}>Me dijeron que ya firmaron</BigButton>}>
                    <Say>No hay internet. Pregúntales si ya contaron y firmaron en su teléfono.</Say>
                    <Say>Cuando te digan que sí, toca el botón.</Say>
                </Shell>
            );
        case "recount":
            return (
                <Shell {...common} title="Cuenten juntos otra vez" say={`${compareSay(s.diffs)} Busca también en el carro.`} actions={<BigButton onClick={act({ action: "recounted" })}>Ya contamos</BigButton>}>
                    {compare(s.diffs)}
                    <Say>Busca también en el carro.</Say>
                </Shell>
            );
        case "ok": {
            const same = s.diffs.length === 0;
            const title = !same ? "Quedó anotado. Puedes seguir." : s.counted ? "Listo. Contaron lo mismo." : "Listo. Ya entregaste.";
            return (
                <Shell {...common} title={title} say={same ? "Ya entregaste en esta parada." : `${compareSay(s.diffs)} Lo van a revisar. Tú sigue.`} actions={<BigButton onClick={act({ action: "next" })}>Seguir</BigButton>}>
                    {same ? <><Done /><Say>Ya entregaste en esta parada.</Say></> : <>{compare(s.diffs)}<Say>Lo van a revisar. Tú sigue.</Say></>}
                </Shell>
            );
        }
    }
};
