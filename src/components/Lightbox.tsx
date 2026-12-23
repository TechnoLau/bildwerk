import {
  Check,
  Copy,
  Download,
  LoaderCircle,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { ImageFormat, StoredImage } from '../types';
import { IMAGE_FORMATS } from '../lib/constants';
import { describeError } from '../lib/api';
import { downloadImage } from '../lib/image';
import { copyText, formatDate, truncate } from '../lib/utils';
import { useObjectUrl } from '../hooks/useObjectUrl';
import { Modal } from './Modal';

interface LightboxProps {
  image: StoredImage | null;
  imageModelLabel: string;
  promptModelLabel: string | null;
  format: ImageFormat;
  onClose: () => void;
  onDelete: (image: StoredImage) => void;
}

const SOURCE_FORMAT_LABELS: Record<string, string> = {
  'image/png': 'PNG',
  'image/jpeg': 'JPG',
  'image/webp': 'WebP',
  'image/gif': 'GIF',
  'image/svg+xml': 'SVG',
  'image/avif': 'AVIF',
  'image/bmp': 'BMP',
};

export function Lightbox({
  image,
  imageModelLabel,
  promptModelLabel,
  format,
  onClose,
  onDelete,
}: LightboxProps) {
  const url = useObjectUrl(image?.blob);
  const [busyAction, setBusyAction] = useState<'download' | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const titleId = useId();
  const formatLabel = IMAGE_FORMATS[format].label;

  useEffect(() => {
    setBusyAction(null);
    setFeedback(null);
  }, [image?.id]);

  async function handleDownload() {
    if (!image) return;
    setBusyAction('download');
    setFeedback(null);
    try {
      await downloadImage(image, format);
      setFeedback({
        tone: 'success',
        message: `Download als ${formatLabel} gestartet.`,
      });
    } catch (error) {
      setFeedback({ tone: 'error', message: describeError(error) });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopy() {
    if (!image) return;
    setFeedback(null);
    try {
      await copyText(image.prompt);
      setFeedback({ tone: 'success', message: 'Prompt kopiert.' });
    } catch (error) {
      setFeedback({ tone: 'error', message: describeError(error) });
    }
  }

  return (
    <Modal
      open={image !== null}
      onClose={onClose}
      className="lightbox-modal"
      labelledBy={titleId}
    >
      {image ? (
        <div className="lightbox">
          <div className="lightbox-media">
            {url ? (
              <img
                src={url}
                alt={truncate(image.prompt, 140)}
                draggable={false}
              />
            ) : (
              <span className="lightbox-placeholder" aria-hidden="true" />
            )}
          </div>
          <aside className="lightbox-info">
            <div className="lightbox-head">
              <div>
                <p className="eyebrow lightbox-eyebrow">Bilddetails</p>
                <h2 className="lightbox-title" id={titleId}>
                  Dein Bild
                </h2>
              </div>
              <button
                type="button"
                className="icon-button lightbox-close"
                onClick={onClose}
                aria-label="Bildansicht schließen"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="prompt-card">
              <div className="prompt-card-head">
                <span className="prompt-label">Prompt</span>
                <button
                  type="button"
                  className="copy-button"
                  onClick={() => void handleCopy()}
                >
                  <Copy size={13} aria-hidden="true" />
                  Kopieren
                </button>
              </div>
              <p className="prompt-text">{image.prompt}</p>
            </div>

            <dl className="meta-list">
              <div className="meta-row">
                <dt>Bildmodell</dt>
                <dd>
                  {imageModelLabel}
                  <span className="meta-id">{image.imageModelId}</span>
                </dd>
              </div>
              <div className="meta-row">
                <dt>Prompt-Modell</dt>
                <dd>{promptModelLabel ?? 'Ohne Verfeinerung'}</dd>
              </div>
              <div className="meta-row">
                <dt>Auflösung</dt>
                <dd>
                  {image.width} × {image.height} px
                </dd>
              </div>
              <div className="meta-row">
                <dt>Erstellt</dt>
                <dd>{formatDate(image.createdAt)}</dd>
              </div>
              <div className="meta-row">
                <dt>Original</dt>
                <dd>
                  {SOURCE_FORMAT_LABELS[image.sourceType] ??
                    image.sourceType.replace('image/', '').toUpperCase()}
                </dd>
              </div>
            </dl>

            {feedback ? (
              <div
                className={`lightbox-feedback lightbox-feedback-${feedback.tone}`}
                role={feedback.tone === 'error' ? 'alert' : 'status'}
              >
                {feedback.tone === 'success' ? (
                  <Check size={14} aria-hidden="true" />
                ) : null}
                <span>{feedback.message}</span>
              </div>
            ) : null}

            <div className="lightbox-actions">
              <button
                type="button"
                className="button-primary"
                onClick={() => void handleDownload()}
                disabled={busyAction === 'download'}
              >
                {busyAction === 'download' ? (
                  <LoaderCircle
                    size={16}
                    className="spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Download size={16} aria-hidden="true" />
                )}
                {busyAction === 'download'
                  ? 'Wird vorbereitet …'
                  : `Als ${formatLabel} herunterladen`}
              </button>
              <button
                type="button"
                className="button-ghost-danger"
                onClick={() => onDelete(image)}
                disabled={busyAction === 'download'}
              >
                <Trash2 size={15} aria-hidden="true" />
                Löschen
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </Modal>
  );
}
