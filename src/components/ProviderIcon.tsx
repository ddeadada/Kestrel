import React from 'react';
import { Cpu } from 'lucide-react';
import type { AIModel } from '../types';

interface ProviderIconProps {
  provider: AIModel['provider'];
  size?: number;
}

const ICON_MAP: Record<AIModel['provider'], string> = {
  OpenAI: './icons/openai.svg',
  Anthropic: './icons/anthropic.svg',
  Google: './icons/google.svg',
  DeepSeek: './icons/deepseek.svg',
  Qwen: './icons/qwen.svg',
  NVIDIA: './icons/nvidia.svg',
  xAI: './icons/xai.svg',
  Mistral: './icons/mistral.svg',
  Meta: './icons/meta.svg',
  Moonshot: './icons/kimi.svg',
  Ollama: '',
  'LM Studio': '',
};

export const ProviderIcon: React.FC<ProviderIconProps> = ({ provider, size = 14 }) => {
  if (provider === 'Ollama' || provider === 'LM Studio') return <Cpu size={size} />;
  const src = ICON_MAP[provider];

  if (provider === 'OpenAI' || provider === 'xAI') {
    return (
      <span
        aria-hidden="true"
        style={{
          display: 'inline-block',
          width: size,
          height: size,
          backgroundColor: 'currentColor',
          WebkitMask: `url(${src}) no-repeat center / contain`,
          mask: `url(${src}) no-repeat center / contain`,
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <img
      src={src}
      width={size}
      height={size}
      alt={provider}
      style={{
        display: 'block',
        width: size,
        height: size,
        objectFit: 'contain',
        flexShrink: 0,
      }}
    />
  );
};
