// src/components/meta-ads/approveOpen.ts
// diseno-5 (la versión del botón Aprobar, .238): ¿la misión de ahora tiene algún «Aprobar…» que el sistema puede hacer? Entonces los
// «Aprobar…» son los únicos botones de tinta y «Hecho» pasa a ser el texto «Ya lo hice a mano en Meta» (MissionCard), para que
// nadie marque la misión creyendo que el sistema ya cambió Meta.
// Copia la condición `canApprove` de cada «Aprobar…» (cada una dice de qué componente es). Si cambia una de ellas, hay que
// cambiar también esta: los componentes no se tocan para no mover pantallas que no tienen pruebas automáticas.
import { useContext } from "react";
import { ActionRow, ActionsContext, MIN_SUFFIX } from "./approveBudgetState";
import { OPEN, UploadsContext } from "./autoUploadState";

/** Lo de la misión que dice qué «Aprobar…» trae. */
export type ApprovableItem = {
    key: string; budget?: object | null; turn_off?: object | null; revive_ad?: object | null; duplicate?: object[] | null;
    new_campaigns?: object | null; upload?: object[] | null;
};

/** Sin fila, o con una que se puede volver a intentar. */
const retry = (r?: ActionRow) => !r || r.can_retry;

/**
 * true si el sistema lo está haciendo en este momento, o si se ve algún «Aprobar…» que puede hacer (su interruptor prendido y
 * alguna conexión con el permiso). Sin análisis, false. En la misión de ahora no se pasa `done` (no está marcada).
 */
export const useApprovable = (item: ApprovableItem): boolean => {
    const { on, write, analysisId, actions } = useContext(ActionsContext);
    const { on: uploadOn, uploads } = useContext(UploadsContext);
    if (analysisId === null) return false;
    const row = (key: string) => actions.find((a) => a.key === key);
    // El sistema lo está haciendo: presupuesto, mínimos, apagar, revivir o duplicar, campañas nuevas, o una subida en curso
    const keys = [item.key, `${item.key}${MIN_SUFFIX}`, `${item.key}#create`, `${item.key}#campaigns`];
    if (actions.some((a) => keys.includes(a.key) && a.status === "running")) return true;
    if (uploads.some((u) => (u.key === item.key || u.key === `${item.key}#campaigns`) && OPEN.includes(u.status))) return true;
    // Ninguna conexión puede cambiar Meta: cada «Aprobar…» se negaría («La conexión de esta cuenta solo lee»)
    if (!write) return false;
    // ApproveBudget y ApproveOff (canApprove): on && !done && (!mine || mine.can_retry)
    if (on && (item.budget || item.turn_off) && retry(row(item.key))) return true;
    // ApproveCreate (canApprove): on && !done && !mine, con la clave + "#create"
    if (on && (item.revive_ad || item.duplicate?.length) && !row(`${item.key}#create`)) return true;
    // ApproveNewCampaigns (canApprove): on && !done && (!mine || mine.can_retry), con la clave + "#campaigns"
    if (on && item.new_campaigns && retry(row(`${item.key}#campaigns`))) return true;
    // AutoUpload (canApprove): on && !done && mine.length === 0, con el interruptor de «Aprobar y subir»
    return uploadOn && !!item.upload?.length && !uploads.some((u) => u.key === item.key);
};
