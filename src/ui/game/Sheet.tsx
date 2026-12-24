/** A large panel over the darkened house, with its name and "Close" at the top. */
import type { ReactNode } from 'react';
import { text } from '../strings';
import { Frame } from './Frame';

interface SheetProps {
  title: string;
  calm: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({ title, calm, onClose, children }: SheetProps) {
  return (
    <Frame label={title} className="sheet lookback" calm={calm} onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <button data-first onClick={onClose}>
          {text.close}
        </button>
      </header>
      {children}
    </Frame>
  );
}
