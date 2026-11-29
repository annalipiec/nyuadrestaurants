import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'leaflet/dist/leaflet.css'
import './styles/globals.css'
// Captures the browser's install prompt as early as possible (see utils/install.ts).
import './utils/install'
import App from './App.tsx'
import { AuthProvider } from './context/AuthContext.tsx'
import { SavedProvider } from './context/SavedContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SavedProvider>
          <App />
        </SavedProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
