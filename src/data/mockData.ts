import type {
  AIModel,
  ApiKeyItem,
  Conversation,
  DailySpendPoint,
  PricingPlan,
  UsageLogItem,
} from '../types';

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'payg',
    name: 'Pay-as-you-go',
    priceMonthly: 0,
    includedCreditsUsd: 0,
    rpmLimit: '60 req/min',
    apiKeysLimit: 'До 3 ключей',
    description: 'Оплата только за фактически использованные токены без абонентской платы.',
    features: [
      'Доступ ко всем моделям в чате и API',
      'Пополнение баланса от $10',
      'Без срока сгорания баланса',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceMonthly: 19,
    includedCreditsUsd: 20,
    rpmLimit: '300 req/min',
    apiKeysLimit: 'До 15 ключей',
    description: 'Для разработчиков и регулярной работы: $20 кредитов уже включены в стоимость.',
    features: [
      '$20 на баланс каждый месяц',
      'Повышенный лимит 300 RPM',
      'Экспорт истории и детализация расходов',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    priceMonthly: 79,
    includedCreditsUsd: 90,
    rpmLimit: '1 200 req/min',
    apiKeysLimit: 'Без ограничений',
    description: 'Для продуктов в продакшене и команд с общим биллингом и лимитами по ключам.',
    features: [
      '$90 на баланс каждый месяц',
      'Лимиты расхода на каждый API-ключ',
      'Приоритетная маршрутизация и SLA 99.9%',
    ],
  },
];

export const AI_MODELS: AIModel[] = [
  {
    id: 'claude-fable-5.2',
    name: 'Claude Fable 5.2',
    provider: 'Anthropic',
    category: 'flagship',
    fixedTemperature: true,
    contextWindow: '1M',
    inputPricePer1M: 8.0,
    outputPricePer1M: 40.0,
    avgLatencySec: 0.9,
    description: 'Флагман Anthropic для сложной разработки, архитектуры и длинного контекста.',
  },
  {
    id: 'gpt-6.2-astra',
    name: 'GPT-6.2 Astra',
    provider: 'OpenAI',
    category: 'flagship',
    fixedTemperature: true,
    contextWindow: '1M',
    inputPricePer1M: 8.0,
    outputPricePer1M: 40.0,
    avgLatencySec: 0.8,
    description: 'Топовая модель OpenAI с контекстом 1M токенов и высокой точностью.',
  },
  {
    id: 'gpt-6.2-sol',
    name: 'GPT-6.2 Sol',
    provider: 'OpenAI',
    category: 'fast',
    fixedTemperature: true,
    contextWindow: '1M',
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    avgLatencySec: 0.5,
    description: 'Сбалансированная модель OpenAI для повседневных задач и продакшена.',
  },
  {
    id: 'gemini-4-neon',
    name: 'Gemini 4 Neon',
    provider: 'Google',
    category: 'flagship',
    contextWindow: '1M',
    inputPricePer1M: 3.0,
    outputPricePer1M: 15.0,
    avgLatencySec: 0.7,
    description: 'Новейшая флагманская модель Google с контекстом 1M токенов.',
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    provider: 'Google',
    category: 'fast',
    contextWindow: '1M',
    inputPricePer1M: 1.5,
    outputPricePer1M: 7.5,
    avgLatencySec: 0.45,
    description: 'Быстрая и экономичная модель семейства Gemini 4.',
  },
  {
    id: 'claude-mythos-5.2',
    name: 'Claude Mythos 5.2',
    provider: 'Anthropic',
    category: 'reasoning',
    fixedTemperature: true,
    contextWindow: '1M',
    inputPricePer1M: 8.0,
    outputPricePer1M: 40.0,
    avgLatencySec: 1.4,
    description: 'Модель Anthropic с глубоким пошаговым рассуждением для сложных задач.',
  },
  {
    id: 'deepseek-v4.1-flash',
    name: 'DeepSeek V4.1 Flash',
    provider: 'DeepSeek',
    category: 'fast',
    contextWindow: '1M',
    inputPricePer1M: 0.02,
    outputPricePer1M: 0.2,
    avgLatencySec: 0.35,
    description: 'Сверхдоступный инференс с контекстом 1M токенов для массовых задач.',
  },
  {
    id: 'nemotron-35-lightning-or-free',
    name: 'Nemotron 3.5 Lightning',
    textOnly: true,
    provider: 'NVIDIA',
    category: 'free',
    isFree: true,
    contextWindow: '1M',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0,
    description: 'OpenRouter · бесплатный маршрут для чата. Действуют лимиты провайдера.',
  },
  {
    id: 'nemotron-super-vl-or-free',
    name: 'Nemotron 3.5 Super VL',
    provider: 'NVIDIA',
    category: 'free',
    isFree: true,
    contextWindow: '1M',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0,
    description: 'OpenRouter · бесплатный маршрут для текста и изображений.',
  },
  {
    id: 'gpt-6-luna-free',
    name: 'GPT-6 Luna',
    provider: 'OpenAI',
    category: 'pollinations',
    fixedTemperature: true,
    contextWindow: '1M',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.5,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'gpt-6-pro-free',
    name: 'GPT-5.4 Nano',
    provider: 'OpenAI',
    category: 'pollinations',
    fixedTemperature: true,
    contextWindow: '400K',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.7,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'qwen-coder-free',
    name: 'Qwen3 Coder 30B',
    provider: 'Qwen',
    category: 'pollinations',
    contextWindow: '256K',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.6,
    description: 'Pollinations · только платная квота Pollen.',
  },
  {
    id: 'deepseek-free',
    name: 'DeepSeek V4.1 Flash 1017',
    provider: 'DeepSeek',
    category: 'pollinations',
    contextWindow: '1M',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.8,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'gpt-6-2-sol-free',
    name: 'GPT-6.2 Sol',
    provider: 'OpenAI',
    category: 'pollinations',
    fixedTemperature: true,
    contextWindow: '1M',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.6,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'gpt-5-3-codex-free',
    name: 'GPT-5.3 Codex',
    provider: 'OpenAI',
    category: 'pollinations',
    fixedTemperature: true,
    contextWindow: '400K',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.7,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'grok-4-7-free',
    name: 'Grok 4.7',
    provider: 'xAI',
    category: 'pollinations',
    contextWindow: '500K',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.65,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'mistral-large-4-free',
    name: 'Mistral Large 4',
    provider: 'Mistral',
    category: 'pollinations',
    contextWindow: '512K',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.6,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'kimi-k3-1-pro-free',
    name: 'Kimi K3.1 Pro',
    provider: 'Moonshot',
    category: 'pollinations',
    fixedTemperature: true,
    contextWindow: '1M',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.75,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'nemotron-3-ultra-free',
    name: 'Nemotron 3 Ultra',
    provider: 'NVIDIA',
    category: 'pollinations',
    contextWindow: '256K',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.9,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'nemotron-3-5-lightning-free',
    name: 'Nemotron 3.5 Lightning',
    provider: 'NVIDIA',
    category: 'pollinations',
    contextWindow: '256K',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.4,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
  {
    id: 'llama-3-3-70b-free',
    name: 'Llama 3.3 70B',
    provider: 'Meta',
    category: 'pollinations',
    contextWindow: '128K',
    inputPricePer1M: 0,
    outputPricePer1M: 0,
    avgLatencySec: 0.5,
    description: 'Pollinations · расход Pollen по тарифу провайдера.',
  },
];

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-1',
    title: 'Новый диалог',
    updatedAt: 'Сейчас',
    group: 'Сегодня',
    modelId: 'nemotron-35-lightning-or-free',
    messages: [],
  },
];

export const INITIAL_API_KEYS: ApiKeyItem[] = [];
export const INITIAL_USAGE_LOGS: UsageLogItem[] = [];

export function spending(logs: UsageLogItem[]): DailySpendPoint[] {
  const days = Array.from({length:14}, (_,i)=>{
    const date=new Date();
    date.setDate(date.getDate()+i-13);
    const label=date.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'});
    return {date:label,label,chatUsd:0,apiUsd:0,requests:0};
  });
  for (const log of logs) {
    if (log.source==='Top-up') continue;
    const time=Number(log.id.split('-')[1]);
    if (time<1000000000000 || !Number.isFinite(time)) continue;
    const when=new Date(time);
    const oldest=new Date();
    oldest.setDate(oldest.getDate()-13);
    oldest.setHours(0,0,0,0);
    if (when<oldest) continue;
    const day=days.find(d=>d.date===when.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'}));
    if (!day) continue;
    day.requests++;
    if (log.source==='API') day.apiUsd-=log.amountUsd;
    else day.chatUsd-=log.amountUsd;
  }
  return days;
}
