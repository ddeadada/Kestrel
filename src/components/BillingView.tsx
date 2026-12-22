import React, { useState } from 'react';
import { Plus, PanelLeftOpen, Download } from 'lucide-react';
import type { DailySpendPoint, UsageLogItem } from '../types';

interface BillingViewProps {
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  balanceUsd: number;
  dailySpend: DailySpendPoint[];
  usageLogs: UsageLogItem[];
  onOpenTopUp: () => void;
}

export const BillingView: React.FC<BillingViewProps> = ({
  sidebarCollapsed,
  onExpandSidebar,
  balanceUsd,
  dailySpend,
  usageLogs,
  onOpenTopUp,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const totalMonthSpend = dailySpend.reduce((s, d) => s + d.chatUsd + d.apiUsd, 0);
  const totalRequests = dailySpend.reduce((s, d) => s + d.requests, 0);
  const maxDayUsd = Math.max(...dailySpend.map((d) => d.chatUsd + d.apiUsd), 1);

  const handleExportCsv = () => {
    const header = 'Timestamp,Source,Model,TokensIn,TokensOut,AmountUSD\n';
    const rows = usageLogs
      .map(
        (l) =>
          `"${l.timestamp}","${l.source}","${l.modelName}",${l.tokensIn},${l.tokensOut},${l.amountUsd}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kestrel-usage.csv';
    a.click();
    URL.revokeObjectURL(url);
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
              <h1 className="page-title">Расходы</h1>
              <p className="page-desc">
                Здесь показаны расходы Kestrel. Расходы по своим ключам смотрите у провайдера.
              </p>
            </div>
            <button type="button" className="btn-primary" onClick={onOpenTopUp}>
              <Plus size={15} />
              <span>Пополнить баланс</span>
            </button>
          </div>

          <div className="stats-grid">
            <div className="card">
              <div className="stat-label">Текущий баланс</div>
              <div className="stat-value tabular">${balanceUsd.toFixed(2)}</div>
              <div className="stat-sub">Хватит примерно на {Math.round(balanceUsd * 450)} запросов</div>
            </div>

            <div className="card">
              <div className="stat-label">Расход за 14 дней</div>
              <div className="stat-value tabular">${totalMonthSpend.toFixed(2)}</div>
              <div className="stat-sub">API + Веб-чат суммарно</div>
            </div>

            <div className="card">
              <div className="stat-label">Запросов за 14 дней</div>
              <div className="stat-value tabular">{totalRequests.toLocaleString('ru-RU')}</div>
              <div className="stat-sub">Чат и API</div>
            </div>
          </div>

          {/* 14-day Spend Chart */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Расход по дням (USD)</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Наведите на столбец для детализации
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12, color: 'var(--text-secondary)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--text-primary)' }} />
                  API
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--accent)' }} />
                  Чат
                </span>
              </div>
            </div>

            <div className="spend-chart">
              {/* Horizontal reference gridlines */}
              <div
                style={{
                  position: 'absolute',
                  inset: '24px 0 22px 0',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  pointerEvents: 'none',
                }}
              >
                {[maxDayUsd, maxDayUsd * 0.5, 0].map((val, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="tabular mono" style={{ fontSize: 10, color: 'var(--text-muted)', width: 26 }}>
                      ${val.toFixed(0)}
                    </span>
                    <div style={{ flex: 1, height: 1, background: 'var(--border-hairline)', opacity: 0.7 }} />
                  </div>
                ))}
              </div>
              {dailySpend.map((d, idx) => {
                const total = d.chatUsd + d.apiUsd;
                const totalH = total ? Math.max(6, (total / maxDayUsd) * 124) : 0;
                const chatH = total ? (d.chatUsd / total) * totalH : 0;
                const apiH = totalH - chatH;
                const isHovered = hoveredIdx === idx;

                return (
                  <div
                    key={d.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                      cursor: 'default',
                      position: 'relative',
                    }}
                  >
                    {isHovered && (
                      <div className="chart-tip"
                        style={{
                          position: 'absolute',
                          bottom: totalH + 28,
                          background: 'var(--text-primary)',
                          color: 'var(--bg-surface)',
                          padding: '6px 9px',
                          borderRadius: 6,
                          fontSize: 11.5,
                          whiteSpace: 'nowrap',
                          zIndex: 10,
                          boxShadow: 'var(--shadow-md)',
                        }}
                      >
                        <div style={{ fontWeight: 600 }}>{d.label}</div>
                        <div className="tabular mono">
                          API: ${d.apiUsd.toFixed(2)} · Чат: ${d.chatUsd.toFixed(2)}
                        </div>
                        <div style={{ opacity: 0.75 }}>{d.requests} запросов</div>
                      </div>
                    )}

                    <div
                      style={{
                        width: '100%',
                        maxWidth: 34,
                        display: 'flex',
                        flexDirection: 'column',
                        borderRadius: '4px 4px 2px 2px',
                        overflow: 'hidden',
                        opacity: hoveredIdx === null || isHovered ? 1 : 0.45,
                        transition: 'opacity 0.12s ease',
                      }}
                    >
                      <div style={{ height: chatH, background: 'var(--accent)' }} />
                      <div style={{ height: apiH, background: 'var(--text-primary)' }} />
                    </div>
                    <span className="tabular" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      {d.date}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ledger */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>
                Журнал списаний и пополнений
              </div>
              <button type="button" className="btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={handleExportCsv}>
                <Download size={13} />
                <span>Экспорт CSV</span>
              </button>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Время</th>
                    <th>Источник</th>
                    <th>Модель / Операция</th>
                    <th>Токены (вход / выход)</th>
                    <th style={{ textAlign: 'right' }}>Сумма</th>
                  </tr>
                </thead>
                <tbody>
                  {!usageLogs.length && <tr><td colSpan={5}>Пока нет операций</td></tr>}
                  {usageLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="tabular" style={{ color: 'var(--text-secondary)' }}>
                        {log.timestamp}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            log.source === 'Top-up' ? 'badge-green' : 'badge-neutral'
                          }`}
                        >
                          {log.source}
                        </span>
                      </td>
                      <td style={{ fontWeight: 500 }}>{log.modelName}</td>
                      <td className="tabular mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {log.source === 'Top-up'
                          ? '—'
                          : `${log.tokensIn.toLocaleString('ru-RU')} / ${log.tokensOut.toLocaleString('ru-RU')}`}
                      </td>
                      <td
                        className="tabular mono"
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                          color: log.amountUsd > 0 ? 'var(--status-green)' : 'var(--text-primary)',
                        }}
                      >
                        {log.external ? 'У провайдера' : log.amountUsd > 0
                          ? `+$${log.amountUsd.toFixed(2)}`
                          : `-$${Math.abs(log.amountUsd).toFixed(5)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
