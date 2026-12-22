import { ArrowUpRight, ChevronDown, Globe } from 'lucide-react';
import type { SearchSource } from '../types';

import { sourceURL } from './sourceURL';

export function Sources({ items }: { items?: SearchSource[] }) {
  const links = items?.flatMap((source, i) => {
    const url = sourceURL(source);
    return url ? [{ ...source, url: url.href, host: url.hostname.replace(/^www\./, ''), number: i + 1 }] : [];
  });
  if (!links?.length) return null;
  return (
    <details className="sources">
      <summary>
        <Globe size={15} />
        <strong>Источники · {links.length}</strong>
        <span>{links.map(s => s.host).join(' · ')}</span>
        <ChevronDown size={16} />
      </summary>
      <ol>
        {links.map(s => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              <span className="source-index">{s.number}</span>
              <div>
                <small>{s.host}{s.pageRead === false ? ' · фрагмент выдачи' : s.pageRead ? ' · со страницы' : ''}</small>
                <strong>{s.title}</strong>
                <p>{s.snippet}</p>
              </div>
              <ArrowUpRight size={17} />
            </a>
          </li>
        ))}
      </ol>
    </details>
  );
}

