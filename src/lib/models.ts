import {
  DEFAULT_FORMAT,
  IMAGE_FORMATS,
  MAX_IMAGE_COUNT,
  MIN_IMAGE_COUNT,
  PREFS_STORAGE_KEY,
  PREFERRED_IMAGE_MODELS,
  PREFERRED_PROMPT_MODELS,
} from './constants';
import type { ImageFormat, Preferences, VeniceModel } from '../types';

const PROVIDER_LABELS: Record<string, string> = {
  venice: 'Venice AI',
};

const PROVIDER_HUES: Record<string, number> = {
  venice: 18,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Alle Modelle der App kommen aus dem Venice-AI-Katalog. */
export function getModelProvider(_modelId: string): string {
  return 'venice';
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
    backgroundColor: `hsl(${hue} 65% 90%)`,
    color: `hsl(${hue} 50% 27%)`,
  };
}

export function getModelName(model: VeniceModel): string {
  return model.model_spec?.name?.trim() || model.name?.trim() || model.id;
}

export function getModelDescription(model: VeniceModel): string {
  return model.model_spec?.description?.trim() || model.description?.trim() || '';
}

export function isTextModel(model: VeniceModel): boolean {
  return model.type === 'text';
}

export function isImageModel(model: VeniceModel): boolean {
  return model.type === 'image';
}

export function isUncensoredModel(model: VeniceModel): boolean {
  return model.model_spec?.uncensored === true;
}

export function getPromptModels(models: VeniceModel[]): VeniceModel[] {
  return sortModels(models.filter(isTextModel));
}

export function getImageModels(models: VeniceModel[]): VeniceModel[] {
  return sortModels(models.filter(isImageModel));
}

export function sortModels(models: VeniceModel[]): VeniceModel[] {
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
  models: VeniceModel[],
  id: string | null | undefined,
): VeniceModel | undefined {
  if (!id) return undefined;
  return models.find((model) => model.id === id);
}

export function pickDefaultModel(
  models: VeniceModel[],
  preferredIds: string[],
): VeniceModel | undefined {
  for (const id of preferredIds) {
    const preferred = models.find((model) => model.id === id);
    if (preferred) return preferred;
  }
  return models[0];
}

export function pickImageDefault(models: VeniceModel[]): string | undefined {
  return pickDefaultModel(getImageModels(models), PREFERRED_IMAGE_MODELS)?.id;
}

export function pickPromptDefault(
  models: VeniceModel[],
): string | undefined {
  return pickDefaultModel(getPromptModels(models), PREFERRED_PROMPT_MODELS)?.id;
}

export function filterModels(
  models: VeniceModel[],
  query: string,
): VeniceModel[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return models;
  const terms = normalized.split(/\s+/);
  return models.filter((model) => {
    const haystack = [
      model.id,
      getModelName(model),
      getModelDescription(model),
      getProviderLabel(getModelProvider(model.id)),
      model.owned_by ?? '',
      ...(model.model_spec?.traits ?? []),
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

function readUsd(value: unknown): number | null {
  if (isRecord(value)) return toFiniteNumber(value.usd);
  return toFiniteNumber(value);
}

function firstUsd(
  values: Record<string, unknown> | undefined,
): number | null {
  if (!values) return null;
  for (const value of Object.values(values)) {
    const usd = readUsd(value);
    if (usd !== null) return usd;
  }
  return null;
}

/**
 * Näherungspreis pro Bild. Venice liefert je nach Modell einen
 * Generierungspreis, nach Auflösung gestaffelte Preise oder Qualitätsstufen.
 * Wir verwenden die Standardauflösung und -qualität aus den Modell-Constraints.
 */
export function getPerImagePrice(model: VeniceModel): number | null {
  const pricing = model.model_spec?.pricing;
  if (!pricing) return null;

  const constraints = model.model_spec?.constraints;
  const resolution =
    constraints?.defaultResolution ??
    constraints?.resolutions?.[0] ??
    Object.keys(pricing.resolutions ?? {})[0] ??
    Object.keys(pricing.quality ?? {})[0];
  const quality = constraints?.defaultQuality ?? constraints?.qualities?.[0];

  if (pricing.quality && resolution) {
    const byQuality = pricing.quality[resolution];
    if (byQuality) {
      const candidate =
        (quality ? byQuality[quality] : undefined) ??
        byQuality.high ??
        byQuality.medium ??
        Object.values(byQuality)[0];
      const usd = readUsd(candidate);
      if (usd !== null) return usd;
    }
  }

  if (pricing.resolutions) {
    if (resolution) {
      const usd = readUsd(pricing.resolutions[resolution]);
      if (usd !== null) return usd;
    }
    const usd = firstUsd(
      pricing.resolutions as Record<string, unknown> | undefined,
    );
    if (usd !== null) return usd;
  }

  if (pricing.generation) {
    const usd = readUsd(pricing.generation);
    if (usd !== null) return usd;
  }

  return null;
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

export function getImagePriceLabel(model: VeniceModel): string {
  const perImage = getPerImagePrice(model);
  if (perImage !== null) {
    return `ca. ${formatUsd(perImage)} / Bild`;
  }
  return '';
}

export function getPromptPriceLabel(model: VeniceModel): string {
  const pricing = model.model_spec?.pricing;
  const input = readUsd(pricing?.input);
  const output = readUsd(pricing?.output);
  if (input === null && output === null) {
    return model.model_spec?.traits?.includes('free') ? 'kostenlos' : '';
  }
  const inputLabel = input === null ? '–' : formatUsdValue(input);
  const outputLabel = output === null ? '–' : formatUsdValue(output);
  return `${inputLabel} / ${outputLabel} $ je 1M Tokens`;
}

export function getModelPriceLabel(
  model: VeniceModel,
  role: 'prompt' | 'image',
): string {
  return role === 'image'
    ? getImagePriceLabel(model)
    : getPromptPriceLabel(model);
}

export function getImageModelPrice(
  model: VeniceModel | undefined,
  count: number,
): number | null {
  if (!model) return null;
  const each = getPerImagePrice(model);
  if (each === null) return null;
  return each * count;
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
