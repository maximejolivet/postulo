import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Theme } from '@astryxdesign/core/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import frFR from '@astryxdesign/core/locales/fr-FR.generated.js';
import { charteTheme } from '../themes/charte/charte';
import { App } from './App';
import './styles.css';

const container = document.getElementById('root');
if (container === null) {
  throw new Error('Élément #root introuvable.');
}

createRoot(container).render(
  <StrictMode>
    <Theme theme={charteTheme}>
      <InternationalizationProvider locale="fr-FR" messages={{ 'fr-FR': frFR }}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </InternationalizationProvider>
    </Theme>
  </StrictMode>,
);
