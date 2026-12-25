import React from 'react'
import ReactDOM from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import App from './App.jsx'
import WinterEffects from './components/WinterEffects.jsx'
import { LanguageProvider } from './lib/language.jsx'
import { ThemeProvider } from './lib/theme.jsx'
import { store } from './store/index.js'
import './index.css'
import './theme.css'

window.Telegram?.WebApp?.ready()
window.Telegram?.WebApp?.expand()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <LanguageProvider>
          <ThemeProvider>
            <App />
            <WinterEffects />
          </ThemeProvider>
        </LanguageProvider>
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{
            style: {
              borderRadius: '16px',
              fontFamily: 'Manrope, sans-serif'
            }
          }}
        />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>
)
