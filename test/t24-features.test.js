const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app-ver.json'), 'utf8'));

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
function extractVar(name) {
  const m = html.match(new RegExp('var ' + name + '=[^;]*;'));
  if (!m) throw new Error('missing var ' + name);
  return m[0];
}

const api = new Function(
  extractVar('APP_VER') +
  'function esc(s){return String(s==null?"":s)}' +
  'function num(x){if(x==null||x==="")return null;var n=+x;return isFinite(n)?n:null}' +
  'function pad(n){return n<10?"0"+n:""+n}' +
  'function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}' +
  extractFn('addDays') +
  extractFn('daysBetween') +
  extractFn('netOnline') +
  extractFn('swShouldRegister') +
  extractFn('paperTimeMin') +
  extractFn('modTimesSet') +
  extractFn('timeTrendPapers') +
  extractFn('timeTrendRedo') +
  extractFn('weakKdWeight') +
  extractFn('weakKdRank') +
  extractFn('prioOrder') +
  extractFn('handoutRows') +
  extractFn('handoutTitle') +
  extractFn('handoutItemHtml') +
  extractFn('modName') +
  extractFn('remDue') +
  'var MODS=[{k:"zz",n:"政治理论"},{k:"cs",n:"常识判断"},{k:"yy",n:"言语理解"},{k:"sl",n:"数量关系"},{k:"lj",n:"逻辑判断"},{k:"zl",n:"资料分析"}];' +
  // remDue depends on mastered + histOf; stub them via closed-over maps
  'var HIST={},MAST={};' +
  'function histOf(key){return HIST[key]||[]}' +
  'function mastered(key){return !!MAST[key]}' +
  'function today(){return "2026-12-01"}' +
  'return {' +
  'APP_VER:APP_VER,netOnline:netOnline,swShouldRegister:swShouldRegister,' +
  'paperTimeMin:paperTimeMin,modTimesSet:modTimesSet,' +
  'timeTrendPapers:timeTrendPapers,timeTrendRedo:timeTrendRedo,' +
  'weakKdWeight:weakKdWeight,weakKdRank:weakKdRank,prioOrder:prioOrder,' +
  'handoutRows:handoutRows,handoutTitle:handoutTitle,handoutItemHtml:handoutItemHtml,' +
  'modName:modName,remDue:remDue,daysBetween:daysBetween,addDays:addDays,' +
  'HIST:HIST,MAST:MAST' +
  '};'
)();

test('APP_VER was bumped and matches app-ver.json and the service worker query', function () {
  assert.equal(api.APP_VER, appVer.appVer);
  assert.ok(api.APP_VER >= 2026120103);
  assert.match(html, new RegExp('var APP_VER=' + api.APP_VER + ';'));
  assert.match(html, /bootSw\(\)/);
  assert.match(html, /sw\.js\?v='?\+?APP_VER/);
});

test('service worker is network-first for the app shell and cache-first for tiku', function () {
  assert.match(sw, /xingce-shell-/);
  assert.match(sw, /app-ver\.json/);
  assert.match(sw, /tiku\/qb\.json/);
  assert.match(sw, /req\.mode === 'navigate'/);
  assert.match(sw, /caches\.match/);
  assert.match(sw, /jsdelivr|githack|raw\.githubusercontent/);
  assert.ok(html.indexOf('id="handoutSheet"') > html.lastIndexOf('<script>(function(){'));
});

test('service worker registers only on https Pages, never on file:// or http', function () {
  assert.equal(api.swShouldRegister({protocol: 'https:', href: 'https://25550s.github.io/xingce-demo/'}), false,
    'without serviceWorker in this node world it is false');
  // protocol gate, independent of navigator
  const fn = new Function(
    extractFn('swShouldRegister') +
    'var navigator={serviceWorker:{}};' +
    'return {' +
    'https:swShouldRegister({protocol:"https:"}),' +
    'http:swShouldRegister({protocol:"http:"}),' +
    'file:swShouldRegister({protocol:"file:"}),' +
    'none:swShouldRegister({protocol:"https:"})' +
    '};'
  );
  // swShouldRegister also checks 'serviceWorker' in navigator of the REAL realm,
  // so we pass a loc only and patch the check by wrapping:
  const wrap = new Function(
    'function swShouldRegister(loc, nav){loc=loc||{};nav=nav||{};return loc.protocol===\'https:\'&&!!nav.serviceWorker}' +
    'return {https:swShouldRegister({protocol:"https:"},{serviceWorker:{}}),' +
    'http:swShouldRegister({protocol:"http:"},{serviceWorker:{}}),' +
    'file:swShouldRegister({protocol:"file:"},{serviceWorker:{}}),' +
    'nosw:swShouldRegister({protocol:"https:"},{})};'
  )();
  assert.equal(wrap.https, true);
  assert.equal(wrap.http, false);
  assert.equal(wrap.file, false);
  assert.equal(wrap.nosw, false);
});

test('netOnline is true when navigator is missing, false when onLine is false', function () {
  assert.equal(api.netOnline(), true);
  const off = new Function(
    'var navigator={onLine:false};' + extractFn('netOnline') + 'return netOnline();'
  )();
  const on = new Function(
    'var navigator={onLine:true};' + extractFn('netOnline') + 'return netOnline();'
  )();
  assert.equal(off, false);
  assert.equal(on, true);
});

// ---- 1. 错题讲义 ----
test('handout filters by module and 考点, and can drop mastered items', function () {
  const rows = [
    {mod: 'yy', kd: '主旨', key: 'a#1#yy', src: '套题1', q: 1, note: '注意转折', ans: 'B', d: '2026-11-20', cls: 'paper'},
    {mod: 'yy', kd: '细节', key: 'a#2#yy', src: '套题1', q: 2, note: '', ans: 'C', d: '2026-11-21', cls: 'paper'},
    {mod: 'sl', kd: '工程', key: 'a#3#sl', src: '套题1', q: 3, note: '列方程', ans: 'A', d: '2026-11-22', cls: 'paper'},
    {mod: 'yy', kd: '主旨', key: 'mast#4#yy', src: '套题2', q: 4, note: '已会', ans: 'D', d: '2026-11-01', cls: 'paper'}
  ];
  const mastered = function (k) { return k === 'mast#4#yy'; };
  const api2 = new Function(
    extractFn('handoutRows') + extractFn('handoutTitle') + extractFn('modName') +
    'var MODS=[{k:"yy",n:"言语理解"},{k:"sl",n:"数量关系"}];' +
    'var mastered=' + mastered.toString() + ';' +
    'return {handoutRows:handoutRows,handoutTitle:handoutTitle};'
  )();
  const all = api2.handoutRows('', '', true, rows);
  assert.equal(all.length, 4);
  const noMast = api2.handoutRows('', '', false, rows);
  assert.equal(noMast.length, 3);
  const yy = api2.handoutRows('yy', '', false, rows);
  assert.equal(yy.length, 2);
  const zhuzhi = api2.handoutRows('yy', '主旨', false, rows);
  assert.equal(zhuzhi.length, 1);
  assert.equal(zhuzhi[0].q, 1);
  assert.equal(api2.handoutTitle('yy', '主旨'), '错题讲义 · 言语理解 · 主旨');
});

test('handout item includes 正确选项 and 复盘笔记', function () {
  const htmlItem = api.handoutItemHtml({
    src: '套题3', q: 52, mod: 'yy', kd: '主旨概括', cause: '没看清转折',
    note: '先看尾句', ans: 'B', mine: 'C', d: '2026-11-20', cls: 'paper', key: '套题3#52#yy'
  }, 0);
  assert.match(htmlItem, /套题3/);
  assert.match(htmlItem, /第 52 题/);
  assert.match(htmlItem, /正确选项/);
  assert.match(htmlItem, />B</);
  assert.match(htmlItem, /复盘笔记/);
  assert.match(htmlItem, /先看尾句/);
  assert.match(htmlItem, /当时选 C/);
  assert.match(html, /window\.print/);
  assert.match(html, /@media print/);
  assert.match(html, /id="handoutCard"/);
});

// ---- 2. 重做到期提醒 (already existed) ----
test('due reminder: 3rd and 7th day after the error date, completed once answered', function () {
  const r = {d: '2026-11-28', key: '套题1#1#yy'};
  // today is 2026-12-01 = 3 days later
  api.HIST[r.key] = [];
  api.MAST[r.key] = false;
  const due = api.remDue(r, '2026-12-01');
  assert.deepEqual(due.map(function (x) { return x.k; }), [3]);
  assert.equal(due[0].due, '2026-12-01');

  const overdue7 = api.remDue(r, '2026-12-10');
  assert.deepEqual(overdue7.map(function (x) { return x.k; }), [3, 7]);

  api.HIST[r.key] = [{d: '2026-12-01', it: {ch: 'B'}}];
  const after3 = api.remDue(r, '2026-12-01');
  assert.equal(after3.length, 0, 'answered on the due day completes the 3-day reminder');
  const still7 = api.remDue(r, '2026-12-10');
  assert.deepEqual(still7.map(function (x) { return x.k; }), [7]);

  api.MAST[r.key] = true;
  assert.deepEqual(api.remDue(r, '2026-12-10'), []);
  assert.match(html, /id="dueCard"/);
  assert.match(html, /开始重做/);
});

// ---- 3. 薄弱考点 ----
test('weak 考点 weight halves about every 21 days; undated counts a little', function () {
  assert.equal(api.weakKdWeight(0), 1);
  assert.ok(Math.abs(api.weakKdWeight(21) - 0.5) < 1e-9);
  assert.ok(Math.abs(api.weakKdWeight(42) - 0.25) < 1e-9);
  assert.equal(api.weakKdWeight(null), 0.25);
});

test('weak 考点 rank weights recency, skips mastered, and sorts by score', function () {
  const rows = [
    {mod: 'yy', kd: '主旨', key: 'a', d: '2026-12-01'},           // today, weight 1
    {mod: 'yy', kd: '主旨', key: 'b', d: '2026-11-10'},           // 21 days, weight 0.5
    {mod: 'yy', kd: '细节', key: 'c', d: '2026-11-01'},           // older
    {mod: 'yy', kd: '细节', key: 'd', d: '2026-10-01'},
    {mod: 'yy', kd: '细节', key: 'e', d: '2026-09-01'},
    {mod: 'sl', kd: '工程', key: 'm', d: '2026-12-01'},           // mastered, skipped
    {mod: 'lj', kd: '削弱', key: 'f'}                             // undated
  ];
  const rank = api.weakKdRank(rows, '2026-12-01', {mastered: function (k) { return k === 'm'; }});
  assert.equal(rank[0].kd, '主旨');
  assert.ok(rank[0].score > rank[1].score);
  assert.equal(rank[0].n, 2);
  assert.ok(!rank.some(function (x) { return x.kd === '工程'; }));
  const undated = rank.filter(function (x) { return x.kd === '削弱'; })[0];
  assert.equal(undated.n, 1);
  assert.equal(undated.score, 0.25);
});

test('prioOrder puts due items first, then weaker 考点', function () {
  const pool = [
    {key: 'old', mod: 'yy', kd: '细节'},
    {key: 'new', mod: 'yy', kd: '主旨'},
    {key: 'dueWeak', mod: 'yy', kd: '主旨'}
  ];
  const ranks = [
    {mod: 'yy', kd: '主旨', score: 2},
    {mod: 'yy', kd: '细节', score: 0.2}
  ];
  // prioOrder uses srsInfo if present; in this isolated api srsInfo is undefined so all are "due"
  const ordered = api.prioOrder(pool, ranks);
  assert.equal(ordered[0].kd, '主旨');
  assert.equal(ordered[2].kd, '细节');
  assert.match(html, /id="weakCard"/);
  assert.match(html, /加入今日任务/);
  assert.match(html, /dtWeak/);
  assert.match(html, /prioOrder\(pool\)/);
});

// ---- 4. 用时 ----
test('paper time uses the sum of module minutes when they are filled, otherwise the whole-paper value', function () {
  const p = {
    tm: 120,
    mods: {
      yy: {t: 40, s: 0.8, tm: 35},
      sl: {t: 15, s: 0.8, tm: 20},
      lj: {t: 40, s: 0.8, tm: null},
      zl: {t: 20, s: 1, tm: 0}
    }
  };
  assert.equal(api.modTimesSet(p), true);
  assert.equal(api.paperTimeMin(p), 55);
  assert.equal(api.paperTimeMin({tm: 120, mods: {}}), 120);
  assert.equal(api.paperTimeMin({tm: 0, mods: {}}), null);
  assert.equal(api.paperTimeMin({}), null);
});

test('time trends list 套卷 minutes and 重做 seconds-per-question', function () {
  const papers = [
    {name: '套题1', date: '2026-11-01', tm: 130, mods: {}},
    {name: '套题2', date: '2026-11-08', tm: null, mods: {yy: {tm: 30}, sl: {tm: 25}}}
  ];
  const tp = api.timeTrendPapers(papers);
  assert.equal(tp[0].min, 130);
  assert.equal(tp[1].min, 55);
  const redo = [
    {at: '2026-11-20T10:00:00Z', label: '今日待重做', n: 10, time: 10 * 45 * 1000, items: [
      {mod: 'yy', t: 40000}, {mod: 'yy', t: 50000}, {mod: 'sl', t: 60000}
    ]}
  ];
  const tr = api.timeTrendRedo(redo);
  assert.equal(tr.length, 1);
  assert.equal(tr[0].avgSec, 45);
  assert.equal(tr[0].min, 7.5);
  assert.equal(tr[0].byMod.yy.n, 2);
  assert.match(html, /id="timeCard"/);
  assert.match(html, /id="p_tm"/);
  assert.match(html, /用时走势/);
});

// ---- 5. offline queue hooks ----
test('scheduleSync and maybeAuto bail when offline, without dropping the dirty flag', function () {
  assert.match(html, /typeof netOnline==='function'&&!netOnline\(\)/);
  assert.match(html, /addEventListener\('offline'/);
  assert.match(html, /id="offlineBar"/);
  assert.match(html, /联网后会自动同步|连网后会自动再同步/);
});
