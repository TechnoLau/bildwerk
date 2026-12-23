import {
  AlertTriangle,
  Archive,
  CircleAlert,
  HardDrive,
  LoaderCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ImageFormat,
  RunNotice,
  StoredImage,
} from '../types';
import {
  IMAGE_FORMAT_ORDER,
  IMAGE_FORMATS,
} from '../lib/constants';
import { formatBytes } from '../lib/utils';
import { ImageCard } from './ImageCard';

interface GalleryProps {
  images: StoredImage[];
  imagesLoading: boolean;
  format: ImageFormat;
  onFormatChange: (format: ImageFormat) => void;
  zipping: boolean;
  zipProgress: { done: number; total: number } | null;
  notice: RunNotice | null;
  onDismissNotice: () => void;
  onOpenImage: (image: StoredImage) => void;
  onDownloadImage: (image: StoredImage) => void;
  onDeleteImage: (image: StoredImage) => void;
  onDownloadZip: () => void;
  onClearAll: () => void;
  onStartIdea: () => void;
}

export function Gallery({
  images,
  imagesLoading,
  format,
  onFormatChange,
  zipping,
  zipProgress,
  notice,
  onDismissNotice,
  onOpenImage,
  onDownloadImage,
  onDeleteImage,
  onDownloadZip,
  onClearAll,
  onStartIdea,
}: GalleryProps) {
  const totalBytes = images.reduce((sum, image) => sum + image.blob.size, 0);
  const hasImages = images.length > 0;
  const noticeIcon =
    notice?.tone === 'warning' ? (
      <AlertTriangle size={18} aria-hidden="true" />
    ) : (
      <CircleAlert size={18} aria-hidden="true" />
    );

  return (
    <section className="gallery-section" aria-label="Deine Bildergalerie">
      <header className="gallery-head">
        <div className="gallery-title">
          <p className="eyebrow">Lokal auf diesem Gerät</p>
          <h2>
            Deine Galerie
            <span className="gallery-count">{images.length}</span>
          </h2>
        </div>

        <div className="gallery-tools">
          <div
            className="format-switch"
            role="group"
            aria-label="Download-Format"
          >
            <span className="format-switch-label" aria-hidden="true">
              Format
            </span>
            {IMAGE_FORMAT_ORDER.map((option) => (
              <button
                key={option}
                type="button"
                className="format-option"
                aria-pressed={format === option}
                onClick={() => onFormatChange(option)}
                disabled={zipping}
                title={`Downloads als ${IMAGE_FORMATS[option].label}`}
              >
                {IMAGE_FORMATS[option].shortLabel}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="tool-button"
            onClick={onDownloadZip}
            disabled={!hasImages || zipping}
            title="Alle Bilder als ZIP-Datei herunterladen"
          >
            {zipping ? (
              <LoaderCircle size={15} className="spin" aria-hidden="true" />
            ) : (
              <Archive size={15} aria-hidden="true" />
            )}
            {zipping
              ? zipProgress
                ? `${zipProgress.done}/${zipProgress.total}`
                : 'ZIP …'
              : 'Als ZIP'}
          </button>
          <button
            type="button"
            className="tool-button tool-button-danger"
            onClick={onClearAll}
            disabled={!hasImages || zipping}
            title="Die gesamte Galerie aus diesem Browser entfernen"
          >
            <Trash2 size={15} aria-hidden="true" />
            Leeren
          </button>
        </div>
      </header>

      <div className="gallery-subline">
        <HardDrive size={13} aria-hidden="true" />
        {hasImages
          ? `${images.length} ${images.length === 1 ? 'Bild' : 'Bilder'} · ${formatBytes(totalBytes)} lokal gespeichert`
          : 'Bilder werden nur in diesem Browser gespeichert.'}
      </div>

      {notice ? (
        <div
          className={`notice notice-${notice.tone}`}
          role={notice.tone === 'error' ? 'alert' : 'status'}
        >
          {noticeIcon}
          <div className="notice-copy">
            <p className="notice-title">{notice.title}</p>
            {notice.message ? (
              <p className="notice-message">{notice.message}</p>
            ) : null}
          </div>
          <button
            type="button"
            className="notice-close"
            onClick={onDismissNotice}
            aria-label="Hinweis schließen"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {imagesLoading ? (
        <div className="gallery-grid" aria-label="Galerie wird geladen">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="skeleton-card" />
          ))}
        </div>
      ) : hasImages ? (
        <div className="gallery-grid">
          {images.map((image) => (
            <ImageCard
              key={image.id}
              image={image}
              format={format}
              onOpen={onOpenImage}
              onDownload={onDownloadImage}
              onDelete={onDeleteImage}
            />
          ))}
        </div>
      ) : (
        <div className="empty-gallery">
          <div className="empty-art" aria-hidden="true">
            <svg viewBox="0 0 250 190" role="presentation">
              <defs>
                <linearGradient id="empty-sky" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f8c884" />
                  <stop offset="55%" stopColor="#ee8565" />
                  <stop offset="100%" stopColor="#b95a48" />
                </linearGradient>
                <linearGradient id="empty-hill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4e5741" />
                  <stop offset="100%" stopColor="#22271d" />
                </linearGradient>
              </defs>
              <g transform="rotate(-5 125 95)">
                <rect
                  x="36"
                  y="26"
                  width="178"
                  height="138"
                  rx="20"
                  fill="#e4dccd"
                  opacity="0.75"
                />
              </g>
              <g transform="rotate(2 125 95)">
                <rect
                  x="44"
                  y="20"
                  width="170"
                  height="138"
                  rx="20"
                  fill="#fffaf1"
                  stroke="rgba(23,24,19,.12)"
                />
                <rect
                  x="57"
                  y="34"
                  width="144"
                  height="84"
                  rx="12"
                  fill="url(#empty-sky)"
                />
                <circle cx="171" cy="61" r="15" fill="#ffe3a6" opacity="0.95" />
                <path
                  d="M57 101c24-18 40-4 59-13 21-10 37-22 55-9 13 9 20 9 30 6v33H57Z"
                  fill="url(#empty-hill)"
                />
                <path
                  d="M57 112c30-12 45 3 69-5 20-7 37-14 75-2v13H57Z"
                  fill="#1a1e16"
                  opacity="0.55"
                />
                <rect
                  x="57"
                  y="129"
                  width="84"
                  height="8"
                  rx="4"
                  fill="#cfc5b5"
                />
                <rect
                  x="57"
                  y="142"
                  width="52"
                  height="6"
                  rx="3"
                  fill="#e4dccf"
                />
                <circle cx="192" cy="139" r="11" fill="#d8ff5b" />
                <path
                  d="M192 133v12M186 139h12"
                  stroke="#171813"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </g>
              <g transform="rotate(14 207 56)">
                <path
                  d="M207 40c2 8 4 10 12 12-8 2-10 4-12 12-2-8-4-10-12-12 8-2 10-4 12-12Z"
                  fill="#ff6534"
                />
              </g>
            </svg>
          </div>
          <h3>Noch ganz leer hier.</h3>
          <p>
            Beschreibe deine Idee, wähle ein Bildmodell und lass los. Deine
            Ergebnisse landen automatisch hier und bleiben in diesem Browser.
          </p>
          <button type="button" className="empty-cta" onClick={onStartIdea}>
            <Sparkles size={15} aria-hidden="true" />
            Erste Idee schreiben
          </button>
        </div>
      )}
    </section>
  );
}
