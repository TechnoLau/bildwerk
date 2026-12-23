export type ImageFormat = 'png' | 'jpeg' | 'webp';

export interface ModelPricing {
  image?: string | number;
  input?: string | number;
  output?: string | number;
  image_dimension_quality_pricing?: Array<{
    size?: string;
    quality?: string;
    cost?: string | number;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export interface GatewayModel {
  id: string;
  name?: string;
  description?: string;
  type: string;
  tags?: string[];
  modalities?: {
    input?: string[];
    output?: string[];
  };
  supported_parameters?: string[];
  pricing?: ModelPricing;
  context_window?: number;
  max_tokens?: number;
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
