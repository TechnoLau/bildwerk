import { AlertTriangle, LoaderCircle, X } from 'lucide-react';
import { useId } from 'react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
  busy?: boolean;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
  busy = false,
}: ConfirmDialogProps) {
  const titleId = useId();
  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      className="confirm-modal"
      labelledBy={titleId}
    >
      {open ? (
        <div className="confirm-sheet">
          <div className="confirm-head">
            <span className="confirm-icon" aria-hidden="true">
              <AlertTriangle size={20} />
            </span>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Dialog schließen"
              disabled={busy}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <h2 className="confirm-title" id={titleId}>
            {title}
          </h2>
          <p className="confirm-description">{description}</p>
          <div className="confirm-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={onClose}
              disabled={busy}
            >
              Abbrechen
            </button>
            <button
              type="button"
              className="button-danger"
              onClick={() => void onConfirm()}
              disabled={busy}
            >
              {busy ? (
                <LoaderCircle
                  size={16}
                  className="spin"
                  aria-hidden="true"
                />
              ) : null}
              {confirmLabel}
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
