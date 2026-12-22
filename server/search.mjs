import https from 'node:https';
import dns from 'node:dns';
import { isIP } from 'node:net';

const UA = 'Kestrel/1.0 (desktop web search)';
const entities = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', ndash:'–', mdash:'—', hellip:'…', laquo:'«', raquo:'»' };
function decode(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, key) => {
    if (!key.startsWith('#')) return entities[key] ?? original;
    const code = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}
function plain(text = '') {
  return decode(text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g,' ').replace(/\s+([.,!?])/g,'$1').trim();
}

function publicLink(value) {
  try {
    let url = new URL(decode(value), 'https://duckduckgo.com/');
    if (url.hostname.endsWith('duckduckgo.com') && url.pathname === '/l/') {
      url = new URL(url.searchParams.get('uddg'));
    }
    const host = url.hostname.replace(/\.$/, '');
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
        !host.includes('.') || isIP(host) || /(^|\.)(localhost|local|internal|duckduckgo\.com)$/i.test(host)) return;
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|gclid$|fbclid$)/i.test(key)) url.searchParams.delete(key);
    }
    url.hash = '';
    if (url.href.length < 2048) return url.href;
  } catch { /* malformed result */ }
}

export function parseDuck(html) {
  const items = [];
  for (const row of html.split(/<a\s+(?=[^>]*class=["']result__a["'])/i).slice(1, 13)) {
    const link = row.match(/^[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    const snippet = row.match(/class=["']result__snippet["'][^>]*>([\s\S]*?)<\/(?:a|div|span)>/i);
    if (link) items.push({ url:link[1], title:plain(link[2]), snippet:plain(snippet?.[1]) });
  }
  return items;
}
export function parseBing(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 10).map(([,row]) => ({
    title:plain(row.match(/<title>([\s\S]*?)<\/title>/i)?.[1]),
    url:row.match(/<link>([\s\S]*?)<\/link>/i)?.[1]?.trim(),
    snippet:plain(row.match(/<description>([\s\S]*?)<\/description>/i)?.[1]),
  }));
}

const ignored = new Set(('как что где кто когда почему зачем какой какая какие сколько каких какой такую такое расскажи напиши дай можно мне сайте узнать это для или при про без под над еще уже скажи подскажи найди поищи ответь интернете сети пожалуйста источники ссылками ссылки ответ the and for with from what when where how who why please search web find').split(' '));
const normal = text => text.toLowerCase().replaceAll('ё','е').replaceAll('\u0301','');
function terms(text) {
  return [...new Set(normal(text).match(/[\p{L}\d]+/gu))].filter(w => w.length > 1 && !ignored.has(w))
    .map(w => /^[а-я]{5,}$/.test(w) ? w.replace(/(ого|ему|ам|ях|ов|ей|ая|ия|ые|ый|ое|ах|[аяыиеоу])$/, '') : w);
}
function weight(words, text) {
  const body = normal(text);
  return words.reduce((n,w) => n + (body.includes(w) ? 1 : 0), 0);
}

// Pin each connection to a public IPv4 address. Recheck redirects separately.
function publicLookup(host, options, callback) {
  dns.lookup(host, { family:4, all:true }, (err, records) => {
    if (err) return callback(err);
    const address = records.find(({address}) => {
      const [a,b] = address.split('.').map(Number);
      return a > 0 && a < 224 && ![10,127].includes(a) &&
        !(a === 169 && b === 254) && !(a === 172 && b >= 16 && b <= 31) &&
        !(a === 192 && (b === 168 || b === 0)) && !(a === 100 && b >= 64 && b < 128) &&
        !(a === 198 && (b === 18 || b === 19));
    });
    if (!address) return callback(new Error('Private destination'));
    callback(null, options.all ? [address] : address.address, 4);
  });
}

function pageBody(url, signal, hops = 0) {
  return new Promise((resolve,reject) => {
    if (!url?.startsWith('https://') || hops > 2) return resolve('');
    https.get(url, {
      signal, agent:false, lookup:publicLookup, family:4,
      headers:{ 'User-Agent':UA, Accept:'text/html,text/plain' },
    }, res => {
      res.on('error', err => { if (!signal.aborted) reject(err); });
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.destroy();
        try { resolve(pageBody(publicLink(new URL(res.headers.location,url).href), signal, hops+1)); }
        catch { resolve(''); }
        return;
      }
      const type = res.headers['content-type'] || '';
      if (res.statusCode !== 200 || !/^text\/(html|plain)/i.test(type)) {
        res.destroy();
        return resolve('');
      }
      const chunks = [];
      let size = 0;
      const finish = () => {
        const bytes = Buffer.concat(chunks);
        resolve(new TextDecoder(/windows-1251/i.test(type) ? 'windows-1251' : 'utf-8').decode(bytes));
      };
      signal.addEventListener('abort', finish, { once:true });
      res.on('data', chunk => {
        chunks.push(chunk);
        size += chunk.length;
        if (size >= 145000) { finish(); res.destroy(); }
      });
      res.on('end', finish);
    }).on('error', reject);
  });
}

export async function readPublicPage(value, signal) {
  const url = value.toLowerCase().startsWith('https://') && publicLink(value);
  if (!url) throw Error('Укажите публичный HTTPS-адрес.');
  const raw = await pageBody(url, AbortSignal.any([signal, AbortSignal.timeout(10000)]));
  signal.throwIfAborted();
  if (!raw) throw Error('Не удалось получить текст страницы.');
  return plain(raw.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')).slice(0,10000);
}

async function excerpt(url, words, signal) {
  try {
    const html = await pageBody(url, AbortSignal.any([signal, AbortSignal.timeout(3700)]));
    const text = plain(html.replace(/<(script|style|noscript|nav|svg|footer|header|aside)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/gi,' '));
    if (text.length < 100 || /just a moment|verify you are human|access denied|enable javascript|captcha|проверка браузера/i.test(text.slice(0,450))) return '';
    let best = '', score = -1;
    for (let i=0; i<text.length; i+=500) {
      const part = text.slice(i,i+1400);
      const n = weight(words,part);
      if (n>score) { best=part; score=n; }
      if (n===words.length) break;
    }
    return words.length && !score ? '' : best;
  } catch { return ''; }
}

async function get(url, signal, ru, timeout = 4400) {
  const r = await fetch(url, {
    headers:{ 'User-Agent':UA, 'Accept-Language':ru ? 'ru-RU,ru;q=0.9,en;q=0.7' : 'en-US,en;q=0.9' },
    signal:AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
  });
  if (!r.ok) { await r.body?.cancel(); throw new Error('Search service unavailable'); }
  return r.text();
}

export async function performWebSearch(query, maxResults = 4, signal = new AbortController().signal, progress = () => {}) {
  const q = String(query || '').trim().replace(/^(?:(?:пожалуйста|найди|поищи|скажи|подскажи|ответь|в интернете|в сети)[,:\s]+)+/i,'')
    .replace(/[?!«»]/g,' ').replace(/\s+/g, ' ').trim().slice(0,220);
  if (!q) return [];
  signal.throwIfAborted();
  const ru = /[а-яё]/i.test(q);
  const words = terms(q);
  const coded = encodeURIComponent(q);
  const candidates = new Map();
  function add(rows) {
    for (const [rank,item] of rows.entries()) {
      if (!item.url || !item.title || !item.snippet) continue;
      const url = publicLink(item.url);
      if (!url || candidates.has(url)) continue;
      const matched = weight(words,item.title+' '+item.snippet);
      if (matched < Math.min(2, Math.ceil(words.length/3))) continue;
      const score = matched*3 + weight(words,item.title) + 3/(rank+1);
      candidates.set(url, {url, title:item.title.slice(0,180), snippet:item.snippet.slice(0,620), score});
    }
  }
  let reached = false;
  try {
    const html = await get('https://html.duckduckgo.com/html/?q='+coded,signal,ru);
    const rows = parseDuck(html);
    reached = !!rows.length || /no-results|No results found/i.test(html);
    add(rows);
  } catch { /* use secondary indexes */ }
  signal.throwIfAborted();
  if (candidates.size < 2) {
    await Promise.allSettled([
      get('https://www.bing.com/search?format=rss&'+(ru?'setLang=ru&cc=RU':'setLang=en&cc=US')+'&q='+coded,signal,ru,3200).then(xml => {
        const rows = parseBing(xml);
        if (rows.length) reached = true;
        add(rows);
      }),
      get('https://'+(ru?'ru':'en')+'.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch='+coded,signal,ru,3200)
        .then(raw => {
          const hits = JSON.parse(raw).query?.search;
          if (!hits) return;
          reached = true;
          add(hits.map(item => ({title:item.title, url:'https://'+(ru?'ru':'en')+'.wikipedia.org/wiki/'+encodeURIComponent(item.title.replaceAll(' ','_')),snippet:plain(item.snippet)})));
        }),
    ]);
  }
  signal.throwIfAborted();
  if (!reached && !candidates.size) throw new Error('Сервисы поиска временно недоступны. Повторите позже или отключите поиск.');
  const hosts = new Set();
  const results = [...candidates.values()].sort((a,b) => b.score-a.score).filter(item => {
    const host = new URL(item.url).hostname.replace(/^www\./,'');
    if (hosts.has(host)) return false;
    hosts.add(host);
    return true;
  }).slice(0,maxResults);
  if (results.length) progress('reading');
  const pages = await Promise.all(results.map(async item => ({
    ...item, pageText:await excerpt(item.url,words,signal),
  })));
  signal.throwIfAborted();
  return pages;
}


