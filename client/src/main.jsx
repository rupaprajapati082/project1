import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

window.onerror = function (msg, url, line, col, error) {
  document.body.innerHTML = `<div style="color: red; padding: 20px; background: white;"><h1>Runtime Error</h1><pre>${msg}\nat ${url}:${line}:${col}\n\n${error?.stack}</pre></div>`;
  return false;
};

try {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
} catch (e) {
  document.body.innerHTML = `<div style="color: red; padding: 20px; background: white;"><h1>Render Error</h1><pre>${e.stack}</pre></div>`;
}
