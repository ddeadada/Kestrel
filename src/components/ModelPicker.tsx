import { useId, useRef, useState } from 'react';
import { Check, Search } from 'lucide-react';
import type { AIModel } from '../types';
import { ProviderIcon } from './ProviderIcon';

interface Props {
  models: AIModel[];
  selected: string;
  onSelect: (id: string) => void;
}

export function ModelPicker({ models, selected, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = models.filter(m => {
    const text = [m.name, m.provider, m.id, m.category==='direct' ? 'свой ключ напрямую' : m.isLocal ? 'локальная' : m.category === 'pollinations' ? 'pollinations pollen' : m.isFree ? 'openrouter бесплатная' : 'openrouter платная'].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  const groups = [
    { label: 'Свои ключи · напрямую', items: matches.filter(m => m.category === 'direct') },
    { label: 'На устройстве', items: matches.filter(m => m.isLocal) },
    { label: 'OpenRouter · бесплатно', items: matches.filter(m => !m.isLocal && m.isFree) },
    { label: 'Pollinations · расход Pollen', items: matches.filter(m => m.category === 'pollinations') },
    { label: 'OpenRouter · вход / выход за 1 млн токенов', items: matches.filter(m => !m.isFree && m.category !== 'pollinations' && m.category !== 'direct') },
  ];
  const sorted = groups.flatMap(group => group.items);
  const current = Math.min(index, sorted.length - 1);

  return (
    <div className="dropdown-menu">
      <label className="model-search">
        <Search size={16} />
        <input autoFocus type="text" role="combobox" aria-label="Найти модель" aria-expanded="true"
          aria-controls={id} aria-activedescendant={current >= 0 ? id + '-' + current : undefined}
          placeholder="Название или провайдер" value={query} onChange={event => {
            setQuery(event.target.value);
            setIndex(0);
            if (list.current) list.current.scrollTop = 0;
          }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || !sorted.length) return;
            if (event.key === 'Enter') {
              event.preventDefault();
              onSelect(sorted[current].id);
              return;
            }
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            event.preventDefault();
            const next = (current + (event.key === 'ArrowDown' ? 1 : -1) + sorted.length) % sorted.length;
            setIndex(next);
            document.getElementById(id + '-' + next)?.scrollIntoView({ block: 'nearest' });
          }}/>
      </label>
      <div className="model-list" id={id} ref={list} role="listbox" aria-label="Модели">
        {!sorted.length && <p>Модель не найдена</p>}
        {groups.map(group => group.items.length > 0 && (
          <section role="group" aria-label={group.label} key={group.label}>
            <div className="dropdown-section-label">{group.label}</div>
            {group.items.map(model => {
              const i = sorted.indexOf(model);
              return (
                <button key={model.id} type="button" id={id + '-' + i} role="option"
                  className={current === i ? 'dropdown-item focused' : 'dropdown-item'}
                  aria-selected={model.id === selected}
                  onMouseMove={() => setIndex(i)} onClick={() => onSelect(model.id)}>
                  <ProviderIcon provider={model.provider} size={19} />
                  <span className="model-info">
                    <span>{model.name}</span>
                    <small>{model.provider} · {model.contextWindow}</small>
                  </span>
                  {!model.isFree && model.category !== 'direct' && model.category !== 'pollinations' && <span className="mono">${model.inputPricePer1M} / ${model.outputPricePer1M}</span>}
                  {model.id === selected && <Check size={16} className="model-check"/>}
                </button>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
