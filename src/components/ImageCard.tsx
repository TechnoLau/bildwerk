import { Download, Trash2 } from 'lucide-react';
import type { ImageFormat, StoredImage } from '../types';
import { IMAGE_FORMATS } from '../lib/constants';
import { formatDate, truncate } from '../lib/utils';
import { useObjectUrl } from '../hooks/useObjectUrl';

interface ImageCardProps {
  image: StoredImage;
  format: ImageFormat;
  onOpen: (image: StoredImage) => void;
  onDownload: (image: StoredImage) => void;
  onDelete: (image: StoredImage) => void;
}

export function ImageCard({
  image,
  format,
  onOpen,
  onDownload,
  onDelete,
}: ImageCardProps) {
  const url = useObjectUrl(image.blob);
  const formatLabel = IMAGE_FORMATS[format].label;

  return (
    <article className="image-card">
      <button
        type="button"
        className="image-card-open"
        onClick={() => onOpen(image)}
        aria-label={`Bild öffnen: ${truncate(image.prompt, 80)}`}
      >
        {url ? (
          <img
            src={url}
            alt={truncate(image.prompt, 140)}
            loading="lazy"
            draggable={false}
          />
        ) : (
          <span className="image-card-placeholder" aria-hidden="true" />
        )}
      </button>

      <div className="image-card-actions">
        <button
          type="button"
          className="card-action-button"
          onClick={() => onDownload(image)}
          aria-label={`Als ${formatLabel} herunterladen`}
          title={`Als ${formatLabel} herunterladen`}
        >
          <Download size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="card-action-button card-action-danger"
          onClick={() => onDelete(image)}
          aria-label="Bild löschen"
          title="Bild löschen"
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="image-card-caption" aria-hidden="true">
        <span className="image-card-prompt">
          {truncate(image.prompt, 96)}
        </span>
        <span className="image-card-meta">
          {image.width}×{image.height} · {formatDate(image.createdAt)}
        </span>
      </div>
    </article>
  );
}
