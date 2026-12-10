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

test('APP_VER is 2026121002 and matches app-ver.json', function () {
  const m = html.match(/var APP_VER=(\d+);/);
  assert.equal(+m[1], 2026121002);
  assert.equal(verFile.appVer, 2026121002);
  assert.match(html, /政治理论改为 2026年11月时政学习页/);
});

test('UI has 错题词语辨析 and 新增辨析组', function () {
  assert.match(html, /id="vb_disc"/);
  assert.match(html, /id="vb_add_grp"/);
  assert.match(html, /错题词语辨析/);
  assert.match(html, /这组对了/);
  assert.match(html, /还是混了/);
  assert.match(html, /辨析重点/);
});

const api = new Function(
  'var S={vocab:{items:[],groups:[]},marks:{m:{},tags:[]},errbooks:{yy:{}}};' +
  'function uid(){return "id"+Math.random().toString(16).slice(2)}' +
  'function today(){return "2026-12-09"}' +
  'function addDays(d,n){var a=d.split("-");var dt=new Date(+a[0],+a[1]-1,+a[2]+n);function p(x){return(x<10?"0":"")+x}return dt.getFullYear()+"-"+p(dt.getMonth()+1)+"-"+p(dt.getDate())}' +
  'function parseWhen(s){return Date.parse(s||0)||0}' +
  'function toast(){}' +
  'function save(){}' +
  'function mk(key){return S.marks.m[key]||{}}' +
  extractFn('vocabNorm') +
  extractFn('vocabKindOf') +
  extractFn('isConjWord') +
  extractFn('normVocabItem') +
  extractFn('normVocabGroup') +
  extractFn('normVocab') +
  extractFn('vocabItems') +
  extractFn('vocabGroups') +
  extractFn('mergeVocab') +
  extractFn('vocabImpId') +
  extractFn('vocabFindByWord') +
  extractFn('vocabSplitParts') +
  extractFn('vocabIsXcRow') +
  extractFn('vocabGroupPartsFromRow') +
  extractFn('vocabGroupIdFromKey') +
  extractFn('vocabSrcLabel') +
  extractFn('vocabEnsureWordItem') +
  extractFn('vocabUpsertGroupFromRow') +
  extractFn('vocabFindGroup') +
  extractFn('vocabSaveGroup') +
  extractFn('vocabDiscDueGap') +
  extractFn('vocabDiscIsDue') +
  extractFn('vocabDiscOrder') +
  extractFn('vocabBumpWordWrong') +
  extractFn('vocabDiscRate') +
  extractFn('vocabDiscOnRedo') +
  'return {S:S,normVocab:normVocab,mergeVocab:mergeVocab,vocabSplitParts:vocabSplitParts,vocabGroupPartsFromRow:vocabGroupPartsFromRow,vocabIsXcRow:vocabIsXcRow,vocabUpsertGroupFromRow:vocabUpsertGroupFromRow,vocabDiscOrder:vocabDiscOrder,vocabDiscRate:vocabDiscRate,vocabDiscOnRedo:vocabDiscOnRedo,vocabDiscIsDue:vocabDiscIsDue,vocabGroups:vocabGroups,vocabItems:vocabItems,vocabFindByWord:vocabFindByWord};'
)();

test('group keeps multiple idioms together from raw cells', function () {
  const parts = api.vocabGroupPartsFromRow({
    word: '',
    idiom: '礼尚往来，守望相助，互通有无，和衷共济',
    note: '修饰经济联系，与互利共赢并列',
    src: '四川26省考', q: 21, key: '四川26省考#21#yy',
    grp: '选词填空', file: '选词填空错题本.xlsx'
  });
  assert.deepEqual(parts.map(p => p.word), ['礼尚往来','守望相助','互通有无','和衷共济']);
  assert.ok(parts.every(p => p.kind === '成语'));
  assert.equal(api.vocabIsXcRow({grp:'选词填空'}), true);
  assert.equal(api.vocabIsXcRow({file:'中心理解错题本.xlsx', grp:'中心理解', word:''}), false);
});

test('upsert group stores whole note as 辨析重点', function () {
  api.S.vocab = api.normVocab({items:[], groups:[]});
  const note = 'a 礼尚往来偏人情\nb 守望相助面对困难\nc 互通有无交换余缺\nd 和衷共济共渡难关';
  const g = api.vocabUpsertGroupFromRow({
    idiom: '礼尚往来，守望相助，互通有无，和衷共济',
    word: '', note: note, src: '四川26省考', q: 21,
    key: '四川26省考#21#yy', grp: '选词填空', file: '选词填空错题本.xlsx'
  });
  assert.equal(g.words.length, 4);
  assert.equal(g.note, note);
  assert.equal(g.id, 'grp:imp:四川26省考#21#yy');
});

test('disc order: never done first; same-day due prefers higher weight', function () {
  const groups = [
    {id:'a', words:['甲'], weight:1, st:0, last:'2026-12-08', mastered:false},
    {id:'b', words:['乙'], weight:5, st:0, last:'2026-12-08', mastered:false},
    {id:'c', words:['丙'], weight:9, st:0, last:'', mastered:false},
    {id:'d', words:['丁'], weight:99, st:2, last:'2026-12-08', mastered:false}
  ].map(x => api.normVocab({groups:[x], items:[]}).groups[0]);
  // today 2026-12-09: a due (gap1), b due, c fresh due, d not due (gap7 from Dec8)
  const ordered = api.vocabDiscOrder(groups).map(g => g.id);
  assert.equal(ordered[0], 'c'); // never reviewed first among due
  const dueIds = ordered.filter(id => id !== 'd');
  assert.deepEqual(dueIds.slice(0,3).sort(), ['a','b','c'].sort());
  // among non-fresh due a vs b, higher weight first when both due and not fresh
  const ab = api.vocabDiscOrder(groups.filter(g => g.id==='a'||g.id==='b')).map(g=>g.id);
  assert.deepEqual(ab, ['b','a']);
  assert.ok(!api.vocabDiscIsDue(groups.filter(g=>g.id==='d')[0]));
});

test('redo wrong bumps weight and each word wrongN once; mark-only bumps weight', function () {
  api.S.vocab = api.normVocab({items:[], groups:[]});
  api.S.marks = {m:{}, tags:[]};
  const row = {
    key:'四川26省考#21#yy', paper:'四川26省考', q:21, mod:'yy',
    file:'选词填空错题本.xlsx', grp:'选词填空',
    idiom:'礼尚往来，守望相助，互通有无，和衷共济', word:'', note:'整段笔记',
    ans:'C', ch:'A'
  };
  api.vocabDiscOnRedo({items:[row]});
  let g = api.vocabGroups()[0];
  assert.equal(g.weight, 1);
  assert.equal(g.st, 0);
  assert.equal(g.last, '2026-12-09');
  assert.equal(g.note, '整段笔记');
  g.words.forEach(w => {
    const it = api.vocabFindByWord(api.vocabItems(), w);
    assert.equal(it.wrongN, 1);
  });
  // wrong + marked => only once
  api.S.marks.m[row.key] = {s:1, t:[]};
  api.vocabDiscOnRedo({items:[row]});
  g = api.vocabGroups()[0];
  assert.equal(g.weight, 2);
  assert.equal(api.vocabFindByWord(api.vocabItems(), '礼尚往来').wrongN, 2);

  // mark only, not wrong
  row.ch = 'C';
  api.vocabDiscOnRedo({items:[row]});
  g = api.vocabGroups()[0];
  assert.equal(g.weight, 3);
  assert.equal(api.vocabFindByWord(api.vocabItems(), '礼尚往来').wrongN, 2);
});

test('这组对了 / 还是混了 update interval state', function () {
  api.S.vocab = api.normVocab({items:[], groups:[{id:'grp:1', words:['甲','乙'], note:'重点', weight:0, st:0, last:''}]});
  api.vocabDiscRate('grp:1', true);
  let g = api.vocabGroups()[0];
  assert.equal(g.st, 1);
  assert.equal(g.last, '2026-12-09');
  api.vocabDiscRate('grp:1', true);
  g = api.vocabGroups()[0];
  assert.equal(g.st, 2);
  api.vocabDiscRate('grp:1', false);
  g = api.vocabGroups()[0];
  assert.equal(g.st, 0);
});

test('mergeVocab keeps groups and new item fields', function () {
  const a = api.normVocab({items:[{id:'i1', word:'甲', wrongN:2, flagged:true, upd:'2026-12-09T10:00:00.000Z'}], groups:[{id:'g1', words:['甲','乙'], note:'n', weight:3, upd:'2026-12-09T10:00:00.000Z'}]});
  const b = api.normVocab({items:[{id:'i1', word:'甲', wrongN:1, flagged:false, upd:'2026-12-08T10:00:00.000Z'}], groups:[{id:'g1', words:['甲'], note:'old', weight:1, upd:'2026-12-08T10:00:00.000Z'}]});
  const m = api.mergeVocab(a, b);
  assert.equal(m.items[0].wrongN, 2);
  assert.equal(m.items[0].flagged, true);
  assert.equal(m.groups[0].words.length, 2);
  assert.equal(m.groups[0].weight, 3);
  assert.equal(m.groups[0].note, 'n');
});
