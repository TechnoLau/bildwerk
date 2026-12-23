import type { ImageFormat } from '../types';

export const VENICE_BASE_URL = 'https://api.venice.ai/api/v1';
export const API_KEY_STORAGE_KEY = 'bildwerk.veniceApiKey.v1';
export const PREFS_STORAGE_KEY = 'bildwerk.prefs.v1';

export const API_KEY_URL = 'https://venice.ai/settings/api';

export const MIN_IMAGE_COUNT = 1;
export const MAX_IMAGE_COUNT = 6;
export const MAX_IDEA_LENGTH = 2000;
export const GENERATION_CONCURRENCY = 2;

export const PREFERRED_IMAGE_MODELS = [
  'flux-2-pro',
  'z-image-turbo',
  'gpt-image-2',
  'seedream-v5-5',
  'nano-banana-3',
];

export const PREFERRED_PROMPT_MODELS = [
  'gemini-3-6-flash',
  'gemini-3-5-flash-lite',
  'mistral-5-nano',
  'deepseek-v4-1-flash-1214',
];

export interface FormatMeta {
  label: string;
  shortLabel: string;
  mimeType: string;
  extension: string;
}

export const IMAGE_FORMATS: Record<ImageFormat, FormatMeta> = {
  png: {
    label: 'PNG',
    shortLabel: 'PNG',
    mimeType: 'image/png',
    extension: 'png',
  },
  jpeg: {
    label: 'JPG',
    shortLabel: 'JPG',
    mimeType: 'image/jpeg',
    extension: 'jpg',
  },
  webp: {
    label: 'WebP',
    shortLabel: 'WEBP',
    mimeType: 'image/webp',
    extension: 'webp',
  },
};

export const IMAGE_FORMAT_ORDER: ImageFormat[] = ['png', 'jpeg', 'webp'];

export const DEFAULT_FORMAT: ImageFormat = 'png';
