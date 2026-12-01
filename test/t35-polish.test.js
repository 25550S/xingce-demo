const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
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

test('APP_VER matches app-ver.json and is at least 2026120113', function () {
  const m = html.match(/var APP_VER=(\d+);/);
  assert.ok(m);
  assert.equal(+m[1], appVer.appVer);
  assert.ok(appVer.appVer >= 2026120113);
});

test('empty-state copy points to the next action', function () {
  const needed = [
    '还没有导入错题本。请在上方选择 Excel 文件或文件夹导入。',
    '这本错题本里还没有错题。重新导入一份带题目的错题本，或换一本看看。',
    '还没有词语。导入选词填空错题本（填写「词语」「成语」列）会自动收入，也可以点「新增词语」。',
    '还没有学习记录。登记套卷、重做或练习后，日历上会标出每天的题量。',
    '今天没有待重做的错题。导入错题本并做过重做后，会按第 3、第 7 天提醒；蒙对的题也会留在这里。',
    '还没有登记套卷。先在「错题统计」导入错题本，再从上方未登记列表点「登记这套卷」。',
    '这个卡组暂时是空的。可以点「新增卡片」，或导入政治理论、常识判断错题本自动生成。'
  ];
  needed.forEach(function (s) {
    assert.ok(html.indexOf(s) > 0, 'missing empty-state copy: ' + s);
  });
  assert.match(html, /var EMPTY_HINT=/);
  assert.match(html, /function emptyHtml\(/);
});

test('night theme covers handout preview, backup preview and modals; figures stay light', function () {
  assert.match(html, /html\[data-theme="dark"\] #handoutSheet\.preview/);
  assert.match(html, /#handoutSheet\.preview\{[^}]*background:var\(--bg/);
  assert.match(html, /html\[data-theme="dark"\] \.qedit-pop/);
  assert.match(html, /html\[data-theme="dark"\] #bakPreview/);
  assert.match(html, /id="bakPreview"/);
  assert.match(html, /function openBackupPreview\(/);
  assert.match(html, /html\[data-theme="dark"\] \.qfig,html\[data-theme="dark"\] \.qfig-zs img/);
  assert.match(html, /--fig-bg:#f4f1ea/);
  assert.match(html, /@media print/);
});

const dueApi = new Function(
  extractVar('APP_VER') +
  'function pad(n){return n<10?"0"+n:""+n}' +
  'function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}' +
  extractFn('addDays') +
  extractFn('okIt') +
  extractFn('isGuess') +
  extractFn('mastInfo') +
  extractFn('mastered') +
  extractFn('remDue') +
  extractFn('dueList') +
  extractFn('dueSplit') +
  extractFn('dueRemaining') +
  extractFn('queueStatus') +
  'function histOf(key,until){var h=HIST[key]||[];return until?h.filter(function(x){return x.d<=until}):h}' +
  'function nat(a,b){return a<b?-1:a>b?1:0}' +
  'function errRows(mk,filter){return (EB[mk]||[]).filter(function(r){return !filter||filter==="all"||r.cls===filter||(filter==="paper"&&r.cls!=="zx")})}' +
  'var HIST={},S={mast:{},redo:[]},EBM=[{k:"yy"}],EB={yy:[]};' +
  'function today(){return TODAY}' +
  'var TODAY="2026-12-01";' +
  'return {dueRemaining:dueRemaining,dueList:dueList,dueSplit:dueSplit,queueStatus:queueStatus,remDue:remDue,mastered:mastered,okIt:okIt,isGuess:isGuess,' +
  'setToday:function(t){TODAY=t},setHist:function(h){HIST=h},setMast:function(m){S.mast=m},setRows:function(rows){EB.yy=rows},S:S,HIST:HIST};'
)();

test('今天还剩 counts unique due items; 蒙对 stays in queue; 已掌握 is excluded', function () {
  assert.match(html, /今天还剩/);
  dueApi.setToday('2026-12-01');
  dueApi.setMast({});
  dueApi.setHist({});

  const a = {key: '套题1#1#yy', d: '2026-11-28', src: '套题1', q: 1, mod: 'yy', cls: 'paper', kd: '主旨'}; // 3-day due today
  const b = {key: '套题1#2#yy', d: '2026-11-24', src: '套题1', q: 2, mod: 'yy', cls: 'paper', kd: '细节'}; // 7-day due today
  const c = {key: '套题1#3#yy', d: '2026-11-28', src: '套题1', q: 3, mod: 'yy', cls: 'paper', kd: '词句'}; // will be mastered
  const d = {key: '套题1#4#yy', d: '2026-11-28', src: '套题1', q: 4, mod: 'yy', cls: 'paper', kd: '标题'}; // 蒙对 today
  const dup = {key: '套题1#1#yy', d: '2026-11-28', src: '套题1', q: 1, mod: 'yy', cls: 'paper', kd: '主旨'}; // same key

  dueApi.setRows([a, b, c, d, dup]);
  dueApi.setHist({
    '套题1#3#yy': [
      {d: '2026-11-29', at: '2026-11-29T10:00:00.000Z', it: {ans: 'A', ch: 'A'}},
      {d: '2026-11-30', at: '2026-11-30T10:00:00.000Z', it: {ans: 'A', ch: 'A'}}
    ],
    '套题1#4#yy': [
      {d: '2026-12-01', at: '2026-12-01T12:00:00.000Z', it: {ans: 'B', ch: 'B', guess: true}}
    ]
  });

  const rem = dueApi.dueRemaining('paper', '2026-12-01');
  const keys = rem.list.map(function (x) { return x.r.key; }).sort();
  assert.deepEqual(keys, ['套题1#1#yy', '套题1#2#yy', '套题1#4#yy']);
  assert.equal(rem.n, 3, 'today remaining excludes mastered and does not double-count');
  assert.equal(dueApi.queueStatus(c, '2026-12-01').reason, 'mastered');
  assert.equal(dueApi.queueStatus(d, '2026-12-01').inQueue, true);
  assert.equal(dueApi.queueStatus(d, '2026-12-01').reason, 'guess');

  // solid redo of a today removes it from remaining
  dueApi.setHist(Object.assign({}, dueApi.HIST, {
    '套题1#1#yy': [{d: '2026-12-01', at: '2026-12-01T18:00:00.000Z', it: {ans: 'A', ch: 'A'}}]
  }));
  // HIST assignment may not stick because dueApi.HIST was captured at init; use setHist fully
  dueApi.setHist({
    '套题1#3#yy': [
      {d: '2026-11-29', at: '2026-11-29T10:00:00.000Z', it: {ans: 'A', ch: 'A'}},
      {d: '2026-11-30', at: '2026-11-30T10:00:00.000Z', it: {ans: 'A', ch: 'A'}}
    ],
    '套题1#4#yy': [
      {d: '2026-12-01', at: '2026-12-01T12:00:00.000Z', it: {ans: 'B', ch: 'B', guess: true}}
    ],
    '套题1#1#yy': [
      {d: '2026-12-01', at: '2026-12-01T18:00:00.000Z', it: {ans: 'A', ch: 'A'}}
    ]
  });
  const rem2 = dueApi.dueRemaining('paper', '2026-12-01');
  assert.equal(rem2.n, 2);
  assert.deepEqual(rem2.list.map(function (x) { return x.r.key; }).sort(), ['套题1#2#yy', '套题1#4#yy']);
});

const healthApi = new Function(
  extractFn('healthFindings') +
  extractFn('healthDedupeExact') +
  extractFn('applyHealthFix') +
  extractFn('backupPreview') +
  extractFn('paperFigCheck') +
  extractFn('figCovered') +
  'function figHas(){return false} function figInfo(){return null}' +
  'var S={errbooks:{}};' +
  'return {healthFindings:healthFindings,healthDedupeExact:healthDedupeExact,applyHealthFix:applyHealthFix,backupPreview:backupPreview,paperFigCheck:paperFigCheck,S:S,setS:function(s){S=s}};'
)();

function findingShape(f) {
  assert.equal(typeof f.id, 'string');
  assert.equal(typeof f.kind, 'string');
  assert.equal(typeof f.severity, 'string');
  assert.equal(typeof f.title, 'string');
  assert.equal(typeof f.detail, 'string');
  assert.equal(typeof f.count, 'number');
  assert.ok('fix' in f);
}

test('health-check findings have a stable shape and one-tap fixes stay safe', function () {
  const row = {src: '套题1', q: 12, d: '2026-11-01', v: ['主旨']};
  const state = {
    errbooks: {
      yy: {
        'a.xlsx': {rows: [row, Object.assign({}, row), {src: '', q: 3, v: []}, {src: '套题1', q: 8, note: 'A', v: []}]},
        'b.xlsx': {rows: [{src: '套题1', q: 8, note: 'B', v: []}]}
      }
    }
  };
  const findings = healthApi.healthFindings(state, {dirty: true, stale: false, localVer: 2026120113, remoteVer: 2026120114});
  const kinds = findings.map(function (f) { return f.kind; }).sort();
  assert.deepEqual(kinds, ['dupQuestions', 'emptySource', 'pendingSync', 'staleAppVer']);
  findings.forEach(findingShape);
  assert.equal(findings.filter(function (f) { return f.kind === 'dupQuestions'; })[0].count, 2);
  assert.equal(findings.filter(function (f) { return f.kind === 'dupQuestions'; })[0].exact, 1);
  assert.equal(findings.filter(function (f) { return f.kind === 'dupQuestions'; })[0].conflict, 1);
  assert.equal(findings.filter(function (f) { return f.kind === 'emptySource'; })[0].count, 1);
  assert.equal(findings.filter(function (f) { return f.kind === 'pendingSync'; })[0].fix, 'syncNow');
  assert.equal(findings.filter(function (f) { return f.kind === 'staleAppVer'; })[0].fix, 'reload');
  // conflict-only groups are not auto-deleted; exact groups require confirm
  const dups = findings.filter(function (f) { return f.kind === 'dupQuestions'; })[0];
  assert.equal(dups.fix, 'dedupeConfirm');
  const cancelled = healthApi.applyHealthFix('dupQuestions', findings, function () { return false; });
  assert.equal(cancelled.ok, false);
  assert.equal(cancelled.reason, 'cancelled');
  assert.equal(state.errbooks.yy['a.xlsx'].rows.length, 4, 'cancelled fix must not delete');

  const empty = healthApi.healthFindings({errbooks: {yy: {'a.xlsx': {rows: [{src: '套题1', q: 1}]}}}}, {dirty: false, stale: false, localVer: 1, remoteVer: 1});
  assert.equal(empty.length, 0);
});

test('backup preview summarizes a pack without applying it', function () {
  const p = healthApi.backupPreview({
    app: '行测成长记', version: 3, appVer: 2026120113, exportedAt: '2026-12-01T12:00:00.000Z',
    papers: [{}, {}], redo: [{}],
    errbooks: {yy: {'a.xlsx': {rows: [1, 2, 3]}}},
    vocab: {items: [{id: 1}, {id: 2, del: true}]},
    cards: {items: [{id: 1}]},
    sucai: {items: []}
  });
  assert.equal(p.papers, 2);
  assert.equal(p.redo, 1);
  assert.equal(p.books, 1);
  assert.equal(p.rows, 3);
  assert.equal(p.vocab, 1);
  assert.equal(p.cards, 1);
  assert.equal(p.sucai, 0);
  assert.equal(p.appVer, 2026120113);
});

test('paper fig check reports missing figures and number mismatches', function () {
  const chk = healthApi.paperFigCheck('套题1', {
    qb: {qs: {1: {f: '（本题含图）', s: '图'}, 2: {s: '无图'}}},
    ix: {q: {}, m: {}},
    rows: [{src: '套题1', q: 1}, {src: '套题1', q: 9}]
  });
  assert.equal(chk.ok, false);
  assert.equal(chk.hasBank, true);
  assert.ok(chk.missingFigs.some(function (x) { return x.q === 1; }));
  assert.ok(chk.mismatches.some(function (x) { return x.q === 9 && x.kind === 'missingQ'; }));
  const ok = healthApi.paperFigCheck('套题1', {
    qb: {qs: {1: {s: '无图'}}},
    ix: {q: {1: [1, 1]}, m: {}},
    rows: [{src: '套题1', q: 1}]
  });
  assert.equal(ok.ok, true);
  assert.match(html, /function goImportPaper\(/);
  assert.match(html, /id="figCheckImport"/);
  assert.match(html, /id="healthCard"/);
});
