/** Never a blank page: when something breaks, the crisis lines and a way to start again stay. */
import { Component, type ReactNode } from 'react';
import { Support } from '../patterns/SupportPage';
import { text } from '../strings';

interface BrokenProps {
  /** What could not be shown. */
  title: string;
  className: string;
  children: ReactNode;
}

export class Broken extends Component<BrokenProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    const { title, className, children } = this.props;
    if (!this.state.failed) return children;
    return (
      <div className={className}>
        <div className="broken" role="alert">
          <p>
            <strong>{title}</strong> {text.broken.lines}
          </p>
          <button onClick={() => location.reload()}>{text.broken.reload}</button>
        </div>
        <Support />
      </div>
    );
  }
}
