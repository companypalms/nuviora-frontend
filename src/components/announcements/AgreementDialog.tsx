// src/components/announcements/AgreementDialog.tsx
// S3, el acuerdo de la agencia (dueño, 15/12/2026, aprobado con la recomendada de la pregunta 7: «Una vez, con «Acepto» o «Lo
// hablo con el dueño»»). Sale como un aviso más de «Novedades» (AnnouncementGate), después de los demás, con el mismo diseño
// (secciones/diseno › regla 55), pero con dos salidas: «Acepto», con el nombre de quien acepta, o «Lo hablo con el dueño», que
// le avisa al dueño y la deja trabajar 24 horas (secciones/diseno › regla 10, «Nunca trabarse»). El texto viene del servidor
// (App\Services\Agencies\AgencyAgreements): así lo que queda guardado es exactamente lo que la agencia leyó. Si no carga, no
// traba a nadie: «Más tarde» lo deja para la próxima vez que entre.
// Revisión de la S7 (trampa 7, regresiones 8): si guardar la respuesta falla (sin conexión, un error del servidor), también sale
// «Más tarde»: la ventana tapa todo y no se cierra con Escape, y nunca debe trabar a la agencia (secciones/diseno › regla 10).
import { useCallback, useEffect, useState, type FC } from "react";
import { Box, Button, Dialog, Skeleton, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import HandshakeOutlined from "@mui/icons-material/HandshakeOutlined";
import { toast } from "react-toastify";
import { geist, inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { ridersApi, type AgreementText } from "../orders/riders/ridersApi";
import { cleanRiderName } from "../orders/riderName";
import { ANNOUNCEMENT_INTRO_ID, ANNOUNCEMENT_TITLE_ID, AnnouncementEyebrow, AnnouncementFootnote, AnnouncementIntro, AnnouncementSteps, AnnouncementTitle } from "./AnnouncementParts";

export const AgreementDialog: FC<{ onDone: () => void }> = ({ onDone }) => {
    const t = useTokens();
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const dark = theme.palette.mode === "dark";
    const [text, setText] = useState<AgreementText | null>(null);
    const [failed, setFailed] = useState(false);
    const [name, setName] = useState("");
    const [busy, setBusy] = useState<"accept" | "talk" | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saveFailed, setSaveFailed] = useState(false);

    const load = useCallback(async () => {
        setFailed(false);
        const res = await ridersApi.agreement();
        if (res.ok && res.data) setText(res.data);
        else setFailed(true);
    }, []);
    useEffect(() => { void load(); }, [load]);

    const clean = cleanRiderName(name);
    const send = async (answer: "accept" | "talk") => {
        if (answer === "accept" && (clean.match(/\p{L}/gu) ?? []).length < 2) {
            setError("Escribe tu nombre para aceptar (al menos 2 letras).");
            return;
        }
        setBusy(answer);
        const res = await ridersApi.answerAgreement(answer, answer === "accept" ? clean : undefined);
        setBusy(null);
        if (!res.ok) {
            setError(res.message ?? "No se pudo guardar. Inténtalo otra vez.");
            // Un error de los datos (422: falta el nombre) se corrige ahí mismo; cualquier otro deja salir con «Más tarde»
            if (res.status !== 422) setSaveFailed(true);
            return;
        }
        toast.success(res.message);
        onDone();
    };

    return (
        <Dialog open fullScreen={phone} fullWidth maxWidth="sm" disableEscapeKeyDown aria-labelledby={ANNOUNCEMENT_TITLE_ID} aria-describedby={ANNOUNCEMENT_INTRO_ID}
            slotProps={{
                paper: {
                    elevation: 0,
                    sx: {
                        ...geist, bgcolor: t.card, color: t.ink, backgroundImage: "none", display: "flex", flexDirection: "column", overflow: "hidden",
                        ...(phone ? { borderRadius: 0 } : {
                            maxWidth: 560, borderRadius: "16px", border: `1px solid ${t.line}`,
                            boxShadow: dark ? "0 16px 40px rgba(0,0,0,.55)" : "0 16px 40px rgba(28,34,48,.16)",
                        }),
                    },
                },
            }}>
            <Box sx={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", px: { xs: 2, sm: 3 }, pt: { xs: 2.5, sm: 3 }, pb: 2.5 }}>
                {text ? (
                    <>
                        <AnnouncementEyebrow icon={<HandshakeOutlined />}>{text.eyebrow}</AnnouncementEyebrow>
                        <AnnouncementTitle>{text.title}</AnnouncementTitle>
                        <AnnouncementIntro>{text.intro}</AnnouncementIntro>
                        <AnnouncementSteps label="Las reglas del acuerdo" steps={text.rules.map((r) => ({ title: r.title, text: r.text }))} />
                        <AnnouncementFootnote>{text.footnote}</AnnouncementFootnote>
                    </>
                ) : failed ? (
                    <Box role="alert">
                        <AnnouncementTitle>No se pudo abrir el acuerdo</AnnouncementTitle>
                        <AnnouncementIntro>Revisa tu conexión y vuelve a intentarlo, o léelo la próxima vez que entres.</AnnouncementIntro>
                    </Box>
                ) : (
                    <Box aria-busy="true" aria-label="Cargando el acuerdo">
                        <Skeleton variant="text" width="40%" />
                        <Skeleton variant="text" width="80%" height={36} />
                        {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={56} sx={{ mt: 1.5 }} />)}
                    </Box>
                )}
            </Box>
            <Box sx={{ flex: "none", borderTop: `1px solid ${t.line}`, px: { xs: 2, sm: 3 }, pt: 1.5, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 1.5 }}>
                {text ? (
                    <>
                        <TextField fullWidth size="small" label="Tu nombre" value={name} onChange={(e) => { setName(e.target.value); setError(null); }}
                            inputProps={{ maxLength: 80, autoComplete: "name", "aria-describedby": error ? "agreement-error" : undefined }}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void send("accept"); } }} />
                        {error && <Typography id="agreement-error" role="alert" sx={{ fontSize: 13, color: t.red, mt: 0.75 }}>{error}</Typography>}
                        <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1} justifyContent="flex-end" sx={{ mt: 1.25 }}>
                            {saveFailed && (
                                <Button variant="outlined" onClick={onDone} disabled={busy !== null} sx={{ ...lineSx(t), ...tapSx, textTransform: "none", fontSize: 15 }}>
                                    Más tarde
                                </Button>
                            )}
                            <Button variant="outlined" onClick={() => send("talk")} disabled={busy !== null}
                                sx={{ ...lineSx(t), ...tapSx, textTransform: "none", fontSize: 15 }}>
                                {busy === "talk" ? "Guardando…" : "Lo hablo con el dueño"}
                            </Button>
                            <Button variant="contained" disableElevation onClick={() => send("accept")} disabled={busy !== null}
                                sx={{ ...inkSx(t), ...tapSx, textTransform: "none", fontWeight: 600, fontSize: 15, minWidth: { sm: 140 },
                                    "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                                {busy === "accept" ? "Guardando…" : "Acepto"}
                            </Button>
                        </Stack>
                    </>
                ) : failed ? (
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Button variant="outlined" onClick={onDone} sx={{ ...lineSx(t), ...tapSx, textTransform: "none" }}>Más tarde</Button>
                        <Button variant="contained" disableElevation onClick={load} sx={{ ...inkSx(t), ...tapSx, textTransform: "none" }}>Reintentar</Button>
                    </Stack>
                ) : (
                    <Skeleton variant="rounded" height={40} />
                )}
            </Box>
        </Dialog>
    );
};
