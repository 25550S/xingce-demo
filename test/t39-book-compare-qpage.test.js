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
  extractVar('STEM_QRE') +
  extractVar('MAT_OPEN') +
  'var SES=null;' +
  'function esc(s){return String(s==null?"":s).replace(/[&<>]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;"}[c]})}' +
  extractFn('splitStem') +
  extractFn('matKey') +
  extractFn('matIsOpen') +
  extractFn('matSetOpen') +
  extractFn('qMatWrap') +
  extractFn('qBody') +
  extractFn('causeBookId') +
  extractFn('parseCauseBookId') +
  extractFn('redoAcc') +
  extractFn('redoItemFile') +
  extractFn('bookCompareRows') +
  extractFn('bookCompareHtml') +
  'return {APP_VER:APP_VER,STEM_QRE:STEM_QRE,get MAT_OPEN(){return MAT_OPEN},set MAT_OPEN(v){MAT_OPEN=v},' +
  'get SES(){return SES},set SES(v){SES=v},' +
  'reset:function(){MAT_OPEN={};SES=null},' +
  'splitStem:splitStem,matKey:matKey,matIsOpen:matIsOpen,matSetOpen:matSetOpen,' +
  'qMatWrap:qMatWrap,qBody:qBody,causeBookId:causeBookId,parseCauseBookId:parseCauseBookId,' +
  'redoAcc:redoAcc,redoItemFile:redoItemFile,bookCompareRows:bookCompareRows,bookCompareHtml:bookCompareHtml};'
)();

test('APP_VER matches app-ver.json and is at least 2026120113', function () {
  assert.equal(api.APP_VER, appVer.appVer);
  assert.ok(api.APP_VER >= 2026120113);
  assert.match(html, new RegExp('var APP_VER=' + api.APP_VER + ';'));
  assert.match(html, /id="bookCard"/);
  assert.match(html, /function bookCompareRows\(/);
  assert.match(html, /function splitStem\(/);
  assert.match(html, /function matSetOpen\(/);
});

test('page keeps night/light hooks and figure packs on the question layout', function () {
  assert.match(html, /html\[data-theme="dark"\] \.mat/);
  assert.match(html, /html\[data-theme="dark"\] \.qfig/);
  assert.match(html, /\.q-zl/);
  assert.match(html, /\.q-seglab/);
  assert.match(html, /原题图/);
  assert.match(html, /function figMatHtml\(it,q,fi,key,open\)/);
  assert.match(html, /q-mat/);
  assert.match(html, /prwrap\.wide/);
});

// ---- material collapse / stem split ----

test('splitStem keeps short stems intact and splits long 言语 passages', function () {
  const short = api.splitStem('以下对应表述正确的有：');
  assert.equal(short.split, false);
  assert.equal(short.stem, '以下对应表述正确的有：');

  const passage = '新时代十年，我国文化建设取得历史性成就。从建成一批重大文化工程，到群众文化活动日益丰富，人们的精神文化生活再上新台阶。文段接着谈到乡村文明、公共文化服务和数字文化的协调发展，强调要以人民为中心推进文化繁荣。';
  const mid = api.splitStem(passage + '\n这段文字意在表达：');
  assert.equal(mid.split, true);
  assert.equal(mid.stem, '这段文字意在表达：');
  assert.match(mid.mat, /文化建设/);

  const fill = api.splitStem(passage + '\n填入画横线部分最恰当的一项是：');
  assert.equal(fill.split, true);
  assert.equal(fill.stem, '填入画横线部分最恰当的一项是：');

  const oneLine = api.splitStem(passage + '这段文字主要说明的是：');
  assert.equal(oneLine.split, true);
  assert.equal(oneLine.stem, '这段文字主要说明的是：');
  assert.match(oneLine.mat, /文化建设/);
});

test('matKey is stable for shared 资料材料 and unique per 言语 stem', function () {
  const a = {paper: '套题1', mod: 'zl', q: 111, key: '套题1#111#zl'};
  const b = {paper: '套题1', mod: 'zl', q: 112, key: '套题1#112#zl'};
  const mat = '表某市2022年工业六大行业主要经济指标' + '……'.repeat(20);
  const k1 = api.matKey(a, {mat: mat}, 'txt');
  const k2 = api.matKey(b, {mat: mat}, 'txt');
  assert.equal(k1, k2);
  const s1 = api.matKey({paper: '套题1', mod: 'yy', q: 52, key: '套题1#52#yy'}, {s: 'x'}, 'stem');
  const s2 = api.matKey({paper: '套题1', mod: 'yy', q: 53, key: '套题1#53#yy'}, {s: 'y'}, 'stem');
  assert.notEqual(s1, s2);
});

test('material collapse state defaults closed and is remembered, including shared keys', function () {
  api.reset();
  const key = 'mat:套题1:100:工业总产值';
  assert.equal(api.matIsOpen(key), false);
  assert.equal(api.matIsOpen(key, true), true, 'caller may request a default-open (desktop 资料)');
  api.matSetOpen(key, true);
  assert.equal(api.matIsOpen(key), true);
  assert.equal(api.matIsOpen(key, false), true, 'explicit state wins over default');
  api.SES = {matOpen: {}};
  assert.equal(api.matIsOpen(key), true, 'falls back to MAT_OPEN when session has no key');
  api.matSetOpen(key, false);
  assert.equal(api.matIsOpen(key), false);
  assert.equal(api.SES.matOpen[key], false);
  // a different material stays independent
  assert.equal(api.matIsOpen('mat:套题1:80:other'), false);
});

test('qBody puts material above options, and uses 资料 side-by-side class on a wide screen', function () {
  api.reset();
  const passage = '有个观点认为，城市治理既要看得见的设施，也要看不见的规则。公共服务、交通组织与邻里关系需要一起设计，才能让居民真正有获得感。这段讨论还提到社区议事、数字平台，以及如何把治理规则写进日常服务里。';
  const yy = api.qBody(
    {paper: '套题3', mod: 'yy', q: 55, key: '套题3#55#yy'},
    {s: passage + '\n这段文字意在表达：', o: ['A', 'B', 'C', 'D']},
    '<div class="opts">opts</div>'
  );
  assert.match(yy, /class="q-layout q-hasmat"/);
  assert.match(yy, /<details class="mat q-mat" data-matkey="/);
  assert.doesNotMatch(yy, /<details[^>]* open/);
  assert.match(yy, /<div class="stem pre q-stem">这段文字意在表达：<\/div>/);
  assert.match(yy, /城市治理/);
  assert.match(yy, /class="opts"/);
  // 题干 → 材料 → 选项
  assert.ok(yy.indexOf('q-stemcol') < yy.indexOf('q-matcol'));
  assert.ok(yy.indexOf('q-matcol') < yy.indexOf('q-qcol'));
  assert.ok(yy.indexOf('这段文字意在表达：') < yy.indexOf('q-matcol'));
  assert.ok(yy.indexOf('城市治理') > yy.indexOf('q-matcol'));
  assert.ok(yy.indexOf('class="opts"') > yy.indexOf('q-matcol'));

  const key = (yy.match(/data-matkey="([^"]+)"/) || [])[1];
  assert.ok(key);
  api.matSetOpen(key, true);
  const yyOpen = api.qBody(
    {paper: '套题3', mod: 'yy', q: 55, key: '套题3#55#yy'},
    {s: passage + '\n这段文字意在表达：', o: ['A', 'B', 'C', 'D']}
  );
  assert.match(yyOpen, /data-matkey="[^"]+" open/);

  const zl = api.qBody(
    {paper: '套题1', mod: 'zl', q: 111, key: '套题1#111#zl'},
    {s: '以下四项中，2022年六大行业合计在工业企业合计中占比最高的一项是：', mat: '一、根据所给材料，回答111～115 题。\n表某市 2022 年工业六大行业主要经济指标', o: ['工业总产值', '利润', '产值', '企业数']},
    '<div class="opts">opts</div>'
  );
  assert.match(zl, /class="q-layout q-hasmat"/);
  assert.doesNotMatch(zl, /q-zl/);
  assert.match(zl, /q-matcol/);
  assert.match(zl, /q-qcol/);
  assert.match(zl, /占比最高的一项是：/);
  assert.match(zl, /工业六大行业/);
  assert.ok(zl.indexOf('q-stemcol') < zl.indexOf('q-matcol'));
  assert.ok(zl.indexOf('q-matcol') < zl.indexOf('q-qcol'));
  assert.ok(zl.indexOf('占比最高的一项是：') < zl.indexOf('q-matcol'));
  assert.ok(zl.indexOf('工业六大行业') > zl.indexOf('q-matcol'));
  assert.ok(zl.indexOf('class="opts"') > zl.indexOf('q-matcol'));

  const prev = global.window;
  global.window = {innerWidth: 1200};
  try {
    const zlWide = api.qBody(
      {paper: '套题1', mod: 'zl', q: 111, key: '套题1#111#zl'},
      {s: '以下四项中，2022年六大行业合计在工业企业合计中占比最高的一项是：', mat: '一、根据所给材料，回答111～115 题。\n表某市 2022 年工业六大行业主要经济指标', o: ['工业总产值', '利润', '产值', '企业数']},
      '<div class="opts">opts</div>'
    );
    assert.match(zlWide, /class="q-layout q-zl q-hasmat"/);
    assert.ok(zlWide.indexOf('q-matcol') < zlWide.indexOf('q-qcol'));
    assert.match(zlWide, /占比最高的一项是：/);
  } finally {
    if (prev === undefined) delete global.window;
    else global.window = prev;
  }
});

// ---- 错题本对照 ----

test('bookCompareRows uses one row per 错题本 and reports accuracy plus due-redo count', function () {
  const books = [
    {id: 'yy::选词填空错题本.xlsx', label: '选词填空', mod: 'yy', file: '选词填空错题本.xlsx'},
    {id: 'yy::中心理解错题本.xlsx', label: '中心理解', mod: 'yy', file: '中心理解错题本.xlsx'},
    {id: 'zl::资料分析错题本.xlsx', label: '资料分析', mod: 'zl', file: '资料分析错题本.xlsx'}
  ];
  const due = [
    {r: {mod: 'yy', file: '选词填空错题本.xlsx'}},
    {r: {mod: 'yy', file: '选词填空错题本.xlsx'}},
    {r: {mod: 'zl', file: '资料分析错题本.xlsx'}}
  ];
  const redo = [
    {items: [
      {mod: 'yy', file: '选词填空错题本.xlsx', ans: 'A', ch: 'A'},
      {mod: 'yy', file: '选词填空错题本.xlsx', ans: 'B', ch: 'C'},
      {mod: 'yy', file: '中心理解错题本.xlsx', ans: 'A', ch: 'A'},
      {mod: 'yy', file: '中心理解错题本.xlsx', ans: 'B', ch: 'A'},
      {mod: 'yy', file: '中心理解错题本.xlsx', ans: 'C', ch: 'C'}
    ]}
  ];
  const rows = api.bookCompareRows({books: books, due: due, redo: redo});
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(function (r) { return r.label; }), ['选词填空', '中心理解', '资料分析']);
  assert.equal(rows[0].dueN, 2);
  assert.equal(rows[1].dueN, 0);
  assert.equal(rows[2].dueN, 1);
  assert.equal(rows[0].acc, 50);
  assert.equal(rows[1].acc, 66.7);
  assert.equal(rows[2].acc, null);
  // not six modules
  assert.equal(rows.filter(function (r) { return r.mod === 'yy'; }).length, 2);
});

test('bookCompareHtml renders a compact row per book with jump hooks', function () {
  const h = api.bookCompareHtml([
    {id: 'yy::选词填空错题本.xlsx', label: '选词填空', acc: 50, dueN: 2},
    {id: 'zl::资料分析错题本.xlsx', label: '资料分析', acc: null, dueN: 0}
  ]);
  assert.match(h, /错题本对照/);
  assert.match(h, /id="bookCompare"/);
  assert.match(h, /data-bc-row="yy::选词填空错题本.xlsx"/);
  assert.match(h, /data-bc="yy::选词填空错题本.xlsx"/);
  assert.match(h, /data-bc-go="yy::选词填空错题本.xlsx"/);
  assert.match(h, />选词填空</);
  assert.match(h, /50%<\/b> 正确率/);
  assert.match(h, /暂无重做/);
  assert.match(h, /<b class="on">2<\/b> 道待重做/);
  assert.equal((h.match(/class="bc-row"/g) || []).length, 2);
  const empty = api.bookCompareHtml([]);
  assert.match(empty, /导入错题本后/);
  assert.doesNotMatch(empty, /id="bookCompare"/);
});

test('tapping a book is wired to 错题统计 or practice', function () {
  const fn = extractFn('renderBookCompare') + extractFn('goBookStat') + extractFn('goBookPractice');
  assert.match(fn, /goBookStat/);
  assert.match(fn, /goBookPractice/);
  assert.match(fn, /go\('errs'\)/);
  assert.match(fn, /startSession/);
  assert.match(fn, /curErrMod/);
  assert.match(html, /renderBookCompare\(\)/);
});
