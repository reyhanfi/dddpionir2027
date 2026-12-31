import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './dashboard.css';
import App from './App';
import { AccountProvider } from './store/AccountContext';
import { registerPwa } from './lib/pwa';

registerPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AccountProvider><App /></AccountProvider>
  </StrictMode>
);
