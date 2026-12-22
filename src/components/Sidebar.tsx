import React, { useState } from 'react';
import {
  KeyRound,
  Wallet,
  Layers,
  Plus,
  Sun,
  Moon,
  PanelLeftClose,
  CircleHelp,
  LogOut,
  Settings,
} from 'lucide-react';
import type { AuthUser, NavTab, Theme } from '../types';

import { Brand } from './Brand';

import { History, type HistoryProps } from './History';

interface SidebarProps extends HistoryProps {
  collapsed: boolean;
  onCollapse: () => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onNewChat: () => void;
  balanceUsd: number;
  onOpenTopUp: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  user: AuthUser;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onCollapse,
  activeTab,
  onSelectTab,
  activeConvId,
  onNewChat,
  balanceUsd,
  onOpenTopUp,
  theme,
  onToggleTheme,
  user,
  onLogout,
  ...history
}) => {
  const [search, setSearch] = useState('');

  const sections = [
    { id: 'models', label: 'Модели и тарифы', Icon: Layers },
    { id: 'keys', label: 'API-ключи', Icon: KeyRound },
    { id: 'billing', label: 'Расходы', Icon: Wallet },
    { id: 'settings', label: 'Настройки', Icon: Settings },
    { id: 'faq', label: 'FAQ', Icon: CircleHelp },
  ] as const;

  return (
    <aside className="sidebar" hidden={collapsed} aria-label="Боковая панель">
      <div className="sidebar-header">
        <Brand />
        <button className="icon-btn" onClick={onCollapse} title="Свернуть панель">
          <PanelLeftClose size={18} />
        </button>
      </div>
      <button className="new-chat-btn" onClick={() => { setSearch(''); onNewChat(); }}>
        <Plus size={18} /> Новый чат <kbd>Ctrl K</kbd>
      </button>
      <History {...history} activeConvId={activeTab === 'chat' ? activeConvId : ''}
        search={search} setSearch={setSearch} />
      <nav className="sidebar-nav" aria-label="Основная навигация">
        {sections.map(({ id, label, Icon }) => (
          <button key={id} className={activeTab === id ? 'nav-item active' : 'nav-item'}
            onClick={() => onSelectTab(id)}>
            <Icon size={17} /> {label}
          </button>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="balance-widget">
          <span>Баланс <strong className={balanceUsd < 1 ? 'low' : ''}>${balanceUsd.toFixed(2)}</strong></span>
          <button onClick={onOpenTopUp}>Пополнить</button>
        </div>
        <div className="sidebar-meta-row">
          <button className="user-pill" onClick={() => onSelectTab('settings')} title={user.email}>
            <span className="avatar">{user.initials}</span>
            <span>{user.id === 'local' ? 'Мой профиль' : user.name}</span>
          </button>
          <button className="icon-btn" onClick={onToggleTheme} title="Сменить тему">
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button className="icon-btn" onClick={onLogout} title="Выйти из аккаунта"><LogOut size={16} /></button>
        </div>
      </div>
    </aside>
  );
};
