import { IMAGE_FORMATS } from './constants';
import type { ImageFormat, StoredImage } from '../types';
import { fileTimestamp } from './utils';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function imageFilename(image: StoredImage, format: ImageFormat): string {
  const meta = IMAGE_FORMATS[format];
  const model = slugify(image.imageModelId.split('/').pop() ?? 'bild');
  const unique = image.id.replace(/-/g, '').slice(0, 6);
  return `bildwerk-${fileTimestamp(image.createdAt)}${model ? `-${model}` : ''}-${unique}.${meta.extension}`;
}

function loadImageElement(blob: Blob): Promise<{
  image: HTMLImageElement;
  url: string;
}> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve({ image, url });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new Error(
          'Das Bild konnte im Browser nicht geöffnet werden. Möglicherweise wird das Format nicht unterstützt.',
        ),
      );
    };
    image.src = url;
  });
}

export async function getImageDimensions(
  blob: Blob,
): Promise<{ width: number; height: number }> {
  const { image, url } = await loadImageElement(blob);
  URL.revokeObjectURL(url);
  return {
    width: image.naturalWidth || 1024,
    height: image.naturalHeight || 1024,
  };
}

export async function convertImage(
  blob: Blob,
  format: ImageFormat,
): Promise<Blob> {
  const meta = IMAGE_FORMATS[format];
  if (blob.type.toLowerCase() === meta.mimeType) return blob;

  const { image, url } = await loadImageElement(blob);
  try {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) {
      throw new Error('Die Bildgröße konnte nicht ermittelt werden.');
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Die Bildumwandlung wird von diesem Browser nicht unterstützt.');
    }

    if (format === 'jpeg') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(image, 0, 0, width, height);

    const converted = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, meta.mimeType, 0.92);
    });
    if (!converted) {
      throw new Error(
        `Das Bild konnte nicht als ${meta.label} gespeichert werden.`,
      );
    }
    if (converted.type !== meta.mimeType) {
      throw new Error(
        `Dein Browser kann das Format ${meta.label} nicht erzeugen. Wähle ein anderes Format.`,
      );
    }
    return converted;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadImage(
  image: StoredImage,
  format: ImageFormat,
): Promise<void> {
  const converted = await convertImage(image.blob, format);
  downloadBlob(converted, imageFilename(image, format));
}

export async function buildZip(
  images: StoredImage[],
  format: ImageFormat,
  onProgress?: (done: number, total: number) => void,
): Promise<{ blob: Blob; filename: string }> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  let done = 0;
  for (const image of images) {
    const converted = await convertImage(image.blob, format);
    zip.file(imageFilename(image, format), converted);
    done += 1;
    onProgress?.(done, images.length);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'STORE',
  });
  return {
    blob,
    filename: `bildwerk-${fileTimestamp(Date.now())}.zip`,
  };
}
