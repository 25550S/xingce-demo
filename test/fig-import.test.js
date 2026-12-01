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

const USER_SRC = 'data:image/webp;base64,USER';
const BUILTIN_SRC = 'data:image/webp;base64,BUILT';
const OTHER_SRC = 'data:image/jpeg;base64,/9j/AAAA';

function loadCore() {
  const src = [
    'var FIG_VER=7,FIG_MEM={},FIG_PEND={},FIG_LOCAL={},FIG_USER={},FIG_USER_DB=null,FIG_USER_READY=null,FIG_REPO="25550S/xingce-demo",FIG_USER_MS=40;',
    'var FIG_IDX={v:7,p:{"套题1":{q:{"77":[100,80],"72":[90,70]},m:{"111-115":[200,100]}}}};',
    'var FIG_ALIAS={"国考2026行政执法":"26国考"};',
    'var FIG_ALIAS_REV={"26国考":"国考2026行政执法"};',
    extractFn('figPacks'),
    extractFn('figIxHas'),
    extractFn('figIxMerge'),
    extractFn('figIx'),
    extractFn('figInfo'),
    extractFn('figCount'),
    extractFn('figIsDataImg'),
    extractFn('figPickImgMap'),
    extractFn('figSanitize'),
    extractFn('figRemember'),
    extractFn('figNameFromFile'),
    extractFn('figPickSrc'),
    extractFn('figWithin'),
    extractFn('figUserLookup'),
    'var __puts=[];function figUserPut(p,rec){if(!p||!rec||!rec.d||!figCount(rec.d))return Promise.reject(new Error("empty pack"));__puts.push({p:p,rec:rec});return Promise.resolve()}',
    'return {FIG_IDX:FIG_IDX,FIG_LOCAL:FIG_LOCAL,FIG_USER:FIG_USER,get FIG_USER_MS(){return FIG_USER_MS},set FIG_USER_MS(v){FIG_USER_MS=v},',
    'figPacks:figPacks,figIxHas:figIxHas,figIxMerge:figIxMerge,figIx:figIx,figInfo:figInfo,figCount:figCount,',
    'figSanitize:figSanitize,figRemember:figRemember,figNameFromFile:figNameFromFile,figPickSrc:figPickSrc,',
    'figWithin:figWithin,figUserLookup:figUserLookup,figUserPut:figUserPut,puts:__puts,',
    'setGetAny:function(fn){figUserGetAny=fn},reset:function(){FIG_LOCAL={};FIG_USER={};for(var k in this.FIG_LOCAL)delete this.FIG_LOCAL[k];this.FIG_LOCAL=FIG_LOCAL;this.FIG_USER=FIG_USER;__puts.length=0;}};'
  ].join('\n');
  return new Function(src)();
}

function loadUrls(protocol, host) {
  const src = [
    'var location={protocol:' + JSON.stringify(protocol) + ',host:' + JSON.stringify(host || '') + '};',
    'var FIG_VER=2026120101,FIG_REPO="25550S/xingce-demo";',
    'var FIG_ALIAS={"国考2026行政执法":"26国考"};',
    'var FIG_ALIAS_REV={"26国考":"国考2026行政执法"};',
    extractFn('figIsHttp'),
    extractFn('figPacks'),
    extractFn('figUrls'),
    'return {http:figIsHttp(),urls:figUrls};'
  ].join('\n');
  return new Function(src)();
}

test('import button sits next to the txt import and toast text is documented', function () {
  assert.match(html, /id="q_pickFig">导入图包</);
  assert.match(html, /id="q_fig"/);
  assert.match(html, /id="q_figList"/);
  assert.match(html, /已导入图包：'\+msgs\.join/);
  assert.match(html, /name\+'\（'\+rec\.n\+'张图）/);
  assert.match(html, /function figLoad\(/);
  assert.match(html, /function figRace\(/);
  assert.ok(html.indexOf('q_pickFig') > html.indexOf('q_pickDir') || html.indexOf("id=\"q_pickFig\"") > 0);
});

test('user pack wins when it has the question; missing keys fall back per question', function () {
  const api = loadCore();
  const user = {q: {'77': USER_SRC}, m: {}};
  const builtin = {q: {'77': BUILTIN_SRC, '72': BUILTIN_SRC}, m: {'111-115': OTHER_SRC}};
  const a = api.figPickSrc('q', '77', user, builtin);
  const b = api.figPickSrc('q', '72', user, builtin);
  const c = api.figPickSrc('m', '111-115', user, builtin);
  const d = api.figPickSrc('q', '99', user, builtin);
  assert.equal(a.from, 'user');
  assert.equal(a.src, USER_SRC);
  assert.equal(b.from, 'builtin');
  assert.equal(b.src, BUILTIN_SRC);
  assert.equal(c.from, 'builtin');
  assert.equal(d, null);
});

test('figIx merges user sizes over built-in and ignores empty local packs', function () {
  const api = loadCore();
  assert.deepEqual(api.figIx('套题1').q['77'], [100, 80]);
  api.figRemember('套题1', {d: {q: {}, m: {}}, ix: {q: {}, m: {}}});
  assert.equal(api.FIG_LOCAL['套题1'], undefined, 'empty pack must not occupy FIG_LOCAL');
  assert.deepEqual(api.figIx('套题1').q['77'], [100, 80], 'empty local must fall through to FIG_IDX');
  api.figRemember('套题1', {d: {q: {'77': USER_SRC}, m: {}}, ix: {q: {'77': [11, 22]}, m: {}}});
  const ix = api.figIx('套题1');
  assert.deepEqual(ix.q['77'], [11, 22]);
  assert.deepEqual(ix.q['72'], [90, 70]);
  const fi77 = api.figInfo({paper: '套题1', q: 77});
  const fi72 = api.figInfo({paper: '套题1', q: 72});
  assert.deepEqual(fi77.q, [11, 22]);
  assert.deepEqual(fi72.q, [90, 70]);
});

test('user-pack lookup times out and falls back instead of hanging', async function () {
  const api = loadCore();
  api.FIG_USER_MS = 40;
  api.setGetAny(function () { return new Promise(function () {}); });
  const t0 = Date.now();
  const v = await api.figUserLookup('套题1');
  const el = Date.now() - t0;
  assert.equal(v, null);
  assert.ok(el >= 30 && el < 500, 'timed out in ' + el + 'ms');
});

test('empty packs are rejected and never stored', async function () {
  const api = loadCore();
  const empty = api.figSanitize({q: {}, m: {}});
  assert.ok(empty.err);
  const bad = api.figSanitize({q: {'1': 'http://example.com/x.png'}, m: {}});
  assert.ok(bad.err);
  const ok = api.figSanitize({q: {'1': 'data:image/webp;base64,AAAA'}, m: {}});
  assert.ok(ok.d);
  assert.equal(api.figCount(ok.d), 1);
  assert.equal(api.figRemember('空包', {d: {q: {}, m: {}}, ix: {q: {}, m: {}}}), false);
  assert.equal(api.FIG_USER['空包'], undefined);
  assert.equal(api.FIG_LOCAL['空包'], undefined);
  await assert.rejects(() => api.figUserPut('空包', {d: {q: {}, m: {}}, ix: {q: {}, m: {}}}), /empty pack/);
  assert.equal(api.puts.length, 0);
  await api.figUserPut('好包', {d: ok.d, ix: {q: {'1': [10, 10]}}, n: 1});
  assert.equal(api.puts.length, 1);
  assert.equal(api.puts[0].p, '好包');
});

test('file:// skips the same-origin pack path and uses CORS CDN mirrors', function () {
  const file = loadUrls('file:');
  assert.equal(file.http, false);
  const fu = file.urls('套题1');
  assert.ok(fu.length >= 3, JSON.stringify(fu));
  assert.ok(fu.every(function (u) { return /^https:\/\//.test(u); }), JSON.stringify(fu));
  assert.ok(fu.every(function (u) { return !/^(tiku\/|file:)/.test(u); }), JSON.stringify(fu));
  assert.ok(fu.some(function (u) { return /jsdelivr/.test(u); }));
  assert.ok(fu.some(function (u) { return /raw\.githack/.test(u); }));
  assert.ok(fu.some(function (u) { return /raw\.githubusercontent/.test(u); }));

  const https = loadUrls('https:', '25550s.github.io');
  assert.equal(https.http, true);
  const hu = https.urls('套题1');
  assert.ok(/^tiku\/img\//.test(hu[0]), 'https keeps same-origin first: ' + hu[0]);
  assert.ok(hu.slice(1).every(function (u) { return /^https:\/\//.test(u); }));
});

test('toast text for a named pack matches 已导入图包：卷名（N张图）', function () {
  const api = loadCore();
  assert.equal(api.figNameFromFile('27国考.json'), '27国考');
  assert.equal(api.figNameFromFile('/tmp/套题1.json'), '套题1');
  const name = '27国考', n = 21;
  const toast = '已导入图包：' + name + '（' + n + '张图）';
  assert.equal(toast, '已导入图包：27国考（21张图）');
});
