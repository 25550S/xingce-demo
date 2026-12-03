const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const verFile = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app-ver.json'), 'utf8'));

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

test('APP_VER in page matches app-ver.json', function () {
  const m = html.match(/var APP_VER=(\d+);/);
  assert.ok(m);
  assert.equal(+m[1], verFile.appVer);
});

test('UI entry points exist: theme toggle, cause card, 申论素材 tab', function () {
  assert.ok(html.indexOf('id="themeBtn"') > 0);
  assert.ok(html.indexOf('id="s_themeCard"') > 0);
  assert.ok(html.indexOf('id="causeCard"') > 0);
  assert.ok(html.indexOf('id="t-sucai"') > 0);
  assert.ok(html.indexOf('data-t="sucai"') > 0);
  assert.ok(html.indexOf('id="sc_add"') > 0);
  assert.ok(html.indexOf('data-theme-boot') > 0);
  assert.ok(html.indexOf('html[data-theme="dark"]') > 0);
  assert.ok(html.indexOf('@media print') > 0);
  assert.ok(html.indexOf('background:var(--fig-bg') > 0);
});

const theme = new Function(
  extractFn('normHm') + extractFn('inNightWindow') +
  'return {normHm:normHm,inNightWindow:inNightWindow};'
)();

test('night window: default 19:00-07:00 wraps midnight', function () {
  const d = function (h, m) { return new Date(2026, 11, 1, h, m || 0, 0); };
  assert.equal(theme.inNightWindow('19:00', '07:00', d(19, 0)), true);
  assert.equal(theme.inNightWindow('19:00', '07:00', d(23, 30)), true);
  assert.equal(theme.inNightWindow('19:00', '07:00', d(6, 59)), true);
  assert.equal(theme.inNightWindow('19:00', '07:00', d(7, 0)), false);
  assert.equal(theme.inNightWindow('19:00', '07:00', d(12, 0)), false);
  assert.equal(theme.inNightWindow('19:00', '07:00', d(18, 59)), false);
  assert.equal(theme.normHm('9:5', '19:00'), '09:05');
  assert.equal(theme.normHm('bad', '19:00'), '19:00');
});

// causeStats depends on EBM, errRows, countBy, S, and the per-book helpers
function causeWorld() {
  const MODS = [{k:'zz',n:'政治理论',eb:true},{k:'cs',n:'常识判断',eb:true},{k:'yy',n:'言语理解',eb:true},{k:'sl',n:'数量关系',eb:true},{k:'lj',n:'逻辑判断',eb:true},{k:'zl',n:'资料分析',eb:true}];
  const code = [
    'var MODS=' + JSON.stringify(MODS) + ';',
    'var EBM=MODS.filter(function(m){return m.eb});',
    'var S={errbooks:{yy:{},sl:{},lj:{}}};',
    'function classify(name){if(!name)return "none";return String(name).indexOf("专项")>=0?"zx":"paper"}',
    'function classifyRow(name){return classify(name)}',
    'function normName(s){return s}',
    'function nat(a,b){return a<b?-1:a>b?1:0}',
    extractFn('subName'),
    extractFn('autoGrp'),
    extractFn('grpOf'),
    extractFn('errRows'),
    extractFn('allErrRows'),
    extractFn('countBy'),
    extractFn('causeBookId'),
    extractFn('parseCauseBookId'),
    extractFn('causeBookLabel'),
    extractFn('listCauseBooks'),
    extractFn('causeBookRows'),
    extractFn('causeStats'),
    'return {S:S,causeStats:causeStats,listCauseBooks:listCauseBooks,causeBookRows:causeBookRows,errRows:errRows};'
  ].join('\n');
  return new Function(code)();
}

function packBook(rows) {
  return {cols: ['错因归类'], causeCol: '错因归类', typeCol: '', kd: [], rows: rows.map(function (r) {
    return {src: r.src, q: r.q, v: [r.cause], qt: '', ans: '', mine: '', d: '', note: ''};
  })};
}

test('causeStats chips and counts follow each 错题本, not the six modules', function () {
  const w = causeWorld();
  w.S.errbooks.yy['中心理解错题本_来源补全.xlsx'] = packBook([
    {src: '套题1', q: 36, cause: '粗心'},
    {src: '套题1', q: 37, cause: '粗心'},
    {src: '套题1', q: 38, cause: '知识点'}
  ]);
  w.S.errbooks.yy['非中心理解错题本_来源补全.xlsx'] = packBook([
    {src: '套题1', q: 50, cause: '细节'},
    {src: '套题1', q: 51, cause: '粗心'}
  ]);
  w.S.errbooks.yy['选词填空错题本.xlsx'] = packBook([
    {src: '套题1', q: 40, cause: '词汇'},
    {src: '专项训练', q: 1, cause: '词汇'}
  ]);
    w.S.errbooks.zz = w.S.errbooks.zz || {};
  w.S.errbooks.zz['政治理论错题本.xlsx'] = packBook([]);
  w.S.errbooks.sl['数量关系错题本.xlsx'] = packBook([
    {src: '套题1', q: 70, cause: '知识点'},
    {src: '套题1', q: 71, cause: '时间不够'}
  ]);
  const books = w.listCauseBooks();
  const labels = books.map(function (b) { return b.label; });
  assert.deepEqual(labels, ['政治理论', '中心理解', '选词填空', '非中心理解', '数量关系']);
  assert.equal(w.causeBookRows('zz::政治理论错题本.xlsx', 'all').length, 0);
  assert.equal(books.filter(function (b) { return b.mod === 'yy'; }).length, 3);
  assert.ok(labels.indexOf('言语理解') < 0);

  const zx = w.causeStats('yy::中心理解错题本_来源补全.xlsx', 'all');
  assert.deepEqual(zx, [['粗心', 2], ['知识点', 1]]);
  const xc = w.causeStats('yy::选词填空错题本.xlsx', 'all');
  assert.deepEqual(xc, [['词汇', 2]]);
  const xcPaper = w.causeStats('yy::选词填空错题本.xlsx', 'paper');
  assert.deepEqual(xcPaper, [['词汇', 1]]);
  const xcZx = w.causeStats('yy::选词填空错题本.xlsx', 'zx');
  assert.deepEqual(xcZx, [['词汇', 1]]);

  const all = w.causeStats('all', 'all');
  const map = {};
  all.forEach(function (x) { map[x[0]] = x[1]; });
  assert.equal(map['粗心'], 3);
  assert.equal(map['知识点'], 2);
  assert.equal(map['细节'], 1);
  assert.equal(map['词汇'], 2);
  assert.equal(map['时间不够'], 1);
  assert.equal(all.reduce(function (a, x) { return a + x[1]; }, 0), 9);
  assert.equal(w.causeBookRows('all', 'all').length, 9);
  assert.equal(w.causeBookRows('yy::非中心理解错题本_来源补全.xlsx', 'all').length, 2);
});

test('cause card copy talks about 错题本 chips, not six-module chips', function () {
  const render = extractFn('renderCause');
  assert.match(render, /点错题本可分开看/);
  assert.match(render, />全部<\/button>/);
  assert.doesNotMatch(render, /全部模块/);
  assert.doesNotMatch(render, /EBM\.map/);
  assert.match(html, /可按错题本和套卷/);
});

const sucai = new Function(
  'function uid(){return "id"+Math.random().toString(36).slice(2)}' +
  extractVar('SC_KINDS') +
  extractFn('parseWhen') +
  extractFn('normSucai') +
  extractFn('mergeSucai') +
  extractFn('sucaiHasExtra') +
  extractFn('sucaiItems') +
  extractFn('sucaiLiveCount') +
  extractFn('scFilter') +
  'return {normSucai:normSucai,mergeSucai:mergeSucai,sucaiHasExtra:sucaiHasExtra,sucaiItems:sucaiItems,sucaiLiveCount:sucaiLiveCount,scFilter:scFilter,SC_KINDS:SC_KINDS};'
)();

test('sucai norm, merge by id (newer wins), soft delete, filter', function () {
  const a = sucai.normSucai({items: [
    {id: '1', theme: '法治建设', kind: 'case', title: '案例甲', body: '正文甲', at: '2026-12-01T08:00:00.000Z', upd: '2026-12-01T08:00:00.000Z'},
    {id: '2', theme: '生态文明', kind: '好句', title: '句乙', body: '绿水青山', at: '2026-12-01T09:00:00.000Z', upd: '2026-12-01T09:00:00.000Z'}
  ]});
  assert.equal(a.items[1].kind, 'sent');
  assert.equal(sucai.sucaiLiveCount(a), 2);

  const local = {sucai: {items: [
    {id: '1', theme: '法治建设', kind: 'case', title: '案例甲改', body: '本机改过', at: '2026-12-01T08:00:00.000Z', upd: '2026-12-01T12:00:00.000Z'},
    {id: '3', theme: '民生保障', kind: 'word', title: '好词丙', body: '本机新增', at: '2026-12-01T11:00:00.000Z', upd: '2026-12-01T11:00:00.000Z'}
  ]}};
  const cloud = {sucai: a};
  assert.equal(sucai.sucaiHasExtra(local, cloud), true);
  const merged = sucai.mergeSucai(local.sucai, cloud.sucai);
  const by = {};
  merged.items.forEach(function (x) { by[x.id] = x; });
  assert.equal(by['1'].body, '本机改过');
  assert.equal(by['2'].body, '绿水青山');
  assert.equal(by['3'].title, '好词丙');

  const delLocal = {sucai: {items: [{id: '2', theme: '生态文明', kind: 'sent', title: '句乙', body: '绿水青山', at: '2026-12-01T09:00:00.000Z', upd: '2026-12-01T13:00:00.000Z', del: true}]}};
  const afterDel = sucai.mergeSucai(delLocal.sucai, merged);
  const two = afterDel.items.filter(function (x) { return x.id === '2'; })[0];
  assert.equal(!!two.del, true);
  assert.equal(sucai.sucaiLiveCount(afterDel), 2);

  const live = sucai.sucaiItems(afterDel);
  const hit = sucai.scFilter(live, '本机', '', '');
  assert.equal(hit.length, 2);
  const themeHit = sucai.scFilter(live, '', '民生保障', 'word');
  assert.equal(themeHit.length, 1);
  assert.equal(themeHit[0].title, '好词丙');
});

test('backup and gist sync payload include sucai; merge keys updated', function () {
  assert.match(html, /function doExport\(\)\{var data=\{app:'行测成长记',version:3,appVer:APP_VER,exportedAt:new Date\(\)\.toISOString\(\),settings:S\.settings,papers:S\.papers,errbooks:S\.errbooks,ans:S\.ans,redo:S\.redo,marks:S\.marks,mast:S\.mast,qedit:S\.qedit,day:S\.day,ui:S\.ui,pet:S\.pet,mood:S\.mood,sucai:S\.sucai,vocab:S\.vocab,cards:S\.cards(?:,zzrecite:S\.zzrecite)?(?:,csmap:S\.csmap)?\}/);
  assert.match(html, /sucai:S\.sucai,vocab:S\.vocab,cards:S\.cards(?:,zzrecite:S\.zzrecite)?(?:,csmap:S\.csmap)?,meta:\{lastBackup:/);
  assert.match(html, /sucai:rd\('sucai',\{\}\),vocab:rd\('vocab',\{\}\),cards:rd\('cards',\{\}(?:,zzrecite:rd\('zzrecite',\{\}\))?(?:,csmap:rd\('csmap',\{\}\))?/);
  assert.match(html, /sucai:mergeSucai\(localPack&&localPack\.sucai,cloudPack&&cloudPack\.sucai\),vocab:mergeVocab\(localPack&&localPack\.vocab,cloudPack&&cloudPack\.vocab\),cards:mergeCards\(localPack&&localPack\.cards,cloudPack&&cloudPack\.cards\)(?:,zzrecite:mergeZz\(localPack&&localPack\.zzrecite,cloudPack&&cloudPack\.zzrecite\))?(?:,csmap:mergeCsmap\(localPack&&localPack\.csmap,cloudPack&&cloudPack\.csmap\))?/);
  assert.match(html, /sucaiHasExtra\(local,cloud\)/);
  assert.match(html, /vocabHasExtra\(local,cloud\)/);
  assert.match(html, /cardsHasExtra\(local,cloud\)/);
  assert.match(html, /\['settings','papers','errbooks','meta','ans','redo','marks','mast','qedit','day','ui','pet','mood','sucai','vocab','cards'(?:,'zzrecite')?(?:,'csmap')?\]/);
});
