import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { openSkillSwap } from '../src/index.js';
import { App } from './App.jsx';
import './styles.css';
import './transitions.css';
import './motion/ui-generation.css';
import './motion/text-image-generation.css';

const THEME_KEY = 'skillswap.theme';

function getInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access errors for theme preference
  }
  return 'dark';
}

const initialTheme = getInitialTheme();
document.documentElement.dataset.theme = initialTheme;

async function boot() {
  const store = await openSkillSwap();
  const rootEl = document.getElementById('root');
  const root = createRoot(rootEl);

  root.render(
    <StrictMode>
      <App store={store} initialTheme={initialTheme} themeKey={THEME_KEY} />
    </StrictMode>
  );

  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) store.close();
  });
}

boot();
