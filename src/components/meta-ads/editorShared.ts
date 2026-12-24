// src/components/meta-ads/editorShared.ts
// Etapa 5, paso 5a: lo que comparten las pantallas de los editores, la Cola y banca del dueño y el número del menú (los
// tipos, los roles, el enlace de Drive y el aviso de que algo cambió). Los componentes están en editorWork.tsx.
import type { StoredFile } from "./fileUpload";
import type { AngleInfo, PersonaInfo, ProductInfo } from "./productProfile";

export type Delivery = {
    id: number; version: string; editor: string | null; delivered_at: string | null; concept: string | null; angle: string | null; notes: string | null;
    // .90: el archivo en el sistema (las entregas viejas, el enlace de Drive)
    pieces: {
        piece_id: number; code: string | null; link: string | null; file_id?: number | null; file?: StoredFile | null; hook?: string | null;
        /** .133: el formato que eligió el editor al entregar (ya no escribe el hook). */
        style?: string | null; style_label?: string | null;
        /** .92: de dónde salió (una referencia, idea propia o la iteración de un ganador). */
        source?: ReferenceSource | null; reference?: ReferenceBrief | null; hook_reference?: ReferenceBrief | null; source_label?: string | null;
        /** «Una idea distinta»: su porqué y sus otras referencias. */
        idea_why?: string | null; idea_references?: ReferenceBrief[];
        /** Para quién es y, si es BOFU, lo que dijo el líder. */
        funnel?: Funnel | null; bofu?: BofuAnswer | null; ai_stage?: AiStage | null;
        /** Lo que dijo la IA de si cumple lo que pedía el batch (solo a quien revisa). */
        purpose?: Purpose | null;
        /** Lo que quien la hizo avisó al entregar: solo le llega a quien la revisa. */
        alerts?: PieceAlert[] | null;
        /** Los que están en prueba, aparte. */
        trial?: Trial | null;
        /** Lo que puede tocar quien la revisa si no cumple (solo mientras espera revisión). */
        asks?: AskGroup[] | null;
        /** Dónde empieza cada parte (solo a quien revisa). */
        parts?: VideoParts | null;
        /** Verlo completo antes de aprobar (solo se le exige al líder). */
        seen?: { needed: boolean; done: boolean; by_hand: boolean };
        /** En una segunda vuelta: el archivo de la vez pasada y lo que se pidió corregir; "same": no cambió. */
        before?: { version: string; same: boolean; fix: ReturnedPiece | null; file: StoredFile | null; link: string | null } | null;
        /** No cambió, ya la vio completa y no tiene nada grave sin decidir: no se revisa otra vez. */
        skip?: boolean;
    }[];
    review: "pending" | "approved" | "returned"; review_label: string; reviewed_by: string | null; reviewed_at: string | null; comment: string | null;
};
export type EditorFields = {
    editor_id: number | null; editor: string | null; assigned_at: string | null; started_at: string | null; delivered_at: string | null; overdue: boolean;
    /** failures: lo que no cumplió, pieza por pieza; null si se devolvió solo con el comentario (o lo devolvió el dueño desde la banca). */
    returned: { version: string; comment: string | null; by: string | null; failures?: { general: string | null; pieces: ReturnedPiece[] } | null } | null; deliveries: Delivery[];
    /** .148: lo que devolvió el dueño desde la banca (su nota, las piezas que están mal y quién lo había hecho), hasta que vuelva a la banca. */
    sent_back?: { note: string; pieces: string[]; at: string; by: string | null; editor_id: number | null; editor: string | null } | null;
    can: { assign: boolean; start: boolean; deliver: boolean; review: boolean }; review_by_owner: boolean;
    /** .93: el ganador que se itera (para compararlo al revisar y al entregar). */
    iteration?: Iteration | null;
    /** .94: la referencia que sugirió el líder al asignar. */
    suggested_reference?: ReferenceBrief | null;
    /** .219: lo que dijo el dueño al devolverlo desde «Revisa los batches nuevos» (solo lo que le toca a quien mira). */
    owner_notes?: OwnerNotes | null;
};

/** .219: para quién es una nota del dueño. */
export type Audience = "both" | "leader" | "editor";
/** .219: un segundo marcado (o de un segundo a otro); "label": "0:03–0:07". */
export type OwnerMark = { from: number; to: number | null; label?: string };
/** .219: una nota de voz del dueño, con para quién es. */
export type OwnerVoice = StoredFile & { for: Audience; for_label: string | null };
/** .219: lo que dijo el dueño de una pieza. */
export type OwnerNotePiece = {
    piece_id: number; code: string | null; reasons: string[]; marks: OwnerMark[]; note: string | null; note_for?: Audience | null;
    note_for_label: string | null; voice: OwnerVoice | null;
    /** Los puntos que tocó, cada uno con sus segundos (vacío: de antes de la .279, con sus motivos en "reasons"). */
    items?: Failure[];
};
/** .219: lo que dijo el dueño al devolver un batch (OwnerReview::notesFor del servidor). */
export type OwnerNotes = { at: string | null; version: string | null; pieces: OwnerNotePiece[]; note: string | null; note_for_label: string | null; voice: OwnerVoice | null };

/** .219: "0:03" o "0:03–0:07" (dentro del mismo segundo, "0:03"). */
export const markLabel = (m: OwnerMark) =>
    m.label ?? `${clock(m.from)}${m.to !== null && Math.floor(m.to) > Math.floor(m.from) ? `–${clock(m.to)}` : ""}`;
/** .94: con lo que tiene cada uno (encargos abiertos y atrasados) y el sugerido para el próximo. */
export type EditorOption = { id: number; name: string; leader: boolean; open?: number; late?: number; suggested?: boolean };

/** .175: cómo va hoy alguien contra la meta (EditorTeam::today del servidor). */
export type EditorToday = {
    state: "no_schedule" | "day_off" | "rest" | "before" | "in" | "after"; left: number | null; start: string | null; end: string | null;
    /** Cuántos lleva hoy y la meta: solo para el líder (al editor de video no le llegan). */
    done?: number; review?: number; goal?: number; open: number; free: boolean; schedule_text: string | null;
};
/** .175: el horario de un editor (0 = domingo … 6 = sábado; horas de Venezuela). */
export type Schedule = { days: number[]; start: string; end: string };
/** .175: un editor en la franja del equipo (el líder y el dueño). */
export type TeamMember = EditorToday & {
    done: number; review?: number; goal: number; id: number; name: string; leader: boolean; schedule: Schedule | null; free_since: string | null; can_edit?: boolean; days_off?: { date: string; note: string | null }[];
};
/** .175: lo que el líder puede adelantar (AdvanceRules del servidor). */
export type AdvanceItem = { key: string; kind: "next" | "new"; product_id: number; product: string; left: number; next: string | null; why: string;
    /** Hoy ya se intentó y no se pudo (sin ciudad con stock o sin ángulo): el porqué. */
    blocked?: string | null };
/** "17:00" o "2026-11-23 14:10:00" → "5:00 p. m.". */
export const hourLabel = (v: string | null | undefined) => {
    if (!v) return "";
    const hm = v.length > 5 ? v.slice(11, 16) : v;
    const h = Number(hm.slice(0, 2));
    return `${h % 12 || 12}:${hm.slice(3, 5)} ${h < 12 ? "a. m." : "p. m."}`;
};
/** 190 → "3 h 10 min". */
export const leftLabel = (min: number | null) => (min === null ? "" : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`);

/** Cómo está ahora, en palabras: "Libre desde las 2:10 p. m. · le quedan 3 h", "Trabajando · sale a las 5:00 p. m.". */
export const stateLabel = (m: EditorToday & { free_since?: string | null }) => {
    switch (m.state) {
        case "no_schedule": return m.free ? "Libre · sin horario" : "Trabajando · sin horario";
        case "day_off": return "De permiso hoy";
        case "rest": return "Hoy no le toca";
        case "before": return `Entra a las ${hourLabel(m.start)}`;
        case "after": return `Ya salió (a las ${hourLabel(m.end)})`;
        default: return m.free
            ? `Libre${m.free_since ? ` desde las ${hourLabel(m.free_since)}` : ""} · le quedan ${leftLabel(m.left)}`
            : `Trabajando · sale a las ${hourLabel(m.end)}`;
    }
};

/** .94: los números del juego (EditorGame del servidor): de quien mira y, para el líder, los del equipo. */
export type EditorGameData = {
    me: { streak: number; first: { ok: number; total: number }; winners: number; recent_wins: { code: string; at: string }[] };
    team: { streak: number; on_time: { ok: number; total: number }; winners: number } | null;
};

/**
 * .133 (dueño, 2026-11-10: "debe elegir el concepto o formato… si es un testimonio, venta directa, UGC, animación con IA"):
 * los formatos para elegir al entregar cada pieza (el servidor manda los suyos; estos son por si no llegan).
 */
export const DELIVERY_STYLES: Record<string, string> = {
    imagen: "Imagen", ugc: "UGC", testimonio: "Testimonio", entrevista: "Entrevista", animado: "Animación con IA", demostracion: "Demostración",
    antes_despues: "Antes y después", problema_solucion: "Problema–solución", venta_directa: "Venta directa", otro: "Otro",
};

/** .99: qué hay que hacer en el encargo, en una frase (BatchTask del servidor): "3 iteraciones del hook de C0146". */
/** .128: en una variación, hypothesis y detail (cómo hacerlo) son textos fijos: ni la IA ni el sistema dictan qué decir. */
export type BatchTask = { title: string; detail: string | null; hypothesis?: string | null };

/**
 * La orden de una pieza en una frase (PieceOrder del servidor): qué se pidió, por qué, lo que escribió el dueño en ella y qué
 * parte del video cambia. La leen igual el editor, el líder y el dueño.
 */
export type PieceOrder = { key: string; title: string; why: string | null; note: string | null; part: string | null; part_label: string | null };

/** ¿Todas las piezas piden lo mismo? Entonces la orden se dice una sola vez. */
export const ordersAreSame = (pieces: { order?: PieceOrder | null }[]) => new Set(pieces.map((p) => JSON.stringify(p.order ?? null))).size <= 1;

/** .91: los encargos como los ve el editor (EditorWork::present), para "Mis encargos" y "El equipo". */
export type EditorStatus = "approved" | "production" | "review" | "bank" | "testing" | "tested" | "discarded";
/** La checklist de una pieza (PieceCatalog del servidor): sus puntos en grupos. "reference": solo si salió de una referencia. */
export type CheckGroup = { title: string | null; points: { key: string; label: string; help: string; grave: boolean; reference: boolean }[] };
/** «Cumple», o «Avisarle a mi líder» con su porqué. */
export type PointAnswer = { state: "ok" | "note"; reason?: string };
export type Points = Record<string, PointAnswer>;
/** La última mirada (PieceLook del servidor): dónde empieza cada parte del video y cuánto se vio. */
export type LookPartKey = "interes" | "deseo" | "llamado";
export type LookPart = { at?: number; none?: boolean; reason?: string };
export type Look = { aida: Partial<Record<LookPartKey, LookPart>> & { total?: number }; seen_pct: number; seen_by_hand: boolean };
export const EMPTY_LOOK: Look = { aida: {}, seen_pct: 0, seen_by_hand: false };
/** Los textos los aprobó el dueño con el plan (C4). */
export const LOOK_PARTS: { key: LookPartKey; name: string; button: string; help: string }[] = [
    { key: "interes", name: "Interés", button: "Aquí empieza el interés", help: "Por qué le importa: su problema, con un dato o algo que no sabía." },
    { key: "deseo", name: "Deseo", button: "Aquí empieza el deseo", help: "Cómo mejora su vida con el producto." },
    { key: "llamado", name: "Llamado a comprar", button: "Aquí llama a comprar", help: "Le dices qué hacer: comprar, pedir, tocar el botón." },
];
export const lookPartDone = (p?: LookPart) => !!p && (p.none ? (p.reason ?? "").trim().length >= 10 : p.at !== undefined);
/** Dónde empieza cada parte de un video entregado; "close": el llamado a comprar; "total": cuánto dura. */
export type VideoParts = { parts: { key: string; label: string; at: number }[]; close: number | null; total: number | null; by_hand: boolean };
/** Un aviso de una pieza. "verdict": lo que se decidió; "happened": qué pasó con él (solo al dueño). */
export type PieceAlert = { id: number; point: string; label: string; grave: boolean; reason: string | null; origin: string; verdict: Decision | null; happened?: string;
    /** Los que salen solos (PieceWatch): qué se vio, en qué segundos y qué contestó quien lo hizo. */
    code?: string; group?: AlertGroupKey; text?: string; spans?: Span[]; level?: "grave" | "red" | "amber"; evidence?: string | null; answer?: "kept" | "asked" | "fixed" | null; cause?: string | null; late?: boolean; unchecked?: boolean };
export type Span = { from: number; to: number };
/** Los dos grupos de avisos: cómo está hecho, y si es lo que se pidió. "ok": se miró todo y no salió nada. */
export type AlertGroupKey = "edicion" | "objetivo";
export type AlertGroup = { key: AlertGroupKey; name: string; ok: boolean };
/** Lo que no se avisa porque el ganador (o el original, donde tenía que quedar igual) también lo tiene. */
export type SameAsWinner = { of: "reference" | "original"; items: string[] };
/** Un aviso como lo ve quien va a entregar. */
export type WatchAlert = { id: number; code: string; group: AlertGroupKey; point: string; level: "grave" | "red" | "amber"; text: string; do: string; spans: Span[]; origin: string; answer: "kept" | "asked" | "fixed" | null; cause: string | null; reason: string | null };
/** Cómo va un archivo recién subido. "waiting": hay que esperarlo para entregar; "ok": puntos que se midieron y están bien. */
export type WatchData = { status: "off" | "pending" | "done" | "failed" | "skipped"; waiting: boolean; shots: [number, number][]; seconds: number | null; ok: string[]; alerts: WatchAlert[]; groups?: AlertGroup[]; same?: SameAsWinner | null; /** Al líder, en lo suyo: si la IA lo ve BOFU. */ stage?: AiStage | null };
/** Un aviso en prueba: quien revisa dice si acertó. */
export type TrialAlert = { id: number; group: AlertGroupKey; text: string; spans: Span[]; origin: string; evidence: string | null; verdict: "hit" | "ai_wrong" | null };
export type Trial = { alerts: TrialAlert[]; groups: AlertGroup[]; same: SameAsWinner | null };
export type Decision = "keep" | "fix" | "ai_wrong";
/**
 * Lo que toca quien revisa cuando una pieza no cumple: los mismos puntos de la checklist, dichos al revés (PieceCatalog::asks).
 * "text": lo que lee el editor; "options": si hay que decir cuál (las partes de AIDA).
 */
export type AskItem = { key: string; point: string; /** El nombre corto del punto. */ name?: string; label: string; text: string | null; grave: boolean; options: { key: string; label: string; text: string }[] };
export type AskGroup = { title: string | null; asks: AskItem[] };
export const OTHER_ASK = "otra";
export type FailureInput = { piece_id: number; ask: string; note: string; marks: OwnerMark[] };
/** Un punto que no cumplió, como lo ve quien lo corrige; "said": lo que había dicho de ese punto al entregar. */
export type Failure = { ask: string; text: string | null; note: string | null; marks: OwnerMark[]; said: "ok" | "note" | null; grave: boolean; help: string | null };
/** Una pieza devuelta: el archivo que entregó y qué corregir; "new_file": no se entrega sin subir otro. */
export type ReturnedPiece = { piece_id: number; code: string; file: StoredFile | null; link: string | null; new_file: boolean; items: Failure[] };
export const REASON_MIN = 10;
export const pointDone = (a?: PointAnswer) => !!a && (a.state === "ok" || (a.reason ?? "").trim().length >= REASON_MIN);
/** Lo que se conserva al cambiar el archivo: todo, menos haberlo visto completo (PieceChecks::kept). */
export const keptPoints = (points: Points): Points => Object.fromEntries(Object.entries(points).filter(([k]) => k !== "visto"));

/** Lo que el editor ya subió y eligió de una pieza sin entregar (PieceDrafts del servidor): solo le llega a quien tiene el encargo. */
export type PieceDraft = { file: StoredFile | null; link: string | null; style: string | null; source: ReferenceSource | null; reference_id: number | null; hook_reference_id?: number | null;
    idea_why?: string | null; idea_reference_ids?: number[]; /** Lo que acaba de elegir (el servidor ya lo guarda en la pieza). */ funnel?: Funnel | null;
    /** Lo contestado de su checklist; "before": se subió antes de que existiera y se entrega sin ella. */
    points?: Points; look?: Look | null; before?: boolean; watch?: WatchData | null };
/** Y lo que ya escribió del encargo entero. */
export type BatchDraft = { notes?: string | null; concept?: string | null; angle?: string | null };
/** .81: test_label y hypothesis = qué prueba la pieza y su hipótesis. .90: file = su archivo en el sistema. */
/** "look": un video lleva además la última mirada. */
export type PieceLists = { video: CheckGroup[]; image: CheckGroup[]; look?: boolean; /** La lista corta: lleva muchas limpias seguidas. */ short?: boolean };
/** Un pedazo de una pieza de verdad (sin su nombre ni de quién es). */
export type ExampleClip = { type: string; url: string; from: number | null; to: number | null };
/** Un punto con su «Así sí» y su «Así no»; sin clip, la pantalla hace el dibujo. */
export type PointExample = { point: string; name: string; kind: string; good: { caption: string; clip: ExampleClip | null }; bad: { caption: string; clip: ExampleClip | null } };
export type PointLesson = PointExample & { id: number; times: number };
/** Los puntos de esa pieza, para decir qué enseña un ejemplo. */
export const pointsOfAsks = (asks?: AskGroup[] | null) => [...new Map((asks ?? []).flatMap((g) => g.asks).filter((a) => a.point !== OTHER_ASK && a.name).map((a) => [a.point, { key: a.point, name: a.name as string }])).values()];
export type EditorPiece = { id: number; code: string | null; change: string | null; format: string | null; link: string | null; hook: string | null; style?: string | null;
    test_label?: string | null; style_label?: string | null; hypothesis?: string | null; file?: StoredFile | null;
    source?: ReferenceSource | null; reference_id?: number | null; order?: PieceOrder | null; draft?: PieceDraft | null;
    /** Lo que se revisa antes de entregarla: la de un video y la de una imagen (vale la de lo que suba). Solo para quien la entrega. */
    checklist?: PieceLists | null;
    /** De qué otra referencia salió su hook (null: del mismo video), y si tiene que decirlo. */
    hook_reference_id?: number | null; asks_hook?: boolean;
    idea_why?: string | null; idea_reference_ids?: number[];
    /** Para quién es; "funnel_fixed": lo pone el encargo. Sin "funnel_fixed", el servidor todavía no lo guarda y no se pregunta. */
    funnel?: Funnel | null; bofu?: BofuAnswer | null; funnel_fixed?: boolean };
export type EditorBatch = EditorFields & {
    id: number; code: string | null; product_id?: number; product: string; status: EditorStatus; status_label: string; status_at: string | null; position: number | null;
    kind: string; kind_label: string; angle_code: string | null; angle_name: string | null; concept: string | null; audience: string | null;
    goal?: string | null; improve?: string | null; test_idea?: string | null;
    /** .139: a igual fecha, lo de los productos Buenos antes que lo de los Regulares; el líder ve por qué (sin números). */
    product_rank?: number; product_note?: string | null;
    /** .93: de qué trata el ángulo; la hipótesis del encargo (solo le llega al líder). */
    angle_about?: string | null; hypothesis?: string | null;
    product_info?: ProductInfo | null; persona?: PersonaInfo | null; personas?: PersonaInfo[]; angles?: AngleInfo[]; photos?: StoredFile[];
    /** .180: los PDF de estrategia del dueño (los ven el líder y los editores). */
    strategy?: StoredFile[];
    /** Lo que más le conviene cuidar a quien lo va a entregar, y lo que tiene que mirar antes de subir el primer archivo. */
    care?: PointExample[] | null; lesson?: PointLesson | null;
    style_label?: string | null;
    reference: string | null; reference_thumbnail: string | null; reference_texts: string[];
    reference_script?: { hook: string | null; text: string | null } | null; format: string | null; keep: string | null;
    offer: string | null; deliverables: string | null; due_date: string | null; pieces: EditorPiece[];
    meta_names: { adset: string | null; ads: string[] }; brief: string;
    /** .88: por qué hace falta y para cuándo. .90: se entrega subiendo el archivo. */
    need?: string | null; uploads?: boolean;
    /** .92: si es la iteración de un ganador, cuál. .98: al entregar, "Iteración (variación) de …" queda fija en cada pieza. */
    iteration_of?: string | null;
    /** .95: un batch ya hecho que cargó el líder (de antes del sistema, sin hipótesis). */
    imported?: boolean;
    /** .99: qué hay que hacer (null: un batch ya hecho que se cargó). */
    task?: BatchTask | null;
    draft?: BatchDraft | null;
};

/** .92: la biblioteca de referencias (ReferenceLibrary del servidor). */
export type ReferenceSource = "reference" | "own" | "idea" | "iteration";
/** «Una idea distinta» (PieceIdea del servidor): lo menos que se escribe del porqué, y cuántas referencias lleva como mucho. */
export const IDEA_WHY_MIN = 30;
export const IDEA_REFS_MAX = 3;

/** ¿Para quién es la pieza? Los textos los aprobó el dueño (24/12/2026); son los mismos de PieceFunnel del servidor. */
export type Funnel = "tofu" | "mofu" | "bofu";
export const FUNNEL: Record<Funnel, { name: string; who: string; example: string }> = {
    tofu: { name: "TOFU", who: "Todavía no conoce el problema ni el producto", example: "¿Te duele el talón al dar el primer paso en la mañana?" },
    mofu: { name: "MOFU", who: "Conoce el problema y busca cómo resolverlo", example: "Mira cómo se usa esta tobillera en el día" },
    bofu: { name: "BOFU", who: "Ya conoce el producto y le falta decidirse", example: "Pide la tuya hoy y paga al recibir" },
};
/** "ai": la vio la IA en el archivo file_id, y no la marcó quien la hace; "wrong": el líder dijo que la IA se equivocó. */
export type BofuAnswer = { state: "pending" | "accepted" | "rejected" | "wrong"; by: string | null; reason: string | null; ai?: boolean; file_id?: number | null };
/** Lo que vio la IA en ese archivo (PieceStage del servidor): solo le llega a quien revisa, y al líder en lo suyo. */
/** Un punto de lo que se pidió: ok null si no se pudo saber; "text" ya dice si cumple o qué falta. */
export type PurposePoint = { ok: boolean | null; text: string; from: number | null; to: number | null; evidence: string };
/** "id": el archivo mirado; "ask": está en prueba, y quien revisa dice si acertó. */
export type Purpose = { id: number; value: "pending" | "yes" | "no" | "unknown"; points: PurposePoint[]; why: string[]; answer: "hit" | "wrong" | null; ask: boolean };
/** «Enséñale a la IA» (el líder): cuántos creativos van juzgados, de los que hacen falta. */
export type Teaching = { done: number; of: number };
/** Los videos de una entrega con algo que la IA dijo y nadie le contestó. */
export const unanswered = (pieces: Pick<Delivery["pieces"][number], "purpose" | "trial">[]): number =>
    pieces.filter((p) => (p.purpose?.ask && p.purpose.answer === null) || p.trial?.alerts.some((a) => a.verdict === null)).length;
/** «2 de 3 cumplen lo que se pidió»; null si la IA no miró ninguna. */
export const purposeLine = (pieces: Delivery["pieces"]): string | null => {
    const n = (v: Purpose["value"]) => pieces.filter((p) => p.purpose?.value === v).length;
    if (!pieces.some((p) => p.purpose)) return null;
    const rest = pieces.length - n("yes") - n("no");
    const waiting = n("pending");
    return [`Según la IA, ${n("yes")} de ${pieces.length} ${n("yes") === 1 ? "cumple" : "cumplen"} lo que se pidió`,
        waiting > 0 && `${waiting === 1 ? "falta" : "faltan"} ${waiting} por mirar`, rest - waiting > 0 && `${rest - waiting} no se pudo saber`].filter(Boolean).join(" · ");
};

export type AiStage = { stage: Funnel; from: number | null; to: number | null; evidence: string | null; answer: "yes" | "no" | "wrong" | null };
/** Una BOFU que espera al líder. "said": lo que dijo quien la hace, si la que la vio fue la IA. */
export type BofuWaiting = { piece_id: number; batch_id: number; code: string; batch: string | null; product: string | null; angle: string | null; editor: string | null; said?: Funnel | null; ai?: AiStage | null; file?: StoredFile | null };
export type ReferenceBrief = { id: number; code: string; type_label: string | null; link: string | null; file: StoredFile | null; why?: string | null;
    /** Por qué se dice que es un ganador, y en cuántas piezas se usó. */
    proof?: ReferenceProofData; uses?: number };
/** La prueba de una referencia (ReferenceProofs del servidor). state: missing, ready o blocked («No es verdad»); check: le toca comprobarla a quien mira. */
export type ProofResult = { level: "green" | "amber" | "red"; title: string; hint: string | null; facts: string };
export type ReferenceProofData = {
    origin: string | null; started_on: string | null; copies: number | null; views: number | null; reason: string | null; by: string | null; at: string | null;
    verified: "yes" | "no" | "dead" | null; verified_by: string | null; state: "missing" | "ready" | "blocked"; check: boolean; editable: boolean;
    level: ProofResult["level"] | null; title: string | null; hint: string | null; facts: string;
};

/**
 * .93: el ganador que se itera (EditorWork::iteration): su video si está en el sistema; si no, su miniatura y sus textos.
 * .104: si su video no está en el sistema (es de antes), video_note dice su nombre completo y su ángulo para buscarlo en
 * el Drive antiguo. .150: y dónde está en Meta (anuncio, conjunto de anuncios y ciudad), un lugar por línea.
 */
export type Iteration = {
    code: string | null; angle?: string | null; file: StoredFile | null; video_note?: string | null;
    /** Para subir el original una sola vez, o lo que contó quien no lo encontró. */
    creative_id?: number | null; missing?: string | null; parts?: VideoParts | null; thumbnail: string | null; texts: string[];
    script: { hook: string | null; text: string | null } | null;
};

/** .93: un lado de la comparación (la referencia a la izquierda, lo entregado a la derecha). */
export type CompareSide = { label: string; /** Cómo se dice en el botón que lo elige. */ short?: string; file?: StoredFile | null; thumbnail?: string | null; lines: string[]; empty?: string | null; link?: { href: string; label: string } | null };

/** .93: lo que se busca y lo que se pidió en cada pieza, para revisar con todo a la vista (la hipótesis: solo el líder y el dueño). */
export type ReviewContext = {
    /** .99: qué había que hacer, en una frase. */
    task?: string | null;
    hypothesis?: string | null; testIdea?: string | null; angle?: string | null; angleAbout?: string | null;
    goal?: string | null; keep?: string | null; improve?: string | null; iteration?: Iteration | null;
    asked: Record<number, { order: PieceOrder | null; hypothesis?: string | null }>;
    /** El detalle del encargo (BriefDetail) ya muestra esta hipótesis: no se repite. */
    fixedHypothesis?: boolean;
    /** .148: lo que devolvió el dueño desde la banca (para comprobar que se corrigió). */
    ownerNote?: string | null;
};

type ContextSource = {
    task?: BatchTask | null;
    hypothesis?: string | null; test_idea?: string | null; angle_code: string | null; angle_name: string | null; angle_about?: string | null;
    goal?: string | null; keep: string | null; improve?: string | null; iteration?: Iteration | null;
    pieces: { id?: number; hypothesis?: string | null; order?: PieceOrder | null }[];
    sent_back?: { note: string; pieces: string[] } | null;
};

/** .93: el contexto de "Revisar" a partir de un encargo (el del líder o el de Cola y banca del dueño). */
export const reviewContext = (b: ContextSource): ReviewContext => ({
    task: b.task ? [b.task.title, b.task.detail].filter(Boolean).join(". ") : null,
    hypothesis: b.hypothesis, testIdea: b.test_idea, angle: [b.angle_code, b.angle_name].filter(Boolean).join(" ") || null, angleAbout: b.angle_about,
    goal: b.goal, keep: b.keep, improve: b.improve, iteration: b.iteration ?? null,
    asked: Object.fromEntries(b.pieces.filter((p) => p.id).map((p) => [p.id as number, { order: p.order ?? null, hypothesis: p.hypothesis }])),
    fixedHypothesis: !!b.task?.hypothesis && b.task.hypothesis === b.hypothesis,
    ownerNote: b.sent_back ? `${b.sent_back.note}${b.sent_back.pieces.length ? `
Piezas a corregir: ${b.sent_back.pieces.join(", ")}.` : ""}` : null,
});

/**
 * .93: lo que va a la izquierda al comparar: la referencia de la biblioteca (su video, su tipo y por qué la eligieron), el
 * ganador que se itera (su video o, si es de antes del sistema, su miniatura y lo que dice) o por qué no hay referencia.
 */
export const referenceSide = (
    source: ReferenceSource | null | undefined,
    ref: { code: string; type_label: string | null; link: string | null; file: StoredFile | null; why?: string | null } | null | undefined,
    iteration: Iteration | null | undefined,
): CompareSide => {
    if (ref) {
        return { label: `La referencia · ${ref.code}`, file: ref.file, lines: [ref.type_label ?? "", ref.why ? `Por qué la eligieron: ${ref.why}` : ""].filter(Boolean),
            link: ref.link ? { href: ref.link, label: "ver el original" } : null };
    }
    if (iteration && source !== "own" && source !== "reference" && source !== "idea") {
        return { label: `El ganador · ${iteration.code ?? ""}`.replace(/ · $/, ""), file: iteration.file, thumbnail: iteration.thumbnail,
            lines: [iteration.file ? "" : iteration.missing ? `No encontró el original: «${iteration.missing}»` : iteration.video_note ?? "", iteration.script?.hook ? `Su hook: «${iteration.script.hook}»` : "",
                ...iteration.texts.map((x) => `“${x}”`)].filter(Boolean) };
    }
    return {
        label: "La referencia", lines: [],
        empty: source === "own" ? "Idea propia: no partió de una referencia." : source === "iteration" ? "Es la iteración de un ganador que no está en el sistema."
            : "Esta entrega no dice de qué referencia salió (es de antes de la biblioteca).",
    };
};

/** Todo lo que se puede poner a la izquierda de una pieza: si el hook salió de otro video, ese va primero. */
export const sourceSides = (p: Delivery["pieces"][number], iteration: Iteration | null | undefined): CompareSide[] => [
    ...(p.hook_reference ? [{ ...referenceSide("reference", p.hook_reference, null), label: `De donde salió el hook · ${p.hook_reference.code}`, short: "De donde salió el hook" }] : []),
    { ...referenceSide(p.source, p.reference, iteration), short: p.source === "idea" ? "Su referencia" : p.source === "reference" ? "La referencia" : "El original" },
    ...(p.idea_references ?? []).map((r) => ({ ...referenceSide("reference", r, null), label: `Otra referencia · ${r.code}`, short: r.code })),
];
/** Las referencias de una pieza, sin repetir. */
export const refsOf = (p: Delivery["pieces"][number]) => [p.reference, p.hook_reference, ...(p.idea_references ?? [])].filter((r, i, all): r is ReferenceBrief => !!r && all.findIndex((x) => x?.id === r.id) === i);

/** .93: los motivos rápidos del dueño en «Revisa los batches nuevos» (al revisar una entrega, los puntos de la checklist). */

/** .93: un segundo del video como "0:03". */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
export type ReferenceItem = {
    // .97: con "Subir varias", el link, el tipo y el "por qué" pueden venir vacíos
    id: number; code: string; link: string | null; type: string | null; type_label: string | null; why: string | null; product_id: number | null; product: string | null;
    angle_code: string | null; angle_name: string | null; file: StoredFile | null; uploaded_by: string | null; created_at: string | null; uses: number;
    can_archive: boolean;
    /** .97: "Otro ángulo" (no va con ninguno de la ficha) y lo que es: video o imagen. */
    angle_other: string | null; format: "video" | "image" | null;
    proof?: ReferenceProofData;
    /** Solo el líder y el dueño. */
    results?: { won: number; lost: number; tie: number };
};
/** .97: lo que es una referencia. */
export const FORMAT_LABEL: Record<string, string> = { video: "Video", image: "Imagen" };
/** .97: el valor de "Otro ángulo" (no va con ninguno de la ficha). */
export const OTHER_ANGLE = "other";

/** El ángulo de una referencia en palabras: "POSP · Posparto" u "Otro: dolor de espalda". */
export const referenceAngle = (r: Pick<ReferenceItem, "angle_code" | "angle_name" | "angle_other">) =>
    r.angle_other ? `Otro: ${r.angle_other}` : r.angle_code ? `${r.angle_code}${r.angle_name ? ` · ${r.angle_name}` : ""}` : null;

/** Una referencia en una línea, para elegirla: "REF0012 · Video · UGC · Termafit POSP — el hook…". */
export const referenceOption = (r: ReferenceItem) => {
    const where = r.product ? [r.product, r.angle_other ? "otro ángulo" : r.angle_code].filter(Boolean).join(" ") : "cualquier producto";
    const why = r.why ? ` — ${r.why.length > 60 ? `${r.why.slice(0, 60)}…` : r.why}` : "";
    return [r.code, r.format ? FORMAT_LABEL[r.format] : null, r.type_label, where].filter(Boolean).join(" · ") + why;
};

/** A esa referencia le falta decir por qué es un ganador, o lo que decía no era verdad. */
export const unproven = (r?: ReferenceItem | null) => !!r?.proof && r.proof.state !== "ready";

export type ReferenceProduct = { id: number; name: string; angles: { code: string; name: string | null }[] };
export type ReferenceLibraryData = {
    references: ReferenceItem[]; top: ReferenceItem[]; results: boolean; products: ReferenceProduct[]; types: Record<string, string>; uploads: boolean;
};
export type ReferenceUse = {
    piece_id: number; code: string | null; ad_name: string | null; batch: string | null; product: string | null; editor: string | null;
    status: string | null; status_label: string | null; file: StoredFile | null; result?: string | null;
};

export const EDITOR_ROLES = ["Editor líder", "Editor de video"];

const EVENT = "editor-queue-changed";

/** Avisa al número del menú que algo cambió (después de empezar, entregar, asignar o revisar). */
export const notifyEditorChanged = () => window.dispatchEvent(new Event(EVENT));

/** Escuchar ese aviso; devuelve cómo dejar de escuchar. */
export const onEditorChanged = (fn: () => void) => {
    window.addEventListener(EVENT, fn);
    return () => window.removeEventListener(EVENT, fn);
};

/** Lo mismo que EditorRules::driveFileId del servidor: el id del archivo en un enlace de Drive, o null (`.90`: solo sin almacén). */
export const driveFileId = (url: string): string | null => {
    try {
        const u = new URL(url.trim());
        if (u.protocol !== "https:" || !["drive.google.com", "docs.google.com"].includes(u.hostname.toLowerCase())) return null;
        const m = u.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)/);
        const id = m ? m[1] : ["/open", "/uc"].includes(u.pathname) ? u.searchParams.get("id") : null;
        return id && /^[A-Za-z0-9_-]{20,}$/.test(id) ? id : null;
    } catch {
        return null;
    }
};

/** "vie 31/10". */
export const dueLabel = (date: string | null) => {
    if (!date) return null;
    return new Date(`${date}T12:00:00`).toLocaleDateString("es-VE", { weekday: "short", day: "2-digit", month: "2-digit" });
};

/** Hoy en Venezuela (las fechas de los encargos son de allá), "2026-11-03". */
export const todayVe = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Caracas" });

/** Días de hoy a una fecha (negativo: ya pasó). */
export const daysUntil = (date: string, today: string) =>
    Math.round((new Date(`${date}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000);

/**
 * .91: para cuándo, en palabras y con su señal: "Atrasado: era para el lun 02/11" (rojo), "Para hoy" (ámbar), "Para
 * mañana, mié 04/11" (gris). Con "ready" (lo entregado), la fecha que cuenta es "lista" (entrega + correcciones).
 */
export const whenLabel = (date: string | null, today: string): { text: string; level: "late" | "today" | "soon" | "none" } => {
    if (!date) return { text: "Sin plazo", level: "none" };
    const d = daysUntil(date, today);
    if (d < 0) return { text: `Atrasado: era para el ${dueLabel(date)}`, level: "late" };
    if (d === 0) return { text: "Para hoy", level: "today" };
    return { text: d === 1 ? `Para mañana, ${dueLabel(date)}` : `Para el ${dueLabel(date)}`, level: "soon" };
};

/** Lo que el servidor dijo que falta, por casilla (la primera razón de cada una), o null si no fue eso. */
export const fieldErrors = (e: unknown): Record<string, string> | null => {
    const errs = (e as { errors?: Record<string, string[]> }).errors;
    return errs ? Object.fromEntries(Object.entries(errs).map(([k, v]) => [k, v[0]])) : null;
};

