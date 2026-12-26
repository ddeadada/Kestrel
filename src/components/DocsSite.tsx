import { localApiUrl } from '../localApi';
import { Faq } from './Faq';
import { Brand, Horizon } from './Brand';
import React, { useState } from 'react';
import { Copy, Check, Monitor, Download, ArrowRight } from 'lucide-react';
import { AI_MODELS, PRICING_PLANS } from '../data/mockData';

interface DocsSiteProps {
  onOpenApp: () => void;
}

type DocSection =
  | 'faq'
  | 'overview'
  | 'download'
  | 'auth'
  | 'chat-api'
  | 'streaming'
  | 'web-search'
  | 'models'
  | 'errors';

type SdkLang = 'curl' | 'ts' | 'python';

export const DocsSite: React.FC<DocsSiteProps> = ({ onOpenApp }) => {
  const [section, setSection] = useState<DocSection>('overview');
  const [sdkLang, setSdkLang] = useState<SdkLang>('ts');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const quickstartCode: Record<SdkLang, string> = {
    curl: `curl ${localApiUrl}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-kst-your-api-key" \\
  -d '{
    "model": "nemotron-35-lightning-or-free",
    "messages": [
      {"role": "user", "content": "Объясни устройство SSE-стриминга"}
    ]
  }'`,
    ts: `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.KESTREL_API_KEY,
  baseURL: "${localApiUrl}",
});

const completion = await client.chat.completions.create({
  model: "nemotron-35-lightning-or-free",
  messages: [{ role: "user", content: "Привет!" }],
});

console.log(completion.choices[0].message.content);`,
    python: `from openai import OpenAI

client = OpenAI(
    api_key="sk-kst-your-api-key",
    base_url="${localApiUrl}",
)

resp = client.chat.completions.create(
    model="nemotron-35-lightning-or-free",
    messages=[{"role": "user", "content": "Привет!"}],
)

print(resp.choices[0].message.content)`,
  };

  const navGroups: { title: string; items: { id: DocSection; label: string }[] }[] = [
    {
      title: 'Начало работы',
      items: [
        { id: 'overview', label: 'Быстрый старт' },
        { id: 'faq', label: 'FAQ · Частые вопросы' },
        { id: 'download', label: 'Приложение для Windows' },
      ],
    },
    {
      title: 'REST API v1',
      items: [
        { id: 'auth', label: 'Аутентификация' },
        { id: 'chat-api', label: 'Chat Completions' },
        { id: 'streaming', label: 'Стриминг (SSE)' },
        { id: 'web-search', label: 'Поиск в интернете' },
      ],
    },
    {
      title: 'Справочник',
      items: [
        { id: 'models', label: 'Модели и тарифы' },
        { id: 'errors', label: 'Коды ошибок' },
      ],
    },
  ];

  const navigate = (id: DocSection) => {
    setSection(id);
    window.scrollTo(0, 0);
  };

  return (
    <div className="docs">
      <header className="docs-header">
        <div className="docs-toolbar">
          <button type="button" className="docs-brand" onClick={() => navigate('overview')}>
            <Brand />
            <span>Документация</span>
          </button>
          <button type="button" className="desktop-link" onClick={() => navigate('download')}>
            <Monitor size={16} /> Для Windows
          </button>
          <button type="button" className="btn-primary" onClick={onOpenApp}>
            Открыть чат <ArrowRight size={16} />
          </button>
        </div>
      </header>

      <div className="docs-layout">
        <nav className="docs-nav" aria-label="Документация">
          {navGroups.map(group => (
            <section key={group.title}>
              <h2>{group.title}</h2>
              {group.items.map(item => (
                <button key={item.id} type="button"
                  aria-current={section === item.id ? 'page' : undefined}
                  onClick={() => navigate(item.id)}>
                  {item.label}
                </button>
              ))}
            </section>
          ))}
        </nav>

        <select className="text-input docs-select" value={section} aria-label="Раздел документации"
          onChange={event => navigate(event.target.value as DocSection)}>
          {navGroups.map(group => (
            <optgroup key={group.title} label={group.title}>
              {group.items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </optgroup>
          ))}
        </select>
        <main className="docs-main">
          {section === 'faq' && <Faq/>}
          {section === 'overview' && (
            <>
              <div className="docs-intro">
                <div>
                  <span>Kestrel API / v1</span>
                  <h1>Быстрый старт</h1>
                </div>
                <Horizon />
              </div>
              <p className="intro-text">
                Подключите OpenRouter в Kestrel для примера ниже.
                Создайте ключ в разделе «API-ключи» и укажите адрес Kestrel в настройках клиента.
              </p>
              <div className="base-url">
                <span>Базовый URL</span>
                <code>{localApiUrl}</code>
                <button type="button" className="icon-btn" title="Копировать адрес"
                  onClick={() => copyText('base', localApiUrl)}>
                  {copiedKey === 'base' ? <Check size={16} /> : <Copy size={16} />}
                </button>
              </div>

              <h2>Первый запрос</h2>
              <section className="sample">
                <div className="sample-tools">
                  {(['ts', 'python', 'curl'] as const).map(lang => (
                    <button key={lang} type="button" aria-pressed={lang === sdkLang} onClick={() => setSdkLang(lang)}>
                      {{ ts: 'TypeScript', python: 'Python', curl: 'cURL' }[lang]}
                    </button>
                  ))}
                  <button type="button" className="icon-btn" title="Копировать пример"
                    onClick={() => copyText('quick', quickstartCode[sdkLang])}>
                    {copiedKey === 'quick' ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
                <pre className="code-block-pre"><code>{quickstartCode[sdkLang]
                  .split(/("[^"]*"|\b(?:curl|import|from|const|new|await|print)\b)/g)
                  .map((part, i) => i % 2 === 0 ? part : (
                    <span className={part.startsWith('"') ? 'literal' : 'keyword'} key={i}>{part}</span>
                  ))}</code></pre>
              </section>
              <button type="button" className="catalog-link" onClick={() => navigate('models')}>
                Модели и цены <ArrowRight size={15} />
                <span>Всего {AI_MODELS.length}, из них бесплатных {AI_MODELS.filter(m => m.isFree).length}</span>
              </button>
            </>
          )}

          {section === 'download' && (
            <>
              <div>
                <h1 className="page-title">Kestrel для Windows</h1>
                <p className="page-desc" style={{ marginTop: 6 }}>
                  Нативное Electron-приложение для Windows с быстрым чатом, управлением API-ключами,
                  балансом и встроенным поиском в интернете.
                </p>
              </div>

              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>Kestrel Desktop v0.2.0 (Windows x64)</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
                      Установщик для текущего пользователя · Без встроенных API-ключей
                    </div>
                  </div>
                  <a className="btn-primary" href="https://github.com/ddeadada/Kestrel/releases/download/v0.2.0/Kestrel-Setup-0.2.0-x64.exe" target="_blank" rel="noreferrer">
                    <Download size={14} />
                    <span>Скачать Setup</span>
                  </a>
                </div>

                <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 14 }}>
                  <div className="field-label">Локальный запуск и сборка .exe из исходников</div>
                  <pre className="code-block-pre" style={{ background: 'var(--bg-code)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-hairline)' }}>
                    <code>{`# Запуск после установки зависимостей
npm run build
npm run electron

# Установщик в dist-clean (требуется NSIS 3)
npm run setup`}</code>
                  </pre>
                </div>
              </div>
            </>
          )}

          {section === 'auth' && (
            <>
              <div>
                <h1 className="page-title">Аутентификация</h1>
                <p className="page-desc" style={{ marginTop: 6 }}>
                  Все запросы к API авторизуются через заголовок <code className="inline-code">Authorization</code> с вашим секретным ключом <code className="inline-code">sk-kst-...</code>.
                </p>
              </div>

              <div className="code-block-wrap">
                <div className="code-block-header">
                  <span>HTTP Header</span>
                </div>
                <pre className="code-block-pre">
                  <code>Authorization: Bearer sk-kst-9f2a...4c1e</code>
                </pre>
              </div>

              <div className="card">
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Лимиты по ключам</div>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  В десктопном приложении на вкладке «API-ключи» можно задать месячный лимит расхода (USD) для каждого ключа отдельно и мгновенно отозвать скомпрометированный ключ.
                </p>
              </div>
            </>
          )}

          {section === 'chat-api' && (
            <>
              <div>
                <h1 className="page-title">Chat Completions</h1>
                <p className="page-desc" style={{ marginTop: 6 }}>
                  <code className="inline-code">POST {localApiUrl}/chat/completions</code>
                </p>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Параметр</th>
                      <th>Тип</th>
                      <th>Описание</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="mono">model</td>
                      <td className="mono" style={{ color: 'var(--text-muted)' }}>string</td>
                      <td>Идентификатор модели (например, <code className="inline-code">nemotron-35-lightning-or-free</code> или <code className="inline-code">nemotron-35-lightning-or-free</code>).</td>
                    </tr>
                    <tr>
                      <td className="mono">messages</td>
                      <td className="mono" style={{ color: 'var(--text-muted)' }}>array</td>
                      <td>Массив объектов <code className="inline-code">{`{ role, content }`}</code>.</td>
                    </tr>
                    <tr>
                      <td className="mono">stream</td>
                      <td className="mono" style={{ color: 'var(--text-muted)' }}>boolean</td>
                      <td>Включает потоковую передачу ответа по протоколу SSE.</td>
                    </tr>
                    <tr>
                      <td className="mono">temperature</td>
                      <td className="mono" style={{ color: 'var(--text-muted)' }}>number</td>
                      <td>От <code className="inline-code">0.0</code> до <code className="inline-code">1.0</code>. По умолчанию <code className="inline-code">0.7</code>.</td>
                    </tr>
                    <tr>
                      <td className="mono">max_tokens</td>
                      <td className="mono" style={{ color: 'var(--text-muted)' }}>integer</td>
                      <td>Максимальное число генерируемых токенов.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}

          {section === 'streaming' && (
            <>
              <div>
                <h1 className="page-title">Стриминг (SSE)</h1>
                <p className="page-desc" style={{ marginTop: 6 }}>
                  При передаче <code className="inline-code">stream: true</code> сервер возвращает события <code className="inline-code">text/event-stream</code> с дельтами текста и финальным объектом <code className="inline-code">usage</code>.
                </p>
              </div>
              <div className="code-block-wrap">
                <div className="code-block-header"><span>SSE Chunks</span></div>
                <pre className="code-block-pre">
                  <code>{`data: {"delta":"Привет"}

data: {"delta":", чем помочь?"}

data: {"done":true,"tokensIn":24,"tokensOut":12}`}</code>
                </pre>
              </div>
            </>
          )}

          {section === 'web-search' && (
            <>
              <div>
                <h1 className="page-title">Поиск в интернете</h1>
                <p className="page-desc" style={{ marginTop: 6 }}>
                  Модели могут получать актуальные данные из интернета с цитированием источников. В программе включается кнопкой «Поиск», в API — через параметр <code className="inline-code">plugins</code>.
                </p>
              </div>
              <div className="code-block-wrap">
                <div className="code-block-header"><span>JSON Body</span></div>
                <pre className="code-block-pre">
                  <code>{`{
  "model": "nemotron-35-lightning-or-free",
  "plugins": [{ "id": "web", "max_results": 5 }],
  "messages": [{ "role": "user", "content": "Какая текущая версия Node.js LTS?" }]
}`}</code>
                </pre>
              </div>
            </>
          )}

          {section === 'models' && (
            <>
              <div>
                <h1 className="page-title">Модели и тарифы</h1>
                <p className="page-desc" style={{ marginTop: 6 }}>
                  Актуальный список моделей и тарифных планов шлюза Kestrel.
                </p>
              </div>

              <div className="plans-grid">
                {PRICING_PLANS.map((p) => (
                  <div key={p.id} className="plan-card">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>{p.name}</div>
                      <div className="tabular mono" style={{ fontSize: 22, fontWeight: 600, margin: '8px 0' }}>
                        ${p.priceMonthly}<span style={{ fontSize: 12, color: 'var(--text-muted)' }}> / мес</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{p.description}</div>
                    </div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {p.rpmLimit} · {p.apiKeysLimit}
                    </div>
                  </div>
                ))}
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Модель</th>
                      <th>ID</th>
                      <th>Контекст</th>
                      <th>Вход / 1M</th>
                      <th>Выход / 1M</th>
                    </tr>
                  </thead>
                  <tbody>
                    {AI_MODELS.map((m) => (
                      <tr key={m.id}>
                        <td style={{ fontWeight: 500 }}>{m.name}</td>
                        <td className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{m.id}</td>
                        <td className="tabular mono">{m.contextWindow}</td>
                        <td className="tabular mono">{m.category === 'pollinations' ? 'Pollen' : m.isFree ? 'FREE' : `$${m.inputPricePer1M.toFixed(2)}`}</td>
                        <td className="tabular mono">{m.category === 'pollinations' ? 'Pollen' : m.isFree ? 'FREE' : `$${m.outputPricePer1M.toFixed(2)}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {section === 'errors' && (
            <>
              <div>
                <h1 className="page-title">Коды ошибок</h1>
                <p className="page-desc" style={{ marginTop: 6 }}>
                  Стандартные HTTP-статусы при ошибках авторизации, лимитов или баланса.
                </p>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Код</th>
                      <th>Значение</th>
                      <th>Решение</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="mono">401</td>
                      <td>Unauthorized</td>
                      <td>Проверьте заголовок <code className="inline-code">Authorization: Bearer sk-kst-...</code> или сессию.</td>
                    </tr>
                    <tr>
                      <td className="mono">402</td>
                      <td>Insufficient Balance</td>
                      <td>Пополните баланс или переключитесь на бесплатную модель в разделе «Модели и тарифы».</td>
                    </tr>
                    <tr>
                      <td className="mono">429</td>
                      <td>Rate Limit Exceeded</td>
                      <td>Превышен лимит RPM вашего тарифа; повторите запрос с backoff.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};
