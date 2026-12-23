import {
  ArrowRight,
  CircleAlert,
  Copy,
  KeyRound,
  LoaderCircle,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { KeyboardEvent } from 'react';
import type {
  GenerationProgress,
  KeyState,
  VeniceModel,
} from '../types';
import {
  MAX_IDEA_LENGTH,
  MAX_IMAGE_COUNT,
  MIN_IMAGE_COUNT,
} from '../lib/constants';
import {
  formatUsd,
  getImageModelPrice,
} from '../lib/models';
import { ModelPicker } from './ModelPicker';

interface StudioPanelProps {
  keyState: KeyState;
  idea: string;
  onIdeaChange: (value: string) => void;
  promptModels: VeniceModel[];
  imageModels: VeniceModel[];
  selectedPromptModel: VeniceModel | null;
  selectedImageModel: VeniceModel | null;
  onSelectPromptModel: (model: VeniceModel | null) => void;
  onSelectImageModel: (model: VeniceModel | null) => void;
  count: number;
  onCountChange: (count: number) => void;
  modelsLoading: boolean;
  modelsError: string | null;
  onRetryModels: () => void;
  generating: boolean;
  progress: GenerationProgress | null;
  fatalError: string | null;
  onDismissError: () => void;
  lastRefinedPrompt: string | null;
  onCopyPrompt: (text: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onOpenSettings: () => void;
}

export function StudioPanel({
  keyState,
  idea,
  onIdeaChange,
  promptModels,
  imageModels,
  selectedPromptModel,
  selectedImageModel,
  onSelectPromptModel,
  onSelectImageModel,
  count,
  onCountChange,
  modelsLoading,
  modelsError,
  onRetryModels,
  generating,
  progress,
  fatalError,
  onDismissError,
  lastRefinedPrompt,
  onCopyPrompt,
  onSubmit,
  onCancel,
  onOpenSettings,
}: StudioPanelProps) {
  const hasKey = keyState === 'valid' || keyState === 'unverified';
  const isConnectState = keyState === 'none' || keyState === 'invalid';
  const canGenerate =
    hasKey &&
    idea.trim().length > 0 &&
    selectedImageModel !== null &&
    !generating &&
    !modelsLoading;
  const estimatedTotal = selectedImageModel
    ? getImageModelPrice(selectedImageModel, count)
    : null;
  const percent =
    progress && progress.phase === 'generating' && progress.total > 0
      ? Math.min(100, Math.round((progress.processed / progress.total) * 100))
      : 0;
  const pickersDisabled =
    generating || modelsLoading || imageModels.length === 0;
  const promptLabel =
    count === 1 ? 'Bild generieren' : `${count} Bilder generieren`;

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      if (canGenerate) onSubmit();
    }
  }

  function renderPrimaryAction() {
    if (progress) {
      const label =
        progress.phase === 'refining'
          ? 'Prompt wird verfeinert …'
          : progress.processed === 0
            ? 'Bilder werden erstellt …'
            : `${progress.processed} von ${progress.total} verarbeitet`;
      return (
        <div className="progress-card" role="status" aria-live="polite">
          <div className="progress-top">
            <span className="progress-label">
              <LoaderCircle
                size={16}
                className="spin"
                aria-hidden="true"
              />
              {label}
            </span>
            <span className="progress-meta">
              {progress.phase === 'refining' ? 'Schritt 1' : `${percent}%`}
            </span>
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-label="Fortschritt der Bildgenerierung"
            aria-valuemin={0}
            aria-valuemax={
              progress.phase === 'generating' ? progress.total : undefined
            }
            aria-valuenow={
              progress.phase === 'generating' ? progress.processed : undefined
            }
          >
            <span
              className={`progress-fill${
                progress.phase === 'refining'
                  ? ' progress-fill-indeterminate'
                  : ''
              }`}
              style={
                progress.phase === 'generating'
                  ? { width: `${percent}%` }
                  : undefined
              }
            />
          </div>
          <div className="progress-bottom">
            <span>Neue Bilder landen automatisch in deiner Galerie.</span>
            <button
              type="button"
              className="cancel-button"
              onClick={onCancel}
            >
              Abbrechen
            </button>
          </div>
        </div>
      );
    }

    if (isConnectState) {
      return (
        <button
          type="button"
          className="generate-button"
          onClick={onOpenSettings}
        >
          <KeyRound size={18} aria-hidden="true" />
          {keyState === 'invalid'
            ? 'API-Key prüfen'
            : 'API-Key verbinden'}
        </button>
      );
    }

    if (keyState === 'checking' || modelsLoading) {
      return (
        <button type="button" className="generate-button" disabled>
          <LoaderCircle size={17} className="spin" aria-hidden="true" />
          Verbindung wird geprüft …
        </button>
      );
    }

    if (!selectedImageModel) {
      return (
        <button type="button" className="generate-button" disabled>
          Bildmodell wählen
        </button>
      );
    }

    return (
      <button
        type="submit"
        className="generate-button"
        disabled={!canGenerate}
      >
        <Sparkles size={18} aria-hidden="true" />
        {promptLabel}
      </button>
    );
  }

  return (
    <section className="studio" aria-label="Bildgenerierung">
      <div className="studio-intro">
        <p className="eyebrow">
          <Sparkles size={13} aria-hidden="true" />
          Dein Bildstudio
        </p>
        <h1>
          Aus einer Idee
          <br />
          <em>wird ein Bild.</em>
        </h1>
        <p className="studio-lede">
          Beschreibe, was du sehen willst. Die Modelle kümmern sich um Licht,
          Stil und Details.
        </p>
      </div>

      {isConnectState ? (
        <div className={`setup-banner${keyState === 'invalid' ? ' is-invalid' : ''}`}>
          <span className="setup-banner-icon" aria-hidden="true">
            <KeyRound size={18} />
          </span>
          <div>
            <strong>
              {keyState === 'invalid'
                ? 'Dein Venice-API-Key wird nicht akzeptiert.'
                : 'Ein Key, alle Modelle.'}
            </strong>
            <p>
              {keyState === 'invalid'
                ? 'Prüfe den Key oder hinterlege einen neuen. Der Key bleibt lokal in deinem Browser.'
                : 'Verbinde dein Venice-AI-Konto. Der Key bleibt lokal in diesem Browser.'}
            </p>
          </div>
          <button
            type="button"
            className="banner-action"
            onClick={onOpenSettings}
          >
            {keyState === 'invalid' ? 'Key prüfen' : 'Key einrichten'}
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <form
        className="studio-form"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="field-head">
          <label className="field-label" htmlFor="idee">
            Idee
          </label>
          <span className="char-counter" aria-hidden="true">
            {idea.length} / {MAX_IDEA_LENGTH}
          </span>
        </div>
        <textarea
          id="idee"
          name="idee"
          className="idea-input"
          value={idea}
          onChange={(event) => onIdeaChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ein Leuchtturm aus Messing in einem Meer aus Wolken, Morgenlicht, cineastisch …"
          maxLength={MAX_IDEA_LENGTH}
          rows={5}
          disabled={generating}
        />

        <div className="model-fields">
          <ModelPicker
            role="prompt"
            label="Prompt-Modell"
            hint="Verfeinert deine Idee zu einem präzisen Bild-Prompt. Optional."
            models={promptModels}
            selectedModel={selectedPromptModel}
            onSelect={onSelectPromptModel}
            allowNone
            disabled={generating || modelsLoading || promptModels.length === 0}
          />
          <ModelPicker
            role="image"
            label="Bildmodell"
            hint="Aus allen Bildmodellen bei Venice AI. Für NSFW Modelle mit „Unzensiert“-Label wählen."
            models={imageModels}
            selectedModel={selectedImageModel}
            onSelect={onSelectImageModel}
            disabled={pickersDisabled}
          />
        </div>

        {modelsError ? (
          <div className="model-status model-status-error" role="alert">
            <CircleAlert size={15} aria-hidden="true" />
            <span>{modelsError}</span>
            <button type="button" onClick={onRetryModels}>
              <RefreshCw size={13} aria-hidden="true" />
              Erneut laden
            </button>
          </div>
        ) : null}

        <div className="count-row">
          <div className="count-copy">
            <span className="field-label">Anzahl Bilder</span>
            {estimatedTotal !== null ? (
              <span
                className="count-estimate"
                title="Ungefährer Preis laut Venice-Modellliste. Die tatsächliche Abrechnung kann je nach Modell, Auflösung und Qualität abweichen."
              >
                ca. {formatUsd(estimatedTotal)} gesamt
              </span>
            ) : (
              <span className="count-estimate">
                {MIN_IMAGE_COUNT}–{MAX_IMAGE_COUNT} Bilder pro Lauf
              </span>
            )}
          </div>
          <div
            className="stepper"
            role="group"
            aria-label="Anzahl der Bilder"
          >
            <button
              type="button"
              onClick={() => onCountChange(count - 1)}
              disabled={count <= MIN_IMAGE_COUNT || generating}
              aria-label="Ein Bild weniger"
            >
              <Minus size={15} aria-hidden="true" />
            </button>
            <output className="count-value" aria-live="polite">
              {count}
            </output>
            <button
              type="button"
              onClick={() => onCountChange(count + 1)}
              disabled={count >= MAX_IMAGE_COUNT || generating}
              aria-label="Ein Bild mehr"
            >
              <Plus size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {renderPrimaryAction()}

        {fatalError ? (
          <div className="inline-error" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <p>{fatalError}</p>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Fehlermeldung ausblenden"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </form>

      {lastRefinedPrompt && !generating ? (
        <details className="prompt-details">
          <summary>
            <Sparkles size={14} aria-hidden="true" />
            Verfeinerter Prompt
          </summary>
          <div className="prompt-details-body">
            <p>{lastRefinedPrompt}</p>
            <button
              type="button"
              className="copy-button"
              onClick={() => onCopyPrompt(lastRefinedPrompt)}
            >
              <Copy size={13} aria-hidden="true" />
              Prompt kopieren
            </button>
          </div>
        </details>
      ) : null}

      <div className="studio-foot">
        <ShieldCheck size={14} aria-hidden="true" />
        <span>Key und Bilder werden lokal gespeichert.</span>
      </div>
    </section>
  );
}
