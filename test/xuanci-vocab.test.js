const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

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
  extractVar('CAT_EXCL') +
  'function subName(fn){var s=fn.replace(/\\.[^.]+$/,"").replace(/^out\\d*_/,"");var i=s.indexOf("错题本");return i>0?s.slice(0,i):s}' +
  extractFn('autoGrp') +
  'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}' +
  extractFn('vocabHtml') +
  'function cellStr(v,max){if(v==null)return"";if(typeof v==="number")return String(v);return String(v).trim().slice(0,max||60)}' +
  'function parseVocab(hdr,row){var wordJ=hdr.findIndex(function(h){return /^(词语|词汇)(\\/成语)?$/.test(h)||h==="词语或成语"});var idiomJ=hdr.findIndex(function(h){return /^成语$/.test(h)});var meanJ=hdr.findIndex(function(h){return /^释义$/.test(h)});var mixJ=hdr.findIndex(function(h){return /易混/.test(h)});return{word:wordJ>=0?cellStr(row[wordJ],80):"",idiom:idiomJ>=0?cellStr(row[idiomJ],80):"",mean:meanJ>=0?cellStr(row[meanJ],300):"",mix:mixJ>=0?cellStr(row[mixJ],200):""}}' +
  'return {CAT_EXCL:CAT_EXCL,autoGrp:autoGrp,subName:subName,vocabHtml:vocabHtml,parseVocab:parseVocab};'
)();

test('CAT_EXCL skips 词语/成语/释义/易混 so they are not treated as 考点 columns', function () {
  assert.match(api.CAT_EXCL.source, /词语/);
  assert.match(api.CAT_EXCL.source, /成语/);
  assert.match(api.CAT_EXCL.source, /释义/);
  assert.match(api.CAT_EXCL.source, /易混/);
  assert.ok(api.CAT_EXCL.test('词语'));
  assert.ok(api.CAT_EXCL.test('成语'));
  assert.ok(api.CAT_EXCL.test('词语/成语'));
  assert.ok(api.CAT_EXCL.test('释义'));
  assert.ok(api.CAT_EXCL.test('易混词'));
  assert.ok(!api.CAT_EXCL.test('题型'));
  assert.ok(!api.CAT_EXCL.test('具体考点'));
  assert.ok(!api.CAT_EXCL.test('大类'));
});

test('autoGrp classifies 选词填空 book under 言语, and keeps 中心 books unchanged', function () {
  assert.equal(api.autoGrp('yy', '选词填空错题本.xlsx'), '选词填空');
  assert.equal(api.autoGrp('yy', '选词填空错题本_精简联动版.xlsx'), '选词填空');
  assert.equal(api.autoGrp('yy', '逻辑填空专项.xlsx'), '选词填空');
  assert.equal(api.autoGrp('yy', '中心理解错题本_来源补全.xlsx'), '中心理解');
  assert.equal(api.autoGrp('yy', '非中心理解错题本_来源补全.xlsx'), '非中心理解');
  assert.equal(api.autoGrp('yy', '言语理解其他.xlsx'), '其他');
  assert.equal(api.autoGrp('lj', '逻辑判断错题本.xlsx'), '逻辑判断');
});

test('parseVocab reads 词语/成语/释义/易混词 and stays empty for old headers', function () {
  const hdr = ['日期','来源','题型','具体考点','错因归类','复盘笔记','正确选项','错误选项','词语','成语','释义','易混词'];
  const row = ['2026-12-01','套题3（21）','成语辨析','望文生义','对象误用','空格前后是反义','B','C','汲取','闻风而动','听到消息立即行动','闻风丧胆'];
  assert.deepEqual(api.parseVocab(hdr, row), {word:'汲取', idiom:'闻风而动', mean:'听到消息立即行动', mix:'闻风丧胆'});

  const combined = ['日期','来源','题型','词语/成语','释义','易混词'];
  assert.deepEqual(api.parseVocab(combined, ['2026-12-01','套题1（5）','实词辨析','苛责','过分责备','苛求']), {word:'苛责', idiom:'', mean:'过分责备', mix:'苛求'});

  const oldHdr = ['日期','来源','大类','题型','具体考点','错因归类','复盘笔记'];
  const oldRow = ['2026-12-01','套题3（5）','词语辨析','实词辨析','近义实词','近义未辨侧重点','笔记'];
  assert.deepEqual(api.parseVocab(oldHdr, oldRow), {word:'', idiom:'', mean:'', mix:''});
});

test('vocabHtml renders tags and escapes, and is empty without vocab', function () {
  assert.equal(api.vocabHtml({}), '');
  assert.equal(api.vocabHtml(null), '');
  const htmlOut = api.vocabHtml({word:'汲取', idiom:'闻风而动', mean:'立即行动', mix:'闻风丧胆'});
  assert.match(htmlOut, /<span class="tag">词语<\/span> 汲取/);
  assert.match(htmlOut, /<span class="tag">成语<\/span> 闻风而动/);
  assert.match(htmlOut, /释义：立即行动/);
  assert.match(htmlOut, /易混词：闻风丧胆/);
  const esc = api.vocabHtml({word:'A<B', mean:'x&y'});
  assert.match(esc, /A&lt;B/);
  assert.match(esc, /x&amp;y/);
  assert.ok(!esc.includes('<B'));
});

test('vocabList helper exists and startSession / errRows / gist payload keep the new fields', function () {
  assert.match(html, /function vocabList\(/);
  assert.match(html, /function vocabHtml\(/);
  assert.match(html, /word:wordJ>=0\?cellStr\(row\[wordJ],80\):''/);
  assert.match(html, /idiom:idiomJ>=0\?cellStr\(row\[idiomJ],80\):''/);
  assert.match(html, /word:r\.word\|\|'',idiom:r\.idiom\|\|'',mean:r\.mean\|\|'',mix:r\.mix\|\|''/);
  assert.match(html, /word:it\.word\|\|'',idiom:it\.idiom\|\|'',mean:it\.mean\|\|'',mix:it\.mix\|\|''/);
  assert.match(html, /vocabHtml\(it\)/);
  assert.match(html, /vocabHtml\(r\)/);
  // grouping UI
  assert.match(html, /\['中心理解','非中心理解','选词填空','其他'\]/);
});

test('vocabList returns unique words/idioms from 言语 error rows for later 积累本 wiring', function () {
  // standalone vocabList against a stub errRows
  const vocabList = new Function(
    'errRows',
    extractFn('vocabList') +
    '; return vocabList;'
  )(function (mk, filter) {
    assert.equal(mk, 'yy');
    assert.equal(filter, 'all');
    return [
      {word:'汲取、吸收', idiom:'闻风而动', mean:'听到消息立即行动', mix:'闻风丧胆', src:'套题3', q:21, d:'2026-11-01', kd:'成语辨析', cause:'望文生义', note:'', file:'选词填空错题本.xlsx', key:'套题3#21#yy'},
      {word:'汲取', idiom:'', mean:'取得', mix:'', src:'套题4', q:8, d:'2026-11-02', kd:'实词辨析', cause:'近义未辨侧重点', note:'', file:'选词填空错题本.xlsx', key:'套题4#8#yy'},
      {word:'', idiom:'', mean:'', mix:'', src:'套题5', q:1, d:'2026-11-03', kd:'中心理解', cause:'主体判断', note:'', file:'中心理解错题本.xlsx', key:'套题5#1#yy'}
    ];
  });
  const list = vocabList('yy');
  const words = list.map(function (x) { return x.kind + ':' + x.word; });
  assert.deepEqual(words, ['成语:闻风而动', '词语:汲取', '词语:吸收']);
  const ji = list.filter(function (x) { return x.word === '汲取'; })[0];
  assert.equal(ji.kind, '词语');
  assert.equal(ji.mean, '听到消息立即行动');
  assert.equal(list.filter(function (x) { return x.word === '汲取'; }).length, 1);
  const cy = list.filter(function (x) { return x.word === '闻风而动'; })[0];
  assert.equal(cy.kind, '成语');
  assert.equal(cy.mix, '闻风丧胆');
  assert.equal(cy.src, '套题3');
});
