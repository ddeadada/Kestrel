import React, { useState } from 'react';
import { X, CreditCard } from 'lucide-react';

interface TopUpModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (amountUsd: number) => void;
}

const PRESETS = [10, 25, 50, 100];

export const TopUpModal: React.FC<TopUpModalProps> = ({ open, onClose, onConfirm }) => {
  const [amount, setAmount] = useState<number>(25);
  const [custom, setCustom] = useState<string>('');

  if (!open) return null;

  const finalAmount = custom ? Math.max(1, Number(custom) || 0) : amount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (finalAmount <= 0) return;
    onConfirm(finalAmount);
    setCustom('');
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Пополнение баланса</h2>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label className="field-label">Выберите сумму (USD)</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className="btn-secondary tabular"
                  style={{
                    justifyContent: 'center',
                    borderColor: !custom && amount === p ? 'var(--text-primary)' : undefined,
                    background: !custom && amount === p ? 'var(--bg-subtle)' : undefined,
                    fontWeight: !custom && amount === p ? 600 : 500,
                  }}
                  onClick={() => {
                    setAmount(p);
                    setCustom('');
                  }}
                >
                  ${p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label">Или введите свою сумму</label>
            <input
              type="number"
              min={5}
              max={5000}
              className="text-input tabular"
              placeholder="Например, 150"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-hairline)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 13,
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)' }}>
              <CreditCard size={15} />
              <span>Карта ••4242</span>
            </span>
            <span className="tabular mono" style={{ fontWeight: 600 }}>
              К зачислению: ${finalAmount.toFixed(2)}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn-primary" disabled={finalAmount <= 0}>
              Оплатить ${finalAmount.toFixed(2)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
