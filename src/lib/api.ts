import { GATEWAY_BASE_URL } from './constants';
import { isImageCapableModel, isImageOnlyModel } from './models';
import type { GatewayModel } from '../types';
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

const IMAGE_CHAT_SYSTEM_MESSAGE =
  'You generate images. Respond with exactly one image and no text.';

export class GatewayError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GatewayError';
    this.status = status;
  }
}

export class EmptyImageResponseError extends Error {
  readonly responseText: string;

  constructor(responseText: string) {
    super('Das Modell hat kein Bild zurückgegeben.');
    this.name = 'EmptyImageResponseError';
    this.responseText = responseText;
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException
      ? error.name === 'AbortError'
      : error instanceof Error && error.name === 'AbortError'
  );
}

export function isAuthError(error: unknown): boolean {
  return (
    error instanceof GatewayError &&
    (error.status === 401 || error.status === 403)
  );
}

export function describeError(error: unknown): string {
  if (isAbortError(error)) {
    return 'Die Anfrage wurde abgebrochen.';
  }

  if (error instanceof EmptyImageResponseError) {
    const response = truncate(error.responseText, 220);
    if (response) {
      return `Das Modell hat kein Bild zurückgegeben. Antwort des Modells: „${response}“`;
    }
    return 'Das Modell hat kein Bild zurückgegeben. Wähle ein anderes Bildmodell oder formuliere die Idee um.';
  }

  if (error instanceof GatewayError) {
    const detail = truncate(error.message, 260);
    if (error.status === 401) {
      return 'Dein API-Key wurde nicht akzeptiert. Prüfe ihn über das Key-Menü.';
    }
    if (error.status === 402) {
      return 'Dein Vercel-Guthaben reicht für diese Anfrage nicht aus.';
    }
    if (error.status === 403) {
      return 'Diese Anfrage ist mit deinem API-Key nicht erlaubt. Prüfe Key und Budget-Limit.';
    }
    if (error.status === 429) {
      return 'Zu viele Anfragen in kurzer Zeit. Warte einen Moment und versuche es dann erneut.';
    }
    if (error.status === 400 || error.status === 404 || error.status === 422) {
      return detail
        ? `Die Anfrage wurde vom Gateway abgelehnt: ${detail}`
        : 'Die Anfrage wurde vom Gateway abgelehnt.';
    }
    if (error.status >= 500) {
      return detail
        ? `Der Anbieter meldet einen Serverfehler: ${detail}`
        : 'Der Anbieter meldet einen Serverfehler. Versuche es gleich noch einmal.';
    }
    return detail || 'Die Anfrage ist fehlgeschlagen.';
  }

  if (error instanceof TypeError) {
    return 'Keine Verbindung zum AI Gateway möglich. Prüfe deine Internetverbindung und versuche es erneut.';
  }

  if (error instanceof Error) {
    return error.message || 'Etwas ist schiefgelaufen.';
  }

  return 'Etwas ist schiefgelaufen. Bitte versuche es erneut.';
}

async function toGatewayError(response: Response): Promise<GatewayError> {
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
  return new GatewayError(
    truncate(detail || fallback, 600),
    response.status,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isGatewayModel(value: unknown): value is GatewayModel {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.type === 'string'
  );
}

function authHeaders(apiKey?: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  return headers;
}

export async function fetchModels(
  apiKey?: string,
  signal?: AbortSignal,
): Promise<GatewayModel[]> {
  const response = await fetch(`${GATEWAY_BASE_URL}/models`, {
    method: 'GET',
    headers: authHeaders(apiKey),
    signal,
  });
  if (!response.ok) throw await toGatewayError(response);

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error('Die Modellliste hat ein unerwartetes Format.');
  }

  return payload.data.filter(isGatewayModel);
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
  model: GatewayModel;
  idea: string;
  signal?: AbortSignal;
}): Promise<string> {
  const { apiKey, model, idea, signal } = options;
  const response = await fetch(`${GATEWAY_BASE_URL}/chat/completions`, {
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

  if (!response.ok) throw await toGatewayError(response);

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.choices)) {
    throw new Error('Das Prompt-Modell hat unerwartet geantwortet.');
  }
  const choice = payload.choices[0];
  if (!isRecord(choice) || !isRecord(choice.message)) {
    throw new Error('Das Prompt-Modell hat keine Antwort geliefert.');
  }

  const refined = cleanPromptOutput(
    textFromContent(choice.message.content),
  );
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

function imageReferenceFromUnknown(value: unknown): string | null {
  if (typeof value === 'string') {
    return value.startsWith('data:') || /^https?:\/\//i.test(value)
      ? value
      : null;
  }
  if (!isRecord(value)) return null;

  const imageUrl = value.image_url;
  if (typeof imageUrl === 'string') return imageUrl;
  if (isRecord(imageUrl) && typeof imageUrl.url === 'string') {
    return imageUrl.url;
  }
  if (typeof value.url === 'string') return value.url;
  if (typeof value.b64_json === 'string') {
    return `data:application/octet-stream;base64,${value.b64_json}`;
  }
  return null;
}

function collectChatImages(message: Record<string, unknown>): {
  sources: string[];
  text: string;
} {
  const sources: string[] = [];

  if (Array.isArray(message.images)) {
    for (const image of message.images) {
      const source = imageReferenceFromUnknown(image);
      if (source) sources.push(source);
    }
  }

  if (Array.isArray(message.content)) {
    for (const part of message.content) {
      if (!isRecord(part)) continue;
      const type = typeof part.type === 'string' ? part.type : '';
      if (type.includes('image')) {
        const source =
          imageReferenceFromUnknown(part) ??
          (isRecord(part.image_url)
            ? imageReferenceFromUnknown(part.image_url)
            : null);
        if (source) sources.push(source);
      }
    }
  }

  return {
    sources: Array.from(new Set(sources)),
    text: textFromContent(message.content),
  };
}

function collectImagesEndpointSources(payload: Record<string, unknown>): {
  sources: string[];
  text: string;
} {
  const sources: string[] = [];
  if (Array.isArray(payload.data)) {
    for (const item of payload.data) {
      if (!isRecord(item)) continue;
      if (typeof item.b64_json === 'string') {
        sources.push(`data:application/octet-stream;base64,${item.b64_json}`);
      } else if (typeof item.url === 'string') {
        sources.push(item.url);
      }
    }
  }
  return { sources: Array.from(new Set(sources)), text: '' };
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
  model: GatewayModel;
  prompt: string;
  signal?: AbortSignal;
}): Promise<Blob> {
  const { apiKey, model, prompt, signal } = options;
  if (!isImageCapableModel(model)) {
    throw new Error('Dieses Modell kann keine Bilder erzeugen.');
  }

  const imageOnly = isImageOnlyModel(model);
  const endpoint = imageOnly ? 'images/generations' : 'chat/completions';
  const body = imageOnly
    ? { model: model.id, prompt }
    : {
        model: model.id,
        messages: [
          { role: 'system', content: IMAGE_CHAT_SYSTEM_MESSAGE },
          { role: 'user', content: prompt },
        ],
        modalities: ['text', 'image'],
        stream: false,
      };

  const response = await fetch(`${GATEWAY_BASE_URL}/${endpoint}`, {
    method: 'POST',
    headers: {
      ...authHeaders(apiKey),
      ...JSON_HEADERS,
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) throw await toGatewayError(response);

  const payload: unknown = await response.json();
  if (!isRecord(payload)) {
    throw new Error('Das Gateway hat unerwartet geantwortet.');
  }

  let extracted = { sources: [] as string[], text: '' };
  if (imageOnly) {
    extracted = collectImagesEndpointSources(payload);
  } else {
    const choices = payload.choices;
    if (Array.isArray(choices) && isRecord(choices[0])) {
      const message = choices[0].message;
      if (isRecord(message)) {
        extracted = collectChatImages(message);
      }
    }
  }

  if (extracted.sources.length === 0) {
    throw new EmptyImageResponseError(extracted.text);
  }

  let lastError: unknown;
  for (const source of extracted.sources) {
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
