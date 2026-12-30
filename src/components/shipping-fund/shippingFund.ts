// src/components/shipping-fund/shippingFund.ts
// El fondo de envíos de una agencia (dueño, 30/12/2026; guias/trabajo/FICHA-FONDO-DE-ENVIOS.md): él le manda un pago móvil y sube la
// captura; cada guía que sube la agencia descuenta sola lo que cobró MRW o Zoom. Los dos ven la misma lista. Aquí, los tipos, los textos
// y cómo se pide; las cuentas las hace el servidor (App\Services\Finance\ShippingFunds).
import { useCallback, useEffect, useRef, useState } from "react";
import { useMediaQuery, useTheme } from "@mui/material";
import { isAborted, loadErrorMessage, readJson, UNREADABLE } from "../../common/loadError";
import { request } from "../../common/request";

type Common = {
    key: string; id: number; at: string; amount: number | null;
    /** Lo que quedó en el fondo después */
    after: number;
    /** Por qué se anuló, si se anuló */
    voided: string | null;
};
export type FundTopup = Common & { kind: "topup"; amount: number; paid_on: string; reference: string; answer: "received" | "missing" | null;
    /** Solo se lo manda al dueño */
    movement_id?: number };
export type FundGuide = Common & {
    kind: "guide"; order: string; company: string; guide_number: string | null; rider: string | null; day: string;
    state: "charged" | "reading" | "review" | "collect"; note: string | null; previous: number | null; corrected: boolean; photo_url: string | null;
    order_id: number;
    /** La agencia la arregla subiendo otra foto */
    new_photo: boolean;
};
export type FundEntry = FundTopup | FundGuide;

export type Fund = {
    id: number; agency: string | null; on: boolean; started_on: string | null; balance: number; guides_left: number | null; low: boolean; loaded: number; spent: number;
    waiting: { reading: number; review: number; collect: number }; entries: FundEntry[]; more: boolean;
};
export type ToConfirm = { id: number; amount: number; reference: string; paid_on: string; answer: "missing" | null };
/** to_confirm: las cargas que la agencia no ha dicho que le llegaron */
export type AgencyFund = Fund & { to_confirm: ToConfirm[] };
export type OwnerFund = Fund & { days_left: number | null; suggested: number | null; min_ves: number | null };

type Named = { id: number; name: string };
export type OwnerFunds = {
    ready: true; today: string; oldest: string; funds: OwnerFund[]; agencies: Named[]; accounts: Named[]; last_account: number | null; last_agency: number | null;
};
export type OwnerFundsResponse = OwnerFunds | { ready: false };

/** «Bs 18.700,00», con el signo delante si está en contra. */
export const bs = (n: number) => `${n < 0 ? "−" : ""}Bs ${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true }).format(Math.abs(n))}`;

/** Lo que se escribe a mano: «20000», «20.000», «20.000,50» o «20000,5». Null: no es un monto. */
export const parseBs = (text: string): number | null => {
    const s = text.replace(/bs\.?/i, "").replace(/\s/g, "");
    if (!/^\d[\d.,]*$/.test(s)) return null;
    const plain = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s;
    const n = Number(plain);
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

/** «30/12, 3:05 p. m.»: la hora ya viene de Venezuela, no se pasa a la del aparato. */
export const when = (at: string) => {
    const [ymd, hm] = at.split(" ");
    const [h, m] = hm.split(":").map(Number);
    return `${date(ymd)}, ${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
};
export const date = (ymd: string) => `${Number(ymd.slice(8, 10))}/${Number(ymd.slice(5, 7))}`;

const trips = (n: number) => (n === 1 ? "1 envío más" : `unos ${n} envíos`);

/** Lo que dice debajo del saldo. */
export const balanceText = (f: Fund, owner: boolean): string => {
    if (f.balance < 0) return owner ? "La agencia puso esto de su bolsillo." : "Pusiste esto de tu bolsillo: se repone con la próxima carga.";
    if (f.balance === 0) return "No queda nada.";
    if (f.guides_left === null) return "Cada guía que se suba se descuenta de aquí.";
    return f.guides_left === 0 ? "No alcanza para otro envío." : `Alcanza para ${trips(f.guides_left)}.`;
};

/** Las guías que todavía no se descuentan. */
export const waitingText = (f: Fund): { text: string; alert: boolean }[] => {
    const { reading, review, collect } = f.waiting;
    return [
        ...(collect > 0 ? [{ text: collect === 1 ? "1 guía salió con cobro a destino: no se descuenta." : `${collect} guías salieron con cobro a destino: no se descuentan.`, alert: true }] : []),
        ...(review > 0 ? [{ text: review === 1 ? "1 guía por revisar: todavía no se descuenta." : `${review} guías por revisar: todavía no se descuentan.`, alert: true }] : []),
        ...(reading > 0 ? [{ text: reading === 1 ? "Leyendo 1 guía…" : `Leyendo ${reading} guías…`, alert: false }] : []),
    ];
};

export const usePhone = () => useMediaQuery(useTheme().breakpoints.down("sm"));

const EVERY = 120_000;
/** Con guías leyéndose, se mira más seguido: el descuento sale solo. */
const EVERY_READING = 8_000;
const PATIENCE = 20_000;

/**
 * Pide el fondo y lo mantiene al día: al volver a la pestaña o la conexión, cada 2 minutos y cada pocos segundos si se está leyendo una
 * guía. off: ese servidor no lo tiene (o a esa persona no le toca): no se muestra nada.
 */
export const useFund = <T,>(url: string, isOff: (json: T) => boolean, isReading: (json: T) => boolean, refreshKey?: unknown) => {
    const [data, setData] = useState<T | null>(null);
    const [off, setOff] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const seq = useRef(0);
    const rules = useRef({ isOff, isReading });
    rules.current = { isOff, isReading };

    const load = useCallback(async () => {
        const mine = ++seq.current;
        const stop = new AbortController();
        const timer = setTimeout(() => stop.abort(), PATIENCE);
        setLoading(true);
        const res = await request(url, "GET", undefined, stop.signal);
        const json = res.ok ? await readJson<T>(res) : null;
        const gone = res.status === 404;
        const problem = json || gone ? null : res.ok ? UNREADABLE : isAborted(res) ? "El servidor está tardando." : await loadErrorMessage(res);
        clearTimeout(timer);
        if (mine !== seq.current) return; // ya se pidió otra más nueva, o llegó la respuesta de un cambio
        setLoading(false);
        setError(problem);
        if (gone) setOff(true);
        if (!json) return;
        setOff(rules.current.isOff(json));
        setData(json);
    }, [url]);

    /** Lo que contestó el servidor al guardar: ya trae todo al día. */
    const replace = useCallback((json: T) => {
        seq.current++;
        setLoading(false);
        setError(null);
        setOff(rules.current.isOff(json));
        setData(json);
    }, []);

    useEffect(() => { load(); }, [load, refreshKey]);
    useEffect(() => () => { seq.current++; }, []);

    const reading = data !== null && !off && isReading(data);
    useEffect(() => {
        if (off) return;
        const refresh = () => { if (!document.hidden) load(); };
        const clock = setInterval(refresh, reading ? EVERY_READING : EVERY);
        document.addEventListener("visibilitychange", refresh);
        window.addEventListener("online", refresh);
        return () => {
            clearInterval(clock);
            document.removeEventListener("visibilitychange", refresh);
            window.removeEventListener("online", refresh);
        };
    }, [load, off, reading]);

    return { data: off ? null : data, off, error, loading, load, replace };
};
