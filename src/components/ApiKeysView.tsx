import { ProviderPanel } from './ProviderPanel';
import React, { useState } from 'react';
import { Plus, Copy, Check, Ban, PanelLeftOpen, X } from 'lucide-react';
import type { ApiKeyItem } from '../types';

interface ApiKeysViewProps {
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  apiKeys: ApiKeyItem[];
  onCreateKey: (name: string, limitUsd: number | null) => string;
  onRevokeKey: (id: string) => void;
}

type LangTab = 'curl' | 'ts' | 'python';

export const ApiKeysView: React.FC<ApiKeysViewProps> = ({
  sidebarCollapsed,
  onExpandSidebar,
  apiKeys,
  onCreateKey,
  onRevokeKey,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [limitOption, setLimitOption] = useState<string>('50');
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [lang, setLang] = useState<LangTab>('ts');
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const limit = limitOption === 'none' ? null : Number(limitOption);
    const fullKey = onCreateKey(newName.trim(), limit);
    setRevealedSecret(fullKey);
    setNewName('');
    setModalOpen(false);
  };

  const baseURL = window.location.port==='8788' ? 'http://localhost:8788/v1' : 'http://localhost:8787/v1';
  const snippets: Record<LangTab, string> = {
    curl: `curl ${baseURL}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-kst-your-api-key" \\
  -d '{
    "model": "nemotron-35-lightning-or-free",
    "messages": [{"role": "user", "content": "Привет!"}]
  }'`,
    ts: `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.KESTREL_API_KEY,
  baseURL: "${baseURL}",
});

const response = await client.chat.completions.create({
  model: "nemotron-35-lightning-or-free",
  messages: [{ role: "user", content: "Привет!" }],
});`,
    python: `from openai import OpenAI

client = OpenAI(
    api_key="sk-kst-your-api-key",
    base_url="${baseURL}",
)

response = client.chat.completions.create(
    model="nemotron-35-lightning-or-free",
    messages=[{"role": "user", "content": "Привет!"}],
)`,
  };

  const copySnippet = () => {
    navigator.clipboard.writeText(snippets[lang]);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 1500);
  };

  return (
    <>
      {sidebarCollapsed && (
        <header className="topbar">
          <button type="button" className="icon-btn" onClick={onExpandSidebar} title="Открыть панель">
            <PanelLeftOpen size={18} />
          </button>
        </header>
      )}

      <div className="page-scroll">
        <div className="page-container">
          <div className="page-header">
            <div>
              <h1 className="page-title">API-ключи</h1>
              <p className="page-desc">
                Подключите провайдера для чата или создайте ключ локального API.
              </p>
            </div>
            <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
              <Plus size={15} />
              <span>Создать ключ Kestrel</span>
            </button>
          </div>

          <ProviderPanel />
          <h2 style={{fontSize:18}}>Локальный API Kestrel</h2>
          <div
            className="card"
            style={{
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)' }}>
                Base URL
              </span>
              <code className="inline-code" style={{ fontSize: 13 }}>
                {baseURL}
              </code>
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Совместим с официальными SDK OpenAI (Python, Node.js, Go)
            </span>
          </div>

          {revealedSecret && (
            <div
              className="card"
              style={{
                borderColor: 'var(--accent)',
                background: 'var(--accent-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>
                  Новый ключ создан — сохраните его сейчас
                </div>
                <div className="mono" style={{ fontSize: 12.5, wordBreak: 'break-all' }}>
                  {revealedSecret}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    navigator.clipboard.writeText(revealedSecret);
                    setCopiedSecret(true);
                    setTimeout(() => setCopiedSecret(false), 1500);
                  }}
                >
                  {copiedSecret ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedSecret ? 'Скопировано' : 'Копировать'}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setRevealedSecret(null)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          )}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Название</th>
                  <th>Ключ</th>
                  <th>Статус</th>
                  <th>Расход / Лимит</th>
                  <th>Последний запрос</th>
                  <th style={{ textAlign: 'right' }}>Действие</th>
                </tr>
              </thead>
              <tbody>
                {!apiKeys.length && <tr><td colSpan={6}>Локальные ключи ещё не созданы</td></tr>}
                {apiKeys.map((k) => {
                  const pct = k.limitUsd ? Math.min(100, (k.spendUsd / k.limitUsd) * 100) : 0;
                  return (
                    <tr key={k.id}>
                      <td style={{ fontWeight: 500 }}>{k.name}</td>
                      <td className="mono" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {k.prefix}
                      </td>
                      <td>
                        <span className={`badge ${k.status === 'active' ? 'badge-green' : 'badge-neutral'}`}>
                          {k.status === 'active' ? 'Активен' : 'Отозван'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="tabular mono" style={{ fontSize: 12.5 }}>
                            ${k.spendUsd.toFixed(2)} {k.limitUsd ? `/ $${k.limitUsd}` : '/ ∞'}
                          </span>
                          {k.limitUsd && (
                            <div className="progress-track">
                              <div className="progress-fill" style={{ width: `${pct}%` }} />
                            </div>
                          )}
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{k.lastUsed}</td>
                      <td style={{ textAlign: 'right' }}>
                        {k.status === 'active' ? (
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '4px 9px', fontSize: 12, color: 'var(--status-red)' }}
                            onClick={() => onRevokeKey(k.id)}
                          >
                            <Ban size={12} />
                            <span>Отозвать</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>Быстрый старт</span>
                <div className="segmented">
                  <button
                    type="button"
                    className={`segmented-btn ${lang === 'ts' ? 'active' : ''}`}
                    onClick={() => setLang('ts')}
                  >
                    TypeScript
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn ${lang === 'python' ? 'active' : ''}`}
                    onClick={() => setLang('python')}
                  >
                    Python
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn ${lang === 'curl' ? 'active' : ''}`}
                    onClick={() => setLang('curl')}
                  >
                    cURL
                  </button>
                </div>
              </div>

              <button type="button" className="btn-secondary" onClick={copySnippet}>
                {copiedSnippet ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedSnippet ? 'Скопировано' : 'Копировать код'}</span>
              </button>
            </div>
            <pre className="code-block-pre" style={{ background: 'var(--bg-code)', padding: '16px 18px' }}>
              <code>{snippets[lang]}</code>
            </pre>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Новый API-ключ</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="field-label">Название ключа</label>
                <input
                  className="text-input"
                  placeholder="Например: Production Bot"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label className="field-label">Месячный лимит расхода (USD)</label>
                <select
                  className="text-input"
                  value={limitOption}
                  onChange={(e) => setLimitOption(e.target.value)}
                >
                  <option value="10">$10 / мес</option>
                  <option value="50">$50 / мес</option>
                  <option value="200">$200 / мес</option>
                  <option value="none">Без лимита (до исчерпания баланса)</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn-primary" disabled={!newName.trim()}>
                  Создать ключ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
