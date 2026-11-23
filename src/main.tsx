import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Exhibition from './Exhibition';
import './index.css';
import './scene-presentation-theme.css';

createRoot(document.getElementById('exhibition')!).render(
  <StrictMode>
    <Exhibition />
  </StrictMode>
);
