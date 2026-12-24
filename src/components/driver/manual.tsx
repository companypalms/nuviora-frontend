// src/components/driver/manual.tsx
// .298: el manual del chofer, palabra por palabra como lo aprobó el dueño (guias/trabajo/FICHA-CHOFER.md, punto 5). Cada situación:
// un dibujo y tres pasos como mucho. .317 (dueño, 24/12/2026: «hay que tratar de que no necesite ayuda. Y mi número él lo tiene»): dice
// «Llama al dueño», y solo donde de verdad hace falta una persona. 24/12/2026: las diez de las piezas malas (FICHA-MERCANCIA-MALA.md, punto 3). HELP_FOR dice cuál sale primero según la pantalla en la que está.
import type { ReactNode } from "react";
import {
    AddShoppingCartRounded, AssignmentReturnRounded, BatteryAlertRounded, BrokenImageRounded, CarCrashRounded, CarRepairRounded, DoNotDisturbOnRounded, EditOffRounded, ForumRounded,
    HelpCenterRounded, HomeRounded, HourglassEmptyRounded, Inventory2Rounded, KeyRounded, LocalMallRounded, LocalShippingRounded, LockClockRounded, MoveToInboxRounded, PersonOffRounded, PsychologyAltRounded, RemoveShoppingCartRounded,
    ReportProblemRounded, RouteRounded, RuleRounded, SearchOffRounded, SearchRounded, ShoppingBagRounded, UndoRounded, UnarchiveRounded, WhereToVoteRounded, WifiOffRounded,
} from "@mui/icons-material";
import type { Screen } from "./trip";

export type Help = { key: string; title: string; steps: string[]; icon: ReactNode };

export const GOLDEN = "Si no sabes qué hacer, no te vayas y no dejes las cajas. Llama al dueño.";

export const MANUAL: Help[] = [
    { key: "salir", title: "Antes de salir de casa", icon: <HomeRounded />, steps: ["Carga el teléfono.", "Abre esta página.", "Mira a dónde vas primero."] },
    { key: "recoger", title: "Llegué a recoger", icon: <Inventory2Rounded />, steps: ["Toca «Ya llegué».", "Pide lo que sale en el teléfono.", "Cuenta cada cosa con tus manos."] },
    { key: "menos", title: "Me dan menos", icon: <RemoveShoppingCartRounded />, steps: ["Cuenta otra vez.", "Toca «No son».", "Pon cuántas te dieron. Puedes seguir."] },
    { key: "mas", title: "Me dan más", icon: <AddShoppingCartRounded />, steps: ["Lleva solo lo que dice el teléfono.", "Devuelve lo que sobra."] },
    { key: "otra", title: "Me dan algo que no sale en el teléfono", icon: <HelpCenterRounded />, steps: ["No lo lleves.", "Devuélvelo y sigue con lo tuyo."] },
    { key: "bolsa-aparte", title: "Me piden recoger una bolsa aparte", icon: <LocalMallRounded />, steps: ["Son cosas que ya no se venden.", "Pide la bolsa que dice el teléfono.", "Llévala con las piezas malas."] },
    { key: "rota", title: "Una pieza buena salió rota", icon: <BrokenImageRounded />, steps: ["No la cuentes con las buenas.", "Dásela a la agencia, para que la marque mala.", "Di cuántas buenas te dieron."] },
    { key: "malas", title: "Hay piezas malas", icon: <ReportProblemRounded />, steps: ["Pide las que salen en el teléfono.", "Míralas una por una.", "Di si está mala o está buena."] },
    { key: "mala-como", title: "Cómo sé si está mala", icon: <SearchRounded />, steps: ["Mira si está rota, sucia o abierta.", "Mira si le falta algo.", "Si prende, pruébala."] },
    { key: "mala-buena", title: "Creo que está buena", icon: <AssignmentReturnRounded />, steps: ["Toca «No, está buena» y di por qué.", "Tómale una foto y devuélvela.", "Habla con la agencia: ellos también tienen que decir que está buena."] },
    { key: "mala-no-acuerdo", title: "La agencia dice que está mala y yo que está buena", icon: <ForumRounded />, steps: ["Mírenla juntos.", "Si tienen razón, toca «Tienen razón» y llévatela.", "Si no, toca «Sigue estando buena» y déjala ahí."] },
    { key: "mala-no-contestan", title: "La agencia no contesta en su teléfono", icon: <HourglassEmptyRounded />, steps: ["Pídeles que abran su sistema: ahí les sale la pregunta.", "Si no pueden, toca «Seguir». No pasa nada."] },
    { key: "mala-duda", title: "No estoy seguro si está mala", icon: <PsychologyAltRounded />, steps: ["Míralo otra vez con calma.", "Si todavía dudas, di que está mala y llévatela.", "No pasa nada: después la revisan."] },
    { key: "mala-no-dan", title: "No me dan la pieza mala", icon: <SearchOffRounded />, steps: ["Enséñales el teléfono.", "Si no aparece, toca «No me la dieron».", "La agencia contesta en su teléfono si la tiene."] },
    { key: "mala-bolsa", title: "Dónde pongo las malas", icon: <ShoppingBagRounded />, steps: ["Ponlas en una bolsa aparte.", "No las mezcles con las buenas."] },
    { key: "mala-dejar", title: "Llegué a dejar las malas", icon: <WhereToVoteRounded />, steps: ["Baja la bolsa de las malas.", "Tómale una foto.", "Toca «Ya las dejé»."] },
    { key: "mala-guardar", title: "No sé dónde dejar las malas", icon: <MoveToInboxRounded />, steps: ["Guárdalas contigo, en su bolsa.", "Tómales una foto.", "El dueño te avisa dónde dejarlas."] },
    { key: "cerrada", title: "La agencia está cerrada", icon: <LockClockRounded />, steps: ["Espera 10 minutos y toca la puerta otra vez.", "Si nadie abre, llama al dueño.", "No te vayas sin que te digan."] },
    { key: "no-dan", title: "No me quieren dar las cajas", icon: <DoNotDisturbOnRounded />, steps: ["Enséñales el teléfono.", "Si dicen que no, llama al dueño."] },
    { key: "carretera", title: "Voy por la carretera", icon: <RouteRounded />, steps: ["No uses el teléfono manejando.", "No dejes el carro solo con las cajas."] },
    { key: "carro", title: "Se dañó el carro", icon: <CarRepairRounded />, steps: ["Párate en un sitio seguro.", "Llama al dueño.", "Quédate con las cajas."] },
    { key: "accidente", title: "Tuve un accidente o me robaron", icon: <CarCrashRounded />, steps: ["Primero cuídate tú.", "Busca un sitio seguro.", "Llama al dueño cuando puedas."] },
    { key: "entregar", title: "Llegué a entregar", icon: <UnarchiveRounded />, steps: ["Toca «Ya llegué».", "Baja solo lo de esta parada.", "Quédate hasta que cuenten."] },
    { key: "cuentan-menos", title: "Ellos cuentan menos que yo", icon: <RuleRounded />, steps: ["Cuenten juntos otra vez.", "Busca en el carro.", "Si sigue faltando, toca «Ya contamos» y sigue."] },
    { key: "no-cuentan", title: "No quieren contar", icon: <EditOffRounded />, steps: ["Enséñales el teléfono: tienen que contar delante de ti.", "Si dicen que no, llama al dueño. No dejes las cajas sin firma."] },
    { key: "nadie", title: "No hay nadie para recibir", icon: <PersonOffRounded />, steps: ["Espera 10 minutos y toca la puerta otra vez.", "No dejes las cajas solas.", "Si no llega nadie, llama al dueño."] },
    { key: "internet", title: "No tengo internet", icon: <WifiOffRounded />, steps: ["Sigue igual. El teléfono guarda todo.", "No cierres la página."] },
    { key: "apagado", title: "Se me apagó el teléfono", icon: <BatteryAlertRounded />, steps: ["Cárgalo.", "Abre la página. Sigue donde la dejaste."] },
    { key: "equivoque", title: "Toqué lo que no era", icon: <UndoRounded />, steps: ["Toca «Me equivoqué».", "Si no sale, llama al dueño."] },
    { key: "clave", title: "Me pide la clave y no la sé", icon: <KeyRounded />, steps: ["Llama al dueño. Él te la da."] },
    { key: "sobro", title: "Me sobró una caja al final", icon: <LocalShippingRounded />, steps: ["No la dejes en ningún lado. Guárdala.", "Llama al dueño."] },
];

/** La ayuda del paso en el que está. */
export const helpFor = (s: Screen, counting: boolean): string => {
    switch (s.kind) {
        case "go": return s.stop.bad_place ? (s.stop.address ? "mala-dejar" : "mala-guardar") : s.drops > 0 ? "entregar" : s.picks > 0 ? "recoger" : s.bad > 0 ? "malas" : "bolsa-aparte";
        case "count": return counting ? "menos" : "recoger";
        case "leave": return "carretera";
        case "hand": return "entregar";
        case "wait": return "no-cuentan";
        case "recount": return "cuentan-menos";
        case "ok": return "carretera";
        case "bad_ask": return "malas";
        case "bad_check": return "mala-como";
        case "bad_bag": return "mala-bolsa";
        case "bad_back": return "mala-buena";
        case "bad_talk": return s.waiting ? "mala-no-contestan" : "mala-buena";
        case "bad_no": return "mala-no-acuerdo";
        case "bad_extra": return "bolsa-aparte";
        case "bad_drop": return s.stop.address ? "mala-dejar" : "mala-guardar";
        case "done": return "sobro";
        default: return "salir";
    }
};
