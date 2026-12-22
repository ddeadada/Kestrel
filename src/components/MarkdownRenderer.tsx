import type { SearchSource } from '../types';
import { sourceURL } from './sourceURL';
import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  sources?: SearchSource[];
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const [wrap, setWrap] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="code-block-wrap">
      <div className="code-block-header">
        <span>{lang || 'text'}</span>
        <button type="button" className="code-copy-btn wrap-code" aria-pressed={wrap}
          onClick={() => setWrap(v => !v)}>Перенос</button>
        <button type="button" className="code-copy-btn" onClick={handleCopy}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? 'Скопировано' : 'Копировать'}</span>
        </button>
      </div>
      <pre className={wrap ? "code-block-pre wrapped" : "code-block-pre"}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function inline(text: string, sources?: SearchSource[]): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)]+\)|\[\d{1,2}(?:,\s*\d{1,2})*\])/g);
  return tokens.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={i} className="inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (sources?.length && /^\[\d{1,2}(?:,\s*\d{1,2})+\]$/.test(part)) {
      return <React.Fragment key={i}>{inline(part.replace(/,\s*/g, ']['), sources)}</React.Fragment>;
    }
    const marker = part.match(/^\[(\d{1,2})\]$/) ?? linkMatch?.[1].match(/^(\d{1,2})$/);
    if (marker && sources?.length) {
      const source = sources[Number(marker[1])-1];
      const url = sourceURL(source);
      if (!url) return part;
      return <a key={i} href={url.href} className="citation" target="_blank" rel="noopener noreferrer"
        title={source.title} aria-label={'Источник ' + marker[1] + '. ' + source.title}>{marker[1]}</a>;
    }
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            color: 'var(--accent)',
            textDecoration: 'underline',
            textUnderlineOffset: 2,
          }}
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function renderTextSegment(segment: string, keyPrefix: string, sources?: SearchSource[]) {
  const renderInline = (text: string) => inline(text, sources);
  const lines = segment.replaceAll('\r\n', '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listType: 'ol' | 'ul' | null = null;

  const flushList = (idx: number) => {
    if (listItems.length === 0) return;
    if (listType === 'ol') {
      elements.push(
        <ol key={`${keyPrefix}-ol-${idx}`}>
          {listItems.map((item, k) => (
            <li key={k}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <ul key={`${keyPrefix}-ul-${idx}`}>
          {listItems.map((item, k) => (
            <li key={k}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(x => x.trim().replaceAll('\\|', '|'));
  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx];
    const line = rawLine.trimEnd();
    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    const ulMatch = line.match(/^[-*]\s+(.*)$/);

    if (line.includes('|') && lines[idx + 1]?.includes('|')) {
      const header = cells(line);
      const divider = cells(lines[idx + 1]);
      if (header.length === divider.length && divider.every(cell => /^:?-{3,}:?$/.test(cell))) {
        flushList(idx);
        const align = divider.map(col => col.endsWith(':') ? col.startsWith(':') ? 'center' : 'right' : 'left');
        idx += 2;
        const rows = [];
        while (idx < lines.length && lines[idx].includes('|') && !lines[idx].trimStart().startsWith('#')) {
          rows.push(cells(lines[idx++]));
        }
        idx--;
        elements.push(
          <div className="answer-table" key={keyPrefix + '-table-' + idx}>
            <table className="data-table">
              <thead><tr>{header.map((name, i) => <th key={i} style={{ textAlign: align[i] }}>{renderInline(name)}</th>)}</tr></thead>
              <tbody>{rows.map((row, r) => (
                <tr key={r}>{header.map((_, i) => <td key={i} style={{ textAlign: align[i] }}>{renderInline(row[i] || '')}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    if (olMatch) {
      if (listType !== 'ol') flushList(idx);
      listType = 'ol';
      listItems.push(olMatch[1]);
      continue;
    }

    if (ulMatch) {
      if (listType !== 'ul') flushList(idx);
      listType = 'ul';
      listItems.push(ulMatch[1]);
      continue;
    }

    flushList(idx);

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const Heading = heading[1].length <= 2 ? 'h2' : 'h3';
      elements.push(<Heading key={keyPrefix + '-title-' + idx}>{renderInline(heading[2])}</Heading>);
    } else if (/^>\s/.test(line)) {
      elements.push(<blockquote key={keyPrefix + '-quote-' + idx}>{renderInline(line.slice(2))}</blockquote>);
    } else if (/^(-{3,}|\*{3,})$/.test(line)) {
      elements.push(<hr key={keyPrefix + '-hr-' + idx}/>);
    } else if (line.trim() !== '') {
      elements.push(<p key={`${keyPrefix}-p-${idx}`}>{renderInline(line)}</p>);
    }
  }

  flushList(lines.length);
  return elements;
}

export const MarkdownRenderer = React.memo(function MarkdownRenderer({ content, sources }: MarkdownRendererProps) {
  const blocks = content.split(/(```[\s\S]*?(?:```|$))/g);

  return (
    <div className="msg-body">
      {blocks.map((block, idx) => {
        if (block.startsWith('```')) {
          const inner = block.slice(3, block.endsWith('```') ? -3 : undefined);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={idx} lang={lang} code={code.trimEnd()} />;
        }
        return <React.Fragment key={idx}>{renderTextSegment(block, `seg-${idx}`, sources)}</React.Fragment>;
      })}
    </div>
  );
});

