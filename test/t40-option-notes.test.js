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

const api = new Function(
  extractVar('APP_VER') +
  extractFn('esc') +
  extractFn('normOnotes') +
  extractFn('mergeOnotes') +
  extractFn('onotesOf') +
  extractFn('setOnote') +
  extractFn('onoteIcon') +
  extractFn('onoteHtml') +
  extractFn('optHtml') +
  extractFn('sessionRecordItems') +
  extractFn('mergeRedo') +
  extractFn('parseWhen') +
  'var SES=null;' +
  'return {' +
  'APP_VER:APP_VER,esc:esc,normOnotes:normOnotes,mergeOnotes:mergeOnotes,' +
  'onotesOf:onotesOf,setOnote:setOnote,onoteHtml:onoteHtml,optHtml:optHtml,' +
  'sessionRecordItems:sessionRecordItems,mergeRedo:mergeRedo,' +
  'setSES:function(s){SES=s;},getSES:function(){return SES;}' +
  '};'
)();

const q = {s: '下列哪项正确？', o: ['甲', '乙', '丙', '丁']};

function sampleSes(notes) {
  return {
    id: 'att1',
    label: '练习',
    items: [{key: 'k1', paper: '套题1', q: 1, aq: 1, mod: 'yy', file: '', grp: '', kd: '主旨', cause: '偷换', note: '复盘', word: '', idiom: '', mean: '', mix: '', qt: '', np: false, ans: 'A'}],
    ch: {0: 'B'},
    t: {0: 12000},
    rev: {},
    guess: {},
    onotes: notes || {0: {B: '排除，比较项不对称', C: '  也偏了  '}},
    cur: 0,
    done: false
  };
}

test('APP_VER matches app-ver.json and is at least 2026120118', function () {
  assert.equal(api.APP_VER, appVer.appVer);
  assert.ok(api.APP_VER >= 2026120118);
});

test('normOnotes keeps A–D text, trims, drops empties, caps length', function () {
  assert.equal(api.normOnotes(null), null);
  assert.equal(api.normOnotes('A'), null);
  assert.deepEqual(api.normOnotes({B: '  排除  ', C: '', E: 'ignore', A: '选它'}), {A: '选它', B: '排除'});
  const long = '字'.repeat(300);
  assert.equal(api.normOnotes({D: long}).D.length, 240);
});

test('option notes survive grading and are not lost on reload', function () {
  const ses = sampleSes();
  const items = api.sessionRecordItems(ses);
  assert.equal(items.length, 1);
  assert.equal(items[0].ch, 'B');
  assert.deepEqual(items[0].onotes, {B: '排除，比较项不对称', C: '也偏了'});
  assert.equal(items[0].note, '复盘', 'errbook 复盘笔记 remains separate');
  assert.ok(!items[0].onotes.A);

  const att = {id: ses.id, at: '2026-12-01T13:00:00.000Z', label: ses.label, n: 1, graded: 1, cor: 0, time: 12000, items: items};
  const reloaded = JSON.parse(JSON.stringify({redo: [att]}));
  const it = reloaded.redo[0].items[0];
  assert.deepEqual(it.onotes, {B: '排除，比较项不对称', C: '也偏了'});

  const res = api.optHtml(q, it, 0, 'res');
  assert.match(res, /class="optw"/);
  assert.match(res, /data-opt="B"/);
  assert.match(res, /排除，比较项不对称/);
  assert.match(res, /也偏了/);
  const bBlock = res.slice(res.indexOf('data-opt="B"'), res.indexOf('data-opt="C"'));
  const cBlock = res.slice(res.indexOf('data-opt="C"'), res.indexOf('data-opt="D"'));
  assert.match(bBlock, /排除，比较项不对称/);
  assert.doesNotMatch(bBlock, /也偏了/);
  assert.match(cBlock, /也偏了/);
  assert.doesNotMatch(cBlock, /排除，比较项不对称/);
  assert.doesNotMatch(res, /data-onote=/, 'result screen shows notes, not the add-note button');
  assert.doesNotMatch(res, /<textarea/);
});

test('doing a paper keeps a small tap-to-add control, not a bulky form', function () {
  api.setSES(sampleSes({}));
  const h = api.optHtml(q, api.getSES().items[0], 0, 'q');
  assert.match(h, /class="onote-btn"/);
  assert.match(h, /data-onote="A"/);
  assert.match(h, /data-onote="D"/);
  assert.doesNotMatch(h, /<textarea/, 'textarea stays hidden until the icon is tapped');
  assert.doesNotMatch(h, /class="onote"/);
});

test('setOnote writes into the session and empty text removes that letter', function () {
  api.setSES(sampleSes({}));
  api.setOnote(0, 'A', '  选它，对应题干  ');
  api.setOnote(0, 'B', '先记下');
  api.setOnote(0, 'B', '   ');
  const items = api.sessionRecordItems(api.getSES());
  assert.deepEqual(items[0].onotes, {A: '选它，对应题干'});
  api.setOnote(0, 'A', '');
  assert.equal(api.sessionRecordItems(api.getSES())[0].onotes, undefined);
});

test('mergeRedo keeps option notes across sync and fills missing letters', function () {
  const old = {id: 'a1', at: '2026-12-01T10:00:00.000Z', label: '重做', items: [{key: 'k1', ans: 'A', ch: 'B', onotes: {B: '排除'}}]};
  const neu = {id: 'a1', at: '2026-12-01T10:00:00.000Z', upd: '2026-12-01T12:00:00.000Z', label: '重做', items: [{key: 'k1', ans: 'A', ch: 'B', onotes: {A: '就是它'}}]};
  const merged = api.mergeRedo([neu], [old]);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].items[0].onotes, {A: '就是它', B: '排除'});

  const onlyOld = api.mergeRedo([old], [old]);
  assert.deepEqual(onlyOld[0].items[0].onotes, {B: '排除'});

  const bare = {id: 'a1', at: '2026-12-01T10:00:00.000Z', upd: '2026-12-01T13:00:00.000Z', items: [{key: 'k1', ans: 'A', ch: 'B'}]};
  const fromOld = api.mergeRedo([bare], [old]);
  assert.deepEqual(fromOld[0].items[0].onotes, {B: '排除'});
});

test('submit, startSession, sync, backup and update notes all carry option notes', function () {
  assert.match(html, /function sessionRecordItems\(/);
  assert.match(html, /var items=sessionRecordItems\(SES\);/);
  assert.match(html, /onotes:\{\},onoteEdit:null/);
  assert.match(html, /redo:S\.redo/);
  assert.match(html, /为什么选或排除这个选项/);
  assert.match(html, /选项笔记会留在结果页/);
  assert.match(html, /html\[data-theme="dark"\] \.onote/);
  assert.match(html, /bindOnotes\(\)/);
  assert.match(html, /ver:2026120118/);
  assert.match(html, /可以在选项旁写短笔记/);
});
