import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConnectionPage } from './pages/connection-page';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConnectionPage />
  </StrictMode>,
);
