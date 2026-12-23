export type ImageFormat = 'png' | 'jpeg' | 'webp';

export interface VenicePrice {
  usd?: number;
  diem?: number;
  [key: string]: unknown;
}

export interface VenicePricing {
  input?: VenicePrice;
  output?: VenicePrice;
  cache_input?: VenicePrice;
  generation?: VenicePrice;
  resolutions?: Record<string, VenicePrice>;
  quality?: Record<string, Record<string, VenicePrice>>;
  upscale?: Record<string, VenicePrice>;
  [key: string]: unknown;
}

export interface VeniceModelConstraints {
  promptCharacterLimit?: number;
  steps?: {
    default?: number;
    max?: number;
  };
  widthHeightDivisor?: number;
  aspectRatios?: string[];
  defaultAspectRatio?: string;
  resolutions?: string[];
  defaultResolution?: string;
  qualities?: string[];
  defaultQuality?: string;
  supportsTransparentBackground?: boolean;
  [key: string]: unknown;
}

export interface VeniceModelSpec {
  name?: string;
  description?: string;
  pricing?: VenicePricing;
  constraints?: VeniceModelConstraints;
  capabilities?: Record<string, unknown>;
  traits?: string[];
  privacy?: string;
  uncensored?: boolean;
  supportsWebSearch?: boolean;
  supportsOptimizePromptThinking?: boolean;
  supportsStyleReferences?: boolean;
  [key: string]: unknown;
}

export interface VeniceModel {
  id: string;
  object?: string;
  created?: number;
  name?: string;
  description?: string;
  type: string;
  owned_by?: string;
  context_length?: number;
  model_spec?: VeniceModelSpec;
  [key: string]: unknown;
}

export interface StoredImage {
  id: string;
  blob: Blob;
  prompt: string;
  rawPrompt: string;
  imageModelId: string;
  promptModelId: string | null;
  createdAt: number;
  width: number;
  height: number;
  sourceType: string;
}

export interface Preferences {
  promptModelId?: string | null;
  imageModelId?: string;
  count?: number;
  format?: ImageFormat;
}

export type KeyState =
  | 'none'
  | 'checking'
  | 'valid'
  | 'invalid'
  | 'unverified';

export interface GenerationProgress {
  phase: 'refining' | 'generating';
  processed: number;
  total: number;
}

export interface RunNotice {
  tone: 'error' | 'warning';
  title: string;
  message?: string;
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'neutral' | 'error';
}
