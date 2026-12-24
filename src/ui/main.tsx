import '@fontsource/jersey-15/latin-400.css';
import './style.css';
import './game/game.css';
// All styles are loaded from the start: the floating window copies them, and nothing waits for them.
import './patterns/patterns.css';
import './game/dialogue.css';
import { createRoot } from 'react-dom/client';
import { followSession, inApp } from '../app/host';
import { createNook } from '../app/nook';
import { startOffline } from '../app/offline';
import { App } from './App';
import { clock } from './clock';
import { Broken } from './game/Broken';
import { text } from './strings';

const nook = createNook();

nook.subscribe(() => {
  const { timer, remainingSeconds } = nook.getState().view;
  document.title =
    timer.phase === 'idle' ? text.appName : `${clock(remainingSeconds)} ${text.phase[timer.phase]}`;
});

followSession(nook.subscribe, () => nook.getState().view.timer);

// Only in a build: the development server changes its files all the time. The apps bring all files.
if (import.meta.env.PROD && !inApp()) startOffline(nook);

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <Broken title={text.broken.page} className="page lookback">
      <App nook={nook} />
    </Broken>,
  );
