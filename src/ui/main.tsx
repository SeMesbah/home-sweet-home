import '@fontsource/jersey-15/latin-400.css';
import './style.css';
import './game/game.css';
import { createRoot } from 'react-dom/client';
import { createNook } from '../app/nook';
import { App } from './App';
import { clock } from './clock';
import { text } from './strings';

const nook = createNook();

nook.subscribe(() => {
  const { timer, remainingSeconds } = nook.getState().view;
  document.title =
    timer.phase === 'idle' ? text.appName : `${clock(remainingSeconds)} ${text.phase[timer.phase]}`;
});

const root = document.getElementById('root');
if (root) createRoot(root).render(<App nook={nook} />);
