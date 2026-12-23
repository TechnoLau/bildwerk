import {
  getProviderInitials,
  getProviderTone,
  getModelProvider,
} from '../lib/models';

interface ProviderBadgeProps {
  modelId: string;
  className?: string;
}

export function ProviderBadge({ modelId, className }: ProviderBadgeProps) {
  const provider = getModelProvider(modelId);
  const tone = getProviderTone(provider);
  return (
    <span
      className={`provider-badge${className ? ` ${className}` : ''}`}
      style={tone}
      aria-hidden="true"
    >
      {getProviderInitials(provider)}
    </span>
  );
}
