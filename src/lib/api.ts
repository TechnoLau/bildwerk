import { VENICE_BASE_URL } from './constants';
import { isImageModel } from './models';
import type { VeniceModel } from '../types';
import { truncate } from './utils';

const JSON_HEADERS = {
  'Content-Type': 'application/json',
};

const PROMPT_SYSTEM_MESSAGE = [
  'You are a meticulous art director and prompt engineer for text-to-image models.',
  "Rewrite the user's idea as one vivid, self-contained image-generation prompt.",
  'Keep every requested subject, action, and detail. Add only details that make the image more visually specific: composition, camera angle or lens, lighting, color palette, materials, setting, and style.',
  'If the idea contains text that should be visible in the image, keep that text exactly as written.',
  'Do not mention image-generation mechanics, do not add explanations, do not use headings or bullet points, and do not wrap the answer in quotes.',
  'Return only the final prompt in English.',
].join(' ');

export class VeniceApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'VeniceApiError';
    this.status = status;
  }
}

export class EmptyImageResponseError extends Error {
  constructor() {
    super('Das Modell hat kein Bild zurückgegeben.');
    this.name = 'EmptyImageResponseError';
  }
}

export class ContentViolationError extends Error {
  constructor() {
    super('Venice AI hat das Bild wegen einer Inhaltsrichtlinie blockiert.');
    this.name = 'ContentViolationError';
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException
      ? error.name === 'AbortError'
      : error instanceof Error && error.name === 'AbortError'
  );
}

export function normalizeApiKey(value: string): string {
  let key = value.trim();
  if (/^bearer\s+/i.test(key)) {
    key = key.replace(/^bearer\s+/i, '').trim();
  }
  if (
    key.length >= 2 &&
    ((key.startsWith('"') && key.endsWith('"')) ||
      (key.startsWith("'") && key.endsWith("'")))
  ) {
    key = key.slice(1, -1).trim();
  }
  return key;
}

/**
 * 401 kann bei Venice auch bedeuten, dass nur ein einzelnes Modell einen
 * Pro-Plan verlangt. Dann ist der Key selbst weiterhin gültig.
 */
export function isKeyRejectedError(error: unknown): boolean {
  if (!(error instanceof VeniceApiError) || error.status !== 401) {
    return false;
  }
  const detail = error.message.toLowerCase();
  return !(
    detail.includes('only available to pro') ||
    detail.includes('model is only available to pro')
  );
}

export function describeError(error: unknown): string {
  if (isAbortError(error)) {
    return 'Die Anfrage wurde abgebrochen.';
  }

  if (error instanceof EmptyImageResponseError) {
    return 'Das Modell hat kein Bild zurückgegeben. Wähle ein anderes Bildmodell oder formuliere die Idee um.';
  }

  if (error instanceof ContentViolationError) {
    return 'Venice AI bzw. der Modellanbieter hat dieses Bild wegen einer Inhaltsrichtlinie blockiert (schwarzes Bild). Es wurde nicht gespeichert. Wähle für NSFW ein unzensiertes Modell – zum Beispiel Lustify v8, Lustify SDXL, Anime (WAI) oder Chroma – und versuche es erneut.';
  }

  if (error instanceof VeniceApiError) {
    const detail = truncate(error.message, 260);
    if (error.status === 401) {
      const lower = detail.toLowerCase();
      if (lower.includes('pro subscription is inactive')) {
        return 'Dein Venice-Konto hat keinen aktiven API-Zugang (Pro-Abo inaktiv). Prüfe deinen Plan in den Venice-API-Einstellungen.';
      }
      if (lower.includes('only available to pro')) {
        return 'Dieses Modell ist nur für Venice-Pro-Nutzer verfügbar. Wähle ein anderes Modell oder upgrade deinen Plan.';
      }
      if (lower.includes('does not look like a venice api key')) {
        return 'Der eingegebene Wert sieht nicht wie ein vollständiger Venice-API-Key aus. Kopiere den Key direkt über die Kopierfunktion in den Venice-API-Einstellungen.';
      }
      if (lower.includes('admin api key required')) {
        return 'Für diese Aktion verlangt Venice einen Admin-API-Key.';
      }
      return 'Dein Venice-API-Key wurde nicht akzeptiert. Prüfe ihn über das Key-Menü.';
    }
    if (error.status === 402) {
      return 'Dein Venice-Guthaben oder das Budget dieses API-Keys reicht für diese Anfrage nicht aus.';
    }
    if (error.status === 403) {
      return 'Diese Anfrage ist mit deinem Venice-API-Key nicht erlaubt. Prüfe die Key-Berechtigungen.';
    }
    if (error.status === 429) {
      return 'Venice AI drosselt gerade die Anfragen. Warte einen Moment und versuche es dann erneut.';
    }
    if (error.status === 400 || error.status === 404 || error.status === 422) {
      return detail
        ? `Die Anfrage wurde von Venice AI abgelehnt: ${detail}`
        : 'Die Anfrage wurde von Venice AI abgelehnt.';
    }
    if (error.status >= 500) {
      return detail
        ? `Venice AI meldet einen Serverfehler: ${detail}`
        : 'Venice AI meldet einen Serverfehler. Versuche es gleich noch einmal.';
    }
    return detail || 'Die Anfrage ist fehlgeschlagen.';
  }

  if (error instanceof TypeError) {
    return 'Keine Verbindung zu Venice AI möglich. Prüfe deine Internetverbindung und versuche es erneut.';
  }

  if (error instanceof Error) {
    return error.message || 'Etwas ist schiefgelaufen.';
  }

  return 'Etwas ist schiefgelaufen. Bitte versuche es erneut.';
}

async function toVeniceError(response: Response): Promise<VeniceApiError> {
  let detail = '';
  try {
    const text = await response.text();
    if (text) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (isRecord(parsed)) {
          const error = parsed.error;
          if (isRecord(error) && typeof error.message === 'string') {
            detail = error.message;
          } else if (typeof parsed.message === 'string') {
            detail = parsed.message;
          } else if (typeof error === 'string') {
            detail = error;
          }
        }
      } catch {
        detail = text;
      }
    }
  } catch {
    // Der Statuscode bleibt auch ohne lesbaren Body aussagekräftig.
  }

  const fallback = `Anfrage fehlgeschlagen (HTTP ${response.status}).`;
  return new VeniceApiError(truncate(detail || fallback, 600), response.status);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function headerIsTrue(value: string | null): boolean {
  return value?.toLowerCase() === 'true';
}

function isVeniceModel(value: unknown): value is VeniceModel {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.type === 'string'
  );
}

function authHeaders(apiKey: string): Record<string, string> {
  return {
    Accept: 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
}

async function fetchModelType(
  type: 'text' | 'image',
  signal?: AbortSignal,
): Promise<VeniceModel[]> {
  const response = await fetch(`${VENICE_BASE_URL}/models?type=${type}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw await toVeniceError(response);

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error('Die Modellliste hat ein unerwartetes Format.');
  }

  return payload.data.filter(isVeniceModel);
}

export async function fetchModels(
  signal?: AbortSignal,
): Promise<VeniceModel[]> {
  const [textModels, imageModels] = await Promise.all([
    fetchModelType('text', signal),
    fetchModelType('image', signal),
  ]);

  const byId = new Map<string, VeniceModel>();
  for (const model of [...textModels, ...imageModels]) {
    byId.set(model.id, model);
  }
  return Array.from(byId.values());
}

/**
 * Der Modellkatalog ist öffentlich. Für den Verbindungstest nutzen wir daher
 * den Rate-Limit-Endpunkt, der jeden Key-Typ akzeptiert und nichts kostet.
 */
export async function validateApiKey(
  apiKey: string,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${VENICE_BASE_URL}/api_keys/rate_limits`, {
    method: 'GET',
    headers: authHeaders(apiKey),
    signal,
  });
  if (!response.ok) throw await toVeniceError(response);
}

function textFromContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part) => {
      if (typeof part === 'string') return part;
      if (isRecord(part) && typeof part.text === 'string') return part.text;
      return '';
    })
    .join('');
}

function cleanPromptOutput(value: string): string {
  let text = value.trim();
  text = text.replace(/^```[a-zA-Z0-9_-]*\s*/, '').replace(/\s*```$/, '');
  text = text.replace(/^(?:final\s+)?prompt\s*:\s*/i, '').trim();

  const pairs: Array<[string, string]> = [
    ['"', '"'],
    ["'", "'"],
    ['„', '“'],
    ['“', '”'],
    ['«', '»'],
  ];
  for (const [open, close] of pairs) {
    if (
      text.length > 2 &&
      text.startsWith(open) &&
      text.endsWith(close) &&
      !text.slice(open.length, -close.length).includes(open)
    ) {
      text = text.slice(open.length, -close.length).trim();
      break;
    }
  }

  return text.trim();
}

export async function refinePrompt(options: {
  apiKey: string;
  model: VeniceModel;
  idea: string;
  signal?: AbortSignal;
}): Promise<string> {
  const { apiKey, model, idea, signal } = options;
  const response = await fetch(`${VENICE_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      ...authHeaders(apiKey),
      ...JSON_HEADERS,
    },
    body: JSON.stringify({
      model: model.id,
      messages: [
        { role: 'system', content: PROMPT_SYSTEM_MESSAGE },
        { role: 'user', content: idea },
      ],
      stream: false,
    }),
    signal,
  });

  if (!response.ok) throw await toVeniceError(response);

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.choices)) {
    throw new Error('Das Prompt-Modell hat unerwartet geantwortet.');
  }
  const choice = payload.choices[0];
  if (!isRecord(choice) || !isRecord(choice.message)) {
    throw new Error('Das Prompt-Modell hat keine Antwort geliefert.');
  }

  const refined = cleanPromptOutput(textFromContent(choice.message.content));
  if (!refined) {
    const refusal =
      typeof choice.message.refusal === 'string'
        ? choice.message.refusal
        : '';
    if (refusal) {
      throw new Error(
        `Das Prompt-Modell konnte die Idee nicht verarbeiten: ${truncate(
          refusal,
          240,
        )}`,
      );
    }
    throw new Error(
      'Das Prompt-Modell hat keinen Text geliefert. Wähle ein anderes Prompt-Modell oder generiere direkt ohne Verfeinerung.',
    );
  }

  return refined;
}

function collectImageSources(payload: Record<string, unknown>): string[] {
  const sources: string[] = [];

  const addSource = (value: unknown) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) sources.push(trimmed);
      return;
    }
    if (!isRecord(value)) return;
    if (typeof value.b64_json === 'string') sources.push(value.b64_json);
    else if (typeof value.url === 'string') sources.push(value.url);
    else if (typeof value.image === 'string') sources.push(value.image);
  };

  if (Array.isArray(payload.images)) {
    for (const image of payload.images) addSource(image);
  }

  if (Array.isArray(payload.data)) {
    for (const image of payload.data) addSource(image);
  }

  return Array.from(new Set(sources));
}

function decodeBase64(input: string): Uint8Array {
  const binary = atob(input.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function decodeDataUri(source: string): Blob {
  const commaIndex = source.indexOf(',');
  if (commaIndex < 0) {
    throw new Error('Die Bilddaten konnten nicht gelesen werden.');
  }

  const metadata = source.slice(5, commaIndex);
  const payload = source.slice(commaIndex + 1);
  const mimeType = metadata.split(';')[0] || 'application/octet-stream';
  const isBase64 = /;base64(?:;|$)/i.test(metadata);

  let bytes: Uint8Array;
  if (isBase64) {
    bytes = decodeBase64(payload);
  } else {
    bytes = new TextEncoder().encode(decodeURIComponent(payload));
  }

  return new Blob([bytes as BlobPart], { type: mimeType });
}

async function sniffImageType(blob: Blob): Promise<string | null> {
  const bytes = new Uint8Array(await blob.slice(0, 512).arrayBuffer());
  if (bytes.length >= 8) {
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return 'image/png';
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'image/jpeg';
    }
    if (
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38
    ) {
      return 'image/gif';
    }
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
    if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
      return 'image/bmp';
    }
  }

  const prefix = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes)
    .trimStart()
    .toLowerCase();
  if (prefix.startsWith('<svg') || prefix.startsWith('<?xml')) {
    return 'image/svg+xml';
  }
  return null;
}

async function ensureImageBlob(blob: Blob): Promise<Blob> {
  if (blob.type.startsWith('image/')) return blob;
  const type = await sniffImageType(blob);
  if (!type) {
    throw new Error(
      'Das Modell hat Daten zurückgegeben, die kein lesbares Bild sind.',
    );
  }
  return new Blob([blob], { type });
}

async function blobFromImageSource(
  source: string,
  signal?: AbortSignal,
): Promise<Blob> {
  if (source.startsWith('data:')) {
    return ensureImageBlob(decodeDataUri(source));
  }

  if (/^https?:\/\//i.test(source)) {
    const response = await fetch(source, { signal });
    if (!response.ok) {
      throw new Error(
        `Das erzeugte Bild konnte nicht heruntergeladen werden (HTTP ${response.status}).`,
      );
    }
    return ensureImageBlob(await response.blob());
  }

  if (/^[A-Za-z0-9+/=\s]+$/.test(source) && source.length > 100) {
    return ensureImageBlob(
      new Blob([decodeBase64(source) as BlobPart], {
        type: 'application/octet-stream',
      }),
    );
  }

  throw new Error('Das Modell hat kein lesbares Bild zurückgegeben.');
}

export async function generateImage(options: {
  apiKey: string;
  model: VeniceModel;
  prompt: string;
  signal?: AbortSignal;
}): Promise<Blob> {
  const { apiKey, model, prompt, signal } = options;
  if (!isImageModel(model)) {
    throw new Error('Dieses Modell kann keine Bilder erzeugen.');
  }

  const response = await fetch(`${VENICE_BASE_URL}/image/generate`, {
    method: 'POST',
    headers: {
      ...authHeaders(apiKey),
      ...JSON_HEADERS,
    },
    body: JSON.stringify({
      model: model.id,
      prompt,
      // Unzensierte Bildmodelle sollen auch Erwachseneninhalte ungefiltert
      // zurückgeben. Provider-Content-Policies bleiben davon unberührt.
      safe_mode: false,
    }),
    signal,
  });

  if (!response.ok) throw await toVeniceError(response);

  if (
    headerIsTrue(response.headers.get('x-venice-is-content-violation')) ||
    headerIsTrue(
      response.headers.get('x-venice-is-adult-model-content-violation'),
    )
  ) {
    try {
      await response.body?.cancel();
    } catch {
      // Das Blockieren des Bodys ist nur Aufräumarbeit.
    }
    throw new ContentViolationError();
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload)) {
    throw new Error('Venice AI hat unerwartet geantwortet.');
  }

  const sources = collectImageSources(payload);
  if (sources.length === 0) {
    throw new EmptyImageResponseError();
  }

  let lastError: unknown;
  for (const source of sources) {
    try {
      return await blobFromImageSource(source, signal);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Das erzeugte Bild konnte nicht gelesen werden.');
}
