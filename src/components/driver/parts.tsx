// src/components/driver/parts.tsx
// .298: las piezas de las pantallas del chofer (diseno › regla 58): más grandes que las demás. Letra de 20 px o más, números de 56 px,
// botón principal de lado a lado y de 64 px, y abajo, siempre en el mismo sitio, «¿Qué hago?» y «Llamar».
import { type ReactNode, createContext, useContext, useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { CallRounded, CheckRounded, HelpOutlineRounded, Inventory2Outlined, StopRounded, UndoRounded, VolumeUpRounded } from "@mui/icons-material";
import { geist, useTokens } from "../ui/design";
import { agencyPhoto } from "./photos";

/** Un toque de más no contesta la pantalla siguiente: los botones esperan un momento después de cambiar de pantalla. */
const JUST_CHANGED = 500;
const Opened = createContext<{ current: number }>({ current: 0 });

const focus = (color: string) => ({ "&.Mui-focusVisible, &:focus-visible": { outline: `3px solid ${color}`, outlineOffset: "3px" } });

export const BigButton = ({ children, onClick, second, disabled, label }: { children: ReactNode; onClick: () => void; second?: boolean; disabled?: boolean; label?: string }) => {
    const t = useTokens();
    const opened = useContext(Opened);
    return (
        <ButtonBase disabled={disabled} aria-label={label} onClick={() => { if (Date.now() - opened.current > JUST_CHANGED) onClick(); }}
            sx={{
                width: "100%", minHeight: 64, px: 2, py: 1.25, borderRadius: "16px", fontSize: 22, fontWeight: 600, lineHeight: 1.2, border: `2px solid ${t.ink}`,
                bgcolor: second ? t.card : t.ink, color: second ? t.ink : t.onInk, "&:active": { opacity: 0.8 }, "&.Mui-disabled": { opacity: 0.4 }, ...focus(t.ink),
            }}>
            {children}
        </ButtonBase>
    );
};

const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

/** «Escuchar»: lee la pantalla con la voz del propio teléfono. Se calla al cambiar de pantalla. */
const Listen = ({ text }: { text: string }) => {
    const t = useTokens();
    const [on, setOn] = useState(false);
    useEffect(() => () => { if (canSpeak) window.speechSynthesis.cancel(); }, [text]);
    if (!canSpeak) return <span />;
    const toggle = () => {
        window.speechSynthesis.cancel();
        if (on) { setOn(false); return; }
        const say = new SpeechSynthesisUtterance(text.replace(/[«»]/g, ""));
        const voices = window.speechSynthesis.getVoices();
        const voice = voices.find((v) => /^es[-_](VE|MX|US|419|CO)/i.test(v.lang)) ?? voices.find((v) => v.lang.toLowerCase().startsWith("es"));
        if (voice) say.voice = voice;
        say.lang = voice?.lang ?? "es-VE";
        say.rate = 0.85;
        say.onend = () => setOn(false);
        say.onerror = () => setOn(false);
        setOn(true);
        window.speechSynthesis.speak(say);
    };
    return (
        <ButtonBase onClick={toggle} aria-pressed={on}
            sx={{ minHeight: 48, px: 2, borderRadius: "24px", border: `2px solid ${t.line}`, fontSize: 18, fontWeight: 600, gap: 1, color: t.ink, ...focus(t.ink) }}>
            {on ? <StopRounded aria-hidden /> : <VolumeUpRounded aria-hidden />}{on ? "Parar" : "Escuchar"}
        </ButtonBase>
    );
};

export type ShellProps = {
    /** cambia con cada pantalla: sube al principio, avisa a los lectores y frena el toque de más */
    id: string;
    step?: string;
    title: string;
    /** lo que lee «Escuchar» después del título */
    say?: string;
    children?: ReactNode;
    actions?: ReactNode;
    onUndo?: () => void;
    onHelp?: () => void;
    call: { name: string; phone: string } | null;
    /** «Sin internet», «Práctica»… */
    band?: ReactNode;
};

/** Una pantalla: arriba el paso y «Escuchar»; en medio, una sola cosa; los botones; y abajo, siempre, «¿Qué hago?» y «Llamar». */
export const Shell = ({ id, step, title, say, children, actions, onUndo, onHelp, call, band }: ShellProps) => {
    const t = useTokens();
    const opened = useRef(0);
    const body = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        opened.current = Date.now();
        if (body.current) body.current.scrollTop = 0;
        heading.current?.focus({ preventScroll: true }); // el lector de pantalla lee la pantalla nueva
    }, [id]);
    const footer = {
        flex: 1, minHeight: 56, px: 1, py: 1, borderRadius: "14px", bgcolor: t.soft, color: t.ink, fontSize: 20, fontWeight: 600, gap: 1, textDecoration: "none", ...focus(t.ink),
    } as const;
    return (
        <Opened.Provider value={opened}>
            <Box component="main" sx={{ ...geist, height: "100dvh", bgcolor: t.card, color: t.ink, display: "flex", flexDirection: "column", maxWidth: 520, mx: "auto", overflow: "hidden" }}>
                {band}
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, px: 2, pt: 1.5, flexWrap: "wrap" }}>
                    {onUndo ? (
                        <ButtonBase onClick={onUndo} sx={{ minHeight: 48, px: 1, ml: -1, borderRadius: "12px", fontSize: 18, fontWeight: 600, gap: 0.75, color: t.ink, textDecoration: "underline", textUnderlineOffset: "4px", ...focus(t.ink) }}>
                            <UndoRounded aria-hidden />Me equivoqué
                        </ButtonBase>
                    ) : <Typography sx={{ flex: 1, minWidth: 0, fontSize: 18, lineHeight: 1.3, color: t.muted }}>{step}</Typography>}
                    <Listen text={[title, say].filter(Boolean).join(". ")} />
                </Box>
                <Box ref={body} sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 2, pt: 1, pb: 2, display: "flex", flexDirection: "column" }}>
                    {onUndo && step && <Typography sx={{ fontSize: 18, color: t.muted }}>{step}</Typography>}
                    <Typography ref={heading} tabIndex={-1} component="h1" sx={{ fontSize: 30, fontWeight: 600, lineHeight: 1.18, mt: 0.5, mb: 1, textWrap: "balance", overflowWrap: "anywhere", outline: "none" }}>{title}</Typography>
                    {children}
                </Box>
                {actions && <Box sx={{ px: 2, pb: 1.5, display: "flex", flexDirection: "column", gap: 1.25 }}>{actions}</Box>}
                <Box component="nav" aria-label="Ayuda" sx={{ display: "flex", gap: 1.25, px: 2, pt: 1.25, pb: "max(12px, env(safe-area-inset-bottom))", borderTop: `1px solid ${t.line}` }}>
                    {onHelp && <ButtonBase onClick={onHelp} sx={footer}><HelpOutlineRounded aria-hidden />¿Qué hago?</ButtonBase>}
                    {call?.phone && <ButtonBase component="a" href={`tel:${call.phone.replace(/[^+\d]/g, "")}`} aria-label={`Llamar a ${call.name}`} sx={footer}><CallRounded aria-hidden />Llamar</ButtonBase>}
                </Box>
            </Box>
        </Opened.Provider>
    );
};

export const Say = ({ children }: { children: ReactNode }) => {
    const t = useTokens();
    return <Typography sx={{ fontSize: 20, lineHeight: 1.4, color: t.muted, mb: 1.25, "& b": { color: t.ink, fontWeight: 600 } }}>{children}</Typography>;
};

export const BigNumber = ({ n }: { n: number }) => (
    <Typography component="p" sx={{ fontSize: 72, fontWeight: 600, lineHeight: 1.05, textAlign: "center" }}>{n}</Typography>
);

export const Photo = ({ src, name }: { src: string | null; name: string }) => {
    const t = useTokens();
    const [broken, setBroken] = useState<string | null>(null);
    return (
        <Box sx={{ height: "min(30dvh, 240px)", minHeight: 120, flexShrink: 0, borderRadius: "16px", bgcolor: t.soft, my: 1, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {src && broken !== src
                ? <Box component="img" src={src} alt={name} onError={() => setBroken(src)} sx={{ width: "100%", height: "100%", objectFit: "contain" }} />
                : <Inventory2Outlined aria-hidden sx={{ fontSize: 88, color: t.muted }} />}
        </Box>
    );
};

/** Las dos fotos de una pieza mala, una al lado de la otra: cómo es y la que tomó la agencia. Sin la de la agencia, sale solo la primera. */
export const TwoPhotos = ({ src, name, piece }: { src: string | null; name: string; piece: number | null }) => {
    const t = useTokens();
    const [taken, setTaken] = useState<string | null>(null);
    useEffect(() => {
        let here = true;
        setTaken(null);
        if (piece !== null) void agencyPhoto(piece).then((url) => { if (here) setTaken(url); });
        return () => { here = false; };
    }, [piece]);
    if (!taken) return <Photo src={src} name={name} />;
    const box = { flex: 1, minWidth: 0, m: 0, "& img": { width: "100%", height: "min(26dvh, 200px)", objectFit: "cover", borderRadius: "16px", display: "block", bgcolor: t.soft } } as const;
    return (
        <Box sx={{ display: "flex", gap: 1.25, my: 1, flexShrink: 0 }}>
            {src && <Box component="figure" sx={box}><img src={src} alt={name} /><Box component="figcaption" sx={{ fontSize: 18, color: t.muted, mt: 0.5 }}>Es esta</Box></Box>}
            <Box component="figure" sx={box}><img src={taken} alt="La foto de la agencia" /><Box component="figcaption" sx={{ fontSize: 18, color: t.muted, mt: 0.5 }}>Foto de la agencia</Box></Box>
        </Box>
    );
};

/** Abre la cámara del teléfono. */
export const CameraButton = ({ children, second, disabled, onPhoto }: { children: ReactNode; second?: boolean; disabled?: boolean; onPhoto: (file: File) => void }) => {
    const input = useRef<HTMLInputElement>(null);
    return (
        <>
            <BigButton second={second} disabled={disabled} onClick={() => input.current?.click()}>{children}</BigButton>
            <input ref={input} hidden type="file" accept="image/*" capture="environment" aria-hidden tabIndex={-1}
                onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onPhoto(file); }} />
        </>
    );
};

export const Done = () => {
    const t = useTokens();
    return (
        <Box aria-hidden sx={{ width: 92, height: 92, flexShrink: 0, borderRadius: "50%", bgcolor: t.greenSoft, color: t.greenInk, display: "flex", alignItems: "center", justifyContent: "center", mx: "auto", my: 2 }}>
            <CheckRounded sx={{ fontSize: 60 }} />
        </Box>
    );
};

/** Una lista de «qué · cuántas». */
export const Rows = ({ rows }: { rows: [string, number][] }) => {
    const t = useTokens();
    return (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, mb: 1.5 }}>
            {rows.map(([name, n], i) => (
                <Box component="li" key={i} sx={{ display: "flex", justifyContent: "space-between", gap: 2, fontSize: 22, fontWeight: 600, py: 1.5, borderBottom: `1px solid ${t.line}` }}>
                    <span>{name}</span><span>{n}</span>
                </Box>
            ))}
        </Box>
    );
};

export const Band = ({ children, tone }: { children: ReactNode; tone: "ink" | "amber" }) => {
    const t = useTokens();
    return (
        <Box role="status" sx={{ px: 2, py: 1.25, fontSize: 18, lineHeight: 1.3, fontWeight: 600, ...(tone === "ink" ? { bgcolor: t.ink, color: t.onInk } : { bgcolor: t.soft, color: t.ink, borderLeft: `6px solid ${t.amber}` }) }}>
            {children}
        </Box>
    );
};
