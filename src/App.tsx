import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Gallery } from './components/Gallery';
import { Lightbox } from './components/Lightbox';
import { SettingsDialog } from './components/SettingsDialog';
import { StudioPanel } from './components/StudioPanel';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import {
  API_KEY_STORAGE_KEY,
  DEFAULT_FORMAT,
  GENERATION_CONCURRENCY,
  IMAGE_FORMATS,
  PREFS_STORAGE_KEY,
} from './lib/constants';
import {
  GatewayError,
  describeError,
  fetchModels,
  generateImage,
  isAbortError,
  refinePrompt,
} from './lib/api';
import {
  clearImages,
  deleteImage,
  isStorageFullError,
  listImages,
  saveImage,
} from './lib/db';
import {
  buildZip,
  downloadBlob,
  downloadImage,
  getImageDimensions,
} from './lib/image';
import {
  findModel,
  getImageModels,
  getModelName,
  getPromptModels,
  pickImageDefault,
  pickPromptDefault,
  readPreferences,
  sanitizeCount,
} from './lib/models';
import { copyText, createId } from './lib/utils';
import type {
  GatewayModel,
  GenerationProgress,
  ImageFormat,
  KeyState,
  Preferences,
  RunNotice,
  StoredImage,
  ToastMessage,
} from './types';

type PendingConfirm =
  | { kind: 'delete'; image: StoredImage }
  | { kind: 'clear' }
  | null;

function readStoredApiKey(): string {
  try {
    return window.localStorage.getItem(API_KEY_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export default function App() {
  const [initialKey] = useState(readStoredApiKey);
  const initialKeyRef = useRef(initialKey);
  const [initialPrefs] = useState<Preferences>(readPreferences);

  const [apiKey, setApiKey] = useState(initialKey);
  const [keyState, setKeyState] = useState<KeyState>(
    initialKey ? 'checking' : 'none',
  );
  const [models, setModels] = useState<GatewayModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [promptModelId, setPromptModelId] = useState<string | null | undefined>(
    initialPrefs.promptModelId,
  );
  const [imageModelId, setImageModelId] = useState<string | undefined>(
    initialPrefs.imageModelId,
  );
  const [idea, setIdea] = useState('');
  const [count, setCount] = useState(initialPrefs.count ?? 1);
  const [format, setFormat] = useState<ImageFormat>(
    initialPrefs.format ?? DEFAULT_FORMAT,
  );

  const [images, setImages] = useState<StoredImage[]>([]);
  const [imagesLoading, setImagesLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [lastRefinedPrompt, setLastRefinedPrompt] = useState<string | null>(
    null,
  );
  const [notice, setNotice] = useState<RunNotice | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const generationControllerRef = useRef<AbortController | null>(null);
  const modelsRequestRef = useRef(0);

  const notify = useCallback(
    (message: string, tone: 'neutral' | 'error' = 'neutral') => {
      setToast({ id: Date.now() + Math.random(), message, tone });
    },
    [],
  );

  const loadModels = useCallback(
    async (key: string, signal?: AbortSignal) => {
      const requestId = modelsRequestRef.current + 1;
      modelsRequestRef.current = requestId;
      setModelsLoading(true);
      setModelsError(null);
      if (key) setKeyState('checking');

      try {
        const data = await fetchModels(key || undefined, signal);
        if (
          signal?.aborted ||
          requestId !== modelsRequestRef.current
        ) {
          return;
        }
        setModels(data);
        setModelsError(null);
        setKeyState(key ? 'valid' : 'none');
      } catch (error) {
        if (
          isAbortError(error) ||
          signal?.aborted ||
          requestId !== modelsRequestRef.current
        ) {
          return;
        }

        if (key && error instanceof GatewayError && error.status === 401) {
          setKeyState('invalid');
          try {
            const publicData = await fetchModels(undefined, signal);
            if (
              signal?.aborted ||
              requestId !== modelsRequestRef.current
            ) {
              return;
            }
            setModels(publicData);
            setModelsError(null);
          } catch (fallbackError) {
            if (
              isAbortError(fallbackError) ||
              signal?.aborted ||
              requestId !== modelsRequestRef.current
            ) {
              return;
            }
            setModelsError(describeError(fallbackError));
          }
        } else {
          setModelsError(describeError(error));
          if (key) {
            setKeyState('unverified');
          } else {
            setKeyState('none');
          }
        }
      } finally {
        if (
          !signal?.aborted &&
          requestId === modelsRequestRef.current
        ) {
          setModelsLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadModels(initialKeyRef.current, controller.signal);
    return () => controller.abort();
  }, [loadModels]);

  useEffect(() => {
    let active = true;
    listImages()
      .then((loaded) => {
        if (!active) return;
        setImages((previous) => {
          const byId = new Map(
            loaded.map((image) => [image.id, image] as const),
          );
          for (const image of previous) byId.set(image.id, image);
          return Array.from(byId.values()).sort(
            (a, b) => b.createdAt - a.createdAt,
          );
        });
      })
      .catch((error) => {
        if (!active) return;
        setNotice({
          tone: 'error',
          title: 'Lokale Galerie nicht verfügbar',
          message: describeError(error),
        });
      })
      .finally(() => {
        if (active) setImagesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => generationControllerRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(
      () => {
        setToast((current) => (current?.id === toast.id ? null : current));
      },
      toast.tone === 'error' ? 5000 : 3400,
    );
    return () => window.clearTimeout(timer);
  }, [toast]);

  const promptModels = useMemo(() => getPromptModels(models), [models]);
  const imageModels = useMemo(() => getImageModels(models), [models]);

  useEffect(() => {
    if (modelsLoading || models.length === 0) return;

    setPromptModelId((current) => {
      if (current === null) return null;
      if (current && promptModels.some((model) => model.id === current)) {
        return current;
      }
      return pickPromptDefault(models) ?? null;
    });

    setImageModelId((current) => {
      if (current && imageModels.some((model) => model.id === current)) {
        return current;
      }
      return pickImageDefault(models) ?? current;
    });
  }, [models, modelsLoading, promptModels, imageModels]);

  useEffect(() => {
    const prefs: Preferences = { count, format };
    if (promptModelId !== undefined) prefs.promptModelId = promptModelId;
    if (imageModelId !== undefined) prefs.imageModelId = imageModelId;
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Einstellungen sind Komfort; das Bildstudio bleibt auch ohne sie nutzbar.
    }
  }, [count, format, promptModelId, imageModelId]);

  const selectedPromptModel = useMemo(
    () => (promptModelId ? findModel(promptModels, promptModelId) ?? null : null),
    [promptModels, promptModelId],
  );
  const selectedImageModel = useMemo(
    () => (imageModelId ? findModel(imageModels, imageModelId) ?? null : null),
    [imageModels, imageModelId],
  );
  const lightboxImage = useMemo(
    () =>
      lightboxId
        ? images.find((image) => image.id === lightboxId) ?? null
        : null,
    [images, lightboxId],
  );
  const lightboxImageModel = lightboxImage
    ? findModel(imageModels, lightboxImage.imageModelId)
    : undefined;
  const lightboxPromptModel =
    lightboxImage?.promptModelId
      ? findModel(promptModels, lightboxImage.promptModelId)
      : undefined;

  const connectApiKey = useCallback(
    async (nextKey: string) => {
      const trimmed = nextKey.trim();
      const data = await fetchModels(trimmed);
      try {
        window.localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
      } catch {
        throw new Error(
          'Der Key ist gültig, konnte aber nicht lokal gespeichert werden. Dein Browser blockiert offenbar den Speicher.',
        );
      }
      // Eine eventuell noch laufende ältere Modellabfrage darf diesen
      // frisch geprüften Zustand nicht mehr überschreiben.
      modelsRequestRef.current += 1;
      setApiKey(trimmed);
      setKeyState('valid');
      setModels(data);
      setModelsError(null);
      setModelsLoading(false);
      notify('Mit dem Vercel AI Gateway verbunden.');
    },
    [notify],
  );

  const removeApiKey = useCallback(() => {
    try {
      window.localStorage.removeItem(API_KEY_STORAGE_KEY);
    } catch {
      // Der Zustand wird trotzdem geleert.
    }
    // Laufende Modellabfragen mit dem alten Key werden damit ungültig.
    modelsRequestRef.current += 1;
    setModelsLoading(false);
    setApiKey('');
    setKeyState('none');
    notify('API-Key entfernt.');
  }, [notify]);

  async function retryModels() {
    await loadModels(apiKey);
  }

  function handleCancel() {
    generationControllerRef.current?.abort();
  }

  async function handleGenerate() {
    if (generating) return;
    if (!apiKey || keyState === 'none' || keyState === 'invalid') {
      setSettingsOpen(true);
      return;
    }
    if (!selectedImageModel) return;
    const rawIdea = idea.trim();
    if (!rawIdea) return;

    const controller = new AbortController();
    generationControllerRef.current = controller;
    const imageModel = selectedImageModel;
    const promptModel = selectedPromptModel;
    const runCount = count;
    const key = apiKey;
    const usePromptModel = Boolean(promptModel);

    setGenerating(true);
    setFatalError(null);
    setNotice(null);
    setLastRefinedPrompt(null);
    setProgress({
      phase: usePromptModel ? 'refining' : 'generating',
      processed: 0,
      total: runCount,
    });

    try {
      let finalPrompt = rawIdea;
      if (promptModel) {
        finalPrompt = await refinePrompt({
          apiKey: key,
          model: promptModel,
          idea: rawIdea,
          signal: controller.signal,
        });
        setLastRefinedPrompt(finalPrompt);
      }

      if (controller.signal.aborted) {
        notify('Generierung abgebrochen.');
        return;
      }

      setProgress({ phase: 'generating', processed: 0, total: runCount });

      let nextIndex = 0;
      let processed = 0;
      let successful = 0;
      let authFailed = false;
      const errors: string[] = [];

      const worker = async () => {
        while (!controller.signal.aborted) {
          const requestIndex = nextIndex;
          nextIndex += 1;
          if (requestIndex >= runCount) return;

          try {
            const blob = await generateImage({
              apiKey: key,
              model: imageModel,
              prompt: finalPrompt,
              signal: controller.signal,
            });
            const dimensions = await getImageDimensions(blob);
            const record: StoredImage = {
              id: createId(),
              blob,
              prompt: finalPrompt,
              rawPrompt: rawIdea,
              imageModelId: imageModel.id,
              promptModelId: promptModel?.id ?? null,
              createdAt: Date.now(),
              width: dimensions.width,
              height: dimensions.height,
              sourceType: blob.type,
            };
            await saveImage(record);
            successful += 1;
            setImages((previous) => [record, ...previous]);
          } catch (error) {
            if (isAbortError(error)) return;
            if (error instanceof GatewayError && error.status === 401) {
              authFailed = true;
              setKeyState('invalid');
              controller.abort();
              return;
            }
            errors.push(
              isStorageFullError(error)
                ? 'Der Browser-Speicher ist voll. Lösche Bilder aus der Galerie und versuche es erneut.'
                : describeError(error),
            );
          } finally {
            if (!controller.signal.aborted) {
              processed += 1;
              setProgress({
                phase: 'generating',
                processed,
                total: runCount,
              });
            }
          }
        }
      };

      await Promise.all(
        Array.from(
          { length: Math.min(GENERATION_CONCURRENCY, runCount) },
          () => worker(),
        ),
      );

      if (authFailed) {
        if (successful > 0) {
          setNotice({
            tone: 'warning',
            title: `${successful} von ${runCount} Bildern erstellt`,
            message:
              'Dein API-Key wurde nicht akzeptiert. Prüfe ihn und starte die übrigen Bilder erneut.',
          });
        } else {
          setFatalError(
            'Dein API-Key wurde nicht akzeptiert. Prüfe ihn über das Key-Menü.',
          );
        }
        return;
      }

      if (controller.signal.aborted) {
        notify('Generierung abgebrochen.');
        return;
      }

      if (errors.length > 0) {
        if (successful > 0) {
          setNotice({
            tone: 'warning',
            title: `${successful} von ${runCount} Bildern erstellt`,
            message: errors[0],
          });
        } else {
          setFatalError(errors[0] ?? 'Es wurde kein Bild erstellt.');
        }
      }

      if (successful > 0) {
        notify(
          successful === 1
            ? 'Bild erstellt und lokal gespeichert.'
            : `${successful} Bilder erstellt und lokal gespeichert.`,
        );
      }
    } catch (error) {
      if (isAbortError(error)) {
        notify('Generierung abgebrochen.');
      } else {
        if (error instanceof GatewayError && error.status === 401) {
          setKeyState('invalid');
        }
        setFatalError(describeError(error));
      }
    } finally {
      generationControllerRef.current = null;
      setGenerating(false);
      setProgress(null);
    }
  }

  async function handleCopyPrompt(text: string) {
    try {
      await copyText(text);
      notify('Prompt kopiert.');
    } catch (error) {
      notify(describeError(error), 'error');
    }
  }

  async function handleDownloadImage(image: StoredImage) {
    const chosenFormat = format;
    try {
      await downloadImage(image, chosenFormat);
      notify(
        `Download als ${IMAGE_FORMATS[chosenFormat].label} gestartet.`,
      );
    } catch (error) {
      notify(describeError(error), 'error');
    }
  }

  async function handleDownloadZip() {
    if (zipping || images.length === 0) return;
    setZipping(true);
    setZipProgress({ done: 0, total: images.length });
    try {
      const { blob, filename } = await buildZip(
        images,
        format,
        (done, total) => setZipProgress({ done, total }),
      );
      downloadBlob(blob, filename);
      notify('ZIP-Download gestartet.');
    } catch (error) {
      notify(describeError(error), 'error');
    } finally {
      setZipping(false);
      setZipProgress(null);
    }
  }

  function requestDeleteImage(image: StoredImage) {
    setLightboxId(null);
    setPendingConfirm({ kind: 'delete', image });
  }

  function requestClearGallery() {
    if (images.length === 0) return;
    setPendingConfirm({ kind: 'clear' });
  }

  async function handleConfirm() {
    if (!pendingConfirm || confirmBusy) return;
    const target = pendingConfirm;
    setConfirmBusy(true);
    try {
      if (target.kind === 'delete') {
        await deleteImage(target.image.id);
        setImages((previous) =>
          previous.filter((image) => image.id !== target.image.id),
        );
        if (lightboxId === target.image.id) setLightboxId(null);
        notify('Bild gelöscht.');
      } else {
        await clearImages();
        setImages([]);
        setLightboxId(null);
        notify('Galerie geleert.');
      }
      setPendingConfirm(null);
    } catch (error) {
      notify(describeError(error), 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  function focusIdea() {
    const element = document.getElementById('idee');
    if (!(element instanceof HTMLTextAreaElement)) return;
    element.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
      block: 'center',
    });
    element.focus({ preventScroll: true });
  }

  function handleCountChange(nextCount: number) {
    if (generating) return;
    setCount(sanitizeCount(nextCount, count));
  }

  const confirmTitle =
    pendingConfirm?.kind === 'clear' ? 'Galerie leeren?' : 'Bild löschen?';
  const confirmDescription =
    pendingConfirm?.kind === 'clear'
      ? `Alle ${images.length} ${
          images.length === 1 ? 'Bild' : 'Bilder'
        } werden dauerhaft aus diesem Browser entfernt. Dein API-Key bleibt gespeichert.`
      : 'Dieses Bild wird dauerhaft aus deinem Browser entfernt. Das lässt sich nicht rückgängig machen.';

  return (
    <div className="app-shell">
      <TopBar
        keyState={keyState}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="workspace">
        <StudioPanel
          keyState={keyState}
          idea={idea}
          onIdeaChange={setIdea}
          promptModels={promptModels}
          imageModels={imageModels}
          selectedPromptModel={selectedPromptModel}
          selectedImageModel={selectedImageModel}
          onSelectPromptModel={(model) => setPromptModelId(model?.id ?? null)}
          onSelectImageModel={(model) => {
            if (model) setImageModelId(model.id);
          }}
          count={count}
          onCountChange={handleCountChange}
          modelsLoading={modelsLoading}
          modelsError={modelsError}
          onRetryModels={() => void retryModels()}
          generating={generating}
          progress={progress}
          fatalError={fatalError}
          onDismissError={() => setFatalError(null)}
          lastRefinedPrompt={lastRefinedPrompt}
          onCopyPrompt={(text) => void handleCopyPrompt(text)}
          onSubmit={() => void handleGenerate()}
          onCancel={handleCancel}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <Gallery
          images={images}
          imagesLoading={imagesLoading}
          format={format}
          onFormatChange={setFormat}
          zipping={zipping}
          zipProgress={zipProgress}
          notice={notice}
          onDismissNotice={() => setNotice(null)}
          onOpenImage={(image) => setLightboxId(image.id)}
          onDownloadImage={(image) => void handleDownloadImage(image)}
          onDeleteImage={requestDeleteImage}
          onDownloadZip={() => void handleDownloadZip()}
          onClearAll={requestClearGallery}
          onStartIdea={focusIdea}
        />
      </main>

      <Toast toast={toast} />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiKey={apiKey}
        onConnect={connectApiKey}
        onRemove={removeApiKey}
      />

      <Lightbox
        image={lightboxImage}
        imageModelLabel={
          lightboxImage
            ? lightboxImageModel
              ? getModelName(lightboxImageModel)
              : lightboxImage.imageModelId
            : ''
        }
        promptModelLabel={
          lightboxImage?.promptModelId
            ? lightboxPromptModel
              ? getModelName(lightboxPromptModel)
              : lightboxImage.promptModelId
            : null
        }
        format={format}
        onClose={() => setLightboxId(null)}
        onDelete={requestDeleteImage}
      />

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={confirmTitle}
        description={confirmDescription}
        confirmLabel={
          pendingConfirm?.kind === 'clear' ? 'Alle löschen' : 'Endgültig löschen'
        }
        onConfirm={handleConfirm}
        onClose={() => {
          if (!confirmBusy) setPendingConfirm(null);
        }}
        busy={confirmBusy}
      />
    </div>
  );
}
