import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './ui/styles/tokens.css';
import './ui/styles/workspace.css';

import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.js';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root mount element #root not found.');
}

createRoot(rootEl).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
