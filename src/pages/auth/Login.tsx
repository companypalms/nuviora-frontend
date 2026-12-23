import Box from '@mui/material/Box'
import { Bounce, ToastContainer } from 'react-toastify';
import { SignInCard } from '../../components/auth/SingInCard';
// import { Content } from '../../components/auth/Content';
import { useUserStore } from '../../store/user/UserStore';
import { LoginHero } from '../../components/auth/LoginHero';
import { Navigate } from 'react-router-dom';
import { getCookieValue } from '../../lib/functions';
import { DRIVER_PHONE } from '../../components/driver/useDriverTrip';

export const Login = () => {
    const user = useUserStore(state => state.user)
    // .295: el chofer abre la página y va directo a su viaje, sin escribir la clave otra vez
    if (getCookieValue('token') && localStorage.getItem(DRIVER_PHONE)) return <Navigate to="/chofer" replace />;
    return (
        <>
            <ToastContainer
                stacked
                toastClassName="Toastify__toast"
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="colored"
                transition={Bounce}
            />
            <Box sx={{
                width: '100%',
                minHeight: '100vh',
                height: '100%',
                display: 'flex',
                flexDirection: { xs: 'column', md: 'row' },
            }}>
                <Box sx={{
                    width: { xs: "100%", md: "50%" },
                    height: { xs: '35vh', md: '100vh' },
                    position: 'relative',
                    display: { xs: 'none', md: 'block' }
                }}>
                    <LoginHero />
                </Box>
                <Box sx={{
                    width: { xs: "100%", md: "50%" },
                    minHeight: '100vh',
                    height: '100%',
                    background: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: { xs: 2, md: 4 }
                }}>
                    <SignInCard />
                </Box>
            </Box>
        </>

    )
}
