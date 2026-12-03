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
  'function figEsc(s){return esc(s)}' +
  'function figBox(){return "<div class=qfig data-fig></div>"}' +
  extractFn('splitStem') +
  extractFn('matKey') +
  extractFn('matIsOpen') +
  extractFn('qMatWrap') +
  extractFn('figMatHtml') +
  extractFn('qBody') +
  'return {APP_VER:APP_VER,qMatWrap:qMatWrap,figMatHtml:figMatHtml,qBody:qBody};'
)();

test('APP_VER is at least 2026120308 and matches app-ver.json', function () {
  assert.ok(api.APP_VER >= 2026120308);
  assert.equal(appVer.appVer, api.APP_VER);
  assert.match(html, new RegExp('var APP_VER=' + api.APP_VER + ';'));
  assert.match(html, /\{ver:2026120308,items:\[/);
});

test('material wrappers have no fold/collapse markup', function () {
  const wrap = api.qMatWrap('<div class="pre">材料正文段落</div>', 'mat:k', false, false);
  assert.match(wrap, /class="mat q-mat"/);
  assert.match(wrap, /<div class="q-seglab">材料<\/div>/);
  assert.match(wrap, /材料正文段落/);
  assert.doesNotMatch(wrap, /<details/);
  assert.doesNotMatch(wrap, /<summary/);
  assert.doesNotMatch(wrap, /点击展开/);

  const fig = api.figMatHtml({paper: '套题1', mod: 'zl', q: 111}, {mat: '根据下表回答问题'}, {m: 1, p: 'p', mk: 'm1'}, 'fig:k', false);
  assert.match(fig, /class="mat matimg qfigw q-mat"/);
  assert.match(fig, /<div class="q-seglab">材料<\/div>/);
  assert.match(fig, /根据下表回答问题/);
  assert.doesNotMatch(fig, /<details/);
  assert.doesNotMatch(fig, /点击展开/);
});

test('qBody shows 言语 and 资料 material above options, already expanded', function () {
  const passage = '有个观点认为，城市治理既要看得见的设施，也要看不见的规则。公共服务、交通组织与邻里关系需要一起设计，才能让居民真正有获得感。这段讨论还提到社区议事、数字平台，以及如何把治理规则写进日常服务里。';
  const yy = api.qBody(
    {paper: '套题3', mod: 'yy', q: 55, key: '套题3#55#yy'},
    {s: passage + '\n这段文字意在表达：', o: ['A', 'B', 'C', 'D']},
    '<div class="opts"><div class="opt"><b>A</b><span>选项甲</span></div></div>'
  );
  assert.doesNotMatch(yy, /<details/);
  assert.ok(yy.indexOf('q-matcol') < yy.indexOf('q-qcol'));
  assert.ok(yy.indexOf('城市治理') < yy.indexOf('选项甲'));
  assert.ok(yy.indexOf('材料') < yy.indexOf('这段文字意在表达：'));

  const zl = api.qBody(
    {paper: '套题1', mod: 'zl', q: 111, key: '套题1#111#zl'},
    {s: '以下四项中占比最高的一项是：', mat: '一、根据所给材料，回答111～115 题。\n表某市 2022 年工业六大行业主要经济指标', o: ['工业总产值']},
    '<div class="opts"><div class="opt"><b>A</b><span>工业总产值</span></div></div>'
  );
  assert.match(zl, /q-zl/);
  assert.doesNotMatch(zl, /<details/);
  assert.ok(zl.indexOf('q-matcol') < zl.indexOf('q-qcol'));
  assert.ok(zl.indexOf('工业六大行业') < zl.indexOf('工业总产值'));
  assert.ok(zl.indexOf('根据所给材料') < zl.indexOf('占比最高的一项是：'));
});

test('CSS no longer folds or reorders material below the question', function () {
  assert.doesNotMatch(html, /\.q-zl \.q-qcol\{order:1\}/);
  assert.doesNotMatch(html, /\.q-zl \.q-matcol\{order:2\}/);
  assert.doesNotMatch(html, /grid-template-columns:minmax\(0,1\.15fr\) minmax\(0,\.95fr\)/);
  assert.match(html, /\.mat\{[^}]*max-height:none;overflow:visible/);
  // leftover fold chrome for 资料 should be gone
  assert.doesNotMatch(html, /材料（点击展开）/);
  assert.doesNotMatch(html, /材料（原题图，点击展开）/);
});
