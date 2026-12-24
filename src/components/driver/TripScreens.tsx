// src/components/driver/TripScreens.tsx
// .298: las pantallas del viaje, una sola cosa a la vez. La pregunta: «¿Qué hago ahora?». Sirven igual para el viaje de verdad y para
// la práctica: solo cambian el viaje que reciben y lo que hace onAct.
import { useEffect, useState } from "react";
import { Box, ButtonBase, TextField, Typography } from "@mui/material";
import { useTokens } from "../ui/design";
import { ManualScreens } from "./ManualScreens";
import { helpFor } from "./manual";
import { Band, BigButton, BigNumber, CameraButton, Done, Photo, Rows, Say, Shell, TwoPhotos } from "./parts";
import { shrink } from "./photos";
import { type Action, type BadPiece, type Diff, type Trip, badThings, nameOf, pieces, screenOf, stopNumber } from "./trip";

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

/** Por qué dice que está buena: con un toque. «Otra cosa» lo escribe. */
const GOOD_WHY = ["No tiene nada roto", "Solo es la caja", "La probé y funciona"];

/** Cómo va cada pieza que habla con la agencia, en palabras. */
const talkText = (b: BadPiece) => (b.state === "waiting" || (b.state === "asking" && !b.answer) ? "Falta que contesten"
    : b.state === "owner" ? "Lo van a revisar. Déjala ahí." : "Dicen que está buena. Déjala ahí.");

const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-VE", { weekday: "long", day: "numeric", month: "long" });

/** − 4 +: las que tiene en la mano. */
const Counter = ({ value, max, onStep }: { value: number; max: number; onStep: (d: number) => () => void }) => {
    const t = useTokens();
    const round = { width: 80, height: 80, borderRadius: "20px", border: `2px solid ${t.ink}`, fontSize: 44, fontWeight: 600, color: t.ink, "&.Mui-disabled": { opacity: 0.3 }, "&.Mui-focusVisible": { outline: `3px solid ${t.ink}`, outlineOffset: "3px" } } as const;
    return (
        <Box sx={{ display: "grid", gridTemplateColumns: "80px 1fr 80px", alignItems: "center", my: 2 }}>
            <ButtonBase onClick={onStep(-1)} disabled={value === 0} aria-label="Una menos" sx={round}>−</ButtonBase>
            <Box role="status" aria-label={pieces(value)}><BigNumber n={value} /></Box>
            <ButtonBase onClick={onStep(1)} disabled={value >= max} aria-label="Una más" sx={round}>+</ButtonBase>
        </Box>
    );
};

export const TripScreens = ({ trip, onAct, call, online, saved, message, undoing, nextDate, practice, onPractice, onPracticeEnd, onLeave }: Props) => {
    const s = screenOf(trip);
    const stop = "stop" in s ? s.stop : null;
    const id = `${s.kind}-${stop?.id ?? 0}-${"item" in s ? s.item.item : "piece" in s ? s.piece.id : ""}`;
    const [help, setHelp] = useState(false);
    const [counting, setCounting] = useState<number | null>(null); // «No son 5»: las que le dieron
    const [undo, setUndo] = useState(false);
    const [photo, setPhoto] = useState<string | null>(null); // la que acaba de tomar (piezas malas)
    const [photoFailed, setPhotoFailed] = useState(false);
    const [why, setWhy] = useState<string | null>(null); // «No, está buena»: null, todavía no lo tocó; "": falta decir por qué
    const [writing, setWriting] = useState(false);
    useEffect(() => { setWhy(null); setWriting(false); setCounting(null); setUndo(false); setPhoto(null); setPhotoFailed(false); }, [id]);
    const take = async (file: File) => { const ready = await shrink(file); if (ready) setPhoto(ready); setPhotoFailed(!ready); };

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
            const text = practice ? "Ya sabes hacerlo. En un viaje de verdad es igual." : [s.delivered > 0 && `Entregaste ${pieces(s.delivered)}.`, s.bad + s.bags > 0 && `${trip?.stops.some((x) => x.bad_place && !x.address) ? "Guardaste contigo" : "Dejaste"} ${badThings(s.bad, s.bags)}.`].filter(Boolean).join(" ") || "Ya no te falta nada.";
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
            if (s.stop.bad_place && !s.stop.address) { // todavía no se sabe dónde se dejan: las guarda él
                return (
                    <Shell {...common} step={undefined} title={s.bad + s.bags === 1 ? "Guárdala contigo" : "Guárdalas contigo"} say={`Tienes ${badThings(s.bad, s.bags)}. El dueño te avisa después dónde se dejan.`}
                        actions={<BigButton onClick={act({ action: "arrive" })}>Está bien</BigButton>}>
                        <Say><b>Tienes {badThings(s.bad, s.bags)}.</b></Say>
                        <Say>El dueño te avisa después dónde se dejan. Ahora no tienes que ir a ningún lado.</Say>
                    </Shell>
                );
            }
            if (s.stop.bad_place) {
                return (
                    <Shell {...common} step={n ? `Parada\u00a0${n.n}\u00a0de\u00a0${n.of}` : undefined} title="Ve a dejar las piezas malas" say={`${s.stop.address ?? ""}. Ahí dejas ${badThings(s.bad, s.bags)}.`}
                        actions={<>
                            {s.stop.maps && <BigButton second onClick={() => window.open(s.stop.maps!, "_blank", "noopener")}>Ver el mapa</BigButton>}
                            <BigButton onClick={act({ action: "arrive" })}>Ya llegué</BigButton>
                        </>}>
                        <Say><b>{s.stop.address ?? "Si no sabes la dirección, llama al dueño."}</b></Say>
                        <Say>Ahí dejas {badThings(s.bad, s.bags)}.</Say>
                    </Shell>
                );
            }
            const what = [s.drops > 0 && `Ahí entregas ${pieces(s.drops)}.`, s.picks > 0 && `${s.drops > 0 ? "Después" : "Ahí"} te dan ${pieces(s.picks)}.`,
                s.bad > 0 && (s.drops > 0 || s.picks > 0 ? `También revisas ${badThings(s.bad, 0)}.` : `Ahí revisas ${badThings(s.bad, 0)}.`),
                s.bags > 0 && (s.drops > 0 || s.picks > 0 || s.bad > 0 ? `También recoges ${badThings(0, s.bags)}.` : `Ahí recoges ${badThings(0, s.bags)}.`)].filter(Boolean).join(" ");
            return (
                <Shell {...common} step={n ? `Parada\u00a0${n.n}\u00a0de\u00a0${n.of}` : undefined} title={`Ve a ${place}`} say={`${s.stop.place}. ${s.stop.address ?? ""} ${what}`}
                    actions={<>
                        {s.stop.maps && <BigButton second onClick={() => window.open(s.stop.maps!, "_blank", "noopener")}>Ver el mapa</BigButton>}
                        <BigButton onClick={act({ action: "arrive" })}>Ya llegué</BigButton>
                    </>}>
                    {s.stop.place !== place && <Say><b>{s.stop.place}</b></Say>}
                    <Say>{s.stop.address ?? "Si no sabes la dirección, llama al dueño."}</Say>
                    <Say><b>{what}</b></Say>
                </Shell>
            );
        }
        case "count":
            if (counting !== null) {
                const step = (d: number) => () => setCounting((c) => Math.min(s.expect, Math.max(0, (c ?? 0) + d)));
                return (
                    <Shell {...common} id={`${id}-n`} onUndo={() => setCounting(null)} title="¿Cuántas te dieron?" say={`${nameOf(s.item)}. Toca los botones hasta poner las que tienes en la mano.`}
                        actions={<BigButton onClick={act({ action: "take", item: s.item.item, quantity: counting })}>{counting === 0 ? "No me dieron ninguna" : counting === 1 ? "Es 1" : `Son ${counting}`}</BigButton>}>
                        <Say><b>{nameOf(s.item)}</b></Say>
                        <Say>Toca los botones hasta poner las que tienes en la mano.</Say>
                        <Counter value={counting} max={s.expect} onStep={step} />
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
        case "bad_ask":
            return (
                <Shell {...common} title={s.total === 1 ? "Aquí hay 1 pieza mala. Pídela." : `Aquí hay ${s.total} piezas malas. Pídelas.`} say={s.rows.map((r) => `${nameOf(r.item)}: ${r.quantity}.`).join(" ")}
                    actions={<BigButton onClick={act({ action: "bad_ask" })}>{s.total === 1 ? "Ya la tengo" : "Ya las tengo"}</BigButton>}>
                    <Rows rows={s.rows.map((r) => [nameOf(r.item), r.quantity])} />
                    <Say>Las vas a mirar una por una.</Say>
                </Shell>
            );
        case "bad_check": {
            if (why !== null) {
                const good = (reason: string) => onAct({ stop_id: s.stop.id, action: "bad_say", piece: s.piece.id, said: "good", why: reason });
                return writing ? (
                    <Shell {...common} id={`${id}-w`} onUndo={() => { setWriting(false); setWhy(""); }} title="¿Por qué está buena?" say="Escríbelo con pocas palabras."
                        actions={<BigButton disabled={why.trim().length < 3} onClick={() => good(why.trim())}>Listo</BigButton>}>
                        <Say>Escríbelo con pocas palabras.</Say>
                        <TextField multiline minRows={3} fullWidth value={why} onChange={(e) => setWhy(e.target.value)} inputProps={{ maxLength: 300, "aria-label": "Por qué está buena" }} sx={{ "& textarea": { fontSize: 22, lineHeight: 1.4 } }} />
                    </Shell>
                ) : (
                    <Shell {...common} id={`${id}-y`} onUndo={() => setWhy(null)} title="¿Por qué está buena?" say={`${GOOD_WHY.join(". ")}. O toca Otra cosa.`}
                        actions={<>{GOOD_WHY.map((r) => <BigButton second key={r} onClick={() => good(r)}>{r}</BigButton>)}<BigButton second onClick={() => setWriting(true)}>Otra cosa</BigButton></>}>
                        <Say><b>{nameOf(s.piece)}</b></Say>
                        <Say>Toca lo que viste.</Say>
                    </Shell>
                );
            }
            const said = s.piece.again ? "La agencia dice que la tiene. Pídela otra vez." : s.piece.agency_said === "good" ? "El cliente la devolvió. La agencia dice que está buena." : "La agencia dice que está mala.";
            return (
                <Shell {...common} title={s.piece.again ? "Ya la encontraron. ¿Está mala?" : "Mírala bien. ¿Está mala?"} say={`${nameOf(s.piece)}. ${said} Si no te la dieron, toca No me la dieron.`}
                    actions={<>
                        <Box sx={{ display: "flex", gap: 1.25 }}>
                            <BigButton second onClick={act({ action: "bad_say", piece: s.piece.id, said: "missing" })}>No me la dieron</BigButton>
                            <BigButton second onClick={() => setWhy("")}>No, está buena</BigButton>
                        </Box>
                        <BigButton onClick={act({ action: "bad_say", piece: s.piece.id, said: "bad" })}>Sí, está mala</BigButton>
                    </>}>
                    {s.total > 1 && <Say>Pieza {s.index} de {s.total}</Say>}
                    <TwoPhotos src={s.piece.image} name={nameOf(s.piece)} piece={s.piece.agency_photo ? s.piece.id : null} />
                    <Say><b>{nameOf(s.piece)}</b></Say>
                    <Say>{said}</Say>
                </Shell>
            );
        }
        case "bad_bag":
            return (
                <Shell {...common} title="Ponla en la bolsa de las malas" say={`${nameOf(s.piece)}. No la mezcles con las buenas. Desde ahora la cuidas tú.`}
                    actions={<BigButton onClick={act({ action: "bad_done", piece: s.piece.id })}>Ya está</BigButton>}>
                    <Photo src={s.piece.image} name={nameOf(s.piece)} />
                    <Say><b>{nameOf(s.piece)}</b></Say>
                    <Say>No la mezcles con las buenas. Desde ahora la cuidas tú.</Say>
                </Shell>
            );
        case "bad_back":
            return (
                <Shell {...common} title="Tómale una foto y devuélvela" say={`${nameOf(s.piece)}. ${photo ? "Devuélvela, diles por qué está buena y toca Ya la devolví." : "Toca Tomar la foto."}`}
                    actions={photo
                        ? <><CameraButton second onPhoto={take}>Tomar otra foto</CameraButton><BigButton onClick={act({ action: "bad_done", piece: s.piece.id, photo })}>Ya la devolví</BigButton></>
                        : <CameraButton onPhoto={take}>Tomar la foto</CameraButton>}>
                    <Photo src={photo ?? s.piece.image} name={photo ? "La foto que tomaste" : nameOf(s.piece)} />
                    <Say><b>{nameOf(s.piece)}</b></Say>
                    <Say>{photo ? "Ahora devuélvela y diles por qué está buena." : "No te la lleves. Se queda en la agencia."}</Say>
                    {photoFailed && <Say><b>Esa foto no sirvió. Tómala otra vez.</b></Say>}
                </Shell>
            );
        case "bad_talk":
            return (
                <Shell {...common} title={s.waiting ? "Habla con la agencia" : "Listo. Ya hablaron."}
                    say={`${s.waiting ? "Pídeles que contesten en su teléfono." : ""} ${s.pieces.map((b) => `${nameOf(b)}: ${talkText(b)}`).join(" ")}${s.waiting ? " Si no contestan, toca Seguir." : ""}`}
                    actions={<BigButton second={s.waiting} onClick={act({ action: "bad_leave" })}>{s.waiting ? "No contestan. Seguir." : "Seguir"}</BigButton>}>
                    {s.waiting && <Say>{online ? "Pídeles que contesten en su teléfono. Esta pantalla cambia sola." : "No hay internet. Diles que contesten después en su teléfono, y sigue."}</Say>}
                    <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, mb: 1.5 }}>
                        {s.pieces.map((b) => (
                            <Box component="li" key={b.id} sx={{ py: 1.25, borderBottom: "1px solid", borderColor: "divider" }}>
                                <Typography sx={{ fontSize: 22, fontWeight: 600 }}>{nameOf(b)}</Typography>
                                <Say>{talkText(b)}</Say>
                            </Box>
                        ))}
                    </Box>
                </Shell>
            );
        case "bad_no":
            return (
                <Shell {...common} title="La agencia dice que está mala" say={`${nameOf(s.piece)}. ${s.piece.agency_why ? `Dicen: ${s.piece.agency_why}.` : ""} Mírenla juntos.`}
                    actions={<>
                        <BigButton second onClick={act({ action: "bad_keep", piece: s.piece.id })}>Sigue estando buena</BigButton>
                        <BigButton onClick={act({ action: "bad_agree", piece: s.piece.id })}>Tienen razón, me la llevo</BigButton>
                    </>}>
                    <Say><b>{nameOf(s.piece)}</b></Say>
                    {s.piece.agency_why && <Say>Dicen: <b>«{s.piece.agency_why}»</b></Say>}
                    <Say>Mírenla juntos otra vez.</Say>
                    <Photo src={s.piece.image} name={nameOf(s.piece)} />
                </Shell>
            );
        case "bad_extra":
            return (
                <Shell {...common} title="Pide esta bolsa aparte" say={`Tiene: ${s.piece.product}. Son cosas que ya no se venden. Ponla con las piezas malas.`}
                    actions={<>
                        <BigButton second onClick={act({ action: "bad_say", piece: s.piece.id, said: "missing" })}>No me la dieron</BigButton>
                        <BigButton onClick={act({ action: "bad_done", piece: s.piece.id })}>Ya la tengo</BigButton>
                    </>}>
                    <Say>Tiene:</Say>
                    <Say><b>{s.piece.product}</b></Say>
                    <Say>Son cosas que ya no se venden. Ponla con las piezas malas, no con las buenas.</Say>
                </Shell>
            );
        case "bad_drop": {
            const left = counting ?? s.total;
            const keep = !s.stop.address; // las guarda él
            if (photo && counting !== null) {
                const step = (d: number) => () => setCounting((c) => Math.min(s.total, Math.max(0, (c ?? 0) + d)));
                return (
                    <Shell {...common} id={`${id}-n`} onUndo={() => setCounting(null)} step={keep ? undefined : common.step} title={keep ? "¿Cuántas tienes?" : "¿Cuántas dejaste?"} say={`Busca en el carro. Toca los botones hasta poner las que ${keep ? "tienes" : "dejaste"}.`}
                        actions={<BigButton onClick={act({ action: "bad_drop", quantity: left, photo })}>{left === 0 ? (keep ? "No tengo ninguna" : "No dejé ninguna") : `${keep ? "Tengo" : "Dejé"} ${left}`}</BigButton>}>
                        <Say>Busca en el carro. Después, pon las que {keep ? "tienes" : "dejaste"}.</Say>
                        <Counter value={left} max={s.total} onStep={step} />
                        <Say>{left < s.total ? "Quedó anotado que faltan. Lo van a revisar." : "Están todas."}</Say>
                    </Shell>
                );
            }
            return (
                <Shell {...common} step={keep ? undefined : common.step} title={`${keep ? "Junta" : "Baja"} ${s.bags > 0 ? (s.total === 1 ? "la bolsa aparte" : `las ${s.total} cosas`) : s.total === 1 ? "la pieza mala" : `las ${s.total} piezas malas`}`} say={photo ? `Si las ${keep ? "tienes" : "dejaste"} todas, toca el botón.` : "Cuéntalas y tómales una foto."}
                    actions={photo
                        ? <>
                            <BigButton second onClick={() => setCounting(s.total - 1)}>{s.total === 1 ? "No la tengo" : "No están todas"}</BigButton>
                            <BigButton onClick={act({ action: "bad_drop", quantity: s.total, photo })}>{`Ya ${s.total === 1 ? "la" : "las"} ${keep ? "guardé" : "dejé"}`}</BigButton>
                        </>
                        : <CameraButton onPhoto={take}>Tomar la foto</CameraButton>}>
                    {photo ? <><Photo src={photo} name="La foto que tomaste" /><Say>{keep ? (s.total === 1 ? "¿La tienes?" : `¿Tienes las ${s.total}?`) : s.total === 1 ? "¿La dejaste ahí?" : `¿Dejaste las ${s.total}?`}</Say></>
                        : <><BigNumber n={s.total} />{s.bags > 0 && s.total > 1 && <Say><b>{badThings(s.total - s.bags, s.bags)}</b></Say>}<Say>{keep ? (s.total === 1 ? "Tenla aparte de las cosas buenas y tómale una foto." : "Cuéntalas, júntalas en su bolsa y tómales una foto.") : s.total === 1 ? "Ponla en su sitio y tómale una foto." : "Cuéntalas, ponlas juntas y tómales una foto."}</Say></>}
                    {photoFailed && <Say><b>Esa foto no sirvió. Tómala otra vez.</b></Say>}
                </Shell>
            );
        }
    }
};
