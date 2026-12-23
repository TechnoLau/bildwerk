import { LoaderCircle, Settings2 } from 'lucide-react';
import type { KeyState } from '../types';

interface TopBarProps {
  keyState: KeyState;
  onOpenSettings: () => void;
}

const STATUS_COPY: Record<
  KeyState,
  { full: string; short: string; label: string }
> = {
  none: {
    full: 'API-Key einrichten',
    short: 'Key fehlt',
    label: 'API-Key einrichten',
  },
  checking: {
    full: 'Verbindung wird geprüft',
    short: 'Prüfe …',
    label: 'Verbindung wird geprüft',
  },
  valid: {
    full: 'Venice AI verbunden',
    short: 'Verbunden',
    label: 'Venice AI verbunden. API-Key und Verbindung verwalten',
  },
  invalid: {
    full: 'API-Key ungültig',
    short: 'Key ungültig',
    label: 'API-Key ungültig. Key prüfen',
  },
  unverified: {
    full: 'Verbindung prüfen',
    short: 'Prüfen',
    label: 'Verbindung konnte nicht geprüft werden. Erneut versuchen',
  },
};

export function TopBar({ keyState, onOpenSettings }: TopBarProps) {
  const copy = STATUS_COPY[keyState];
  return (
    <header className="topbar">
      <a className="brand" href="./" aria-label="Bildwerk Startseite">
        <svg
          viewBox="0 0 42 42"
          className="brand-mark"
          aria-hidden="true"
        >
          <rect width="42" height="42" rx="13" fill="#171813" />
          <circle cx="21" cy="21" r="11" fill="#ff6534" />
          <path d="M21 10a11 11 0 0 1 11 11H21Z" fill="#d8ff5b" />
          <circle cx="21" cy="21" r="4.4" fill="#171813" />
          <circle cx="21" cy="21" r="1.6" fill="#fbfaf6" />
        </svg>
        <span className="brand-text">
          <span className="brand-name">Bildwerk</span>
          <span className="brand-tag">Bildstudio mit Venice AI</span>
        </span>
      </a>

      <button
        type="button"
        className={`status-button status-${keyState}`}
        onClick={onOpenSettings}
        aria-label={copy.label}
        title="API-Key und Verbindung verwalten"
      >
        {keyState === 'checking' ? (
          <LoaderCircle size={14} className="spin" aria-hidden="true" />
        ) : (
          <span className="status-dot" aria-hidden="true" />
        )}
        <span className="status-text status-text-full">{copy.full}</span>
        <span className="status-text status-text-short">{copy.short}</span>
        <Settings2 size={15} aria-hidden="true" />
      </button>
    </header>
  );
}
