import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { watchPanelVersion } from './common/panelVersion'

// Antes de dibujar: si esta pantalla salió de una copia vieja del navegador, se pone al día sola
watchPanelVersion()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
