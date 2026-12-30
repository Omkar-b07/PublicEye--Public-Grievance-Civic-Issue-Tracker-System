import { lazy, StrictMode, Suspense } from 'react';
import { inDemo } from './demo/mode';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter/index.css';
import './index.css';
import { AuthProvider } from './context/AuthContext';
import App from './App';

const Demo = lazy(() => import('./demo/Demo'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {inDemo ? <Suspense fallback={<p role="status">Opening demo…</p>}><Demo /></Suspense> :
      <BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter>}
  </StrictMode>
);
