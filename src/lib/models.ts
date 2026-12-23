import {
  DEFAULT_FORMAT,
  IMAGE_FORMATS,
  MAX_IMAGE_COUNT,
  MIN_IMAGE_COUNT,
  PREFS_STORAGE_KEY,
  PREFERRED_IMAGE_MODELS,
  PREFERRED_PROMPT_MODELS,
} from './constants';
import type { GatewayModel, ImageFormat, Preferences } from '../types';

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: 'Anthropic',
  bfl: 'Black Forest Labs',
  bytedance: 'ByteDance',
  deepseek: 'DeepSeek',
  google: 'Google',
  klingai: 'Kling AI',
  meta: 'Meta',
  microsoft: 'Microsoft',
  minimax: 'MiniMax',
  moonshotai: 'Moonshot AI',
  openai: 'OpenAI',
  quiverai: 'QuiverAI',
  recraft: 'Recraft',
  spacexai: 'SpaceXAI',
  topaz: 'Topaz Labs',
  xai: 'xAI',
  zai: 'Z.ai',
};

const PROVIDER_HUES: Record<string, number> = {
  anthropic: 28,
  bfl: 270,
  bytedance: 200,
  deepseek: 225,
  google: 218,
  openai: 162,
  spacexai: 280,
  zai: 250,
};

export function getModelProvider(modelId: string): string {
  return modelId.split('/')[0] ?? modelId;
}

export function getProviderLabel(provider: string): string {
  return PROVIDER_LABELS[provider] ?? provider;
}

export function getProviderInitials(provider: string): string {
  const label = getProviderLabel(provider);
  const words = label.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return words
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase();
  }
  return label.slice(0, 2).toUpperCase();
}

export function getProviderTone(provider: string): {
  backgroundColor: string;
  color: string;
} {
  let hue = PROVIDER_HUES[provider];
  if (hue === undefined) {
    let hash = 0;
    for (const char of provider) {
      hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    }
    hue = hash % 360;
  }
  return {
    backgroundColor: `hsl(${hue} 58% 89%)`,
    color: `hsl(${hue} 48% 26%)`,
  };
}

export function getModelName(model: GatewayModel): string {
  return model.name?.trim() || model.id;
}

export function isLanguageModel(model: GatewayModel): boolean {
  if (model.type !== 'language') return false;
  const output = model.modalities?.output;
  return !output || output.includes('text');
}

export function isImageCapableModel(model: GatewayModel): boolean {
  if (model.type === 'image') return true;
  if (model.type !== 'language') return false;
  return Boolean(
    model.modalities?.output?.includes('image') ||
      model.tags?.includes('image-generation'),
  );
}

export function getPromptModels(models: GatewayModel[]): GatewayModel[] {
  return sortModels(models.filter(isLanguageModel));
}

export function getImageModels(models: GatewayModel[]): GatewayModel[] {
  return sortModels(models.filter(isImageCapableModel));
}

export function sortModels(models: GatewayModel[]): GatewayModel[] {
  return [...models].sort((a, b) => {
    const nameA = getModelName(a);
    const nameB = getModelName(b);
    return (
      nameA.localeCompare(nameB, 'en', { numeric: true }) ||
      a.id.localeCompare(b.id, 'en')
    );
  });
}

export function findModel(
  models: GatewayModel[],
  id: string | null | undefined,
): GatewayModel | undefined {
  if (!id) return undefined;
  return models.find((model) => model.id === id);
}

export function pickDefaultModel(
  models: GatewayModel[],
  preferredIds: string[],
): GatewayModel | undefined {
  for (const id of preferredIds) {
    const preferred = models.find((model) => model.id === id);
    if (preferred) return preferred;
  }
  return models[0];
}

export function pickImageDefault(models: GatewayModel[]): string | undefined {
  return pickDefaultModel(getImageModels(models), PREFERRED_IMAGE_MODELS)?.id;
}

export function pickPromptDefault(
  models: GatewayModel[],
): string | undefined {
  return pickDefaultModel(getPromptModels(models), PREFERRED_PROMPT_MODELS)?.id;
}

export function filterModels(
  models: GatewayModel[],
  query: string,
): GatewayModel[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return models;
  const terms = normalized.split(/\s+/);
  return models.filter((model) => {
    const haystack = [
      model.id,
      model.name ?? '',
      model.description ?? '',
      getProviderLabel(getModelProvider(model.id)),
      ...(model.tags ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** Preis pro Bild, sofern die Modellliste ihn ausweist. */
export function getPerImagePrice(model: GatewayModel): number | null {
  const pricing = model.pricing;
  if (!pricing) return null;

  const direct = toFiniteNumber(pricing.image);
  if (direct !== null) return direct;

  const variants = pricing.image_dimension_quality_pricing;
  if (!Array.isArray(variants) || variants.length === 0) return null;

  const preferred =
    variants.find(
      (variant) =>
        typeof variant.size === 'string' &&
        variant.size.toLowerCase() === 'default',
    ) ??
    variants.find((variant) => variant.quality === undefined) ??
    variants[0];

  return toFiniteNumber(preferred?.cost);
}

function formatUsdValue(value: number): string {
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }).format(value);
}

export function formatUsd(value: number): string {
  return `${formatUsdValue(value)} $`;
}

export function getImagePriceLabel(model: GatewayModel): string {
  const perImage = getPerImagePrice(model);
  if (perImage !== null) {
    return `ca. ${formatUsd(perImage)} / Bild`;
  }

  const input = toFiniteNumber(model.pricing?.input);
  const output = toFiniteNumber(model.pricing?.output);
  if (input !== null || output !== null) {
    return 'Token-basierte Abrechnung';
  }
  return '';
}

export function getPromptPriceLabel(model: GatewayModel): string {
  const input = toFiniteNumber(model.pricing?.input);
  const output = toFiniteNumber(model.pricing?.output);
  if (input === null && output === null) {
    return model.tags?.includes('free') ? 'kostenlos' : '';
  }
  const inputLabel =
    input === null ? '–' : formatUsdValue(input * 1_000_000);
  const outputLabel =
    output === null ? '–' : formatUsdValue(output * 1_000_000);
  return `${inputLabel} / ${outputLabel} $ je 1M Tokens`;
}

export function getModelPriceLabel(
  model: GatewayModel,
  role: 'prompt' | 'image',
): string {
  return role === 'image'
    ? getImagePriceLabel(model)
    : getPromptPriceLabel(model);
}

export function getImageModelPrice(
  model: GatewayModel | undefined,
  count: number,
): number | null {
  if (!model) return null;
  const each = getPerImagePrice(model);
  if (each === null) return null;
  return each * count;
}

export function isImageOnlyModel(model: GatewayModel): boolean {
  return model.type === 'image';
}

export function sanitizeCount(value: unknown, fallback: number): number {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number.parseInt(value, 10)
        : NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(MAX_IMAGE_COUNT, Math.max(MIN_IMAGE_COUNT, Math.round(parsed)));
}

export function sanitizeFormat(value: unknown): ImageFormat {
  if (typeof value === 'string' && value in IMAGE_FORMATS) {
    return value as ImageFormat;
  }
  return DEFAULT_FORMAT;
}

export function readPreferences(): Preferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const candidate = parsed as Record<string, unknown>;
    const prefs: Preferences = {};

    if (
      typeof candidate.imageModelId === 'string' &&
      candidate.imageModelId.trim()
    ) {
      prefs.imageModelId = candidate.imageModelId;
    }
    if (candidate.promptModelId === null) {
      prefs.promptModelId = null;
    } else if (
      typeof candidate.promptModelId === 'string' &&
      candidate.promptModelId.trim()
    ) {
      prefs.promptModelId = candidate.promptModelId;
    }
    if (candidate.count !== undefined) {
      prefs.count = sanitizeCount(candidate.count, 1);
    }
    if (candidate.format !== undefined) {
      prefs.format = sanitizeFormat(candidate.format);
    }
    return prefs;
  } catch {
    return {};
  }
}
