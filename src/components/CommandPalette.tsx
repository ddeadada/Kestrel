import { useConnections } from '../connections';
import React, { useState } from 'react';
import { Search, MessageSquare, KeyRound, CreditCard, Layers, Settings, Palette, Plus, CircleHelp, Bookmark, FolderCode } from 'lucide-react';
import type { NavTab, Theme } from '../types';
import { AI_MODELS } from '../data/mockData';
import { ProviderIcon } from './ProviderIcon';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  action: () => void;
}

interface CommandPaletteProps {
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onNewChat: () => void;
  onSelectModel: (modelId: string) => void;
  onSelectTheme: (theme: Theme) => void;
}

const THEMES: { id: Theme; label: string }[] = [
  { id: 'dark', label: 'Тема: Obsidian' },
  { id: 'midnight', label: 'Тема: Midnight Indigo' },
  { id: 'aurora', label: 'Тема: Northern Pine' },
  { id: 'sunset', label: 'Тема: Dusk Copper' },
  { id: 'rose', label: 'Тема: Velvet Plum' },
  { id: 'light', label: 'Тема: Daylight' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  onClose,
  onNavigate,
  onNewChat,
  onSelectModel,
  onSelectTheme,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const { models } = useConnections();
  const commands: CommandItem[] = [
    {
      id: 'new-chat',
      group: 'Действия',
      label: 'Новый диалог',
      hint: 'Ctrl+K',
      icon: <Plus size={14} />,
      action: () => {
        onNewChat();
        onClose();
      },
    },
    {
      id: 'nav-chat',
      group: 'Разделы',
      label: 'Открыть чат',
      icon: <MessageSquare size={14} />,
      action: () => {
        onNavigate('chat');
        onClose();
      },
    },
    {
      id: 'nav-keys',
      group: 'Разделы',
      label: 'API-ключи',
      icon: <KeyRound size={14} />,
      action: () => {
        onNavigate('keys');
        onClose();
      },
    },
    {
      id: 'nav-billing',
      group: 'Разделы',
      label: 'Расходы',
      icon: <CreditCard size={14} />,
      action: () => {
        onNavigate('billing');
        onClose();
      },
    },
    {
      id: 'nav-models',
      group: 'Разделы',
      label: 'Модели и тарифы',
      icon: <Layers size={14} />,
      action: () => {
        onNavigate('models');
        onClose();
      },
    },
    {
      id:'nav-projects',group:'Разделы',label:'Проекты',icon:<FolderCode size={14}/>,
      action:()=>{onNavigate('projects');onClose();},
    },
    {
      id:'nav-bookmarks',group:'Разделы',label:'Закладки',icon:<Bookmark size={14}/>,
      action:()=>{onNavigate('bookmarks');onClose();},
    },
    {
      id: 'nav-faq',
      group: 'Разделы',
      label: 'FAQ · Частые вопросы',
      hint: 'F1',
      icon: <CircleHelp size={14} />,
      action: () => {onNavigate('faq');onClose();},
    },
    {
      id: 'nav-settings',
      group: 'Разделы',
      label: 'Настройки',
      icon: <Settings size={14} />,
      action: () => {
        onNavigate('settings');
        onClose();
      },
    },
    ...[...models, ...AI_MODELS].map((m) => ({
      id: `model-${m.id}`,
      group: 'Модели',
      label: `Выбрать модель: ${m.name}`,
      hint: m.category === 'direct' ? m.provider+' · свой ключ' : m.category === 'pollinations' ? 'Pollen' : m.isFree ? 'OpenRouter Free' : `$${m.inputPricePer1M}/$${m.outputPricePer1M}`,
      icon: <ProviderIcon provider={m.provider} size={14} />,
      action: () => {
        onSelectModel(m.id);
        onNavigate('chat');
        onClose();
      },
    })),
    ...THEMES.map((t) => ({
      id: `theme-${t.id}`,
      group: 'Оформление',
      label: t.label,
      icon: <Palette size={14} />,
      action: () => {
        onSelectTheme(t.id);
        onClose();
      },
    })),
  ];

  const filtered = commands.filter((c) =>
    `${c.group} ${c.label}`.toLowerCase().includes(query.toLowerCase())
  );

  const safeIdx = Math.min(activeIdx, Math.max(0, filtered.length - 1));

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[safeIdx]) {
      e.preventDefault();
      filtered[safeIdx].action();
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ alignItems: 'flex-start', paddingTop: 'min(14vh, 90px)' }}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 520, padding: 0, gap: 0, overflow: 'hidden' }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 14px',
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          <Search size={15} style={{ color: 'var(--text-muted)' }} />
          <input
            autoFocus
            type="text"
            placeholder="Поиск команд, моделей, тем и разделов…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={handleKeyDown}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: 13.5,
              color: 'var(--text-primary)',
            }}
          />
          <span className="kbd">ESC</span>
        </div>

        <div style={{ maxHeight: 'min(340px, 64dvh)', overflowY: 'auto', padding: 6 }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '20px 12px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              Ничего не найдено
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === safeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  onMouseEnter={() => setActiveIdx(idx)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: isSelected ? 'var(--accent-soft)' : 'transparent',
                    color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontSize: 13,
                    textAlign: 'left',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <span style={{ color: isSelected ? 'var(--accent)' : 'var(--text-muted)', display: 'flex' }}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.hint && (
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {item.hint}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
