import { Brand } from './Brand';
import React, { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { AuthUser, Theme } from '../types';

interface AuthViewProps {
  theme: Theme;
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onSkip?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  theme,
  onToggleTheme,
  onAuthenticated,
  onSkip,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login' ? { email, password } : { name, email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Не удалось выполнить вход');
        return;
      }
      onAuthenticated(data.user);
    } catch {
      setError('Сервер авторизации недоступен');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'var(--bg-canvas)',
        position: 'relative',
      }}
    >
      <button
        type="button"
        className="icon-btn"
        onClick={onToggleTheme}
        style={{ position: 'absolute', top: 18, right: 18 }}
        title="Сменить тему"
      >
        {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      </button>

      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 380,
          padding: '28px 26px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Brand />

          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
            >
              Вход
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
            >
              Регистрация
            </button>
          </div>
        </div>

        <div>
          <h1 style={{ fontSize: 19, fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 4px' }}>
            {mode === 'login' ? 'Вход в аккаунт' : 'Создать аккаунт'}
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
            {mode === 'login'
              ? 'Доступ к чату, API-ключам и балансу.'
              : 'Единый аккаунт для веб-чата и REST API.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          {mode === 'register' && (
            <div>
              <label className="field-label">Имя</label>
              <input
                className="text-input"
                type="text"
                placeholder="Алексей"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="field-label">Email</label>
            <input
              className="text-input"
              type="email"
              required
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <label className="field-label">Пароль</label>
            <input
              className="text-input"
              type="password"
              required
              minLength={6}
              placeholder="Минимум 6 символов"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div
              style={{
                padding: '8px 11px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--status-red-bg)',
                color: 'var(--status-red)',
                fontSize: 12.5,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{ width: '100%', justifyContent: 'center', marginTop: 4, height: 38 }}
          >
            {loading
              ? 'Подождите…'
              : mode === 'login'
              ? 'Войти'
              : 'Зарегистрироваться'}
          </button>

          {onSkip && (
            <button
              type="button"
              className="btn-secondary"
              onClick={onSkip}
              style={{ width: '100%', justifyContent: 'center', height: 36 }}
            >
              Продолжить без регистрации
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
