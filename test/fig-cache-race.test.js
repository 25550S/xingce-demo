const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function extractFn(name) {
  const key = 'function ' + name + '(';
  const i = html.indexOf(key);
  if (i < 0) throw new Error('missing ' + name);
  let depth = 0, started = false;
  for (let j = i; j < html.length; j++) {
    if (html[j] === '{') { depth++; started = true; }
    else if (html[j] === '}') { depth--; if (started && depth === 0) return html.slice(i, j + 1); }
  }
  throw new Error('unterminated ' + name);
}

function load(env) {
  const src = 'var FIG_VER=7,FIG_MEM={},FIG_PEND={},FIG_IDX={v:7,p:{}};var figFetchImpl;' +
    extractFn('figRace') + extractFn('figWithin') + extractFn('figLoad') + extractFn('figPrefetch') +
    'function figUrls(p){return env.urls(p)}function figDbGet(p){return env.dbGet(p)}function figDbPut(p,d){return env.dbPut(p,d)}function figInfo(it){return it.p?{p:it.p}:null}' +
    'function figFetch(p){return figRace(figUrls(p),env.gap,env.ms)}' +
    'return {race:figRace,load:figLoad,prefetch:figPrefetch,within:figWithin,setFetch:function(f){figFetchImpl=f},mem:FIG_MEM};';
  return new Function('env', src)(env);
}

function fakeFetch(plan, log) {
  return function (url, opt) {
    log.push({url: url, at: Date.now()});
    const p = plan[url] || {fail: true, ms: 1};
    return new Promise(function (res, rej) {
      const t = setTimeout(function () {
        if (p.fail) rej(new Error('net'));
        else res({ok: p.status ? false : true, status: p.status || 200, json: function () { return Promise.resolve(p.body); }});
      }, p.ms);
      if (opt && opt.signal) opt.signal.addEventListener('abort', function () { clearTimeout(t); log.push({abort: url}); rej(new Error('abort')); });
    });
  };
}

const PACK = {q: {'1': 'data:image/webp;base64,AAAA'}};

test('race: first valid answer wins and the slower requests are aborted', async function () {
  const log = [];
  const api = load({gap: 20, ms: 1000});
  api.setFetch(fakeFetch({a: {ms: 300, body: PACK}, b: {ms: 30, body: {q: {'1': 'B'}}}, c: {ms: 500, body: PACK}}, log));
  const d = await api.race(['a', 'b', 'c'], 20, 1000);
  assert.equal(d.q['1'], 'B');
  const aborted = log.filter(function (x) { return x.abort; }).map(function (x) { return x.abort; });
  assert.ok(aborted.indexOf('a') >= 0, JSON.stringify(log));
});

test('race: staggered start, a failure starts the next mirror at once, invalid JSON is skipped', async function () {
  const log = [];
  const api = load({});
  api.setFetch(fakeFetch({a: {fail: true, ms: 5}, b: {ms: 5, body: {nope: 1}}, c: {ms: 5, status: 404}, d: {ms: 5, body: PACK}}, log));
  const t0 = Date.now();
  const d = await api.race(['a', 'b', 'c', 'd'], 5000, 1000);
  assert.deepEqual(d, PACK);
  assert.ok(Date.now() - t0 < 1000, 'did not wait for the stagger gap after failures');
  assert.deepEqual(log.filter(function (x) { return x.url; }).map(function (x) { return x.url; }), ['a', 'b', 'c', 'd']);
});

test('race: second mirror starts after the gap when the first hangs', async function () {
  const log = [];
  const api = load({});
  api.setFetch(fakeFetch({a: {ms: 5000, body: PACK}, b: {ms: 10, body: PACK}}, log));
  const t0 = Date.now();
  await api.race(['a', 'b'], 100, 10000);
  const el = Date.now() - t0;
  assert.ok(el >= 90 && el < 1000, String(el));
});

test('race: rejects when every mirror fails', async function () {
  const api = load({});
  api.setFetch(fakeFetch({}, []));
  await assert.rejects(api.race(['a', 'b'], 10, 100));
  await assert.rejects(api.race([], 10, 100));
});

test('load: cache hit skips network; miss fetches once, stores, and dedupes in-flight', async function () {
  const log = [], puts = [];
  const cache = {hit: PACK};
  const env = {gap: 10, ms: 1000, urls: function (p) { return [p + '-u1', p + '-u2']; },
    dbGet: function (p) { return Promise.resolve(cache[p] || null); }, dbPut: function (p, d) { puts.push(p); cache[p] = d; return Promise.resolve(); }};
  const api = load(env);
  api.setFetch(fakeFetch({'miss-u1': {ms: 20, body: PACK}}, log));
  assert.deepEqual(await api.load('hit'), PACK);
  assert.equal(log.length, 0);
  const [a, b] = await Promise.all([api.load('miss'), api.load('miss')]);
  assert.equal(a, b);
  assert.equal(log.filter(function (x) { return x.url === 'miss-u1'; }).length, 1);
  assert.deepEqual(puts, ['miss']);
});

test('prefetch: each needed pack once, in question order, failures ignored', async function () {
  const seen = [];
  const env = {gap: 10, ms: 1000, urls: function (p) { seen.push(p); return [p]; },
    dbGet: function () { return Promise.resolve(null); }, dbPut: function () { return Promise.resolve(); }};
  const api = load(env);
  api.setFetch(fakeFetch({'套题1': {ms: 5, body: PACK}, '26国考': {ms: 5, body: PACK}}, []));
  const list = await api.prefetch([{p: '套题1'}, {p: '坏包'}, {}, {p: '套题1'}, {p: '26国考'}]);
  assert.deepEqual(list, ['套题1', '坏包', '26国考']);
  assert.deepEqual(seen, ['套题1', '坏包', '26国考']);
  assert.ok(api.mem['套题1'] && api.mem['26国考'] && !api.mem['坏包']);
});

test('IndexedDB read gives up after a timeout instead of hanging', async function () {
  const api = load({});
  const v = await api.within(new Promise(function () {}), 30, 'fallback');
  assert.equal(v, 'fallback');
});

test('figure packs are WebP and duplicate 国考 packs stay identical', function () {
  const dir = path.join(root, 'tiku', 'img');
  const pairs = [['22国考', '国考2022行政执法'], ['23国考', '国考2023行政执法'], ['24国考', '国考2024行政执法'], ['25国考', '国考2025行政执法'], ['26国考', '国考2026行政执法']];
  if (!fs.existsSync(path.join(dir, '套题1.json'))) return;
  pairs.forEach(function (p) {
    assert.equal(fs.readFileSync(path.join(dir, p[0] + '.json'), 'utf8'), fs.readFileSync(path.join(dir, p[1] + '.json'), 'utf8'), p.join(' vs '));
  });
  const d = JSON.parse(fs.readFileSync(path.join(dir, '套题1.json'), 'utf8'));
  const all = Object.values(d.q).concat(Object.values(d.m));
  assert.ok(all.length > 10);
  assert.ok(all.every(function (u) { return /^data:image\/(webp|jpeg);base64,/.test(u); }));
  assert.ok(all.filter(function (u) { return u.indexOf('webp') > 0; }).length >= all.length - 2);
});
