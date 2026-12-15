// src/components/orders/riders/myRidersStore.ts
// S6: la ventana «Mis motorizados» (MyRidersDialog, montada una vez en App) se abre con openMyRiders (por ejemplo, desde
// «¿Qué motorizado lo lleva?») y avisa al cerrarse para que quien la abrió vuelva a leer la lista.
import { create } from "zustand";

export const useMyRiders = create<{ open: boolean; onClose: (() => void) | null }>(() => ({ open: false, onClose: null }));

export const openMyRiders = (onClose?: () => void) => useMyRiders.setState({ open: true, onClose: onClose ?? null });
