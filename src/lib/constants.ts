import type { ImageFormat } from '../types';

export const GATEWAY_BASE_URL = 'https://ai-gateway.vercel.sh/v1';
export const API_KEY_STORAGE_KEY = 'bildwerk.apiKey.v1';
export const PREFS_STORAGE_KEY = 'bildwerk.prefs.v1';

export const API_KEY_URL =
  'https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai-gateway%2Fapi-keys&title=AI+Gateway+API+Keys';

export const MIN_IMAGE_COUNT = 1;
export const MAX_IMAGE_COUNT = 6;
export const MAX_IDEA_LENGTH = 2000;
export const GENERATION_CONCURRENCY = 2;

export const PREFERRED_IMAGE_MODELS = [
  'openai/gpt-image-2',
  'google/gemini-3.1-flash-image',
  'bfl/flux-2-pro',
  'openai/gpt-image-2.5-flare',
];

export const PREFERRED_PROMPT_MODELS = [
  'google/gemini-3-flash',
  'openai/gpt-5.4-mini',
  'anthropic/claude-haiku-4.5',
  'deepseek/deepseek-v4.1-flash',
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
