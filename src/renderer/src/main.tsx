import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { IntroProvider } from './components/Intro'
import { AppStateProvider } from './state/AppState'
import { ToastProvider } from './state/Toast'
import './styles/global.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <AppStateProvider>
        <IntroProvider>
          <App />
        </IntroProvider>
      </AppStateProvider>
    </ToastProvider>
  </StrictMode>
)
