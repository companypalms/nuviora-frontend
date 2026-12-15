// src/components/meta-ads/approveBudgetState.ts
// .190: lo que comparten la página del Análisis del día y "Aprobar" en las misiones de presupuesto (ApproveBudget): los
// cambios que el sistema hizo en Meta con este análisis.
import { createContext } from "react";

/**
 * meta-ads-5 (la versión del botón Aprobar, .238): al bajar al mínimo (floor), los gastos mínimos que no caben en $25 y que «Aprobar»
 * quita antes de bajar (su fila es la clave de la misión + MIN_SUFFIX).
 */
export type BudgetTarget = { campaign: string; from: number; to: number; floor?: boolean; mins?: { id: string; adset: string; min: number }[] };
export const MIN_SUFFIX = "#min";
/** .191: lo que «Aprobar y apagar en Meta» apaga solo: los anuncios de unos creativos, unos anuncios, la campaña o el gasto mínimo. */
export type TurnOffTarget = { type: "creatives" | "ads" | "campaign" | "min_spend" };
export type ActionRow = {
    id: number; key: string; status: "running" | "done" | "failed" | "unknown" | "partial"; text: string; simulated: boolean; can_retry: boolean; finished_at: string | null;
};

/**
 * Los cambios del análisis que se ve, para todas las misiones de la página (los pide y refresca MetaAnalysisPage). diseno-5 (la
 * versión del botón Aprobar, .238): write = alguna conexión tiene el permiso para cambiar Meta (si no se sabe, sí).
 */
export const ActionsContext = createContext<{ on: boolean; write: boolean; analysisId: number | null; actions: ActionRow[]; refresh: () => void }>(
    { on: false, write: true, analysisId: null, actions: [], refresh: () => undefined });
