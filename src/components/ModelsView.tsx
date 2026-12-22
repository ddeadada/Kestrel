import React, { useState } from 'react';
import { ArrowUpRight, Check, PanelLeftOpen } from 'lucide-react';
import type { ModelCategory, PlanId } from '../types';
import { AI_MODELS, PRICING_PLANS } from '../data/mockData';
import { ProviderIcon } from './ProviderIcon';

interface ModelsViewProps {
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  currentPlanId: PlanId;
  onSelectPlan: (planId: PlanId) => void;
  onOpenInChat: (modelId: string) => void;
}

export const ModelsView: React.FC<ModelsViewProps> = ({
  sidebarCollapsed,
  onExpandSidebar,
  currentPlanId,
  onSelectPlan,
  onOpenInChat,
}) => {
  const [filter, setFilter] = useState<'all' | ModelCategory>('all');
  const [annual, setAnnual] = useState(false);

  const filtered =
    filter === 'all' ? AI_MODELS : AI_MODELS.filter((m) => m.category === filter);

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
          {/* Pricing Plans Section */}
          <div className="page-header">
            <div>
              <h1 className="page-title">Тарифы</h1>
              <p className="page-desc">
                Платите за использованные токены или выберите подписку.
              </p>
            </div>

            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${!annual ? 'active' : ''}`}
                onClick={() => setAnnual(false)}
              >
                Помесячно
              </button>
              <button
                type="button"
                className={`segmented-btn ${annual ? 'active' : ''}`}
                onClick={() => setAnnual(true)}
              >
                На год (-20%)
              </button>
            </div>
          </div>

          <div className="plans-grid">
            {PRICING_PLANS.map((plan) => {
              const isCurrent = plan.id === currentPlanId;
              const displayPrice =
                plan.priceMonthly === 0
                  ? 0
                  : annual
                  ? Math.round(plan.priceMonthly * 0.8)
                  : plan.priceMonthly;

              return (
                <div key={plan.id} className={`plan-card ${isCurrent ? 'active' : ''}`}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontWeight: 600, fontSize: 15 }}>{plan.name}</span>
                      {isCurrent && <span className="badge badge-green">Активен</span>}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                      <span className="tabular" style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em' }}>
                        ${displayPrice}
                      </span>
                      <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>/ мес</span>
                    </div>

                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                      {plan.description}
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-canvas)',
                        border: '1px solid var(--border-hairline)',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span className="tabular mono">{plan.rpmLimit}</span>
                      <span>{plan.apiKeysLimit}</span>
                    </div>

                    <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {plan.features.map((f) => (
                        <li
                          key={f}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 12.5,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <Check size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    className={isCurrent ? 'btn-secondary' : 'btn-primary'}
                    style={{ width: '100%', justifyContent: 'center' }}
                    disabled={isCurrent}
                    onClick={() => onSelectPlan(plan.id)}
                  >
                    {isCurrent ? 'Текущий тариф' : `Выбрать ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Per-Model Token Rates */}
          <div className="page-header" style={{ marginTop: 10 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 4px' }}>
                Стоимость токенов по моделям
              </h2>
              <p className="page-desc">
                Цены за 1 млн токенов. Pollinations списывает Pollen отдельно от баланса Kestrel.
              </p>
            </div>

            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                Все
              </button>
              <button
                type="button"
                className={`segmented-btn ${filter === 'free' ? 'active' : ''}`}
                onClick={() => setFilter('free')}
              >
                Бесплатные
              </button>
              <button type="button" className={filter === 'pollinations' ? 'segmented-btn active' : 'segmented-btn'}
                onClick={() => setFilter('pollinations')}>Pollinations</button>
              <button
                type="button"
                className={`segmented-btn ${filter === 'flagship' ? 'active' : ''}`}
                onClick={() => setFilter('flagship')}
              >
                Флагманы
              </button>
              <button
                type="button"
                className={`segmented-btn ${filter === 'fast' ? 'active' : ''}`}
                onClick={() => setFilter('fast')}
              >
                Быстрые
              </button>
              <button
                type="button"
                className={`segmented-btn ${filter === 'reasoning' ? 'active' : ''}`}
                onClick={() => setFilter('reasoning')}
              >
                Reasoning
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Модель</th>
                  <th>Провайдер</th>
                  <th>Контекст</th>
                  <th>Вход / 1M</th>
                  <th>Выход / 1M</th>
                  <th>Сервис</th>
                  <th style={{ textAlign: 'right' }}>Действие</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="provider-chip">
                          <ProviderIcon provider={m.provider} size={13} />
                        </span>
                        <span style={{ fontWeight: 600 }}>{m.name}</span>
                        {m.isFree && (
                          <span className="badge badge-green" style={{ padding: '1px 6px', fontSize: 10.5 }}>
                            FREE
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3, paddingLeft: 28 }}>
                        {m.description}
                      </div>
                    </td>
                    <td>{m.provider}</td>
                    <td className="tabular mono">{m.contextWindow}</td>
                    <td className="tabular mono">
                      {m.category === 'pollinations' ? 'Pollen' : m.isFree ? <span style={{ color: 'var(--status-green)' }}>$0.00</span> : `$${m.inputPricePer1M.toFixed(2)}`}
                    </td>
                    <td className="tabular mono">
                      {m.category === 'pollinations' ? 'Pollen' : m.isFree ? <span style={{ color: 'var(--status-green)' }}>$0.00</span> : `$${m.outputPricePer1M.toFixed(2)}`}
                    </td>
                    <td className="tabular mono" style={{ color: 'var(--text-secondary)' }}>
                      {m.category === 'pollinations' ? 'Pollinations' : 'OpenRouter'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => onOpenInChat(m.id)}
                      >
                        <span>Открыть в чате</span>
                        <ArrowUpRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
};
