// src/components/announcements/announcements.ts
// .225 «Novedades» (dueño, 15/12/2026: «quiero que en su perfil, apenas ellas entran el día de hoy, les aparezca un pop-up bien
// estético, bien bonito… que sea un lenguaje de decidimos hacer estos cambios para ayudarte como agencia a hacer tu trabajo un
// poco más fácil… y explicas por qué esto es necesario y por qué lo haría más fácil y lo haría más ordenado»): los avisos que
// salen una sola vez, al entrar, encima de todo. El contenido vive aquí, en el panel; el servidor guarda quién leyó cada uno y
// cuándo (App\Services\Announcements\Announcements, con la misma clave y los mismos roles).
// Para un aviso nuevo: su contenido en un archivo como Novedades224.tsx, una línea en ANNOUNCEMENTS y otra en el servidor.
import type { ComponentType } from "react";
import { create } from "zustand";
import { request } from "../../common/request";
import { Novedades224 } from "./Novedades224";
import { Novedades226 } from "./Novedades226";
import { Novedades227 } from "./Novedades227";
import { Novedades229 } from "./Novedades229";
import { Novedades230 } from "./Novedades230";
import { Novedades231 } from "./Novedades231";
import { Novedades276Editor, Novedades276Leader } from "./Novedades276";
import { Novedades278Editor, Novedades278Leader } from "./Novedades278";
import { Novedades279Editor, Novedades279Leader } from "./Novedades279";
import { Novedades315 } from "./Novedades315";
import { EncomiendasDosViajes } from "./EncomiendasDosViajes";
import { FondoDeEnvios } from "./FondoDeEnvios";
import { EnsenaALaIa } from "./EnsenaALaIa";
import { ReseteoInventarioAgencia, ReseteoInventarioLider } from "./ReseteoInventario";

export type Announcement = {
    /** La clave, igual que en el servidor («novedades-224»). */
    key: string;
    /** Los roles que lo ven. */
    roles: string[];
    /** Lo que dice (las piezas, en AnnouncementParts.tsx). */
    Content: ComponentType;
    /** Si se enseña en su pantalla: a dónde lleva «Enséñame cómo» (ahí la guía señala cada parte). Sin esto, el botón es «Entendido». */
    showMe?: string;
    /** Con showMe: el otro botón dice «Entendido» y no «Lo veo después» (dueño, 30/12/2026: «que ellos tengan que colocar ok, entendido»). */
    accept?: boolean;
};

/** En orden: si a alguien le faltan dos, primero el de arriba. */
export const ANNOUNCEMENTS: Announcement[] = [
    // .225: lo de la .224 explicado a las agencias (el motorizado de cada salida, «Por recibir» y la barra de arriba)
    { key: "novedades-224", roles: ["Agencia"], Content: Novedades224 },
    // .226: lo de la S1 explicado a las agencias («Por confirmar», la pregunta antes de volver a salir y que una novedad no se pospone)
    { key: "novedades-226", roles: ["Agencia"], Content: Novedades226 },
    // .227: lo de la S10 explicado a las agencias (lo que llega se cuenta y se firma en «Por recibir», y la pregunta del estante)
    { key: "novedades-227", roles: ["Agencia"], Content: Novedades227 },
    // .229: lo de la S5 y la S9 explicado a las agencias (lo que cambia en su cierre: lo retenido y la venta no reportada; y la
    // cuenta de la tienda que recibe el cliente de pago móvil)
    { key: "novedades-229", roles: ["Agencia"], Content: Novedades229 },
    // .230: lo de la S2 explicado a las agencias (la foto de la pieza dañada o del cambio, y lo que decide el dueño, en gris)
    { key: "novedades-230", roles: ["Agencia"], Content: Novedades230 },
    // .231: lo de la S6 y la S7 explicado a las agencias («Mis motorizados» con su nombre y «Sin devolver, no sale»). El acuerdo
    // de la agencia (acuerdo-agencia-1) ya no sale (dueño, 15/12/2026: «No mandes nada de ningún acuerdo, simplemente darles
    // las notificaciones y ya»): si el servidor lo mandara, aquí no está y no se muestra.
    { key: "novedades-231", roles: ["Agencia"], Content: Novedades231 },
    // .276: la checklist de cada pieza (PLAN-CALIDAD-DE-CREATIVOS, paso 4), una para cada rol. Solo a quien ya trabajaba aquí
    { key: "novedades-276-editor", roles: ["Editor de video"], Content: Novedades276Editor, showMe: "/editor" },
    { key: "novedades-276-lider", roles: ["Editor líder"], Content: Novedades276Leader, showMe: "/editor/equipo" },
    // .278: devolver con los mismos puntos de la checklist (PLAN-CALIDAD-DE-CREATIVOS, paso 5)
    { key: "novedades-278-editor", roles: ["Editor de video"], Content: Novedades278Editor, showMe: "/editor" },
    { key: "novedades-278-lider", roles: ["Editor líder"], Content: Novedades278Leader, showMe: "/editor/equipo" },
    // .279: el resto de PLAN-CALIDAD-DE-CREATIVOS (pasos 6 a 22), una sola por rol
    { key: "novedades-279-editor", roles: ["Editor de video"], Content: Novedades279Editor, showMe: "/editor" },
    { key: "novedades-279-lider", roles: ["Editor líder"], Content: Novedades279Leader, showMe: "/editor/equipo" },
    // .315: «Está buena» o «Está mala» en cada pieza que vuelve, y las malas se las lleva el chofer
    { key: "novedades-315", roles: ["Agencia"], Content: Novedades315 },
    // 30/12/2026: las encomiendas salen en dos viajes, uno a MRW y otro a Zoom (el servidor dice a qué agencia le toca)
    { key: "encomiendas-dos-viajes", roles: ["Agencia"], Content: EncomiendasDosViajes, showMe: "/orders", accept: true },
    // 30/12/2026: el fondo de envíos, solo a la agencia que tiene uno (lo dice el servidor)
    { key: "fondo-de-envios", roles: ["Agencia"], Content: FondoDeEnvios, showMe: "/cierres", accept: true },
    // El reseteo del inventario del 23/12/2026: a las agencias y, de las vendedoras, solo a la líder (lo decide el servidor)
    { key: "reseteo-inventario-agencia", roles: ["Agencia"], Content: ReseteoInventarioAgencia },
    { key: "reseteo-inventario-lider", roles: ["Vendedor"], Content: ReseteoInventarioLider },
    // La tarea del líder desde el lunes 28/12/2026: decirle a la IA si acertó (el servidor dice qué días sale)
    { key: "ensena-a-la-ia-lider", roles: ["Editor líder"], Content: EnsenaALaIa },
];

/** De quién ya se sabe que no le queda ningún aviso: la guía de una pantalla espera a eso para no salir debajo. */
export const useAnnouncementsDone = create<{ userId: number | null }>(() => ({ userId: null }));

/** Las claves que esta persona todavía no leyó. null: no llegó la respuesta (no se traba a nadie: se pregunta otra vez después). */
export const fetchPendingAnnouncements = async (): Promise<string[] | null> => {
    const { status, response } = await request("/announcements/pending", "GET");
    if (status !== 200) return null;
    const json = await response.json?.().catch(() => null);

    return Array.isArray(json?.data) ? json.data.filter((k: unknown): k is string => typeof k === "string") : null;
};

/** «Entendido»: queda la constancia en el servidor (dos veces da lo mismo). */
export const markAnnouncementRead = async (key: string): Promise<boolean> => {
    const { status } = await request(`/announcements/${encodeURIComponent(key)}/read`, "POST");

    return status >= 200 && status < 300;
};
