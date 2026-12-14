import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SummaryPreviewPage } from './pages/summary-preview-page';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SummaryPreviewPage />
  </StrictMode>,
);
