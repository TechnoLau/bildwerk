import {
  Check,
  ChevronDown,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { GatewayModel } from '../types';
import {
  filterModels,
  getModelName,
  getModelPriceLabel,
  isImageCapableModel,
} from '../lib/models';
import { Modal } from './Modal';
import { ProviderBadge } from './ProviderBadge';

interface ModelPickerProps {
  role: 'prompt' | 'image';
  label: string;
  hint: string;
  models: GatewayModel[];
  selectedModel: GatewayModel | null;
  onSelect: (model: GatewayModel | null) => void;
  allowNone?: boolean;
  noneLabel?: string;
  disabled?: boolean;
}

function noneMatchesQuery(query: string): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack =
    'ohne prompt modell kein keine verfeinerung direkt none keine verfeinerung';
  return terms.every((term) => haystack.includes(term));
}

export function ModelPicker({
  role,
  label,
  hint,
  models,
  selectedModel,
  onSelect,
  allowNone = false,
  noneLabel = 'Ohne Prompt-Modell',
  disabled = false,
}: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogId = useId().replace(/:/g, '');
  const labelId = `${dialogId}-label`;
  const titleId = `${dialogId}-title`;

  const filteredModels = useMemo(
    () => filterModels(models, deferredQuery),
    [models, deferredQuery],
  );
  const showNoneOption = allowNone && noneMatchesQuery(deferredQuery);
  const resultCount =
    filteredModels.length + (showNoneOption ? 1 : 0);

  const roleName = role === 'image' ? 'Bildmodell' : 'Prompt-Modell';
  const modelsLabel =
    role === 'image' ? 'Bildmodelle' : 'Sprachmodelle';
  const triggerPrice = selectedModel
    ? getModelPriceLabel(selectedModel, role)
    : '';
  const triggerName = selectedModel
    ? getModelName(selectedModel)
    : allowNone
      ? noneLabel
      : 'Modell wählen';
  const triggerMeta = selectedModel
    ? `${selectedModel.id}${triggerPrice ? ` · ${triggerPrice}` : ''}`
    : allowNone
      ? 'Deine Idee wird direkt verwendet'
      : 'Bitte wähle ein Modell';

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const frame = window.requestAnimationFrame(() => {
      searchRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  function choose(model: GatewayModel | null) {
    setOpen(false);
    onSelect(model);
  }

  function handleClose() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="model-field">
      <div className="field-head">
        <span className="field-label" id={labelId}>
          {label}
        </span>
      </div>
      <button
        ref={triggerRef}
        type="button"
        className="model-trigger"
        onClick={() => setOpen(true)}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label} ändern. Aktuell: ${triggerName}`}
        title={selectedModel ? `${triggerName} · ${selectedModel.id}` : undefined}
      >
        {selectedModel ? (
          <ProviderBadge modelId={selectedModel.id} />
        ) : (
          <span
            className="provider-badge"
            style={{
              backgroundColor: allowNone ? 'var(--lime)' : 'rgba(255,255,255,.1)',
              color: allowNone ? 'var(--ink)' : '#d7d4c6',
            }}
            aria-hidden="true"
          >
            <Sparkles size={15} />
          </span>
        )}
        <span className="model-trigger-text">
          <span className="model-trigger-name">{triggerName}</span>
          <span className="model-trigger-meta">{triggerMeta}</span>
        </span>
        <ChevronDown size={16} className="model-trigger-chevron" aria-hidden="true" />
      </button>
      <p className="field-hint">{hint}</p>

      <Modal
        open={open}
        onClose={handleClose}
        className="picker-modal"
        labelledBy={titleId}
      >
        {open ? (
          <div className="picker-sheet">
            <div className="picker-head">
              <div>
                <h2 className="picker-title" id={titleId}>
                  {roleName} wählen
                </h2>
                <p className="picker-sub">
                  Alle Modelle aus deinem Vercel AI Gateway.
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={handleClose}
                aria-label="Auswahl schließen"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="picker-search">
              <Search
                size={17}
                className="search-icon"
                aria-hidden="true"
              />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={
                  role === 'image'
                    ? 'Bildmodell suchen – z. B. GPT Image oder Flux'
                    : 'Sprachmodell suchen – z. B. Gemini oder Claude'
                }
                aria-label={`${modelsLabel} durchsuchen`}
                autoComplete="off"
                spellCheck={false}
              />
              {query ? (
                <button
                  type="button"
                  className="clear-search"
                  onClick={() => {
                    setQuery('');
                    searchRef.current?.focus();
                  }}
                  aria-label="Suche leeren"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="picker-list-head" aria-live="polite">
              <span>
                {query.trim()
                  ? `${resultCount} Treffer`
                  : `${models.length} ${modelsLabel}`}
              </span>
              <span>Ausgewählt: {triggerName}</span>
            </div>

            <div
              className="picker-list"
              role="group"
              aria-label={`${modelsLabel} im AI Gateway`}
            >
              {showNoneOption ? (
                <button
                  type="button"
                  className="model-option model-option-none"
                  aria-pressed={!selectedModel}
                  onClick={() => choose(null)}
                >
                  <span
                    className="provider-badge"
                    style={{
                      backgroundColor: 'var(--lime)',
                      color: 'var(--ink)',
                    }}
                    aria-hidden="true"
                  >
                    <Sparkles size={15} />
                  </span>
                  <span className="model-option-text">
                    <span className="model-option-name">{noneLabel}</span>
                    <span className="model-option-id">
                      Deine Idee wird ohne Umformulierung verwendet
                    </span>
                  </span>
                  <span className="model-option-side">
                    <span className="model-type-chip">Optional</span>
                  </span>
                  {!selectedModel ? (
                    <Check
                      size={17}
                      className="model-option-check"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              ) : null}

              {filteredModels.map((model) => {
                const selected = selectedModel?.id === model.id;
                const price = getModelPriceLabel(model, role);
                const multimodal =
                  model.type === 'language' &&
                  isImageCapableModel(model) &&
                  role === 'image';
                const imageCapable = isImageCapableModel(model);
                return (
                  <button
                    key={model.id}
                    type="button"
                    className="model-option"
                    aria-pressed={selected}
                    onClick={() => choose(model)}
                    title={model.description || model.id}
                  >
                    <ProviderBadge modelId={model.id} />
                    <span className="model-option-text">
                      <span className="model-option-name">
                        {getModelName(model)}
                      </span>
                      <span className="model-option-id">{model.id}</span>
                    </span>
                    <span className="model-option-side">
                      {model.type === 'image' ? (
                        <span className="model-type-chip">Bildmodell</span>
                      ) : multimodal ? (
                        <span className="model-type-chip model-type-chip-warm">
                          Multimodal
                        </span>
                      ) : role === 'prompt' && imageCapable ? (
                        <span className="model-type-chip model-type-chip-warm">
                          Bildfähig
                        </span>
                      ) : null}
                      {price ? (
                        <span className="model-option-price">{price}</span>
                      ) : null}
                    </span>
                    {selected ? (
                      <Check
                        size={17}
                        className="model-option-check"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}

              {filteredModels.length === 0 &&
              !(allowNone && showNoneOption) ? (
                <div className="picker-empty">
                  <Search size={22} aria-hidden="true" />
                  <p>
                    {query.trim()
                      ? 'Kein Modell gefunden.'
                      : 'Keine Modelle verfügbar.'}
                  </p>
                  <span>
                    {query.trim()
                      ? 'Versuche einen anderen Suchbegriff.'
                      : 'Lade die Modellliste mit dem Button „Erneut laden“ neu.'}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
