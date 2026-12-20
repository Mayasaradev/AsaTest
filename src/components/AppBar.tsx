import type { ReactNode } from 'react';

interface Props {
  title: string;
  onBack?: () => void;
  actions?: ReactNode;
}

export function AppBar({ title, onBack, actions }: Props) {
  return (
    <header className="app-bar">
      {onBack && (
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          ←
        </button>
      )}
      <h1>{title}</h1>
      {actions}
    </header>
  );
}
