import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './config'; // Validates configuration at startup, failing fast with a clear message.
import { App } from './App';
import { initTheme } from './features/theme/themeStore';
import './styles/reset.css';
import './styles/tokens.css';
import './styles/global.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found in index.html');
}

initTheme();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
