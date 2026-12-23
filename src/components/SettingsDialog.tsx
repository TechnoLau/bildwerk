import {
  ArrowUpRight,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { API_KEY_URL } from '../lib/constants';
import { describeError } from '../lib/api';
import { Modal } from './Modal';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onConnect: (key: string) => Promise<void>;
  onRemove: () => void;
}

export function SettingsDialog({
  open,
  onClose,
  apiKey,
  onConnect,
  onRemove,
}: SettingsDialogProps) {
  const [draft, setDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const inputId = useId();

  useEffect(() => {
    if (!open) return;
    setDraft(apiKey);
    setShowKey(false);
    setBusy(false);
    setError(null);
  }, [open, apiKey]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = draft.trim();
    if (!value) {
      setError('Bitte füge deinen API-Key ein.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConnect(value);
      onClose();
    } catch (connectError) {
      setError(describeError(connectError));
    } finally {
      setBusy(false);
    }
  }

  function handleRemove() {
    if (busy) return;
    onRemove();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="settings-modal"
      labelledBy={titleId}
    >
      {open ? (
        <div className="settings-sheet">
          <div className="settings-head">
            <div className="settings-icon">
              <KeyRound size={21} aria-hidden="true" />
            </div>
            <div className="settings-heading">
              <h2 className="settings-title" id={titleId}>
                Mit Venice AI verbinden
              </h2>
              <p className="settings-intro">
                Ein API-Key schaltet alle verfügbaren Sprach- und Bildmodelle
                bei Venice AI frei – inklusive neuer Modelle.
              </p>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Einstellungen schließen"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <ol className="key-steps">
            <li>
              <span className="step-number" aria-hidden="true">
                1
              </span>
              <span>
                Erstelle in den Venice-API-Einstellungen einen API-Key.
              </span>
            </li>
            <li>
              <span className="step-number" aria-hidden="true">
                2
              </span>
              <span>
                Füge ihn hier ein. Er wird ausschließlich lokal in diesem
                Browser gespeichert.
              </span>
            </li>
            <li>
              <span className="step-number" aria-hidden="true">
                3
              </span>
              <span>
                Loslegen: Jede Anfrage geht direkt von deinem Browser an
                die Venice-API.
              </span>
            </li>
          </ol>

          <form onSubmit={handleSubmit} noValidate>
            <div className="key-field">
              <label htmlFor={inputId}>API-Key</label>
              <div className="key-input-wrap">
                <input
                  id={inputId}
                  type={showKey ? 'text' : 'password'}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="VENICE_INFERENCE_KEY_…"
                  autoComplete="off"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  disabled={busy}
                  autoFocus
                />
                <button
                  type="button"
                  className="key-toggle"
                  onClick={() => setShowKey((visible) => !visible)}
                  aria-label={showKey ? 'Key ausblenden' : 'Key anzeigen'}
                  disabled={busy}
                >
                  {showKey ? (
                    <EyeOff size={17} aria-hidden="true" />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
              <a
                className="key-link"
                href={API_KEY_URL}
                target="_blank"
                rel="noreferrer"
              >
                Key in Venice erstellen
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>

            {error ? (
              <div className="form-error" role="alert">
                <span>{error}</span>
              </div>
            ) : null}

            <div className="settings-actions">
              {apiKey ? (
                <button
                  type="button"
                  className="button-danger-ghost"
                  onClick={handleRemove}
                  disabled={busy}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  Key entfernen
                </button>
              ) : null}
              <button
                type="submit"
                className="button-primary"
                disabled={busy || draft.trim().length === 0}
              >
                {busy ? (
                  <>
                    <LoaderCircle
                      size={16}
                      className="spin"
                      aria-hidden="true"
                    />
                    Prüfe Verbindung …
                  </>
                ) : (
                  'Verbindung prüfen & speichern'
                )}
              </button>
            </div>
          </form>

          <p className="security-note">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Dein Key ist wie ein Passwort. Auf gemeinsam genutzten Geräten
              solltest du ihn nach der Nutzung wieder entfernen. Bilder und Key
              verlassen deinen Browser nicht – außer als direkte Anfrage an
              die Venice-API.
            </span>
          </p>
        </div>
      ) : null}
    </Modal>
  );
}
