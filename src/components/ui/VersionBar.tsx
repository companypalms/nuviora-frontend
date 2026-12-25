// src/components/ui/VersionBar.tsx
// «Hay una versión nueva del panel» (dueño, 25/12/2026; diseño › regla 59). Arriba de la pantalla, sin tapar nada: quien trabaja decide
// cuándo recargar. No es una señal (sin rojo ni ámbar): nada está mal. Qué se compara y cada cuánto: common/panelVersion.ts
import { type FC, useLayoutEffect, useRef, useState } from "react";
import { Box, Button, Typography, type SxProps, type Theme } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import { RefreshRounded } from "@mui/icons-material";
import { usePanelVersion } from "../../common/panelVersion";
import { appear, cardSx, geist, inkSx, lineSx, tapSx, useTokens } from "./design";

const TITLE = "Hay una versión nueva del panel";
const HOW = "Termina lo que estés escribiendo o subiendo y toca «Actualizar».";
const FAILED = "No llegó la respuesta del servidor. Revisa tu conexión y vuelve a intentar.";

type Props = {
    onHeight?: (px: number) => void;
    /** La pantalla no tiene arriba nada fijo donde ponerla (las de la vista simple con «Mis órdenes»): se queda fija ella sola. */
    alone?: boolean;
    sx?: SxProps<Theme>;
};
const ALONE = { p: 0, pb: 1.5, position: "sticky", top: 0, zIndex: 1100, bgcolor: "background.default" } as const;

export const VersionBar: FC<Props> = ({ onHeight, alone = false, sx }) => {
    const t = useTokens();
    const show = usePanelVersion((s) => s.show);
    const later = usePanelVersion((s) => s.later);
    const update = usePanelVersion((s) => s.update);
    const [state, setState] = useState<"idle" | "updating" | "failed">("idle");
    const ref = useRef<HTMLDivElement>(null);

    // Su alto, para que lo que ocupa el alto de la ventana (el Kanban, los chats) se achique y no se salga
    useLayoutEffect(() => {
        const el = ref.current;
        if (!show || !el) return;
        const tell = () => onHeight?.(el.offsetHeight);
        tell();
        const ro = new ResizeObserver(tell);
        ro.observe(el);
        return () => { ro.disconnect(); onHeight?.(0); };
    }, [show, onHeight]);

    const go = async () => {
        setState("updating");
        if (!(await update())) setState("failed");
    };

    // Lo que oye un lector de pantalla, siempre montado: así se anuncia cuando aparece
    const live = <Box component="span" role="status" sx={visuallyHidden}>{!show ? "" : state === "failed" ? FAILED : `${TITLE}. ${HOW}`}</Box>;
    if (!show) return live;

    return (
        <Box ref={ref} sx={{ ...geist, color: t.ink, px: 2, pt: 1.5, displayPrint: "none", ...(alone ? ALONE : {}), ...sx }}>
            {live}
            <Box sx={{ ...cardSx(t), ...appear, display: "flex", flexWrap: { xs: "wrap", sm: "nowrap" }, alignItems: "center", gap: 1.5, py: { xs: 1.5, sm: 1 }, pl: { xs: 1.5, sm: 1.75 }, pr: { xs: 1.5, sm: 1 } }}>
                <RefreshRounded aria-hidden sx={{ fontSize: 20, color: t.muted, flexShrink: 0 }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.4 }}>{TITLE}</Typography>
                    <Typography sx={{ fontSize: 13, lineHeight: 1.4, color: state === "failed" ? t.red : t.muted }}>{state === "failed" ? FAILED : HOW}</Typography>
                </Box>
                <Box sx={{ display: "flex", gap: 1, width: { xs: "100%", sm: "auto" }, flexShrink: 0, "& button": { ...tapSx, flex: { xs: 1, sm: "none" }, whiteSpace: "nowrap", textTransform: "none", fontWeight: 600, "&:focus-visible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } } }}>
                    <Button variant="outlined" onClick={later} sx={lineSx(t)}>Más tarde</Button>
                    <Button variant="contained" disableElevation disabled={state === "updating"} onClick={() => void go()}
                        sx={{ ...inkSx(t), "&.Mui-disabled": { bgcolor: t.soft, color: t.muted } }}>
                        {state === "updating" ? "Actualizando…" : "Actualizar"}
                    </Button>
                </Box>
            </Box>
        </Box>
    );
};
