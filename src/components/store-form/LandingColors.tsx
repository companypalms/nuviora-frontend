// src/components/store-form/LandingColors.tsx
// «Copiar los colores de mi landing», en «Cada producto» › «Diseño» (dueño, 22/12/2026; ficha
// guias/trabajo/PLAN-FORMULARIO-NUNCA-AGOTADO.md, Paso A): abre la landing en otra ventana, espera sus colores, su letra y sus
// esquinas, y los pone en lo que se está editando. No guarda nada: el dueño lo ve en la vista previa y toca «Guardar diseño».
import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Stack, TextField, Typography } from "@mui/material";
import { cardSx, lineSx, tapSx, Tokens } from "../ui/design";
import { Dot, TextAction } from "../ui/designParts";
import { LANDING_WAIT, landingProblem, landingWithNonce, newNonce, readLanding, withLanding } from "./landingLook";
import { designChanges, StoreFormData as Data, StoreFormDesign } from "./storeForm";

export const LandingColors: React.FC<{ d: StoreFormDesign; saved: StoreFormDesign; set: (d: StoreFormDesign) => void; data: Data; landing: string | null; t: Tokens }> = ({ d, saved, set, data, landing, t }) => {
    const [url, setUrl] = useState(landing ?? "");
    const [reading, setReading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // lo de antes de copiar y lo que quedó: «Deshacer lo copiado» sale mientras no se haya cambiado otra cosa
    const [copied, setCopied] = useState<{ before: StoreFormDesign; after: string; corners: boolean } | null>(null);
    const now = useRef({ d, set });
    useEffect(() => { now.current = { d, set }; });
    const stop = useRef<(() => void) | null>(null);
    // si se cambia de producto o de pestaña mientras lee, se cancela: nunca llega a otro producto
    useEffect(() => () => stop.current?.(), []);

    const read = () => {
        const problem = landingProblem(url, data.settings.allowed_origins);
        setError(problem);
        if (problem) return;
        const nonce = newNonce();
        const target = landingWithNonce(url, nonce);
        const win = window.open(target, "_blank", "popup,width=480,height=820");
        if (!win) {
            setError("Tu navegador no dejó abrir la ventana. Permite las ventanas emergentes de esta página (en la barra de la dirección) y toca otra vez.");
            return;
        }
        setReading(true);
        setCopied(null);
        const end = (problem: string | null) => {
            window.removeEventListener("message", onMessage);
            window.clearTimeout(timer);
            window.clearInterval(watch);
            stop.current = null;
            try { win.close(); } catch { /* ya estaba cerrada */ }
            setReading(false);
            setError(problem);
        };
        // solo vale lo que manda esa ventana, desde esa dirección y con ese número
        const onMessage = (e: MessageEvent) => {
            if (e.source !== win) return;
            const r = readLanding(e.data, nonce, Object.keys(data.colors));
            if (!r) return;
            if (e.origin !== new URL(target).origin) { end(`Tu landing se abrió en ${e.origin}. Pega esa dirección y prueba otra vez.`); return; }
            if (!r.ok) { end("No encontramos un color claro de tu marca en esa página. No cambiamos nada: elige los colores aquí abajo."); return; }
            const after = withLanding(now.current.d, r.look, data.colors);
            setCopied({ before: now.current.d, after: JSON.stringify(after), corners: r.look.radius !== null });
            now.current.set(after);
            end(null);
        };
        const timer = window.setTimeout(() => end("La landing no contestó. Revisa que sea la página donde pegaste el bloque del formulario («Pegar en tu landing») y que abra bien. No cambiamos nada."), LANDING_WAIT);
        const watch = window.setInterval(() => { if (win.closed) end("La ventana se cerró antes de leer los colores. No cambiamos nada: prueba otra vez y espera a que se cierre sola."); }, 1000);
        window.addEventListener("message", onMessage);
        stop.current = () => end(null);
    };

    const fresh = copied !== null && copied.after === JSON.stringify(d);
    // si la landing tiene lo mismo que ya está guardado (o ya se guardó), no hay nada que guardar: el botón de guardar está apagado
    const same = fresh && designChanges(d, saved, data.texts) === 0;
    return (
        <Box sx={{ ...cardSx(t), p: 1.5, mb: 2.5 }}>
            <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>Que se vea como tu landing</Typography>
            <Typography sx={{ fontSize: 13, color: t.muted, mt: 0.25 }}>
                Abre tu landing un momento, copia sus colores, su letra y sus esquinas, y la cierra. No se guarda hasta que toques «Guardar diseño».
            </Typography>
            <TextField size="small" fullWidth label="Dirección de tu landing" value={url} onChange={(e) => { setUrl(e.target.value); setError(null); }} disabled={reading}
                placeholder="https://tutienda.com/products/tu-producto" type="url" sx={{ mt: 1.5 }} slotProps={{ htmlInput: { maxLength: 500, spellCheck: false } }} />
            <Button variant="outlined" onClick={read} disabled={reading}
                sx={{ ...lineSx(t), ...tapSx, mt: 1, width: { xs: "100%", sm: "auto" }, "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                {reading ? "Leyendo tu landing…" : "Copiar los colores de mi landing"}
            </Button>
            <Box role="status" sx={{ fontSize: 13 }}>
                {error && (
                    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 1 }}>
                        <Box sx={{ pt: "5px" }}><Dot color={t.amber} size={8} /></Box><Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{error}</Box>
                    </Stack>
                )}
                {fresh && (
                    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 1 }}>
                        <Box sx={{ pt: "5px" }}><Dot color={t.green} size={8} /></Box>
                        {same ? <span>Tu formulario ya tiene los colores de tu landing: no hay nada que guardar.</span> : <span>
                            Copiado, sin guardar: los colores{copied.corners ? ", las esquinas" : ""} y {d.font ? `la letra ${d.font}` : "la letra de tu página (en la vista previa sale otra; en tu landing, la tuya)"}. Mira
                            cómo queda y toca «Guardar diseño».{d.custom_css?.trim() ? " Tu «Estilo propio (CSS)» sigue mandando sobre esto." : ""}{" "}
                            <TextAction onClick={() => { set(copied.before); setCopied(null); }} sx={{ fontSize: 13 }}>Deshacer lo copiado</TextAction>
                        </span>}
                    </Stack>
                )}
            </Box>
        </Box>
    );
};
