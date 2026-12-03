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

test('APP_VER bumped and matches app-ver.json', function () {
  const m = html.match(/var APP_VER=(\d+);/);
  assert.ok(m);
  assert.equal(+m[1], verFile.appVer);
  assert.ok(verFile.appVer >= 2026120110);
});

test('UI entry points: 积累 / 速记 tabs and overview dashboard', function () {
  assert.ok(html.indexOf('data-t="vocab"') > 0);
  assert.ok(html.indexOf('id="t-vocab"') > 0);
  assert.ok(html.indexOf('id="vb_add"') > 0);
  assert.ok(html.indexOf('id="vb_side"') > 0);
  assert.ok(html.indexOf('data-t="cards"') > 0);
  assert.ok(html.indexOf('id="t-cards"') > 0);
  assert.ok(html.indexOf('id="fc_side"') > 0);
  assert.ok(html.indexOf('id="ovDash"') > 0);
  assert.ok(html.indexOf('id="ovLower"') > 0);
  assert.ok(html.indexOf('id="examCard"') > 0);
  assert.ok(html.indexOf('id="dueCard"') > 0);
  assert.ok(html.indexOf('id="weakCard"') > 0);
  assert.match(html, /今天该做什么/);
  assert.match(html, /开始今日重做/);
  assert.match(html, /html\[data-theme="dark"\] \.vb-mix/);
  assert.match(html, /@media\(max-width:720px\)\{[^}]*ov-stats\{grid-template-columns:repeat\(4,1fr\)\}/s);
});

test('CAT_EXCL skips 词语/成语/释义/易混 so they are not 考点 columns', function () {
  const m = html.match(/var CAT_EXCL=\/[^/]+\//);
  assert.ok(m);
  const re = new Function('return ' + m[0].slice('var CAT_EXCL='.length))();
  assert.ok(re.test('词语'));
  assert.ok(re.test('成语'));
  assert.ok(re.test('词语/成语'));
  assert.ok(re.test('释义'));
  assert.ok(re.test('易混词'));
  assert.equal(re.test('具体考点'), false);
});

const vocabApi = new Function(
  'function cellStr(v,max){if(v==null)return"";if(typeof v==="number")return String(v);return String(v).trim().slice(0,max||60)}' +
  'function esc(s){return String(s==null?"":s).replace(/[&<>"\']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\'":"&#39;"}[c]})}' +
  extractFn('parseVocab') +
  extractFn('vocabHtml') +
  'return {parseVocab:parseVocab,vocabHtml:vocabHtml};'
)();

test('parseVocab reads 词语/成语/释义/易混词 and stays empty for old headers', function () {
  const hdr = ['日期','来源','题型','具体考点','错因归类','复盘笔记','正确选项','错误选项','词语','成语','释义','易混词'];
  const row = ['2026-12-01','套题3（21）','成语辨析','望文生义','对象误用','空格前后是反义','B','C','汲取','闻风而动','听到消息立即行动','闻风丧胆'];
  const got = vocabApi.parseVocab(hdr, row);
  assert.equal(got.word, '汲取');
  assert.equal(got.idiom, '闻风而动');
  assert.equal(got.mean, '听到消息立即行动');
  assert.equal(got.mix, '闻风丧胆');
  const combined = ['日期','来源','题型','词语/成语','释义','易混词'];
  const c = vocabApi.parseVocab(combined, ['2026-12-01','套题3（18）','实词','遏制','重点在止住','制止']);
  assert.equal(c.word, '遏制');
  assert.equal(c.idiom, '');
  assert.equal(c.mean, '重点在止住');
  assert.equal(c.mix, '制止');
  const oldHdr = ['日期','来源','题型','具体考点','错因归类','复盘笔记'];
  const oldRow = ['2026-12-01','套题3（5）','词语辨析','实词辨析','近义实词','近义未辨侧重点'];
  const empty = vocabApi.parseVocab(oldHdr, oldRow);
  assert.deepEqual(empty, {word:'',idiom:'',mean:'',mix:''});
});

test('vocabHtml renders tags and escapes, empty without vocab', function () {
  assert.equal(vocabApi.vocabHtml({}), '');
  assert.equal(vocabApi.vocabHtml(null), '');
  const htmlOut = vocabApi.vocabHtml({word:'汲取', idiom:'闻风而动', mean:'立即行动', mix:'闻风丧胆'});
  assert.match(htmlOut, /<span class="tag">词语<\/span> 汲取/);
  assert.match(htmlOut, /<span class="tag">成语<\/span> 闻风而动/);
  assert.match(htmlOut, /易混词：闻风丧胆/);
  const esc = vocabApi.vocabHtml({word:'A<B', mean:'x&y'});
  assert.match(esc, /A&lt;B/);
  assert.match(esc, /x&amp;y/);
});

test('vocabList unique kinds from stub errRows', function () {
  const vocabList = new Function(
    'var rows;' +
    'function errRows(){return rows}' +
    extractFn('vocabList') +
    '; return function(r){rows=r;return vocabList("yy")};'
  )();
  const list = vocabList([
    {word:'汲取、吸收', idiom:'闻风而动', mean:'听到消息立即行动', mix:'闻风丧胆', src:'套题3', q:21, d:'2026-11-01', kd:'成语辨析', cause:'望文生义', note:'', file:'选词填空错题本.xlsx', key:'套题3#21#yy'},
    {word:'汲取', idiom:'', mean:'旧释义', mix:'', src:'套题6', q:12, key:'套题6#12#yy'}
  ]);
  const words = list.map(function (x) { return x.kind + ':' + x.word; }).sort();
  assert.deepEqual(new Set(words), new Set(['成语:闻风而动', '词语:汲取', '词语:吸收']));
  const ji = list.filter(function (x) { return x.word === '汲取'; })[0];
  assert.equal(ji.kind, '词语');
  assert.equal(ji.mean, '听到消息立即行动');
  const cy = list.filter(function (x) { return x.word === '闻风而动'; })[0];
  assert.equal(cy.kind, '成语');
});

function storeWorld() {
  const code = [
    'function uid(){return "id"+Math.random().toString(36).slice(2,8)}',
    'function parseWhen(s){if(!s)return 0;var t=Date.parse(s);return isNaN(t)?0:t}',
    'function today(){return "2026-12-01"}',
    'function addDays(s,n){var p=s.split("-");var d=new Date(+p[0],+p[1]-1,+p[2]);d.setDate(d.getDate()+n);function pad(n){return(n<10?"0":"")+n}return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}',
    'function nat(a,b){return String(a).localeCompare(String(b),"zh-CN",{numeric:true})}',
    'var S={vocab:{items:[]},cards:{items:[]},errbooks:{yy:{},zz:{},cs:{}}};',
    'var saved={};function save(k){saved[k]=(saved[k]||0)+1;saved.last=k}',
    'function errRows(mk){return (S._rows&&S._rows[mk])||[]}',
    extractFn('vocabNorm'), extractFn('isConjWord'), extractFn('vocabKindOf'),
    extractFn('vocabList'),
    extractFn('normVocabItem'), extractFn('normVocab'), extractFn('vocabItems'),
    extractFn('vocabLiveCount'), extractFn('mergeVocab'), extractFn('vocabHasExtra'),
    extractFn('vocabImpId'), extractFn('vocabFindByWord'), extractFn('vocabApplyField'),
    extractFn('ingestVocabFromErr'),
    extractFn('csSubOf'), extractFn('cardFrontOf'), extractFn('cardBackOf'), extractFn('cardDeckOf'),
    extractFn('normCardItem'), extractFn('normCards'), extractFn('cardItems'),
    extractFn('cardsLiveCount'), extractFn('mergeCards'), extractFn('cardsHasExtra'),
    extractFn('ingestCardsFromErr'), extractFn('cardTodayQueue'), extractFn('cardRate'),
    extractFn('dueSplit'), extractFn('ovStudyDate'), extractFn('ovTasks'), extractFn('ovExamBits'),
    'function dueList(){return S._due||[]}',
    'function dtList(){return S._tasks||[]}',
    'function dtDates(){return{t:"2026-12-01"}}',
    'function level(){return S._lv||null}',
    'function daysUntil(d,from){if(!d)return null;from=from||"2026-12-01";var a=from.split("-"),b=d.split("-");return Math.round((new Date(+b[0],+b[1]-1,+b[2])-new Date(+a[0],+a[1]-1,+a[2]))/86400000)}',
    'function remDue(){return []}',
    'return {S:S,saved:saved,ingestVocabFromErr:ingestVocabFromErr,ingestCardsFromErr:ingestCardsFromErr,',
    'normVocab:normVocab,mergeVocab:mergeVocab,vocabHasExtra:vocabHasExtra,vocabItems:vocabItems,vocabLiveCount:vocabLiveCount,',
    'normCards:normCards,mergeCards:mergeCards,cardsHasExtra:cardsHasExtra,cardRate:cardRate,cardTodayQueue:cardTodayQueue,',
    'cardFrontOf:cardFrontOf,cardBackOf:cardBackOf,cardDeckOf:cardDeckOf,csSubOf:csSubOf,',
    'dueSplit:dueSplit,ovTasks:ovTasks,ovExamBits:ovExamBits,today:today,addDays:addDays};'
  ].join('\n');
  return new Function(code)();
}

test('user vocab edits win over re-import and deleted items stay deleted', function () {
  const w = storeWorld();
  w.S._rows = {yy: [
    {word:'遏制', idiom:'', mean:'重点在止住、控制住', mix:'遏止', src:'套题3', q:18, key:'套题3#18#yy', d:'2026-11-01'}
  ]};
  assert.equal(w.ingestVocabFromErr(), true);
  const it = w.vocabItems().filter(function (x) { return x.word === '遏制'; })[0];
  assert.ok(it);
  assert.equal(it.sense, '重点在止住、控制住');
  assert.equal(it.mix, '遏止');
  assert.equal(it.origin, 'import');
  // user edits
  it.sense = '我改过的释义';
  it.ex = '有效遏制上涨势头。';
  it.ov = {sense: 1, ex: 1};
  it.upd = '2026-12-01T12:00:00.000Z';
  // re-import with different meaning
  w.S._rows.yy[0].mean = '导入的新释义，不应该盖住用户修改';
  w.S._rows.yy[0].mix = '制止';
  w.ingestVocabFromErr();
  const again = w.vocabItems().filter(function (x) { return x.word === '遏制'; })[0];
  assert.equal(again.sense, '我改过的释义');
  assert.equal(again.ex, '有效遏制上涨势头。');
  assert.equal(again.mix, '制止'); // mix was not overridden
  // delete, re-import does not resurrect
  again.del = true; again.ov.del = 1;
  w.ingestVocabFromErr();
  assert.equal(w.vocabItems().length, 0);
  assert.equal(w.S.vocab.items.filter(function (x) { return x.word === '遏制'; })[0].del, true);
});

test('vocab merge by id, local extra detected, live count skips deleted', function () {
  const w = storeWorld();
  const local = {vocab: {items: [
    {id:'1', word:'牟取', sense:'本机释义', at:'2026-12-01T09:00:00.000Z', upd:'2026-12-01T13:00:00.000Z'},
    {id:'2', word:'新词', sense:'只在本机', at:'2026-12-01T14:00:00.000Z', upd:'2026-12-01T14:00:00.000Z'}
  ]}};
  const cloud = {vocab: {items: [
    {id:'1', word:'牟取', sense:'云端旧释义', at:'2026-12-01T09:00:00.000Z', upd:'2026-12-01T10:00:00.000Z'},
    {id:'3', word:'云端词', sense:'云', at:'2026-12-01T08:00:00.000Z', upd:'2026-12-01T08:00:00.000Z'}
  ]}};
  assert.equal(w.vocabHasExtra(local, cloud), true);
  const merged = w.mergeVocab(local.vocab, cloud.vocab);
  const by = {};
  merged.items.forEach(function (x) { by[x.id] = x; });
  assert.equal(by['1'].sense, '本机释义');
  assert.ok(by['2']);
  assert.ok(by['3']);
  assert.equal(w.vocabLiveCount({items: merged.items.concat([{id:'9', word:'x', del:true}])}), 3);
});

test('flashcards generate from 政治/常识 rows, rate schedule, and user front wins', function () {
  const w = storeWorld();
  w.S._rows = {zz: [
    {key:'26国考#4#zz', mod:'zz', kd:'我国人民代表大会制度的根本组织原则', note:'民主集中制。', ans:'A', src:'26国考', q:4, type:'政治理论'}
  ], cs: [
    {key:'套题5#8#cs', mod:'cs', kd:'法律常识', note:'罪刑法定', ans:'B', src:'套题5', q:8, type:'法律'}
  ]};
  assert.equal(w.ingestCardsFromErr(), true);
  const zz = w.S.cards.items.filter(function (x) { return x.srcKey === '26国考#4#zz'; })[0];
  assert.equal(zz.front, '我国人民代表大会制度的根本组织原则是什么？');
  assert.match(zz.back, /民主集中制/);
  assert.equal(zz.deck, 'zz');
  const cs = w.S.cards.items.filter(function (x) { return x.srcKey === '套题5#8#cs'; })[0];
  assert.equal(cs.deck, 'cs:法律');
  assert.equal(w.csSubOf({type:'宪法', kd:'立法权限'}), '法律');
  // user override front
  zz.front = '我改过的正面';
  zz.ov = {front: 1};
  w.S._rows.zz[0].kd = '会被覆盖的新考点';
  w.ingestCardsFromErr();
  const zz2 = w.S.cards.items.filter(function (x) { return x.srcKey === '26国考#4#zz'; })[0];
  assert.equal(zz2.front, '我改过的正面');
  // SRS
  const t = w.today();
  assert.equal(w.cardTodayQueue().length, 2);
  w.cardRate(zz2, 'bad');
  assert.equal(zz2.due, w.addDays(t, 1));
  assert.equal(zz2.mastered, false);
  w.cardRate(cs, 'mast');
  assert.equal(cs.mastered, true);
  assert.equal(cs.due, w.addDays(t, 15));
  assert.equal(w.cardTodayQueue().length, 0);
});

test('cards merge and hasExtra', function () {
  const w = storeWorld();
  const local = {cards: {items: [{id:'c1', front:'本机', back:'a', upd:'2026-12-01T15:00:00.000Z', at:'2026-12-01T10:00:00.000Z'}]}};
  const cloud = {cards: {items: [{id:'c1', front:'云端', back:'a', upd:'2026-12-01T11:00:00.000Z', at:'2026-12-01T10:00:00.000Z'}, {id:'c2', front:'云新增', back:'b', upd:'2026-12-01T09:00:00.000Z'}]}};
  assert.equal(w.cardsHasExtra(local, cloud), true);
  const m = w.mergeCards(local.cards, cloud.cards);
  const c1 = m.items.filter(function (x) { return x.id === 'c1'; })[0];
  assert.equal(c1.front, '本机');
  assert.equal(m.items.length, 2);
});

test('dueSplit partitions 3-day and 7-day; ovTasks adds virtual due item; exam bits', function () {
  const w = storeWorld();
  w.S._due = [
    {k:3, r:{kd:'中心理解', src:'套题3', q:21, mod:'yy'}},
    {k:3, r:{kd:'削弱论证', src:'套题5', q:82, mod:'lj'}},
    {k:7, r:{kd:'法律常识', src:'26国考', q:8, mod:'cs'}}
  ];
  w.S._tasks = [{id:'t1', n:'花生省考一期套题_第04套', dur:120, k:'hi', done:false}];
  const d = w.dueSplit();
  assert.equal(d.n, 3);
  assert.equal(d.n3, 2);
  assert.equal(d.n7, 1);
  const todo = w.ovTasks();
  assert.equal(todo.n, 2);
  assert.equal(todo.done, 0);
  assert.ok(todo.tasks.some(function (t) { return t.virtual === 'due'; }));
  w.S.settings = {examDate:'2027-02-25', targetScore:75};
  w.S._lv = {avg:68.5, tier:'稳定'};
  const ex = w.ovExamBits();
  assert.equal(ex.ok, true);
  assert.equal(ex.target, 75);
  assert.equal(ex.days, 86);
  assert.equal(ex.lv.avg, 68.5);
});

test('backup, gist payload, saveAll and merge keys include vocab and cards', function () {
  assert.match(html, /vocab:S\.vocab,cards:S\.cards(?:,zzrecite:S\.zzrecite)?(?:,csmap:S\.csmap)?\}/);
  assert.match(html, /vocab:S\.vocab,cards:S\.cards(?:,zzrecite:S\.zzrecite)?(?:,csmap:S\.csmap)?,meta:\{lastBackup:/);
  assert.match(html, /vocab:rd\('vocab',\{\}\),cards:rd\('cards',\{\}(?:,zzrecite:rd\('zzrecite',\{\}\))?(?:,csmap:rd\('csmap',\{\}\))?/);
  assert.match(html, /vocab:mergeVocab\(localPack&&localPack\.vocab,cloudPack&&cloudPack\.vocab\)/);
  assert.match(html, /cards:mergeCards\(localPack&&localPack\.cards,cloudPack&&cloudPack\.cards\)(?:,zzrecite:mergeZz\(localPack&&localPack\.zzrecite,cloudPack&&cloudPack\.zzrecite\))?(?:,csmap:mergeCsmap\(localPack&&localPack\.csmap,cloudPack&&cloudPack\.csmap\))?/);
  assert.match(html, /vocabHasExtra\(local,cloud\)/);
  assert.match(html, /cardsHasExtra\(local,cloud\)/);
  assert.match(html, /\['settings','papers','errbooks','meta','ans','redo','marks','mast','qedit','day','ui','pet','mood','sucai','vocab','cards'(?:,'zzrecite')?(?:,'csmap')?\]/);
  assert.match(html, /S\.vocab=normVocab\(load\('vocab',\{\}\)\);S\.cards=normCards\(load\('cards',\{\}\)\);/);
  assert.match(html, /function parseVocab\(/);
  assert.match(html, /function vocabList\(/);
  assert.match(html, /function ingestVocabFromErr\(/);
  assert.match(html, /function ingestCardsFromErr\(/);
  assert.match(html, /vocabHtml\(it\)/);
  assert.match(html, /vocabHtml\(r\)/);
});

test('helpers exist for overview and fold; due/weak/exam cards still in the page', function () {
  assert.match(html, /function renderOverview\(/);
  assert.match(html, /function applyOvFold\(/);
  assert.match(html, /function ovStartDue\(/);
  assert.ok(html.indexOf('id="dueCard"') > 0);
  assert.ok(html.indexOf('id="weakCard"') > 0);
  assert.ok(html.indexOf('id="examCard"') > 0);
  assert.ok(html.indexOf('id="ovLower"') > 0);
});
