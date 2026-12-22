import type { SearchSource } from '../types';

export function sourceURL(source?: SearchSource) {
  try {
    if (!source) return;
    const url = new URL(source.url);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url;
  } catch { return; }
}


