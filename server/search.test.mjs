import test from 'node:test';
import assert from 'node:assert/strict';
import { performWebSearch } from './search.mjs';

const hit = url => '<a class="result__a" href="'+url+'">Карта &amp; атлас</a><a class="result__snippet">Карта <b>города</b></a>';

test('deduplicates, drops unsafe targets and decodes redirect links', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response([
    hit('//duckduckgo.com/l/?uddg=http%3A%2F%2Fexample.org%2Fmap%3Futm_source%3Ddemo&amp;rut=zzz'),
    hit('http://www.example.org/page'), hit('http://example.org/map#duplicate'),
    hit('http://127.0.0.1/'), hit('javascript:alert(1)'), hit('http://evil:pass@example.com/'),
    hit('http://example.net/map'),
  ].join('')));
  const items = await performWebSearch('Найди в сети карту города');
  assert.equal(request.mock.callCount(),1);
  assert.deepEqual(items.map(i => i.url),['http://example.org/map','http://example.net/map']);
  assert.equal(items[0].title,'Карта & атлас');
  assert.equal(items[0].snippet,'Карта города');
});
test('uses backup indexes after an empty search and drops unrelated results', async t => {
  t.mock.method(globalThis,'fetch',async url => {
    if (url.includes('duckduckgo')) return new Response('no-results');
    if (url.includes('bing.com')) return new Response('<item><title><![CDATA[Вулканы]]></title><description>Камчатка</description><link>http://example.com/1</link></item><item><title>Карты</title><link>http://example.net/2</link><description>Игры</description></item>');
    return Response.json({query:{search:[]}});
  });
  const result = await performWebSearch('Вулканы Камчатки');
  assert.equal(result.length,1);
  assert.equal(result[0].title,'Вулканы');
});
test('separates no hits from service outage', async t => {
  t.mock.method(globalThis,'fetch',async () => new Response('no-results'));
  assert.deepEqual(await performWebSearch('Несуществующий запрос'),[]);
  t.mock.restoreAll();
  t.mock.method(globalThis,'fetch',async () => new Response('',{status:429}));
  await assert.rejects(performWebSearch('Поиск'), /недоступны/);
});
test('cancellation stops the search before fallback requests',async t=>{
  const ctrl = new AbortController();
  const request = t.mock.method(globalThis,'fetch',async () => {
    ctrl.abort();
    return new Response('no-results');
  });
  await assert.rejects(performWebSearch('Поиск',4,ctrl.signal),{name:'AbortError'});
  assert.equal(request.mock.callCount(),1);
});

