import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import './study.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const wasControlled = Boolean(navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (wasControlled) {
        navigator.serviceWorker.controller?.postMessage('CACHE_OPTIONAL')
        window.dispatchEvent(new Event('letz-update-ready'))
      }
    })
    navigator.serviceWorker.register('./sw.js').then(registration => {
      void registration.update()
    }).catch(() => undefined)
    void navigator.serviceWorker.ready.then(registration => registration.active?.postMessage('CACHE_OPTIONAL'))
  })
}

if ('storage' in navigator && 'persist' in navigator.storage) {
  navigator.storage.persist().catch(() => undefined)
}
