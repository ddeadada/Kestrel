import { ProviderPanel } from './ProviderPanel';
import { useConnections } from '../connections';
import React, { useEffect, useState } from 'react';
import { Check, PanelLeftOpen, Trash2, LogOut, Plus, Plug } from 'lucide-react';
import type { AuthUser, McpServerConfig, Theme, UserPreferences } from '../types';
import { AI_MODELS } from '../data/mockData';

interface SettingsViewProps {
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  user: AuthUser;
  onUpdateUser: (user: AuthUser) => void;
  theme: Theme;
  onToggleTheme: (next: Theme) => void;
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => void;
  onClearChats: () => boolean;
  chatsBusy: boolean;
  onLogout: () => void;
}

const THEME_OPTIONS: { id: Theme; label: string; preview: string }[] = [
  { id: 'dark', label: 'Obsidian', preview: '#191918' },
  { id: 'light', label: 'Daylight', preview: '#faf9f6' },
  { id: 'midnight', label: 'Midnight Indigo', preview: '#090d1a' },
  { id: 'aurora', label: 'Northern Pine', preview: '#081211' },
  { id: 'sunset', label: 'Dusk Copper', preview: '#140d0c' },
  { id: 'rose', label: 'Velvet Plum', preview: '#110c16' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  sidebarCollapsed,
  onExpandSidebar,
  user,
  onUpdateUser,
  theme,
  onToggleTheme,
  preferences,
  onUpdatePreferences,
  onClearChats,
  chatsBusy,
  onLogout,
}) => {
  const [showIntro,setShowIntro]=useState(()=>localStorage.getItem('kestrel_intro')!=='off');
  const [name, setName] = useState(user.name);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [chatsCleared, setChatsCleared] = useState(false);
  const {models}=useConnections();

  const [mcpServers, setMcpServers] = useState<McpServerConfig[]>([]);
  const [mcpName, setMcpName] = useState('');
  const [mcpCmd, setMcpCmd] = useState('');
  const [mcpArgs, setMcpArgs] = useState('');
  const [mcpTestMsg, setMcpTestMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/mcp/servers')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.servers) setMcpServers(d.servers);
      })
      .catch(() => {});
  }, []);

  const handleAddMcp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcpName.trim() || !mcpCmd.trim()) return;
    const res = await fetch('/api/mcp/servers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: mcpName.trim(), command: mcpCmd.trim(), args: mcpArgs.trim() }),
    });
    if (res.ok) {
      const data = await res.json();
      setMcpServers(data.servers || []);
      setMcpName('');
      setMcpCmd('');
      setMcpArgs('');
    }
  };

  const handleToggleMcp = async (id: string) => {
    const res = await fetch('/api/mcp/servers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toggleId: id }),
    });
    if (res.ok) {
      const data = await res.json();
      setMcpServers(data.servers || []);
    }
  };

  const handleDeleteMcp = async (id: string) => {
    const res = await fetch(`/api/mcp/servers?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      setMcpServers(data.servers || []);
    }
  };

  const handleTestMcp = async (srv: McpServerConfig) => {
    setMcpTestMsg(`Проверка ${srv.name}…`);
    try {
      const res = await fetch('/api/mcp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: srv.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMcpTestMsg(`Ошибка ${srv.name}: ${data.error}`);
      } else {
        setMcpTestMsg(`${srv.name}: найдено инструментов — ${(data.tools || []).length}`);
      }
    } catch {
      setMcpTestMsg(`Ошибка подключения к ${srv.name}`);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingProfile(true);
    setProfileError(null);
    setProfileSaved(false);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileError(data.error || 'Не удалось сохранить');
        return;
      }
      onUpdateUser(data.user);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } catch {
      setProfileError('Сервер недоступен');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleClear = () => {
    if (!onClearChats()) return;
    setChatsCleared(true);
    setTimeout(() => setChatsCleared(false), 2000);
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
        <div className="page-container" style={{ maxWidth: 740 }}>
          <div className="page-header">
            <div>
              <h1 className="page-title">Настройки</h1>
              <p className="page-desc">
                Профиль, подключения и параметры чата.
              </p>
            </div>
          </div>

          <label className="card startup-choice">
            <input type="checkbox" checked={showIntro} onChange={e=>{
              setShowIntro(e.target.checked);
              localStorage.setItem('kestrel_intro',e.target.checked?'on':'off');
            }}/>
            Показывать заставку при запуске
          </label>
          {/* Profile */}
          <form className="card" onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5 }}>Профиль</div>

            <div className="settings-fields">
              <div>
                <label className="field-label">Имя</label>
                <input
                  className="text-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ваше имя"
                />
              </div>
              <div>
                <label className="field-label">Email</label>
                <input
                  className="text-input"
                  value={user.email}
                  disabled
                  style={{ opacity: 0.65, cursor: 'not-allowed' }}
                />
              </div>
            </div>

            {profileError && (
              <div style={{ fontSize: 12.5, color: 'var(--status-red)' }}>{profileError}</div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
              {profileSaved && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, color: 'var(--status-green)' }}>
                  <Check size={14} /> Сохранено
                </span>
              )}
              <button type="submit" className="btn-primary" disabled={savingProfile || !name.trim()}>
                {savingProfile ? 'Сохранение…' : 'Сохранить профиль'}
              </button>
            </div>
          </form>

          <ProviderPanel />

          {/* MCP Servers */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14.5 }}>MCP-серверы (Model Context Protocol)</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Подключайте внешние stdio MCP-инструменты (файлы, GitHub, базы данных) к Agent Mode.
              </div>
            </div>

            {mcpServers.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {mcpServers.map((srv) => (
                  <div
                    key={srv.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-canvas)',
                      border: '1px solid var(--border-hairline)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Plug size={13} style={{ color: srv.enabled ? 'var(--status-green)' : 'var(--text-muted)' }} />
                        <span>{srv.name}</span>
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {srv.command} {(srv.args || []).join(' ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      <button type="button" className="btn-secondary" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={() => handleTestMcp(srv)}>
                        Тест
                      </button>
                      <button type="button" className="btn-secondary" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={() => handleToggleMcp(srv.id)}>
                        {srv.enabled ? 'Вкл' : 'Выкл'}
                      </button>
                      <button type="button" className="icon-btn" onClick={() => handleDeleteMcp(srv.id)} title="Удалить">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {mcpTestMsg && (
              <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {mcpTestMsg}
              </div>
            )}

            <form onSubmit={handleAddMcp} className="settings-fields mcp-form">
              <div>
                <label className="field-label">Название</label>
                <input className="text-input" placeholder="filesystem" value={mcpName} onChange={(e) => setMcpName(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Команда</label>
                <input className="text-input mono" placeholder="npx" value={mcpCmd} onChange={(e) => setMcpCmd(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Аргументы</label>
                <input className="text-input mono" placeholder="-y @modelcontextprotocol/server-..." value={mcpArgs} onChange={(e) => setMcpArgs(e.target.value)} />
              </div>
              <button type="submit" className="btn-secondary" style={{ height: 36 }} disabled={!mcpName.trim() || !mcpCmd.trim()}>
                <Plus size={14} />
                <span>Добавить</span>
              </button>
            </form>
          </div>

          {/* AI Defaults */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5 }}>Параметры ИИ по умолчанию</div>

            <div className="settings-fields">
              <div>
                <label className="field-label">Модель по умолчанию</label>
                <select
                  className="text-input"
                  value={preferences.defaultModelId}
                  onChange={(e) =>
                    onUpdatePreferences({ ...preferences, defaultModelId: e.target.value })
                  }
                >
                  {[...models,...AI_MODELS].map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.category === 'direct' ? m.provider+' · свой ключ' : m.category === 'pollinations' ? 'Pollinations' : m.isFree ? 'OpenRouter Free' : 'OpenRouter'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label className="field-label" style={{ margin: 0 }}>Temperature</label>
                  <span className="mono tabular" style={{ fontSize: 12 }}>
                    {preferences.defaultTemperature.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={preferences.defaultTemperature}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      defaultTemperature: parseFloat(e.target.value),
                    })
                  }
                  style={{ width: '100%', accentColor: 'var(--accent)', marginTop: 8 }}
                />
              </div>
            </div>

            <div>
              <label className="field-label">Системный промпт по умолчанию</label>
              <textarea
                className="text-input"
                style={{ height: 82, padding: '8px 11px', resize: 'vertical' }}
                value={preferences.defaultSystemPrompt}
                onChange={(e) =>
                  onUpdatePreferences({ ...preferences, defaultSystemPrompt: e.target.value })
                }
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 500 }}>Поиск в сети по умолчанию</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Автоматически включать веб-поиск в новых диалогах
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    ...preferences,
                    defaultWebSearch: !preferences.defaultWebSearch,
                  })
                }
                aria-pressed={preferences.defaultWebSearch}
                style={{
                  width: 42,
                  height: 24,
                  borderRadius: 999,
                  padding: 2,
                  background: preferences.defaultWebSearch ? 'var(--accent)' : 'var(--border-strong)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: preferences.defaultWebSearch ? 'flex-end' : 'flex-start',
                  transition: 'background-color 0.15s ease',
                }}
              >
                <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff' }} />
              </button>
            </div>
          </div>

          {/* Appearance & Input */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5 }}>Интерфейс</div>

            <div>
              <div style={{ fontSize: 13.5, fontWeight: 500, marginBottom: 2 }}>Тема оформления</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                Выбранная тема сохранится на этом устройстве.
              </div>
              <div className="theme-picker">
                {THEME_OPTIONS.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onToggleTheme(t.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`,
                        background: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                        textAlign: 'left',
                        fontSize: 12.5,
                        fontWeight: active ? 600 : 500,
                      }}
                    >
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 4,
                          background: t.preview,
                          border: '1px solid var(--border-strong)',
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 500 }}>Отправка по Enter</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Если выключено — отправка по Ctrl/⌘ + Enter
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    ...preferences,
                    sendOnEnter: !preferences.sendOnEnter,
                  })
                }
                aria-pressed={preferences.sendOnEnter}
                style={{
                  width: 42,
                  height: 24,
                  borderRadius: 999,
                  padding: 2,
                  background: preferences.sendOnEnter ? 'var(--accent)' : 'var(--border-strong)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: preferences.sendOnEnter ? 'flex-end' : 'flex-start',
                  transition: 'background-color 0.15s ease',
                }}
              >
                <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff' }} />
              </button>
            </div>
          </div>

          {/* Data & Session */}
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>Данные и сессия</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Очистить локальную историю диалогов или завершить текущую сессию
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary" disabled={chatsBusy} title={chatsBusy ? "Дождитесь окончания ответа" : undefined} onClick={handleClear}>
                {chatsCleared ? <Check size={14} /> : <Trash2 size={14} />}
                <span>{chatsCleared ? 'Чаты очищены' : 'Очистить чаты'}</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                style={{ color: 'var(--status-red)' }}
                onClick={onLogout}
              >
                <LogOut size={14} />
                <span>Выйти</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
