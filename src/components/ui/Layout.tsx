import { FC, useState } from 'react';
import { Box, darken, lighten, type Theme } from '@mui/material';
// import { Footer } from './footer';

import { useUserStore } from '../../store/user/UserStore';
import { SideBar } from './nav';
import { NotificationMonitor } from './notifications/NotificationMonitor';
import { BroadcastMonitor } from './notifications/BroadcastMonitor';
import { AppToasts } from './notifications/AppToasts';
import { HelpChat } from '../help/HelpChat';
import { EDITOR_ROLES } from '../meta-ads/editorShared';
import { CalendarTimerMonitor } from '../calendar/CalendarTimerMonitor';
import { CustodyMorningGate } from '../orders/custody/CustodyMorningGate';
import { AnnouncementGate } from '../announcements/AnnouncementGate';
import { RiderBar } from '../orders/custody/RiderBar';
import { VersionBar } from './VersionBar';
import { ShelfCheckGate } from '../orders/custody/ShelfCheckGate';
import { PickupGate } from '../orders/custody/PickupGate';
import { ReadyGate } from '../inventory/counts/ReadyGate';
import { ClosureGate } from '../agency-closures/ClosureGate';
type Props = {
    children: React.ReactNode;
    noMargin?: boolean;
    container?: boolean;
    /** 24/12/2026: la pantalla tiene algo pegado abajo (position: sticky) que debe verse siempre; con «hidden» no se pega. */
    sticky?: boolean;
}

export const Layout: FC<Props> = ({ children, container = true, noMargin = false, sticky = false }) => {
    const user = useUserStore((state) => state.user);
    // .96: los editores tienen el botón "¿Dudas?" abajo a la derecha; se deja lugar para que no tape lo último de la pantalla
    const helpRoom = EDITOR_ROLES.includes(user.role?.description ?? '');
    // .224: la agencia tiene arriba de todas sus pantallas la barra de lo que el motorizado no ha devuelto. Su alto queda en
    // --nx-agency-bar, para que lo que ocupa el alto de la ventana (el Kanban, el chat interno) se achique y no se salga
    const isAgency = user.role?.description === 'Agencia';
    const [barHeight, setBarHeight] = useState(0);
    // Y todos, cuando se publica algo, la de «Hay una versión nueva»: su alto se suma en la misma variable
    const [versionHeight, setVersionHeight] = useState(0);
    const pageBg = (theme: Theme) => theme.palette.mode === 'dark' ? darken(user.color, 0.9) : lighten(user.color, 0.97);
    const content = (
        <Box sx={{
            flex: 1,
            minHeight: 'calc(100vh - var(--nx-agency-bar, 0px))',
            p: noMargin ? 0 : 2,
            ...(helpRoom ? { pb: 10 } : {}),
            background: pageBg,
            overflowX: sticky ? 'clip' : 'hidden'
        }}>
            {children}
        </Box>
    );
    return (
        <Box sx={{ display: 'flex', flexDirection: 'row', minHeight: '100vh', justifyContent: 'space-between' }}>
            <NotificationMonitor />
            <BroadcastMonitor />
            {/* .108: los avisos del reloj de Tu día ("se acabó el tiempo", "ya es la hora"), en cualquier pantalla. Solo el Admin */}
            <CalendarTimerMonitor />
            {/* .202: a la agencia, al día siguiente, la ventana de lo que no ha vuelto (no se cierra sin responder).
                .225: antes, una sola vez, el aviso de «Novedades» (solo «Entendido» lo cierra); la ventana espera a que se cierre */}
            <AnnouncementGate>
                <CustodyMorningGate />
                {/* S10: «¿Cuántas Wake Easy tienes ahora en el estante?» después de confirmar una devolución (viaja con la barra).
                    Revisión de la S10: después del aviso y de la ventana de la mañana, nunca a la vez */}
                <ShelfCheckGate />
                {/* .298: «El chofer dice que se llevó… ¿Es así?» */}
                <PickupGate />
                {/* Los tres pasos para recibir órdenes después de un inventario completo (25/12/2026): sale sola hasta que todo esté en orden */}
                <ReadyGate />
                {/* El miércoles, el cierre de la semana, paso a paso (31/12/2026): espera a que no haya otra ventana */}
                <ClosureGate />
            </AnnouncementGate>
            <SideBar />
            {/* Las barras van siempre en el mismo sitio del árbol: si la caja apareciera con la barra, la pantalla se montaría de nuevo y
                se perdería lo que se está escribiendo. Quedan fijas arriba las dos juntas */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', background: pageBg, '--nx-agency-bar': `${barHeight + versionHeight}px` }}>
                <Box sx={{ position: 'sticky', top: 0, zIndex: 1100, background: 'inherit' }}>
                    <VersionBar onHeight={setVersionHeight} />
                    {/* .224: «Pedro no ha devuelto 2 piezas · María 1»: fija arriba, no se cierra (RiderBar.tsx) */}
                    {isAgency && <RiderBar onHeight={setBarHeight} />}
                </Box>
                {content}
            </Box>
            {/* <Footer /> */}
            <AppToasts />
            <HelpChat />
        </Box >
    )
}
