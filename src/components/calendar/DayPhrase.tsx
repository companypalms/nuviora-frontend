// src/components/calendar/DayPhrase.tsx
// 24/12/2026 (dueño: «Quiero poder colocar una frase arriba de mi día que yo decida… que diga en grande»): la frase de arriba de
// «Tu día». Se cambia ahí mismo: se toca, se escribe y se guarda (Enter guarda, Escape deja la de antes). Vacía, no sale: queda
// un enlace para poner una.
import React, { FC, useState } from "react";
import { Box, Button, ButtonBase, Skeleton, Stack, TextField, Typography } from "@mui/material";
import EditRounded from "@mui/icons-material/EditRounded";
import { toast } from "react-toastify";
import { inkSx, lineSx, tapSx, useTokens } from "../ui/design";
import { TextAction } from "../ui/designParts";
import { savePhrase } from "./calendar";

/** El mismo máximo del servidor (CalendarSettings::PHRASE_MAX). */
const MAX = 140;
const SIZE = { fontSize: { xs: 24, sm: 28 }, fontWeight: 600, lineHeight: 1.25, letterSpacing: "-0.015em" } as const;

export const DayPhrase: FC<{ phrase: string | undefined; loading: boolean; onSaved: (phrase: string) => void }> = ({ phrase, loading, onSaved }) => {
    const t = useTokens();
    const [draft, setDraft] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);

    if (loading) return <Skeleton variant="rounded" height={36} sx={{ mb: 2, borderRadius: "8px", maxWidth: 480 }} />;
    if (phrase === undefined) return null;

    const open = () => { setProblem(null); setDraft(phrase); };
    const save = async (text: string) => {
        if (text.trim() === phrase) { setDraft(null); return; }
        setSaving(true);
        try {
            const r = await savePhrase(text);
            onSaved(r.phrase);
            setDraft(null);
            toast.success(r.message, { autoClose: 1500 });
        } catch (e) { setProblem((e as Error).message); } finally { setSaving(false); }
    };

    if (draft === null) {
        return phrase === "" ? (
            <TextAction onClick={open} sx={{ fontSize: 14, color: t.muted, mb: 1.5, minHeight: 32 }}>Poner una frase arriba de tu día</TextAction>
        ) : (
            <ButtonBase onClick={open} aria-label={`Tu frase: ${phrase}. Tócala para cambiarla`}
                sx={{ display: "flex", alignItems: "flex-start", justifyContent: "flex-start", gap: 1, width: "100%", textAlign: "left", borderRadius: "8px", mb: 2, py: 0.5,
                    "& .lapiz": { opacity: { xs: 1, sm: 0 }, transition: "opacity 150ms" }, "&:hover .lapiz, &.Mui-focusVisible .lapiz": { opacity: 1 },
                    "&.Mui-focusVisible": { outline: `2px solid ${t.ink}`, outlineOffset: 2 } }}>
                <Typography component="span" sx={{ ...SIZE, color: t.ink, overflowWrap: "anywhere", textWrap: "balance" }}>{phrase}</Typography>
                <EditRounded className="lapiz" aria-hidden sx={{ fontSize: 18, color: t.muted, mt: { xs: "7px", sm: "9px" }, flex: "none" }} />
            </ButtonBase>
        );
    }
    const left = MAX - draft.trim().length;
    return (
        <Box component="form" onSubmit={(e) => { e.preventDefault(); if (left >= 0 && !saving) save(draft); }} sx={{ mb: 2 }}>
            <TextField fullWidth multiline maxRows={4} autoFocus label="Tu frase" value={draft} disabled={saving} error={!!problem || left < 0}
                onChange={(e) => { setProblem(null); setDraft(e.target.value.replace(/\n/g, " ")); }}
                onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
                onKeyDown={(e) => {
                    if (e.key === "Escape") setDraft(null);
                    if (e.key === "Enter") { e.preventDefault(); if (left >= 0 && !saving) save(draft); }
                }}
                helperText={problem ?? (left < 0 ? `Te pasaste por ${-left} ${left === -1 ? "letra" : "letras"}.` : left <= 30 ? `Te ${left === 1 ? "queda 1 letra" : `quedan ${left} letras`}.` : "La ves en grande cada vez que abres tu día.")}
                sx={{ "& .MuiInputBase-input": { fontSize: { xs: 18, sm: 20 }, fontWeight: 600, lineHeight: 1.35 } }} />
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                <Button type="submit" variant="contained" disableElevation disabled={saving || left < 0} sx={{ ...inkSx(t), ...tapSx }}>Guardar</Button>
                <Button variant="outlined" disabled={saving} onClick={() => setDraft(null)} sx={{ ...lineSx(t), ...tapSx }}>Cancelar</Button>
                {phrase !== "" && <TextAction type="button" disabled={saving} onClick={() => save("")} sx={{ fontSize: 14, color: t.muted, minHeight: 32, ml: "auto !important" }}>Quitar la frase</TextAction>}
            </Stack>
        </Box>
    );
};
