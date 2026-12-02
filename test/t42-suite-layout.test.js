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

const appVer = +(html.match(/var APP_VER=(\d+);/) || [])[1];

test('APP_VER matches app-ver.json and is higher than 2026120121', function () {
  assert.ok(appVer);
  assert.equal(appVer, verFile.appVer);
  assert.ok(appVer > 2026120121);
});

test('DEF_LAYOUT stays 国考地市级 default ranges', function () {
  const def = new Function(extractVar('DEF_LAYOUT') + 'return DEF_LAYOUT;')();
  assert.equal(def.zz.r, '1-20');
  assert.equal(def.cs.r, '21-35');
  assert.equal(def.yy.r, '36-65');
  assert.equal(def.sl.r, '66-75');
  assert.equal(def.lj.r, '76-110');
  assert.equal(def.zl.r, '111-130');
  assert.equal(def.zz.t, 20);
  assert.equal(def.cs.t, 15);
});

function taggedPaper(ranges) {
  const qs = {};
  Object.keys(ranges).forEach(function (m) {
    const r = ranges[m];
    for (let n = r[0]; n <= r[1]; n++) qs[n] = {m: m, s: '', o: ['', '', '', '']};
  });
  return {name: '四川26省考', qs: qs, count: Object.keys(qs).length};
}

function loadApi(opts) {
  opts = opts || {};
  const src = extractVar('DEF_LAYOUT') +
    extractVar('MODS') +
    extractVar('DEF_RULE') +
    'var QB=' + JSON.stringify(opts.QB || {}) + ';' +
    'var S={settings:{layout:JSON.parse(JSON.stringify(DEF_LAYOUT)),rangeCheck:true,zx:DEF_RULE.zx,alias:""}};' +
    extractFn('zxWords') +
    extractFn('aliasList') +
    extractFn('normName') +
    extractFn('deriveLayout') +
    extractFn('layoutOf') +
    extractFn('modRange') +
    extractFn('outOfRange') +
    extractFn('classify') +
    extractFn('classifyRow') +
    'return {QB:QB,S:S,DEF_LAYOUT:DEF_LAYOUT,deriveLayout:deriveLayout,layoutOf:layoutOf,modRange:modRange,outOfRange:outOfRange,classify:classify,classifyRow:classifyRow};';
  return new Function(src)();
}

const SC_RANGES = {zz: [1, 10], cs: [11, 20], yy: [21, 45], sl: [46, 55], lj: [56, 85], zl: [86, 100]};

test('imported paper with module tags but no layout classifies 常识 11-20 as 套卷', function () {
  const paper = taggedPaper(SC_RANGES);
  assert.equal(paper.layout, undefined);
  const api = loadApi({QB: {'四川26省考': paper}});
  assert.deepEqual(api.modRange('cs', '四川26省考'), [11, 20]);
  assert.deepEqual(api.modRange('zz', '四川26省考'), [1, 10]);
  assert.deepEqual(api.modRange('yy', '四川26省考'), [21, 45]);
  assert.deepEqual(api.modRange('sl', '四川26省考'), [46, 55]);
  assert.deepEqual(api.modRange('lj', '四川26省考'), [56, 85]);
  assert.deepEqual(api.modRange('zl', '四川26省考'), [86, 100]);
  assert.equal(api.classifyRow('四川26省考', 11, 'cs'), 'paper');
  assert.equal(api.classifyRow('四川26省考', 16, 'cs'), 'paper');
  assert.equal(api.classifyRow('四川26省考', 19, 'cs'), 'paper');
  assert.equal(api.classifyRow('四川26省考', 20, 'cs'), 'paper');
  assert.equal(api.outOfRange('cs', 11, '四川26省考'), false);
  assert.equal(api.classifyRow('四川26省考', 21, 'yy'), 'paper');
  assert.equal(api.classifyRow('四川26省考', 47, 'sl'), 'paper');
  assert.equal(api.classifyRow('四川26省考', 58, 'lj'), 'paper');
  const L = api.layoutOf('四川26省考');
  assert.equal(L.cs.t, 10);
  assert.equal(L.cs.r, '11-20');
  assert.equal(L.cs.s, api.DEF_LAYOUT.cs.s);
  assert.notEqual(L.cs.r, api.DEF_LAYOUT.cs.r);
});

test('国考 default still marks 常识 11 as out of range when no paper layout exists', function () {
  const api = loadApi({QB: {}});
  assert.deepEqual(api.modRange('cs', '四川26省考'), [21, 35]);
  assert.equal(api.outOfRange('cs', 11, '四川26省考'), true);
  assert.equal(api.classifyRow('四川26省考', 11, 'cs'), 'zx');
  assert.equal(api.classifyRow('四川26省考', 19, 'cs'), 'zx');
  assert.equal(api.classifyRow('四川26省考', 25, 'cs'), 'paper');
  assert.equal(api.classifyRow('26国考', 25, 'cs'), 'paper');
  assert.deepEqual(api.S.settings.layout.cs.r, '21-35');
  assert.deepEqual(api.DEF_LAYOUT.cs.r, '21-35');
});

test('explicit layout on a paper still wins over module-tag derivation', function () {
  const paper = taggedPaper(SC_RANGES);
  paper.layout = {
    zz: {t: 20, s: 0.8, r: '1-20'},
    cs: {t: 15, s: 0.6, r: '21-35'},
    yy: {t: 30, s: 0.8, r: '36-65'},
    sl: {t: 10, s: 0.7, r: '66-75'},
    lj: {t: 35, s: 0.8, r: '76-110'},
    zl: {t: 20, s: 0.8, r: '111-130'}
  };
  const api = loadApi({QB: {'四川26省考': paper}});
  assert.deepEqual(api.modRange('cs', '四川26省考'), [21, 35]);
  assert.equal(api.classifyRow('四川26省考', 11, 'cs'), 'zx');
  assert.equal(api.classifyRow('四川26省考', 25, 'cs'), 'paper');
  assert.equal(api.layoutOf('四川26省考').cs.r, '21-35');

  const other = taggedPaper({cs: [21, 35]});
  other.layout = {cs: {t: 10, s: 0.6, r: '11-20'}};
  const api2 = loadApi({QB: {'自定义卷': other}});
  assert.deepEqual(api2.modRange('cs', '自定义卷'), [11, 20]);
  assert.equal(api2.classifyRow('自定义卷', 11, 'cs'), 'paper');
  assert.equal(api2.classifyRow('自定义卷', 25, 'cs'), 'zx');
});

test('parsePaperTxt persists derived layout on the stored paper object', function () {
  const src = extractVar('DEF_LAYOUT') +
    extractVar('MODS') +
    extractVar('MODMAP') +
    extractFn('deriveLayout') +
    extractFn('parsePaperTxt') +
    'return {parsePaperTxt:parsePaperTxt,DEF_LAYOUT:DEF_LAYOUT};';
  const api = new Function(src)();
  const txt = [
    '四川26省考',
    '======= 第一部分  政治理论  （共10题） =======',
    '【第9题】',
    '政治题干',
    'A. 甲',
    'B. 乙',
    'C. 丙',
    'D. 丁',
    '======= 第二部分  常识判断  （共10题） =======',
    '【第11题】',
    '常识题干一',
    'A. 甲',
    'B. 乙',
    'C. 丙',
    'D. 丁',
    '【第19题】',
    '常识题干二',
    'A. 甲',
    'B. 乙',
    'C. 丙',
    'D. 丁',
    '======= 第三部分  言语理解与表达  （共25题） =======',
    '【第21题】',
    '选词题干',
    'A. 甲',
    'B. 乙',
    'C. 丙',
    'D. 丁'
  ].join('\n');
  const pp = api.parsePaperTxt(txt, '四川26省考.txt');
  assert.equal(pp.name, '四川26省考');
  assert.ok(pp.layout);
  assert.equal(pp.layout.zz.r, '9-9');
  assert.equal(pp.layout.cs.r, '11-19');
  assert.equal(pp.layout.yy.r, '21-21');
  assert.equal(pp.layout.cs.t, 2);
  assert.equal(pp.layout.zz.s, api.DEF_LAYOUT.zz.s);
  assert.equal(pp.qs[11].m, 'cs');
  assert.equal(pp.qs[21].m, 'yy');
});
