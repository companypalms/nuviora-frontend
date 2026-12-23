// src/components/driver/ManualScreens.tsx
// .295: «¿Qué hago?». Primero, la ayuda del paso en el que está; debajo, «¿Qué te pasó?» con todas las situaciones. La regla de oro,
// siempre a la vista.
import { useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { ChevronRightRounded } from "@mui/icons-material";
import { useTokens } from "../ui/design";
import { GOLDEN, type Help, MANUAL } from "./manual";
import { BigButton, Say, Shell } from "./parts";

type Props = { first: string; call: { name: string; phone: string } | null; onClose: () => void; onPractice?: () => void; onLeave?: () => void };

const Golden = () => {
    const t = useTokens();
    return <Box sx={{ bgcolor: t.soft, borderRadius: "14px", p: 1.75, fontSize: 20, lineHeight: 1.35, fontWeight: 600, mt: 2 }}>{GOLDEN}</Box>;
};

const Steps = ({ help }: { help: Help }) => {
    const t = useTokens();
    return (
        <>
            <Box aria-hidden sx={{ display: "flex", justifyContent: "center", my: 1, "& svg": { fontSize: 84, color: t.ink } }}>{help.icon}</Box>
            <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {help.steps.map((s, i) => (
                    <Box component="li" key={s} sx={{ display: "flex", gap: 1.75, alignItems: "flex-start", fontSize: 22, lineHeight: 1.3, py: 1.25 }}>
                        <Box aria-hidden sx={{ flex: "none", width: 40, height: 40, borderRadius: "50%", bgcolor: t.ink, color: t.onInk, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 600 }}>{i + 1}</Box>
                        <Box sx={{ pt: 0.5 }}>{s}</Box>
                    </Box>
                ))}
            </Box>
        </>
    );
};

export const ManualScreens = ({ first, call, onClose, onPractice, onLeave }: Props) => {
    const t = useTokens();
    const [open, setOpen] = useState<string | null>(null);
    const [leaving, setLeaving] = useState(false);
    const now = MANUAL.find((h) => h.key === first) ?? MANUAL[0];
    const help = MANUAL.find((h) => h.key === open);

    if (leaving) {
        return (
            <Shell id="salir" title="¿Cerrar tu sesión?" say="Después te va a pedir la clave para entrar." call={call}
                actions={<><BigButton second onClick={() => onLeave?.()}>Sí, cerrar</BigButton><BigButton onClick={() => setLeaving(false)}>No, seguir aquí</BigButton></>}>
                <Say>Después te va a pedir la clave para entrar.</Say>
            </Shell>
        );
    }
    if (help) {
        return (
            <Shell id={help.key} step="¿Qué hago?" title={help.title} say={`${help.steps.join(" ")} ${GOLDEN}`} call={call}
                actions={<BigButton onClick={() => setOpen(null)}>Entendido</BigButton>}>
                <Steps help={help} />
                <Golden />
            </Shell>
        );
    }
    const line = { width: "100%", minHeight: 60, px: 2, py: 1.25, mt: 1, borderRadius: "14px", border: `2px solid ${t.line}`, fontSize: 20, fontWeight: 600, justifyContent: "space-between", textAlign: "left", gap: 1, color: t.ink,
        "&.Mui-focusVisible": { outline: `3px solid ${t.ink}`, outlineOffset: "2px" } } as const;
    return (
        <Shell id="manual" step="¿Qué hago?" title={now.title} say={`${now.steps.join(" ")} ${GOLDEN}`} call={call}
            actions={<BigButton onClick={onClose}>Volver a mi viaje</BigButton>}>
            <Steps help={now} />
            <Golden />
            <Typography component="h2" sx={{ fontSize: 26, fontWeight: 600, mt: 4, mb: 0.5 }}>¿Te pasó otra cosa?</Typography>
            {MANUAL.filter((h) => h.key !== now.key).map((h) => (
                <ButtonBase key={h.key} onClick={() => setOpen(h.key)} sx={line}>{h.title}<ChevronRightRounded aria-hidden /></ButtonBase>
            ))}
            {onPractice && (
                <>
                    <Typography component="h2" sx={{ fontSize: 26, fontWeight: 600, mt: 4, mb: 0.5 }}>Practicar</Typography>
                    <ButtonBase onClick={onPractice} sx={line}>Viaje de práctica<ChevronRightRounded aria-hidden /></ButtonBase>
                </>
            )}
            {onLeave && <ButtonBase onClick={() => setLeaving(true)} sx={{ ...line, mt: 5, border: 0, color: t.muted, fontWeight: 500 }}>Cerrar mi sesión</ButtonBase>}
        </Shell>
    );
};
