// src/components/store-form/storeForm.ts
// .164: los datos de "Formulario de la tienda" (nuestro formulario de pedido en la landing, con Releasit de respaldo).
// .168: el pago anticipado, la asesora, las encomiendas (MRW y Zoom) y las campañas "Purchase al entregar".
// .223: «La tasa de hoy» y las dos tasas de cada pago por adelantado.
// Ofertas por ciudad (dueño, 15/12/2026): el interruptor y en qué ciudades sale hoy cada oferta.
// La venta extra (dueño, 15/12/2026): la de cada producto, dónde sale hoy y cuántos pedidos la sumaron.
// El formulario sin terminar (5A, dueño 15/12/2026): el interruptor, la tarjeta «Formularios sin terminar» y «↩ Recuperado».
// La 5B: los mensajes de WhatsApp (el interruptor, el tope, el precio, cada mensaje, el costo, el veredicto y las 2 plantillas).
// «Otra tienda» (dueño, 22/12/2026): un producto que se vende en otra tienda de Shopify, con su píxel, su clave y su código.
// Nunca «Agotado» (dueño, 22/12/2026): el interruptor, las ciudades con «Puede mandar encomiendas» y «Hoy sale en» con lo que pasa
// en cada ciudad: a domicilio, por encomienda pagada antes, o sin stock y a «Sin Stock» (stockLines).

import { contrast, mix, readable } from "./landingLook.ts"; // con .ts: así las pruebas de node lo leen sin compilar
import type { ShopifyPermit } from "./shopifyPermit.ts";

/**
 * «Otra tienda»: sus productos y su Meta. En la pantalla, shop_id es null mientras se elige; la clave solo se escribe
 * (capi_token) o se quita (capi_token_clear): el servidor nunca la manda, solo dice si está puesta (capi_set).
 */
export interface StoreFormStore {
    shop_id: number | null;
    product_ids: number[];
    pixel_id: string;
    capi_set: boolean;
    capi_test_code: string;
    /** Cambia cada vez que se guarda otra clave (no dice nada de ella): así se nota si se cambió en otra pantalla. */
    capi_rev?: string | null;
    capi_token?: string;
    capi_token_clear?: boolean;
}

export interface StoreFormSettings {
    enabled: boolean;
    shop_id: number | null;
    product_ids: number[];
    express_usd: number;
    whatsapp_number: string;
    whatsapp_message: string;
    allowed_origins: string[];
    releasit_selector: string;
    pixel_id: string;
    /** La clave de la API de conversiones está puesta (nunca llega a la pantalla). */
    capi_set: boolean;
    capi_test_code: string;
    content_id_format: string;
    content_region: string;
    send_initiate: boolean;
    send_pageview: boolean;
    daily_max: number;
    // .168
    prepaid_enabled: boolean;
    advisor_enabled: boolean;
    courier_enabled: boolean;
    courier_companies: string[];
    courier_origin_city_id: number | null;
    courier_dropoff: Record<string, string>;
    whatsapp_message_prepaid: string;
    whatsapp_message_advisor: string;
    whatsapp_message_courier: string;
    /** .174: lo que cobra MRW o Zoom por envío, en promedio (null = falta): un costo de cada encomienda en «Resto de Venezuela» */
    courier_fee_usd: number | null;
    /** El promedio propio de MRW y de Zoom (null = vale el de las dos). Un servidor sin actualizar no lo manda */
    courier_fee_by_company?: Record<string, number | null>;
    /** Lo que se le paga a la agencia por el viaje de las encomiendas del día (null = su tarifa normal). Un servidor sin actualizar no lo manda */
    courier_trip_usd?: number | null;
    /** 30/12/2026: las encomiendas salen juntas en dos viajes, uno a MRW y otro a Zoom. Un servidor sin actualizar no manda ninguno de los 4 */
    courier_trips_on?: boolean;
    /** Hasta qué hora entra una encomienda en el viaje de ese día («10:00») */
    courier_cutoff?: string;
    /** A qué hora salen («11:00») */
    courier_trip_time?: string;
    /** 1 = lunes … 7 = domingo; los feriados no hay viaje */
    courier_trip_days?: number[];
    /** .242 (negocio-1): un producto «En testeo» sin stock se pide igual (al recibir) y entra a «Sin Stock» */
    testing_no_stock: boolean;
    /** .242 (tienda-5): cuántos pedidos por hora desde una misma conexión (de 10 a 200) */
    ip_hour_max: number;
    /** Ofertas por ciudad: «Las ofertas siguen la ciudad del cliente» (prendido de entrada; apagado, como antes) */
    offers_by_city: boolean;
    /** El formulario sin terminar (5A): «Guardar el formulario sin terminar» (apagado de entrada; sin casilla de permiso) */
    abandoned_on: boolean;
    /** Lo agotado: «Mostrar lo agotado y contar a quien lo quiso» (prendido de entrada; apagado, como antes) */
    show_sold_out: boolean;
    /** Nunca «Agotado»: el interruptor (prendido de entrada). Un servidor de antes no lo manda y no sale en la pantalla */
    never_sold_out?: boolean;
    /** Nunca «Agotado»: las ciudades con «Puede mandar encomiendas», la de siempre primero */
    courier_city_ids?: number[];
    /** «Otra tienda»: hasta 3 (un servidor de antes no la manda y la sección no sale) */
    stores?: StoreFormStore[];
}

/** Lo que se guarda: la clave solo si se escribe una nueva. */
export type StoreFormSettingsInput = Omit<StoreFormSettings, "capi_set"> & { capi_token?: string; capi_token_clear?: boolean };

/** Lo que se está escribiendo en la pantalla. */
export type StoreFormForm = StoreFormSettingsInput & { capi_set: boolean };

export interface StoreFormOffer {
    id?: number;
    units: number;
    discount_pct: number;
    title: string | null;
    badge: string | null;
    is_default: boolean;
    is_active: boolean;
}

/** El estilo del formulario de un producto (dueño, 22/12/2026: «debe parecer algo de una marca profesional»): el de siempre o «Profesional». */
export type StoreFormStyle = "classic" | "pro";

export interface StoreFormDesign {
    /** Un servidor de antes no lo manda: no sale en la pantalla ni se guarda */
    style?: StoreFormStyle;
    texts: Record<string, string>;
    colors: Record<string, string>;
    font: string | null;
    radius: number | null;
    custom_css: string | null;
}

export interface StoreFormProduct {
    id: number;
    name: string;
    shopify_id: string;
    price: number;
    image: string | null;
    page_price: number | null;
    warnings: string[];
    offers: StoreFormOffer[];
    design: StoreFormDesign;
    /** La landing del producto, para «Copiar los colores de mi landing» (null o un servidor de antes = el dueño la pega) */
    landing_url?: string | null;
    cities: { id: number; name: string }[];
    /** .171: desde cuándo manda el Purchase según cómo paga el cliente (null = apagado) */
    purchase_by_payment: string | null;
    /** .172: qué sale hoy en el formulario: cada ciudad y la de las encomiendas, con lo que puede entregar (ok = sale).
     * .242: testing = está «En testeo» con el ajuste prendido (donde no hay stock se pide igual, al recibir) */
    stock: StoreFormStock;
    /** La venta extra: la guardada (null = no tiene), dónde sale hoy y cuántos pedidos de los últimos 30 días la sumaron */
    extra?: StoreFormExtra | null;
    extra_today?: { cities: { name: string; ok: boolean }[]; courier: { name: string; ok: boolean } | null } | null;
    extra_stats?: { with: number; total: number };
}

/** La venta extra de un producto (una, sin tallas): su producto, unidades, % y «Activa», con su precio y su costo. */
export interface StoreFormExtra {
    product_id: number;
    name: string;
    image: string | null;
    price: number;
    units: number;
    discount_pct: number;
    title: string | null;
    is_active: boolean;
    /** el precio de una unidad con el descuento */
    unit_usd: number;
    /** el costo de su última compra (null = sin compra registrada) */
    cost_usd: number | null;
    /** lo que se gana por unidad (negativo: se pierde y no sale) */
    margin_usd: number | null;
    /** por qué no sale hoy (null = puede salir) */
    problem: string | null;
}

/**
 * «Hoy sale en». Nunca «Agotado»: couriers = todas las ciudades que mandan encomiendas, la de siempre primero (courier es la de
 * siempre); sizes = tiene tallas (los números son los de la talla que más hay); never_sold_out = todas sus ciudades salen, según
 * lo que haya (false en un producto «En testeo»). Un servidor de antes no manda esas tres.
 */
export interface StoreFormStock {
    cities: StockPlace[];
    courier: StockPlace | null;
    couriers?: StockPlace[];
    sizes?: boolean;
    never_sold_out?: boolean;
    testing?: boolean;
}

export interface StockPlace {
    name: string;
    ok: boolean;
    units: number;
}

/** .168: una oficina de MRW o Zoom donde el cliente retira su encomienda. */
export interface CourierOffice {
    id: number;
    company: string;
    state: string;
    city: string | null;
    name: string;
    address: string | null;
    code: string;
    is_active: boolean;
    source: string;
}

/** .171: un lado del experimento (antes o ahora), con días ya cerrados. */
export interface ExperimentArm {
    spend: number;
    orders: number;
    delivered: number;
    closed: number;
    revenue: number;
    effectiveness: number | null;
    /** cuánto de lo vendido (los entregados) se fue en publicidad, en % */
    ad_share: number | null;
    cost_per_delivered: number | null;
    profit_per_day: number | null;
}

/** .171: lo de ahora, con lo que solo se sabe del formulario */
export interface ExperimentNow extends ExperimentArm {
    meta_sees: number | null;
    prepaid: number;
    courier: number;
    advisor: number;
    /** [Purchase que llegaron a Meta al entregar, entregados que no habían pagado antes] */
    purchase_on_delivery: [number, number];
}

export type StoreFormExperiment = { active: false }
    | { active: true; product: string; from: string; to: string; days: number; after: ExperimentNow; verdict: { key: string; text: string };
        basis: "own" | "launches" | null; before: (ExperimentArm & { from?: string; to?: string; products?: number }) | null };

export interface StoreFormKpi {
    key: string;
    label: string;
    value: number | null;
    base: number | null;
    goal: string;
    state: "ok" | "bad" | "wait" | "info";
    unit: string;
    note: string | null;
    /** El detalle en filas cortas; `sub`, dentro de la de arriba. Un servidor de antes no las manda */
    rows?: { label: string; value: string; sub?: boolean }[];
}

/** «¿Funciona?» de un producto: desde cuándo se cuenta y con qué se compara */
export interface StoreFormKpis {
    kpis: StoreFormKpi[];
    verdict: { key: string; text: string };
    window: { days: number; orders: number; releasit?: number };
}
export interface StoreFormProductKpis extends StoreFormKpis {
    id: number;
    name: string;
    count: {
        /** counting: se está contando · stopped: el formulario ya no está en la página · waiting: todavía no · no_ads: sin anuncios */
        status: "counting" | "stopped" | "waiting" | "no_ads";
        /** waiting: ningún día llegó a las visitas que hacen falta */
        few?: boolean;
        from: string;
        to: string | null;
        until: string;
        fails_from: string;
        auto: string | null;
        manual: boolean;
        basis: "own" | "launches";
        base_from: string | null;
        base_to: string | null;
    };
}

export const dm = (d: string) => d.slice(5, 10).split("-").reverse().join("/");

/** De qué días son los números de un producto, en una línea */
export const countText = ({ count: c, window: w }: StoreFormProductKpis): string => {
    if (c.status === "waiting" || c.status === "no_ads") return c.fails_from === c.from ? `Sus pedidos y sus fallas, desde el ${dm(c.from)}.`
        : `Sus pedidos, desde el ${dm(c.from)}. Las fallas de «Técnico», desde el ${dm(c.fails_from)}.`;
    const from = `Cuenta desde el ${dm(c.from)}${c.manual ? " (la pusiste tú)" : ""}`;
    const fails = `Las fallas de «Técnico» van desde el ${dm(c.fails_from)}${c.status === "counting" ? " y con hoy" : ""}.`;
    if (w.days === 0) return `${from}, con días terminados. ${fails}`;
    return `${from}${c.until > c.from ? ` hasta el ${dm(c.until)}` : ""}, solo días terminados con anuncios. ${fails}`;
};

/** Con qué se compara */
export const countBasis = ({ name, count: c }: StoreFormProductKpis): string => (c.basis === "own" && c.base_from && c.base_to
    ? `Contra ${name} antes del formulario, del ${dm(c.base_from)} al ${dm(c.base_to)}` : "Contra tus productos con Releasit en su arranque");

export interface StoreFormOrder {
    id: number;
    order_id: number;
    name: string | null;
    at: string | null;
    product: string | null;
    units: number;
    total_bs: number | null;
    total_usd: number;
    express: boolean;
    city: string | null;
    status: string | null;
    capi: string | null;
    whatsapp: boolean;
    // .168
    payment: "cod" | "pago_movil" | "asesora";
    /** Pagó por adelantado y pasó a efectivo: ya no está «Ya pagó», se cobra al entregar */
    to_cash?: boolean;
    purchase_mode: "order" | "delivery";
    placed: string | null;
    purchase_sent_at: string | null;
    courier: string | null;
    confirm: string | null;
    after_hours: boolean;
    // .223: la tasa de la landing con que pagó, la Binance del sistema de ese momento (null = de antes de la .223; 0 = no
    // había), cuánto se alejan y, si fue más de 5 % en un pago por adelantado, si falta revisarlo o ya se revisó.
    // .234: «pending» hasta que el Admin apruebe el pago («Aprobar el pago»), en cualquier modo de la revisión
    rate: number | null;
    system_rate: number | null;
    rate_gap_pct: number | null;
    rate_review: "pending" | "done" | null;
    // .223 (tienda-3): por qué Meta no recibió el "pedido hecho", y si es de los últimos 10 minutos (todavía se está
    // mandando por la cola; lo calcula el servidor)
    placed_error: string | null;
    recent: boolean;
    /** La venta extra: el cliente la sumó en el formulario */
    extra?: boolean;
    /** El formulario sin terminar: volvió por el mensaje de WhatsApp y pidió («↩ Recuperado») */
    recovered?: boolean;
    /** «Otra tienda»: si la tienda de este pedido tiene píxel y clave, si tiene código de prueba, y su nombre */
    capi_on?: boolean;
    capi_test?: boolean;
    shop?: string | null;
}

/**
 * El formulario sin terminar (5A): la tarjeta «Formularios sin terminar», de los últimos 7 días, sin datos personales. drafts =
 * escribieron su nombre y su WhatsApp; abandoned = se fueron (15 minutos sin tocarlo y sin pedido); recovered = volvieron por un
 * mensaje (0 hasta que se prendan los mensajes); no_message = se fueron sin recibir ningún mensaje (hoy, todos); came_back = de
 * esos, volvieron solos y pidieron; ordered_first = pidieron sin irse; blocked = tocaron «Confirmar» y no entraron (no son un
 * abandono) y blocked_ordered = de esos, pidieron después. 2C (formulario en 2 pasos), aparte: pay_reached = llegaron al pago
 * (al paso 2, «Realiza tu pago»); pay_left = de esos, se fueron sin terminar (pueden haber pagado; también están en abandoned) y
 * pay_left_ordered = de esos, pidieron después (también en came_back); pay_blocked = llegaron al pago, tocaron «Confirmar» y no
 * entraron (también en blocked; los que más probablemente pagaron) y pay_blocked_ordered = de esos, pidieron después. Solo
 * números: la tarjeta no da nombres ni teléfonos. Un servidor de antes no los manda.
 */
export interface StoreFormAbandoned {
    on: boolean;
    days: number;
    drafts: number;
    abandoned: number;
    recovered: number;
    no_message: number;
    came_back: number;
    ordered_first: number;
    blocked: number;
    blocked_ordered: number;
    pay_reached?: number;
    pay_left?: number;
    pay_left_ordered?: number;
    pay_blocked?: number;
    pay_blocked_ordered?: number;
}
/** Un mensaje del formulario sin terminar (5B), de los últimos 7 días: cuántos salieron, llegaron, se leyeron, tocaron el botón, dijeron «No, gracias» y pidieron. */
export interface StoreFormAbandonedMessage {
    n: number;
    template: string;
    sent: number;
    delivered: number;
    read: number;
    clicked: number;
    no_thanks: number;
    ordered: number;
}

/**
 * El formulario sin terminar (5B): los mensajes de WhatsApp (n8n le escribe; el sistema decide si sale). on = «Escribirle por
 * WhatsApp (n8n)» (apagado de entrada); brake = el freno que lo apagó solo; templates = las 2 plantillas de Meta, con su texto
 * exacto y si están «Activa»; by_message = cada mensaje; cost = lo que costaron con el precio por mensaje que pone el dueño
 * (USD, de su factura de Meta); verdict = el grupo sin mensajes contra el que recibe (pregunta 3); n8n = si el flujo está
 * conectado en «Webhooks (n8n)» y cuántos avisados en horario hace más de 1 hora no recibieron el mensaje 1 (n8n no manda).
 * Sin nombres ni teléfonos.
 */
export interface StoreFormAbandonedWhatsapp {
    on: boolean;
    since: string | null;
    brake: { at: string; reason: string; text: string } | null;
    control_on: boolean;
    daily_max: number;
    today: number;
    price_usd: number | null;
    quality: string | null;
    templates: { n: number; name: string; when: string; text: string; active: boolean; status: string }[];
    buttons: string[];
    back_url: string;
    notified: number;
    control: number;
    messaged: number;
    recovered: number;
    by_message: StoreFormAbandonedMessage[];
    cost: { sent: number; total_usd: number | null; per_recovered_usd: number | null };
    verdict: {
        ready: boolean; control: number; control_target: number; control_assigned: number; control_back: number; messaged: number; messaged_sent: number;
        messaged_back: number; control_rate: number | null; messaged_rate: number | null; per_100: number | null; better: boolean | null;
    };
    n8n: { connected: boolean; stuck: number };
}

/** .223: «La tasa de hoy»: la última tasa que mandó tu landing al lado de la Binance del sistema. */
export interface StoreFormRateCheck {
    page: number | null;
    /** "2026-12-14 10:42:00", hora de Venezuela */
    page_at: string | null;
    system: number;
    gap_pct: number | null;
    off: boolean;
    max_pct: number;
}

/** .181: una plantilla de Meta de los casos nuevos: su nombre exacto, cuándo sale y su texto (con {{1}}, {{2}}…). */
export interface StoreFormTemplate {
    name: string;
    when: string;
    text: string;
    examples: string[];
}

export interface StoreFormData {
    settings: StoreFormSettings;
    shops: { id: number; name: string; shopify_domain: string | null }[];
    /** La venta extra: sizes = tiene tallas (no se puede elegir); cost = el de su última compra (null = sin compra) */
    products: { id: number; name: string; shopify_id: string; price: number; image: string | null; sizes?: boolean; cost?: number | null }[];
    selected: StoreFormProduct[];
    orders: StoreFormOrder[];
    /** Arriba, los del primer producto (lo que mandaba un servidor de antes); products, los de cada uno */
    kpis: StoreFormKpis & { products?: StoreFormProductKpis[] };
    base_url: string;
    texts: Record<string, string>;
    /** «Profesional»: de qué texto de siempre toma cada uno el suyo si el dueño lo cambió, y cuáles se pueden dejar vacíos */
    text_from?: Record<string, string>;
    text_optional?: string[];
    colors: Record<string, string>;
    formats: Record<string, string>;
    rate: number;
    /** .223 */
    rate_check: StoreFormRateCheck;
    /** «Otra tienda»: la tasa que mandó la landing de cada una */
    store_rate_checks?: (StoreFormRateCheck & { shop_id: number; shop: string | null })[];
    // .168
    cod_cities: { id: number; name: string }[];
    /** Nunca «Agotado»: las marcadas con «Puede mandar encomiendas» que hoy no tienen agencia ni centro */
    courier_cities_off?: { id: number; name: string }[];
    couriers: string[];
    offices: { company: string; total: number; active: number }[];
    messages: Record<string, string>;
    /** .181: lo que le escribe el sistema al cliente de los casos nuevos, siempre con estas plantillas de Meta */
    templates: StoreFormTemplate[];
    experiment: StoreFormExperiment;
    /** El formulario sin terminar (5A): la tarjeta (un servidor de antes no la manda) */
    abandoned?: StoreFormAbandoned;
    /** La 5B: los mensajes de WhatsApp (null si Meta no contestó; un servidor de antes no la manda) */
    abandoned_whatsapp?: StoreFormAbandonedWhatsapp | null;
    /** El permiso de Shopify de cada dominio, sin la firma (null si falló; un servidor de antes no lo manda) */
    shopify_permits?: ShopifyPermit[] | null;
}

/** «Otra tienda»: cuántas caben (el mismo tope del servidor). */
export const MAX_STORES = 3;

/** El nombre de una tienda (sin elegir o borrada, el de respaldo). */
export const shopName = (shops: StoreFormData["shops"], id: number | null, fallback: string) => shops.find((s) => s.id === id)?.name ?? fallback;

/** Lo guardado, listo para editar: las claves siempre vacías. */
export const formOf = (s: StoreFormSettings): StoreFormForm => ({ ...s, capi_token: "", ...(s.stores ? { stores: s.stores.map((x) => ({ ...x, capi_token: "" })) } : {}) });

/** ¿Cambió algo de las otras tiendas? Cuenta escribir una clave o marcar «Quitar la clave puesta». */
export const storesChanged = (stores: StoreFormStore[] = [], saved: StoreFormStore[] = []): boolean => {
    const plain = (list: StoreFormStore[]) => JSON.stringify(list.map((x) => [x.shop_id, [...x.product_ids].sort((a, b) => a - b), x.pixel_id, x.capi_test_code]));
    return plain(stores) !== plain(saved) || stores.some((x) => !!x.capi_token || !!x.capi_token_clear);
};

/** ¿Hay algo sin guardar? Las claves se miran aparte: cuenta escribir una o marcar «Quitar la clave puesta». */
export const settingsChanged = (form: StoreFormForm, saved: StoreFormSettings): boolean => {
    const plain = (s: StoreFormForm | StoreFormSettings) => JSON.stringify({ ...s, capi_token: undefined, capi_token_clear: undefined, stores: undefined,
        courier_city_ids: s.courier_city_ids && [...s.courier_city_ids].sort((a, b) => a - b) }); // desmarcar y volver a marcar no es un cambio
    return plain(form) !== plain(saved) || !!form.capi_token || !!form.capi_token_clear || storesChanged(form.stores, saved.stores);
};

/**
 * Lo que se manda al guardar. Las otras tiendas, solo si se tocaron: una pantalla abierta desde antes no borra la que se agregó en
 * otra (sin «stores», el servidor deja las guardadas); si se tocaron, van también las que esta pantalla conocía, con lo suyo
 * (stores_loaded), y el servidor pide recargar si algo ya cambió. La clave, solo si se escribió una o se quita.
 */
export const settingsPayload = (form: StoreFormForm, saved: StoreFormSettings) => ({
    ...form,
    ...(storesChanged(form.stores, saved.stores) ? {
        stores: form.stores?.map((x) => ({
            shop_id: x.shop_id, product_ids: x.product_ids, pixel_id: x.pixel_id, capi_test_code: x.capi_test_code,
            ...(x.capi_token?.trim() ? { capi_token: x.capi_token.trim() } : x.capi_token_clear ? { capi_token_clear: true } : {}),
        })),
        stores_loaded: (saved.stores ?? []).map((x) => ({
            shop_id: x.shop_id, product_ids: x.product_ids, pixel_id: x.pixel_id, capi_set: x.capi_set, capi_test_code: x.capi_test_code, capi_rev: x.capi_rev ?? null,
        })),
    } : { stores: undefined }), // undefined no viaja en el JSON
});

/** Nunca «Agotado»: marcar o desmarcar «Puede mandar encomiendas» en una ciudad (la de siempre no se desmarca). */
export const toggleCourierCity = <T extends StoreFormSettingsInput>(form: T, id: number, on: boolean): T => {
    const ids = (form.courier_city_ids ?? []).filter((x) => x !== id);
    return id === form.courier_origin_city_id ? form : { ...form, courier_city_ids: on ? [...ids, id] : ids };
};

/**
 * Nunca «Agotado»: cambiar «Las encomiendas salen de». La nueva va marcada y primero. La de antes, si era la única, no se queda
 * marcada (como en el servidor): estaba marcada sola por ser la de siempre, nadie la eligió.
 */
export const withOrigin = <T extends StoreFormSettingsInput>(form: T, id: number | null): T => {
    const next = { ...form, courier_origin_city_id: id };
    if (!form.courier_city_ids) return next; // un servidor de antes
    const only = form.courier_city_ids.length === 1 && form.courier_city_ids[0] === form.courier_origin_city_id;
    const rest = only ? [] : form.courier_city_ids.filter((x) => x !== id);
    return { ...next, courier_city_ids: id === null ? rest : [id, ...rest] };
};

/** De qué tienda ya hay píxel, clave y código guardados: las otras y «Tu tienda» (por si pasa a ser otra tienda). */
export const savedMeta = (s: StoreFormSettings): StoreFormStore[] => [
    ...(s.stores ?? []), { shop_id: s.shop_id, product_ids: [], pixel_id: s.pixel_id, capi_set: s.capi_set, capi_test_code: s.capi_test_code },
];

/** La otra tienda guardada que ahora se eligió como «Tu tienda» (al guardar, trae lo suyo a «Meta»); null si no pasa eso. */
export const promotedStore = (form: StoreFormForm, saved: StoreFormSettings): StoreFormStore | null =>
    (form.shop_id !== saved.shop_id && saved.stores?.find((x) => x.shop_id === form.shop_id)) || null;

/** El nombre de cada producto; si dos se llaman igual, con el final de su número de Shopify, para saber cuál es cuál. */
export const productNames = (products: Pick<StoreFormProduct, "id" | "name" | "shopify_id">[]): Map<number, string> => {
    const times = new Map<string, number>();
    products.forEach((p) => times.set(p.name, (times.get(p.name) ?? 0) + 1));
    return new Map(products.map((p) => [p.id, (times.get(p.name) ?? 0) > 1 ? `${p.name} (Shopify termina en ${p.shopify_id.slice(-6)})` : p.name]));
};

/**
 * Cambiar la tienda de una «Otra tienda»: el píxel, la clave y el código son de cada tienda y no pasan a otra. Si la elegida ya
 * estaba guardada, vuelve lo suyo (el servidor conserva su clave); si todavía no había ninguna elegida, queda lo escrito y lo
 * guardado solo llena lo vacío.
 */
export const withShop = (x: StoreFormStore, shop_id: number, saved: StoreFormStore[]): StoreFormStore => {
    if (x.shop_id === shop_id) return x;
    const old = saved.find((s) => s.shop_id === shop_id);
    if (x.shop_id === null) {
        return !old ? { ...x, shop_id } : { ...x, shop_id, pixel_id: x.pixel_id || old.pixel_id, capi_set: old.capi_set, capi_test_code: x.capi_test_code || old.capi_test_code };
    }
    if (old) return { ...x, shop_id, pixel_id: old.pixel_id, capi_set: old.capi_set, capi_test_code: old.capi_test_code, capi_token: "", capi_token_clear: false };
    return { ...x, shop_id, pixel_id: "", capi_set: false, capi_test_code: "", capi_token: "", capi_token_clear: false };
};

/** Lo que falta para poder guardar las otras tiendas (null = nada). */
export const storesProblem = (stores: StoreFormStore[], shops: StoreFormData["shops"]): string | null => {
    if (stores.some((x) => x.shop_id === null)) return "En «Otra tienda», elige cuál es la tienda (o quítala).";
    const empty = stores.find((x) => x.product_ids.length === 0);
    return empty ? `En «Otra tienda», elige qué productos se venden en ${shopName(shops, empty.shop_id, "esa tienda")} (o quítala).` : null;
};

/** Por qué a Meta no le llega nada de una tienda (null = tiene píxel y clave). */
export const storeMetaMissing = (x: StoreFormStore, name: string): string | null => {
    const key = !!x.capi_token?.trim() || (x.capi_set && !x.capi_token_clear);
    if (x.pixel_id && key) return null;
    const what = !x.pixel_id && !key ? "faltan el número del píxel y la clave" : !key ? "falta la clave" : "falta el número del píxel";
    return `A Meta no le llega la compra de los pedidos de ${name} desde el sistema: ${what}. No se manda al píxel de ninguna otra tienda.`;
};

/** Los códigos del mensaje de WhatsApp (los mismos de Releasit). */
export const WA_CODES: [string, string][] = [
    ["{first_name}", "nombre"], ["{last_name}", "apellido"], ["{order_id}", "el pedido (WEB-12)"], ["{order_total}", "el total en $"],
    ["{product_title}", "el producto"], ["{product_quantity}", "las unidades"], ["{products_summary_with_quantity}", "producto × unidades"],
    ["{phone}", "su teléfono"], ["{address}", "su dirección"], ["{address2}", "puntos de referencia"], ["{province}", "su estado o ciudad"],
];

/** Para qué es cada texto del formulario (en el editor de diseño). */
export const TEXT_LABELS: Record<string, string> = {
    title: "Título", title_courier: "Título, si va por encomienda y el tuyo habla de pagar al recibir", step_offer: "Paso: la oferta", step_data: "Paso: tus datos", step_delivery: "Paso: entrega y pago", step_confirm: "Paso: confirmar",
    size_label: "Talla", size_placeholder: "Talla: antes de elegirla", size_sold_out: "Talla sin stock (al lado de su nombre)",
    offer_not_here: "Oferta que no hay en su ciudad ({lugar})", offer_changed: "Aviso: le cambiamos la oferta ({lugar}, {oferta})",
    offer_not_here_size: "Oferta que no hay en su talla ({talla})", offer_changed_size: "Aviso: le cambiamos la oferta por su talla ({talla}, {oferta})",
    size_not_here: "Aviso: su talla no está en su ciudad ({talla}, {lugar})", place_courier: "Cómo se llama la encomienda en los avisos",
    size_sold_out_msg: "Talla agotada: aviso al tocarla", where_sold_out: "Ciudad sin stock (al lado de su nombre)",
    where_sold_out_msg: "Ciudad agotada: aviso ({ciudad})", where_sold_out_courier: "Ciudad agotada: ofrece la encomienda",
    // Nunca «Agotado» (dueño, 22/12/2026)
    courier_city_notice: "Ciudad con delivery que hoy va por encomienda ({ciudad})", courier_changed_offer: "Aviso: con esa oferta va por encomienda ({oferta})",
    courier_changed_size: "Aviso: con esa talla va por encomienda ({talla})", courier_state_label: "Encomienda: su estado (etiqueta)",
    courier_state_placeholder: "Encomienda: su estado (ejemplo)", size_not_shipped: "Aviso: esa talla no se puede enviar al resto del país ({talla})",
    courier_gone: "Aviso: ya no se puede enviar a ese lugar", courier_try_city: "Encomienda: vive cerca de una ciudad con delivery ({ciudad})",
    courier_try_city_button: "Encomienda: botón para recibirlo en su dirección", stock_changed: "Al confirmar: cambió su entrega", stock_retry: "Al confirmar: que lo intente otra vez",
    extra_gone: "Al confirmar: la venta extra ya no está ({extra})", pay_seen: "Ya vio la cuenta y cambió a algo que se paga al recibir",
    pay_not_now: "Esa forma de pago se apagó mientras llenaba", pay_not_now_paid: "Esa forma de pago se apagó y pudo haber pagado",
    courier_sold_out: "Encomienda sin stock (opción)", courier_sold_out_msg: "Encomienda agotada: aviso",
    name_label: "Nombre (etiqueta)", name_placeholder: "Nombre (ejemplo)", phone_label: "WhatsApp (etiqueta)", phone_placeholder: "WhatsApp (ejemplo)",
    phone_hint: "WhatsApp (debajo)", where_label: "Estado o ciudad (etiqueta)", where_placeholder: "Estado o ciudad (ejemplo)", where_group_cod: "Grupo: delivery a domicilio",
    where_group_courier: "Grupo: resto del país", delivery_wait_title: "Antes de elegir el estado (título)", delivery_wait: "Antes de elegir el estado", cod_notice: "Aviso a domicilio ({ciudad})",
    address_label: "Dirección (etiqueta)", address_placeholder: "Dirección (ejemplo)", reference_placeholder: "Puntos de referencia (ejemplo)",
    pay_label: "Pago: pregunta", pay_label_one: "Pago: título si solo hay una forma", pay_cod: "Pago: al recibir", pay_cod_note: "Pago: al recibir (debajo)", pay_now: "Pago: ahora", pay_now_note: "Pago: ahora (debajo)",
    courier_notice: "Aviso de encomienda ({estado})", courier_company_label: "Encomienda: empresa", courier_free: "Encomienda: precio del envío",
    courier_office_label: "Encomienda: oficina ({empresa})", courier_office_placeholder: "Encomienda: oficina (ejemplo)", courier_office_hint: "Encomienda: ayuda de la oficina",
    courier_office_none: "Encomienda: sin oficinas en su estado ({estado}, {empresa})", courier_office_all: "Encomienda: ver otros estados", courier_office_missing: "Encomienda: no encuentro mi oficina",
    courier_office_text_placeholder: "Encomienda: oficina escrita (ejemplo)", courier_office_loading: "Encomienda: buscando las oficinas", courier_id_label: "Encomienda: cédula", courier_id_placeholder: "Encomienda: cédula (ejemplo)",
    courier_other: "Encomienda: ¿retira otra persona?", courier_name_label: "Encomienda: nombre de quien retira", courier_phone_label: "Encomienda: teléfono de quien retira",
    pay_courier_now: "Encomienda: pagar ahora", pay_courier_now_note: "Encomienda: pagar ahora (debajo)", pay_advisor: "Encomienda: con asesora",
    pay_advisor_note: "Encomienda: con asesora (debajo)", pm_title: "Pago móvil: título", pm_amount: "Pago móvil: monto", pm_copy: "Pago móvil: copiar",
    pm_copied: "Pago móvil: copiado", pm_loading: "Pago móvil: cargando", pm_error: "Pago móvil: error", pm_retry: "Pago móvil: botón para intentar de nuevo", receipt_label: "Comprobante: nombre",
    receipt_button: "Comprobante: botón", receipt_change: "Comprobante: cambiar foto", receipt_loading: "Comprobante: preparando la foto",
    receipt_ready: "Comprobante: foto lista (lo oye el lector de pantalla)", receipt_note: "Comprobante: nota", subtotal: "Subtotal", delivery: "Delivery",
    shipping_start: "Envío, antes de elegir el estado", courier_shipping: "Envío por encomienda", shipping_price: "Precio del envío", total: "Total", express_title: "Delivery Express ({precio} = su precio)",
    express_note: "Delivery Express (debajo)", button: "Botón", button_note: "Botón (debajo) al recibir", button_note_prepaid: "Botón (debajo) si pagó",
    button_note_advisor: "Botón (debajo) con asesora", footnote: "Nota al pie", saving: "Lo que ahorra ({ahorro})", thanks_title: "Gracias ({pedido} = WEB-12)",
    thanks_text: "Gracias (texto)", thanks_text_plain: "Gracias, sin WhatsApp (texto)", thanks_prepaid_title: "Gracias si pagó ({pedido})", thanks_prepaid_open: "Gracias si pagó (tienda abierta)",
    thanks_prepaid_closed: "Gracias si pagó (tienda cerrada: {horario} y {cuando})", thanks_advisor: "Gracias con asesora", thanks_advisor_closed: "Gracias con asesora (tienda cerrada: {cuando})", thanks_go_whatsapp: "Gracias: pasa a WhatsApp",
    thanks_button: "Botón de WhatsApp", repeat_text: "Vuelve y ya había pedido ({pedido})", repeat_done_text: "Si lo vuelve a enviar igual ({pedido})", repeat_changed_text: "Si lo vuelve a enviar con cambios ({pedido})",
    send_failed: "No se pudo enviar", send_failed_paid: "No se pudo enviar y ya subió su comprobante", send_busy: "Su conexión mandó muchos pedidos",
    send_contact: "No se envía: tu número ({numero})", send_contact_button: "No se envía: botón de WhatsApp",
    send_contact_message_check: "No se envía y no hay comprobante: su mensaje ({nombre}, {telefono}, {oferta}, {talla}, {entrega}, {monto})",
    send_contact_message: "Pagó y no se envía: su mensaje ({nombre}, {telefono}, {oferta}, {talla}, {entrega}, {monto})",
    error_required: "Error: falta un dato", error_size: "Error: falta la talla", error_name: "Error: falta el nombre", error_address: "Error: falta la dirección",
    error_state: "Error: falta su estado (encomienda)", error_company: "Error: falta la empresa de envío", error_phone: "Error: el WhatsApp",
    error_where: "Error: el estado o ciudad", error_receipt: "Error: falta el comprobante", error_id: "Error: la cédula", error_office: "Error: la oficina", error_stock: "Error: se agotó en su ciudad ({ciudad})",
    extra_box: "Venta extra: la casilla ({titulo}, {precio})", extra_sum: "Venta extra: su fila en el resumen", error_extra: "Error: se agotó la venta extra ({extra})",
    // El formulario en 2 pasos (2B): lo que ve quien paga por adelantado
    step_pay: "Paso 2: su título", continue_button: "Paso 1: botón «continuar al pago»", continue_note: "Paso 1: debajo del botón",
    continue_checking: "Paso 1: el botón mientras revisa", back_button: "Paso 2: volver a sus datos", pay_summary: "Paso 2: su pedido ({oferta}, {talla})",
    pay_summary_where: "Paso 2: dónde lo recibe ({lugar})", pay_step_1: "Paso 2: cómo pagar (1)", pay_step_2: "Paso 2: cómo pagar (2, sus datos quedan guardados)",
    pay_step_3: "Paso 2: cómo pagar (3)", pay_back: "Paso 2: volvió de su banco", payer_phone_label: "Teléfono del pago (etiqueta)", payer_phone_placeholder: "Teléfono del pago (ejemplo)",
    payer_phone_same: "Teléfono del pago: es su mismo WhatsApp", button_sending: "Botón mientras envía",
    pay_amount_changed: "El monto cambió después de la foto ({pagado}, {ahora})", pay_amount_moved: "Volvió y el monto se actualizó ({antes}, {ahora})",
    pay_receipt_kept: "Subió la foto y eligió pagar al recibir", pay_maybe_sent: "Lo envió hace más de 30 minutos sin respuesta",
    error_payer_phone: "Error: el teléfono del pago", error_receipt_file: "Error: la foto no sirve", error_not_receipt: "Error: la foto no es un comprobante", receipt_checking: "Mientras se revisa la foto",
    pay_help: "No puede con el comprobante: la ayuda", pay_help_button: "No puede con el comprobante: el botón",
    // La cuenta, copiar todo y «Qué pasa después» (dueño, 22/12/2026), en los dos estilos
    pay_total: "La cuenta: el total", copy_all: "Botón de copiar todos los datos", copy_failed: "Aviso: el teléfono no dejó copiar",
    next_title: "Qué pasa después: título", next_receipt: "Qué pasa después: el comprobante", next_receipt_note: "Qué pasa después: el comprobante (debajo)",
    next_check: "Qué pasa después: validan su pago", next_check_note: "Qué pasa después: validan su pago (debajo)",
    next_check_moved: "Qué pasa después: validan su pago, si el monto cambió mientras pagaba (debajo)", next_home: "Qué pasa después: a domicilio",
    next_home_note: "Qué pasa después: a domicilio (debajo)", next_courier: "Qué pasa después: encomienda ({empresa})",
    next_courier_note: "Qué pasa después: encomienda (debajo)", done_receipt: "Gracias: comprobante recibido", done_receipt_note: "Gracias: comprobante recibido (debajo: {monto})",
    done_order: "Gracias al recibir: pedido recibido", done_order_note: "Gracias al recibir: pedido recibido (debajo: {pedido})",
    done_confirm: "Gracias al recibir: confirma por WhatsApp", done_confirm_note: "Gracias al recibir: confirma por WhatsApp (debajo)",
    done_home_note: "Gracias al recibir: se lo llevamos (debajo)",
    // El estilo «Profesional»
    pro_title: "Título", pro_sub_start: "Debajo del título, antes de elegir el lugar",
    pro_sub_start_cities: "Debajo del título, antes de elegir el lugar, si hay en todas tus ciudades ({ciudades})", pro_sub: "Debajo del título, si puede elegir cómo pagar", pro_sub_cod: "Debajo del título, si solo paga al recibir",
    pro_sub_courier: "Debajo del título, si va por encomienda ({empresa})", pro_guarantee: "Tu garantía, con su ✓ (opcional)", pro_support: "Cómo lo atiendes, con su ✓",
    pro_no_charge: "Debajo de «Continuar al pago»", pro_continue: "Botón para seguir al pago", pro_button: "Botón para confirmar",
    pro_button_cod: "Debajo del botón, al recibir", pro_button_advisor: "Debajo del botón, con asesora", pro_phone_label: "WhatsApp (etiqueta)",
    pro_phone_placeholder: "WhatsApp (ejemplo)", pro_where_label: "Estado o ciudad (etiqueta)", pro_address_label: "Dirección (etiqueta)",
    pro_address_placeholder: "Dirección (ejemplo)", pro_reference_label: "Punto de referencia (etiqueta)", pro_reference_placeholder: "Punto de referencia (ejemplo)",
    pay_why_title: "Ventajas de pagar ahora (a domicilio): título", pay_why_1: "Ventajas de pagar ahora: primera", pay_why_2: "Ventajas de pagar ahora: segunda", pay_why_3: "Ventajas de pagar ahora: tercera",
    pro_pay_cod: "Pago: al recibir", pro_pay_cod_note: "Pago: al recibir (debajo)", pro_pay_now: "Pago: ahora", pro_pay_now_note: "Pago: ahora (debajo)",
    pro_express: "Delivery Express", pro_express_note: "Delivery Express (debajo)", pro_step_pay: "Avance: el nombre del paso 2", pro_pay_title: "Paso 2: su título",
    pro_copy_title: "Paso 2: copiar los datos", pro_photo_title: "Paso 2: subir el comprobante", pro_photo: "Paso 2: botón de la foto",
    pro_photo_note: "Paso 2: botón de la foto (debajo)", pro_thanks_title: "Gracias", pro_thanks_prepaid_title: "Gracias si pagó",
    pro_thanks_order: "El número de su pedido ({pedido})", pro_thanks_check: "Si pagó: validan su pago", pro_thanks_check_note: "Si pagó: validan su pago (debajo)",
};

/**
 * «Cada producto» › «Textos» (dueño, 21/12/2026): los textos del formulario en grupos, en el orden en que el cliente los ve.
 * Un texto que no esté en ningún grupo (por ejemplo, uno que se agregue más adelante en el servidor) sale en «Otros», para
 * que nunca se esconda (textGroups).
 */
export const TEXT_GROUPS: { name: string; keys: string[] }[] = [
    // Los de «Profesional» van primero: solo salen con ese estilo (shownTexts)
    { name: "Profesional: título, confianza y botones", keys: ["pro_title", "pro_sub_start", "pro_sub_start_cities", "pro_sub", "pro_sub_cod", "pro_sub_courier", "pro_guarantee", "pro_support",
        "pro_no_charge", "pro_continue", "pro_button", "pro_button_cod", "pro_button_advisor"] },
    { name: "Profesional: tus datos y forma de pago", keys: ["pro_phone_label", "pro_phone_placeholder", "pro_where_label", "pro_address_label",
        "pro_address_placeholder", "pro_reference_label", "pro_reference_placeholder", "pro_pay_cod", "pro_pay_cod_note", "pro_pay_now", "pro_pay_now_note",
        "pro_express", "pro_express_note"] },
    { name: "Profesional: el pago y gracias", keys: ["pro_step_pay", "pro_pay_title", "pro_copy_title", "pro_photo_title", "pro_photo", "pro_photo_note",
        "pro_thanks_title", "pro_thanks_prepaid_title", "pro_thanks_order", "pro_thanks_check", "pro_thanks_check_note"] },
    { name: "Título y pasos", keys: ["title", "title_courier", "step_offer", "step_data", "step_delivery", "step_confirm"] },
    { name: "Ofertas y tallas", keys: ["saving", "size_label", "size_placeholder", "size_sold_out", "size_sold_out_msg", "offer_not_here", "offer_changed", "offer_not_here_size",
        "offer_changed_size", "size_not_here", "size_not_shipped"] },
    { name: "Tus datos y entrega", keys: ["name_label", "name_placeholder", "phone_label", "phone_placeholder", "phone_hint", "where_label", "where_placeholder", "where_group_cod",
        "where_group_courier", "delivery_wait_title", "delivery_wait", "cod_notice", "address_label", "address_placeholder", "reference_placeholder", "where_sold_out", "where_sold_out_msg",
        "where_sold_out_courier"] },
    { name: "Pago y pago móvil", keys: ["pay_label", "pay_label_one", "pay_cod", "pay_cod_note", "pay_now", "pay_now_note", "pay_why_title", "pay_why_1", "pay_why_2", "pay_why_3", "pm_title", "pm_amount", "pm_copy", "pm_copied", "pm_loading",
        "pm_error", "pm_retry", "receipt_label", "receipt_button", "receipt_loading", "receipt_ready", "receipt_change", "receipt_note"] },
    { name: "Pago por adelantado en 2 pasos", keys: ["continue_button", "continue_note", "continue_checking", "step_pay", "pay_summary", "pay_summary_where",
        "back_button", "pay_step_1", "pay_step_2", "pay_step_3", "pay_back", "payer_phone_label", "payer_phone_placeholder", "payer_phone_same", "pay_amount_changed",
        "pay_amount_moved", "pay_receipt_kept", "pay_maybe_sent"] },
    { name: "La cuenta, copiar y qué pasa después", keys: ["pay_total", "copy_all", "copy_failed", "next_title", "next_receipt", "next_receipt_note", "next_check",
        "next_check_note", "next_check_moved", "next_home", "next_home_note", "next_courier", "next_courier_note", "done_receipt", "done_receipt_note", "done_order", "done_order_note",
        "done_confirm", "done_confirm_note", "done_home_note"] },
    { name: "Encomienda", keys: ["courier_notice", "courier_city_notice", "courier_changed_offer", "courier_changed_size", "courier_state_label",
        "courier_state_placeholder", "courier_try_city", "courier_try_city_button", "courier_gone", "place_courier", "courier_sold_out", "courier_sold_out_msg", "courier_company_label", "courier_free",
        "courier_office_label", "courier_office_placeholder", "courier_office_hint", "courier_office_none", "courier_office_all", "courier_office_missing",
        "courier_office_text_placeholder", "courier_office_loading", "courier_id_label", "courier_id_placeholder", "courier_other", "courier_name_label", "courier_phone_label",
        "pay_courier_now", "pay_courier_now_note", "pay_advisor", "pay_advisor_note"] },
    { name: "Resumen, Express y botón", keys: ["subtotal", "delivery", "shipping_start", "courier_shipping", "shipping_price", "total", "express_title", "express_note", "button",
        "button_note", "button_note_prepaid", "button_note_advisor", "button_sending", "footnote"] },
    { name: "Venta extra", keys: ["extra_box", "extra_sum"] },
    { name: "Gracias y después", keys: ["thanks_title", "thanks_text", "thanks_text_plain", "thanks_prepaid_title", "thanks_prepaid_open", "thanks_prepaid_closed", "thanks_advisor", "thanks_advisor_closed",
        "thanks_go_whatsapp", "thanks_button", "repeat_text", "repeat_done_text", "repeat_changed_text", "send_failed", "send_failed_paid", "send_busy", "send_contact", "send_contact_button",
        "send_contact_message", "send_contact_message_check"] },
    { name: "Errores", keys: ["error_required", "error_size", "error_name", "error_address", "error_phone", "error_where", "error_state", "error_company", "error_receipt", "error_receipt_file", "error_not_receipt", "receipt_checking", "pay_help", "pay_help_button", "error_payer_phone", "error_id", "error_office",
        "error_stock", "error_extra", "stock_changed", "stock_retry", "extra_gone", "pay_seen", "pay_not_now", "pay_not_now_paid"] },
];

/** Los grupos con los textos que de verdad tiene el formulario (los del servidor), cada uno una sola vez; lo que sobra, en «Otros». */
export const textGroups = (keys: string[]): { name: string; keys: string[] }[] => {
    const all = new Set(keys);
    const used = new Set<string>();
    const groups = TEXT_GROUPS.map((g) => ({ name: g.name, keys: g.keys.filter((k) => all.has(k) && !used.has(k) && (used.add(k), true)) }));
    const rest = keys.filter((k) => !used.has(k));
    return [...groups, { name: "Otros", keys: rest }].filter((g) => g.keys.length > 0);
};

/** Los textos de entrada y las dos reglas de «Profesional» (un servidor de antes no manda las reglas). */
export type TextRules = Pick<StoreFormData, "texts" | "text_from" | "text_optional">;

/** Los de siempre que «Profesional» no muestra y que no pasan a ninguno de los suyos (los demás están en text_from). */
const NOT_IN_PRO = ["title", "title_courier", "step_delivery", "step_confirm", "pay_step_1", "pay_step_3", "express_title", "extra_box", "extra_sum", "error_extra", "subtotal", "button_note_prepaid", "pay_summary"];

/** Qué textos se editan con cada estilo: los pro_* solo con «Profesional», y con él no salen los que ahí no se ven. */
export const shownTexts = (rules: TextRules, style: StoreFormStyle | undefined): string[] => {
    // (el de otro de «Profesional», como la línea de su entrega, sí se edita)
    const off = new Set(style === "pro" ? [...NOT_IN_PRO, ...Object.values(rules.text_from ?? {}).filter((k) => !k.startsWith("pro_"))] : []);
    return Object.keys(rules.texts).filter((k) => (style === "pro" || !k.startsWith("pro_")) && !off.has(k));
};

/**
 * Los textos propios: los que el servidor guarda (StorefrontRules::ownTexts). Uno vacío o igual al de entrada no lo es, salvo uno
 * opcional que se vació a propósito (esa línea no sale) o uno de «Profesional» que tapa el que tomaría del de siempre.
 */
export const ownTexts = (own: Record<string, string>, { texts, text_from = {}, text_optional = [] }: TextRules): Record<string, string> => {
    const mine = Object.entries(own).filter(([k, v]) => Object.hasOwn(texts, k) && typeof v === "string").map(([k, v]) => [k, v.trim()] as const);
    const changed = new Set(mine.filter(([k, v]) => v !== "" && v !== texts[k]).map(([k]) => k));
    return Object.fromEntries(mine.filter(([k, v]) => changed.has(k) || (v === "" ? text_optional.includes(k) && texts[k] !== "" : changed.has(text_from[k] ?? ""))));
};

/**
 * Los textos que salen (StorefrontRules::texts): los propios (hasta 300 letras) sobre los de entrada y, si uno de «Profesional» no es
 * propio y el dueño cambió el de siempre que dice lo mismo, el suyo.
 */
export const finalTexts = (own: Record<string, string>, rules: TextRules): Record<string, string> => {
    const mine = ownTexts(own, rules);
    const out = { ...rules.texts };
    for (const [k, v] of Object.entries(mine)) out[k] = Array.from(v).slice(0, 300).join("");
    for (const [pro, classic] of Object.entries(rules.text_from ?? {})) if (!Object.hasOwn(mine, pro) && Object.hasOwn(mine, classic)) out[pro] = out[classic];
    return out;
};

/** Los que van en un botón: con más de 30 letras, en un teléfono salen en dos líneas. */
const BUTTON_TEXTS = ["pay_help_button", "button", "continue_button", "pro_button", "pro_continue", "thanks_button", "send_contact_button", "courier_try_city_button"];
const BUTTON_MAX = 30;

/** El aviso de un texto propio (no impide guardarlo): le falta un {dato} que sí tiene el de entrada, o es largo para un botón. */
export const textWarning = (key: string, text: string, original: string): string | null => {
    const mine = text.trim();
    if (!mine) return null;
    const missing = [...new Set(original.match(/\{\w+\}/g) ?? [])].filter((x) => !mine.includes(x));
    const size = Array.from(mine).length;
    return [
        missing.length ? `Le falta ${missing.join(", ")}: así el cliente no ve ese dato.` : "",
        BUTTON_TEXTS.includes(key) && size > BUTTON_MAX ? `Es largo para un botón (${size} letras): hasta ${BUTTON_MAX} cabe en una línea.` : "",
    ].filter(Boolean).join(" ") || null;
};

/** La letra: la misma regla del servidor (solo letras sin acento, números y espacios, de 2 a 60). */
export const fontOk = (font: string | null) => font === null || /^[A-Za-z0-9 ]{2,60}$/.test(font);

export const COLOR_LABELS: Record<string, string> = {
    title: "Título", button: "Botón", button_text: "Letra del botón", background: "Fondo", text: "Texto", label: "Etiquetas", border: "Bordes",
    field_icon_bg: "Fondo de los íconos", offer_selected: "Oferta marcada (borde)", offer_selected_bg: "Oferta marcada (fondo)", badge: "Etiqueta de la oferta",
    badge_text: "Letra de la etiqueta", summary_bg: "Fondo del resumen", express_bg: "Fondo del express", express_border: "Borde del express", error: "Errores",
};

/** "Bs 12.345", como en la landing. */
export const bsText = (n: number | null | undefined) => (n === null || n === undefined ? "Bs --" : `Bs ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`);

/** "$66,33". */
export const usdText = (n: number) => `$${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** .223: una tasa, "Bs 380,00". */
export const rateText = (n: number) => `Bs ${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** .223: cuánto se aleja una tasa de otra, "−5,0 %" o "+5,0 %" (sin signo si es 0); con sign false, solo cuánto: "25,0 %". */
export const pctText = (n: number, sign = true) =>
    `${sign && n > 0 ? "+" : sign && n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("es-VE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

/** El precio de una oferta, como lo calcula el formulario: unidades × precio × (1 − %). */
export const offerUsd = (price: number, units: number, pct: number) => Math.round(units * price * (1 - Math.min(90, Math.max(0, pct)) / 100) * 100) / 100;

export interface TodayLine { tone: "green" | "amber" | "red" | "gray"; text: string }

/** «A», «A y B», «A, B y C». */
const listText = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`);

/** Las ciudades que mandan encomiendas (un servidor de antes solo dice la de siempre). */
const senders = (stock: StoreFormStock) => stock.couriers ?? (stock.courier ? [stock.courier] : []);

/**
 * Nunca «Agotado»: de dónde sale una encomienda de tantas unidades, en el orden en que elige el servidor (bestOrigin): la ciudad
 * de siempre si alcanza; si no, la que tenga más (si empatan, la primera).
 */
export const courierFrom = (stock: StoreFormStock, enough: (c: StockPlace) => boolean): StockPlace[] => {
    const [always, ...others] = senders(stock);
    const rest = others.filter(enough).sort((a, b) => b.units - a.units);
    return always && enough(always) ? [always, ...rest] : rest;
};

/** «desde Distrito Capital (12); si ahí no alcanza, desde Carabobo (7)» */
const fromText = (from: StockPlace[]) => {
    const [first, ...rest] = from.map((c) => `${c.name} (${c.units})`);
    return `desde ${first}${rest.length ? `; si ahí no alcanza, desde ${rest.join(" o ")}` : ""}`;
};

/**
 * «Hoy sale en» de un producto, una línea por cosa, con la misma cuenta del servidor (StorefrontRules::deliveryMode) para la oferta
 * más chica. Nunca «Agotado» (dueño, 22/12/2026): dónde va a domicilio; dónde por encomienda pagada antes, y desde qué ciudad;
 * dónde no hay y se pide igual (entra a «Sin Stock»); y si el resto del país está fuera. Con el interruptor apagado o en un
 * producto «En testeo», una sola línea, como antes.
 */
export const stockLines = (stock: StoreFormStock): TodayLine[] => {
    const on = stock.cities.filter((c) => c.ok);
    const off = stock.cities.filter((c) => !c.ok).map((c) => c.name);
    const list = senders(stock);
    const from = courierFrom(stock, (c) => c.ok);
    if (stock.never_sold_out) {
        const lines: TodayLine[] = [];
        if (on.length) lines.push({ tone: "green", text: `A domicilio: ${listText(on.map((c) => `${c.name} (${c.units})`))}.` });
        if (off.length && from.length) lines.push({ tone: "amber", text: `Por encomienda, pagada antes: ${listText(off)}. Sale ${fromText(from)}.` });
        if (off.length && !from.length) lines.push({ tone: "amber", text: `Sin stock: ${listText(off)}. Se pide igual a domicilio, solo al recibir, y entra a «Sin Stock».` });
        lines.push(from.length ? { tone: "green", text: off.length ? "Resto del país: también por encomienda, desde las mismas ciudades." : `Resto del país: por encomienda, ${fromText(from)}.` }
            : list.length ? { tone: "red", text: `Resto del país: hoy está fuera. No hay para mandar por encomienda en ${listText(list.map((c) => c.name))}.` }
                : { tone: "gray", text: "Resto del país: está fuera, porque las encomiendas están apagadas." });
        return lines;
    }
    // .242 (negocio-1): en testeo, donde no hay stock se pide igual (solo al recibir) y entra a «Sin Stock»
    const testing = !!stock.testing && stock.cities.length > 0;
    const nothing = !on.length && !from.length;
    const text = [
        nothing && testing ? "Hoy no hay stock en ninguna ciudad: como está en testeo, se pide igual (solo pagar al recibir) y los pedidos entran a «Sin Stock»."
            : nothing ? "Hoy no sale en el formulario: no hay stock en ninguna ciudad." : `Hoy sale en: ${on.map((c) => `${c.name} (${c.units})`).join(", ") || "ninguna ciudad con delivery"}.`,
        off.length > 0 && !(nothing && testing)
            ? `Sin stock: ${off.join(", ")}${testing ? " (en testeo: ahí se pide igual, solo al recibir, y entra a «Sin Stock»)" : from.length ? " (ahí pueden pedir por encomienda)" : ""}.` : "",
        list.length ? `Encomiendas: ${from.length ? fromText(from) : `no salen (sin stock en ${listText(list.map((c) => c.name))})`}.` : "",
    ].filter(Boolean).join(" ");
    return [{ tone: nothing && !testing ? "red" : off.length || (list.length > 0 && !from.length) ? "amber" : "green", text }];
};

/**
 * Ofertas por ciudad (dueño, 15/12/2026): en qué ciudades sale hoy una oferta de tantas unidades, con lo que ya trae «Hoy sale
 * en» (el almacén que más tiene de cada ciudad; con tallas, la talla que más tiene). Verde si sale en todas (y por encomienda, si
 * están prendidas), ámbar si falta alguna, rojo si en ninguna. En testeo, donde no alcanza se pide igual (solo al recibir).
 * Nunca «Agotado» (dueño, 22/12/2026): sale en todas tus ciudades; dice cómo va en cada una y si se puede mandar al resto del país.
 */
export const offerToday = (stock: StoreFormProduct["stock"], units: number): { tone: "green" | "amber" | "red"; text: string } => {
    if (stock.never_sold_out) {
        const home = stock.cities.filter((c) => c.units >= units).map((c) => c.name);
        const away = stock.cities.filter((c) => c.units < units).map((c) => c.name);
        const ships = courierFrom(stock, (c) => c.units >= units).length > 0;
        const parts = [
            home.length ? `a domicilio en ${away.length ? listText(home) : "todas tus ciudades"}` : "",
            away.length ? `${ships ? "por encomienda" : "sin stock"} en ${listText(away)}${ships ? "" : " (se pide igual y entra a «Sin Stock»)"}` : "",
            ships ? "al resto del país, por encomienda" : senders(stock).length ? "al resto del país no sale" : "",
        ].filter(Boolean);
        return { tone: !home.length && !ships ? "red" : away.length || (senders(stock).length > 0 && !ships) ? "amber" : "green", text: parts.length ? `Hoy: ${parts.join(" · ")}` : "Hoy no sale en ninguna ciudad" };
    }
    const testing = !!stock.testing && stock.cities.length > 0;
    const short = stock.cities.filter((c) => c.units < units);
    const on = stock.cities.filter((c) => testing || c.units >= units).map((c) => c.name);
    const off = testing ? [] : short.map((c) => c.name);
    const courier = senders(stock).length ? senders(stock).some((c) => c.units >= units) : null;
    if (!on.length) {
        return courier ? { tone: "amber", text: "Hoy sale solo por encomienda: en ninguna ciudad con delivery" } : { tone: "red", text: "Hoy no sale en ninguna ciudad" };
    }
    const yes = (off.length ? `Hoy sale en ${on.join(", ")}` : "Hoy sale en todas tus ciudades") + (courier === true ? " y por encomienda" : "");
    const no = off.length ? ` · no en ${off.join(", ")}${courier === false ? " ni por encomienda" : ""}` : courier === false ? " · no por encomienda" : "";
    const inTesting = testing && short.length > 0 ? " (en testeo: donde no alcanza se pide igual, solo al recibir, y entra a «Sin Stock»)" : "";
    return { tone: off.length || courier === false || inTesting ? "amber" : "green", text: yes + no + inTesting };
};

/**
 * La venta extra (dueño, 15/12/2026): con quién sale hoy, con lo que ya trae el panel (una misma agencia con la oferta más chica
 * y la venta extra, donde se vende). Verde si en todas (y por encomienda, si están prendidas), ámbar si falta alguna, rojo si en
 * ninguna.
 */
export const extraToday = (today: NonNullable<StoreFormProduct["extra_today"]>): { tone: "green" | "amber" | "red"; text: string } => {
    const on = today.cities.filter((c) => c.ok).map((c) => c.name);
    const off = today.cities.filter((c) => !c.ok).map((c) => c.name);
    const courier = today.courier ? today.courier.ok : null;
    if (!on.length) {
        return courier ? { tone: "amber", text: "Hoy sale solo por encomienda: en ninguna ciudad con delivery la misma agencia tiene los dos" }
            : { tone: "red", text: "Hoy no sale en ninguna ciudad: ninguna agencia tiene los dos productos" };
    }
    const yes = `Hoy sale con: ${on.join(", ")}` + (courier === true ? " y por encomienda" : "");
    const no = off.length ? ` · no en ${off.join(", ")}${courier === false ? " ni por encomienda" : ""}` : courier === false ? " · no por encomienda" : "";
    return { tone: off.length || courier === false ? "amber" : "green", text: yes + no };
};

/** La venta extra: «En 30 días: 3 de 10 pedidos la sumaron (30 %)». */
export const extraStatsText = (s: { with: number; total: number }) =>
    s.total > 0 ? `En 30 días: ${s.with} de ${s.total} pedidos la sumaron (${Math.round((s.with / s.total) * 100)} %)` : "En 30 días: todavía no entró ningún pedido del formulario";

/** «6 de cada 100». */
const perHundred = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/**
 * El formulario sin terminar (5A): la línea de la tarjeta. Apagado, cómo se prende; sin nadie que se haya ido, «Midiendo»; si
 * no, el «antes» en palabras: de cada 100 que se fueron sin mensaje, cuántos volvieron solos (los números van en el marcador).
 */
export const abandonedText = (a: StoreFormAbandoned): string => {
    const off = a.on ? "" : " Ahora está apagado: no se guarda nada nuevo.";
    if (!a.on && a.drafts === 0 && a.abandoned === 0) return "Apagado: no se guarda nada. Se prende en «Ajustes» › «Guardar el formulario sin terminar».";
    if (a.abandoned === 0) return `Midiendo: en ${a.days} días nadie dejó el formulario sin terminar.${off}`;
    return `De cada 100 que se fueron sin terminar, ${perHundred(a.came_back, a.no_message)} volvieron solos y pidieron. `
        + `Es el «antes» para comparar cuando se prendan los mensajes de WhatsApp.${off}`;
};

/** El formulario sin terminar (5A): el detalle debajo de la línea. */
export const abandonedDetail = (a: StoreFormAbandoned): string =>
    `Pidieron sin irse: ${a.ordered_first} · tocaron «Confirmar pedido» y no entraron: ${a.blocked}`
    + (a.blocked_ordered ? ` (${a.blocked_ordered} pidieron después)` : "") + " (no cuentan como abandono). "
    + "Nunca se guardan la dirección, la cédula, la foto ni el teléfono del pago (de quien llegó al pago, solo que llegó), y los datos se borran a los 7 días.";

/**
 * El formulario en 2 pasos (2C): la línea aparte de los que llegaron al pago (el paso 2, «Realiza tu pago»). null mientras nadie
 * llegó (o con un servidor de antes). Los que se fueron en ese paso pueden haber pagado: por eso van aparte.
 */
export const abandonedPayText = (a: StoreFormAbandoned): string | null => {
    if (!a.pay_reached && !a.pay_left && !a.pay_blocked) return null;
    const left = a.pay_left ?? 0;
    const blocked = a.pay_blocked ?? 0;
    return `Llegaron al pago: ${a.pay_reached ?? 0} · se fueron en ese paso: ${left}`
        + (left ? ` (${a.pay_left_ordered ?? 0} pidieron después)` : "")
        + ` · tocaron «Confirmar pedido» y no entraron: ${blocked}`
        + (blocked ? ` (${a.pay_blocked_ordered ?? 0} pidieron después)` : "")
        + (left || blocked
            ? ". Pueden haber pagado: también cuentan en «Se fueron sin terminar» (si pidieron después, en «Volvieron solos») o, los que no entraron, en la línea de abajo."
            : ".");
};

/** El formulario sin terminar (5B): la nota del número de WhatsApp en Meta, en palabras. */
export const QUALITY_TEXT: Record<string, string> = { GREEN: "verde", YELLOW: "amarilla", RED: "roja" };

/** Lo que cobra Meta por mensaje (USD, hasta 4 decimales: $0,0703). */
export const usdPrice = (n: number) => `${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;

/**
 * El formulario sin terminar (5B): la línea de estado, con su señal (siempre con palabras). Rojo si se apagó solo (el freno);
 * ámbar si está prendido y el flujo no está conectado en «Webhooks (n8n)», n8n no está mandando o una plantilla no está
 * «Activa»; verde si escribe; gris si está apagado.
 */
export const abandonedWaStatus = (w: StoreFormAbandonedWhatsapp): { tone: "green" | "amber" | "red" | "gray"; text: string } => {
    const inactive = w.templates.filter((x) => !x.active);
    if (!w.on && w.brake) {
        return { tone: "red", text: `Se apagó solo: ${w.brake.text} Revisa los números antes de volver a prenderlo.` };
    }
    if (!w.on) {
        return { tone: "gray", text: inactive.length
            ? "Apagado: no se le escribe a nadie. Para prenderlo, crea las 2 plantillas en Meta (abajo) y espera a que digan «Activa»."
            : w.n8n.connected
                ? "Apagado: no se le escribe a nadie. Las 2 plantillas ya están «Activa» y el flujo está conectado en «Webhooks (n8n)»: ya lo puedes prender."
                : "Apagado: no se le escribe a nadie. Las 2 plantillas ya están «Activa»: importa el flujo de n8n, conéctalo en «Webhooks (n8n)» y prende." };
    }
    if (!w.n8n.connected) {
        return { tone: "amber", text: "Prendido, pero en «Webhooks (n8n)» no hay ninguna integración activa con el evento «Formulario sin terminar»: n8n no se entera y no le sale nada a nadie." };
    }
    if (w.n8n.stuck > 0) {
        const who = w.n8n.stuck === 1
            ? "1 formulario avisado en horario hace más de 1 hora no recibió"
            : `${w.n8n.stuck} formularios avisados en horario hace más de 1 hora no recibieron`;
        return { tone: "amber", text: `n8n no está mandando: ${who} el mensaje 1. Mira en n8n que el flujo «formulario sin terminar» esté activo y con la clave («Executions» dice por qué).` };
    }
    if (inactive.length) {
        return { tone: "amber", text: `Prendido, pero ${inactive.map((x) => `«${x.name}»`).join(" y ")} no está «Activa» en Meta: ese mensaje no sale.` };
    }
    const quality = w.quality ? ` · tu número: ${QUALITY_TEXT[w.quality] ?? w.quality}` : "";
    return { tone: "green", text: `Escribiéndole por WhatsApp · las 2 plantillas «Activa»${quality} · hoy ${w.today} de ${w.daily_max}` };
};

/** El veredicto (pregunta 3): midiendo, o cuántos recupera el mensaje de cada 100 que se van. */
export const abandonedVerdictText = (w: StoreFormAbandonedWhatsapp): string => {
    const v = w.verdict;
    const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}`);
    if (v.ready && v.better) {
        return `Los mensajes recuperan ${v.per_100} de cada 100 que se van (con mensaje vuelven ${pct(v.messaged_rate)} de cada 100; sin mensaje, ${pct(v.control_rate)}). Desde ahora le llegan a todos.`;
    }
    if (v.ready) {
        return `Los mensajes no recuperan más que sin ellos (con mensaje vuelven ${pct(v.messaged_rate)} de cada 100; sin mensaje, ${pct(v.control_rate)}). Puedes apagarlos o seguir midiendo.`;
    }
    if (!w.control_on) {
        return "El grupo sin mensajes está apagado: no se puede saber si es el mensaje lo que los trae de vuelta.";
    }
    if (v.control >= v.control_target && v.messaged > 0 && v.messaged_sent === 0) {
        return `Ya hay ${v.control} sin mensaje con sus 7 días, pero al grupo con mensaje todavía no le salió ninguno: no hay nada que comparar. Revisa que n8n esté mandando.`;
    }
    return `Midiendo: ${v.control} de ${v.control_target} sin mensaje con sus 7 días (${v.control_assigned} en el grupo) · ${v.messaged} con mensaje. `
        + `Cuando junte ${v.control_target}, te dice si los mensajes traen pedidos.`;
};

/** Lo que el dueño escribe en Meta para crear cada plantilla (lo de las dos). */
export const ABANDONED_META_STEPS = (w: StoreFormAbandonedWhatsapp) => [
    "En WhatsApp Manager › «Plantillas de mensajes» › «Crear plantilla»: categoría «Marketing», idioma «Español (es)» y el nombre exacto.",
    "El texto, tal cual (cópialo abajo). Ejemplos que pide Meta: {{1}} = María y {{2}} = Comprimax.",
    `Botón 1, «Visitar sitio web», dinámico: texto «${w.buttons[0]}» y dirección ${w.back_url} (ejemplo: ${w.back_url.replace("{{1}}", "K7P2QX9MHA")}).`,
    `Botón 2, «Respuesta rápida»: «${w.buttons[1]}». En ese orden: así el sistema reconoce cada botón.`,
];

/** El bloque que el dueño pega en su landing (con su Liquid de la tasa). */
export const snippet = (base: string) => [
    '<div id="nuviora-pedido"></div>',
    `<script src="${base}/tienda/cargador.js?p={{ product.id }}"`,
    '  data-tasa="{{ shop.metafields.pricing.binance_rate.value | default: 0 }}"',
    '  data-precio="{{ product.selected_or_first_available_variant.price | divided_by: 100.0 }}" defer></script>',
].join("\n");

/** La venta extra: lo que se edita, sin guardar todavía. */
export type ExtraForm = { extra_product_id: number | null; units: number; discount_pct: number; title: string; is_active: boolean };

/** La venta extra guardada, como la edita la pantalla (sin venta extra: apagada, 1 unidad, sin descuento). */
export const extraSaved = (p: StoreFormProduct): ExtraForm => {
    const x = p.extra ?? null;
    return x ? { extra_product_id: x.product_id, units: x.units, discount_pct: x.discount_pct, title: x.title ?? "", is_active: x.is_active }
        : { extra_product_id: null, units: 1, discount_pct: 0, title: "", is_active: false };
};

/**
 * «Cada producto» (dueño, 21/12/2026): cuántos cambios sin guardar tiene el diseño (colores, letra, bordes, estilo propio y
 * textos). Un texto vacío o igual al de siempre no es un cambio (el servidor no lo guarda: ownTexts). El estilo también cuenta.
 */
export const designChanges = (d: StoreFormDesign, saved: StoreFormDesign, rules: TextRules): number => {
    const color = (c: Record<string, string>, k: string) => (c[k] ?? "").toUpperCase();
    const now = ownTexts(d.texts, rules), before = ownTexts(saved.texts, rules);
    const colors = new Set([...Object.keys(d.colors), ...Object.keys(saved.colors)]);
    const texts = new Set([...Object.keys(now), ...Object.keys(before)]);
    let n = [...colors].filter((k) => color(d.colors, k) !== color(saved.colors, k)).length;
    n += [...texts].filter((k) => now[k] !== before[k]).length;
    if ((d.style ?? "classic") !== (saved.style ?? "classic")) n++;
    if ((d.font ?? "") !== (saved.font ?? "")) n++;
    if ((d.radius ?? null) !== (saved.radius ?? null)) n++;
    if ((d.custom_css ?? "") !== (saved.custom_css ?? "")) n++;
    return n;
};

/** Lo que la vista previa en vivo le pone al formulario: lo mismo que arma el servidor con lo guardado (StorefrontRules). */
export interface PreviewDesign {
    style?: StoreFormStyle;
    texts: Record<string, string>;
    colors: Record<string, string>;
    font: string | null;
    radius: number;
    css: string;
}

/**
 * El diseño que se está editando, con las mismas reglas del servidor (StorefrontRules: texts, colors, font y css): los textos
 * (finalTexts), solo colores #RGB o #RRGGBB, la letra solo con letras, números y espacios,
 * el borde de 10 si no hay, y el CSS sin lo que podría salirse de su <style>.
 */
export const previewDesign = (d: StoreFormDesign, base: TextRules & Pick<StoreFormData, "colors">): PreviewDesign => {
    const texts = finalTexts(d.texts, base);
    const colors: Record<string, string> = { ...base.colors };
    for (const [k, v] of Object.entries(d.colors)) {
        if (Object.hasOwn(base.colors, k) && typeof v === "string" && /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(v.trim())) colors[k] = v.trim().toUpperCase();
    }
    const font = d.font && fontOk(d.font.trim()) ? d.font.trim() : null;
    const radius = typeof d.radius === "number" && Number.isFinite(d.radius) ? Math.min(30, Math.max(0, Math.round(d.radius))) : 10;
    const css = (d.custom_css ?? "").replace(/<\/style|<script|<\/script/gi, "").slice(0, 20000);
    return { ...(d.style ? { style: d.style } : {}), texts, colors, font, radius, css };
};

/** Las variables de color del formulario (las de `cargador.js`, función css): si cambian allá, cambian aquí. */
const NVF_VARS: [string, string][] = [
    ["title", "--nvf-title"], ["button", "--nvf-btn"], ["button_text", "--nvf-btn-text"], ["background", "--nvf-bg"], ["text", "--nvf-text"],
    ["label", "--nvf-label"], ["border", "--nvf-border"], ["field_icon_bg", "--nvf-ico"], ["offer_selected", "--nvf-on"], ["offer_selected_bg", "--nvf-on-bg"],
    ["badge", "--nvf-badge"], ["badge_text", "--nvf-badge-text"], ["summary_bg", "--nvf-sum"], ["express_bg", "--nvf-exp"], ["express_border", "--nvf-exp-border"],
    ["error", "--nvf-err"],
];

/** Los colores, la letra y los bordes al instante (sin recargar): una regla que va después de la del cargador. */
export const previewCss = (x: PreviewDesign) => {
    const vars = NVF_VARS.filter(([k]) => x.colors[k]).map(([k, v]) => `${v}:${x.colors[k]}`).join(";");
    // como el cargador: los campos con el fondo si la letra es clara, el dibujo de cada campo y los enlaces que siempre se vean
    const c = x.colors;
    // «Ahorras…» se tiene que leer sobre la oferta, elegida o no (en el cargador, save)
    const save = c.offer_selected && [c.offer_selected_bg, c.background].filter(Boolean).reduce((color, back) => readable(color, back, 4.5), c.offer_selected);
    const own = `--nvf-field:${contrast(c.text, "#FFFFFF") >= 3 ? "#fff" : c.background};--nvf-ico-ink:${contrast("#222222", c.field_icon_bg) >= 3 ? "#222" : c.text}`
        + `;--nvf-link:${contrast(c.button, c.background) >= 3 ? c.button : c.title}` + (save ? `;--nvf-save:${save}` : "");
    // como el cargador: un borde de 0 vale 10 (c.radius || 10); en «Profesional» (proRadius y proCss), 8 como mucho en los campos y 12 en
    // la tarjeta, el borde de los campos un poco más oscuro que las líneas y la etiqueta que siempre se lea
    const pro = Math.min(8, x.radius);
    const edges = x.style === "pro" ? `--nvf-radius:${pro}px;--nvf-card:${Math.min(12, Math.round(pro * 1.5))}px;--nvf-line:${mix(c.border, c.text, 0.2)};--nvf-badge:${readable(c.badge, c.badge_text, 4.5)}` : `--nvf-radius:${x.radius || 10}px`;
    return `#nuviora-pedido .nvf,#nuviora-pedido .nvf-done{${vars};${own};${edges};font-family:${x.font ? `'${x.font}', sans-serif` : "inherit"}}`;
};

/**
 * La vista previa (el iframe): el cargador de verdad con data-prueba="1" (no manda pedidos ni avisa a Meta). Lo que se está
 * editando entra como JSON con «<» escapado (nunca como HTML) y se mezcla con la respuesta de /tienda/productos/; los colores,
 * la letra y los bordes cambian después por postMessage, con textContent (el iframe solo escucha a esta pantalla).
 */
/** La vista previa del formulario; con payStep, abre en «Realiza tu pago» (el paso 2 del pago por adelantado) con datos de muestra. */
export const previewDoc = (base: string, shopifyId: string, rate: number, version: number, x: PreviewDesign, payStep = false) => {
    const json = JSON.stringify(x).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    const live = [
        "(function(){",
        "var D=" + json + ";",
        "var F=window.fetch;",
        "window.fetch=function(u){",
        "var s=typeof u==='string'?u:(u&&u.url)||'';",
        "var p=F.apply(window,arguments);",
        "if(s.indexOf('/tienda/productos/')<0)return p;",
        "return p.then(function(r){if(!r.ok)return r;return r.clone().json().then(function(c){",
        "if(c&&typeof c==='object'){c.texts=Object.assign({},c.texts,D.texts);c.colors=D.colors;c.font=D.font;c.radius=D.radius;c.css=D.css;if(D.style)c.style=D.style;}",
        "return new Response(JSON.stringify(c),{status:200,headers:{'Content-Type':'application/json'}});},function(){return r;});});",
        "};",
        "var live=null,link=null;",
        "function keep(){if(live&&document.head.lastElementChild!==live)document.head.appendChild(live);}",
        "new MutationObserver(keep).observe(document.head,{childList:true});",
        "window.addEventListener('message',function(e){",
        "if(e.source!==window.parent||!e.data||e.data.nvfPreview!==true)return;",
        "var f=typeof e.data.font==='string'&&/^[A-Za-z0-9 ]{2,60}$/.test(e.data.font)?e.data.font:null;",
        "if(f){var h='https://fonts.googleapis.com/css2?family='+encodeURIComponent(f)+':wght@'+(D.style==='pro'?'400;500;600':'400;600;700;800')+'&display=swap';",
        "if(!link){link=document.createElement('link');link.rel='stylesheet';document.head.appendChild(link);}if(link.href!==h)link.href=h;}",
        "if(!live){live=document.createElement('style');live.id='nvf-live';}",
        "live.textContent=String(e.data.css||'');keep();",
        "});",
        "})();",
    ].join("");
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script>${live}</script></head>`
        + `<body style="margin:0;padding:12px;font-family:system-ui,sans-serif;background:#fff"><div id="nuviora-pedido"></div>`
        + `<script src="${attr(base)}/tienda/cargador.js?p=${encodeURIComponent(shopifyId)}&v=${version}&prueba=1" data-tasa="${attr(String(rate))}" data-prueba="1"${payStep ? ' data-paso="2"' : ""}></script></body></html>`;
};
