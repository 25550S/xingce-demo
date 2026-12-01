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
  extractVar('DEF_TAGS') +
  'function ymd(d){function pad(n){return(n<10?"0":"")+n}return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}' +
  'function addDays(s,n){var p=s.split("-");var d=new Date(+p[0],+p[1]-1,+p[2]);d.setDate(d.getDate()+n);return ymd(d)}' +
  extractFn('ensureTags') + extractFn('daysUntil') + extractFn('clampInt') + extractFn('dailyGoal') +
  extractFn('weekStart') + extractFn('weekBounds') + extractFn('inRange') + extractFn('attDay') +
  extractFn('kdClean') + extractFn('rowType') + extractFn('redoAcc') + extractFn('buildWeekReport') +
  extractFn('filterMarked') + extractFn('pickSimilar') +
  'return {DEF_TAGS:DEF_TAGS,ensureTags:ensureTags,daysUntil:daysUntil,dailyGoal:dailyGoal,weekStart:weekStart,weekBounds:weekBounds,kdClean:kdClean,rowType:rowType,redoAcc:redoAcc,buildWeekReport:buildWeekReport,filterMarked:filterMarked,pickSimilar:pickSimilar};'
)();

test('default tags include 易混, 秒杀技巧, 必背 and keep custom tags', function () {
  assert.deepEqual(api.DEF_TAGS, ['易混', '秒杀技巧', '必背', '再看']);
  assert.deepEqual(api.ensureTags(null), api.DEF_TAGS);
  assert.deepEqual(api.ensureTags(['易混', '再看']), api.DEF_TAGS);
  assert.deepEqual(api.ensureTags(['自定义', '易混']), ['易混', '秒杀技巧', '必背', '再看', '自定义']);
});

test('normMarks in the app always injects the new default tags', function () {
  assert.match(html, /function ensureTags\(/);
  assert.match(html, /function normMarks\(m\)/);
  assert.match(html, /tags:ensureTags\(m\.tags\)/);
  assert.match(html, /id="g_tag"/);
  assert.match(html, /id="r_markFilter"/);
  assert.match(html, /id="r_goMark"/);
  assert.match(html, /按当前筛选组卷/);
});

test('daysUntil is calendar days and rejects bad dates', function () {
  assert.equal(api.daysUntil('2026-12-31', '2026-12-01'), 30);
  assert.equal(api.daysUntil('2026-12-01', '2026-12-01'), 0);
  assert.equal(api.daysUntil('2026-11-30', '2026-12-01'), -1);
  assert.equal(api.daysUntil('', '2026-12-01'), null);
  assert.equal(api.daysUntil('soon', '2026-12-01'), null);
});

test('dailyGoal spreads unmastered questions and adds extra when below target', function () {
  const none = api.dailyGoal({today: '2026-12-01', unmastered: 20, current: 60, targetScore: 75});
  assert.equal(none.ok, false);
  assert.equal(none.reason, 'no-date');

  const past = api.dailyGoal({examDate: '2026-11-01', today: '2026-12-01', unmastered: 10, current: 60, targetScore: 75});
  assert.equal(past.past, true);
  assert.equal(past.daysLeft, -30);

  const todayExam = api.dailyGoal({examDate: '2026-12-01', today: '2026-12-01', unmastered: 12, current: 70, targetScore: 75});
  assert.equal(todayExam.todayExam, true);
  assert.equal(todayExam.kind, 'today');
  assert.ok(todayExam.questions >= 12);

  const mid = api.dailyGoal({examDate: '2026-12-11', today: '2026-12-01', unmastered: 20, current: 70, targetScore: 75});
  assert.equal(mid.daysLeft, 10);
  assert.equal(mid.base, 2);
  assert.equal(mid.gap, 5);
  assert.equal(mid.extra, 8);
  assert.equal(mid.questions, 10);
  assert.equal(mid.papersPerWeek, 1);

  const far = api.dailyGoal({examDate: '2027-01-15', today: '2026-12-01', unmastered: 40, current: 80, targetScore: 75});
  assert.equal(far.gap, 0);
  assert.equal(far.papersPerWeek, 2);
  assert.equal(far.questions, Math.ceil(40 / far.daysLeft));

  const maintain = api.dailyGoal({examDate: '2026-12-20', today: '2026-12-01', unmastered: 0, current: 80, targetScore: 75});
  assert.equal(maintain.kind, 'maintain');
  assert.equal(maintain.questions, 10);

  const cap = api.dailyGoal({examDate: '2026-12-03', today: '2026-12-01', unmastered: 200, current: 50, targetScore: 80});
  assert.equal(cap.questions, 80);
});

test('weekBounds starts Monday and previous week is the 7 days before', function () {
  // 2026-12-01 is Tuesday
  assert.equal(api.weekStart('2026-12-01'), '2026-11-30');
  const w = api.weekBounds('2026-12-01');
  assert.deepEqual(w, {from: '2026-11-30', to: '2026-12-06', prevFrom: '2026-11-23', prevTo: '2026-11-29'});
  // Sunday belongs to the week that started the previous Monday
  assert.equal(api.weekStart('2026-12-06'), '2026-11-30');
  assert.equal(api.weekStart('2026-11-30'), '2026-11-30');
});

test('week report counts work and splits 考点 into improving vs still wrong', function () {
  const papers = [
    {date: '2026-12-02', name: '套题1', qs: 130},
    {date: '2026-11-25', name: '套题0', qs: 130}
  ];
  const attempts = [
    {at: '2026-11-25T10:00:00', items: [
      {key: 'a#1#yy', kd: '主旨概括', ans: 'A', ch: 'B'},
      {key: 'a#2#yy', kd: '细节判断', ans: 'A', ch: 'A'}
    ]},
    {at: '2026-12-02T10:00:00', items: [
      {key: 'a#1#yy', kd: '主旨概括', ans: 'A', ch: 'A'},
      {key: 'b#3#yy', kd: '主旨概括', ans: 'B', ch: 'B'},
      {key: 'c#4#sl', kd: '工程问题', ans: 'C', ch: 'D'},
      {key: 'd#5#sl', kd: '（未填考点）', ans: 'A', ch: 'B'}
    ]}
  ];
  const rep = api.buildWeekReport({today: '2026-12-02', papers: papers, attempts: attempts});
  assert.equal(rep.from, '2026-11-30');
  assert.equal(rep.to, '2026-12-06');
  assert.equal(rep.papers, 1);
  assert.equal(rep.prevPapers, 1);
  assert.equal(rep.paperQs, 130);
  assert.equal(rep.redoQs, 4);
  assert.equal(rep.questions, 134);
  assert.equal(rep.acc, 50);
  assert.equal(rep.prevAcc, 50);
  assert.equal(rep.accDelta, 0);
  const imp = rep.improving.map(function (e) { return e.kd; });
  const still = rep.still.map(function (e) { return e.kd; });
  assert.deepEqual(imp, ['主旨概括']);
  assert.deepEqual(still, ['工程问题']);
  assert.ok(!imp.includes('（未填考点）') && !still.includes('（未填考点）'));
});

test('week report accuracy improves when this week is better than last week', function () {
  const attempts = [
    {at: '2026-11-25T10:00:00', items: [
      {key: '1', kd: '排列组合', ans: 'A', ch: 'B'},
      {key: '2', kd: '排列组合', ans: 'A', ch: 'B'}
    ]},
    {at: '2026-12-01T10:00:00', items: [
      {key: '1', kd: '排列组合', ans: 'A', ch: 'A'},
      {key: '2', kd: '排列组合', ans: 'A', ch: 'A'}
    ]}
  ];
  const rep = api.buildWeekReport({today: '2026-12-01', papers: [], attempts: attempts});
  assert.equal(rep.acc, 100);
  assert.equal(rep.prevAcc, 0);
  assert.equal(rep.accDelta, 100);
  assert.deepEqual(rep.improving.map(function (e) { return e.kd; }), ['排列组合']);
  assert.equal(rep.still.length, 0);
});

test('filterMarked keeps all, starred, or a given tag', function () {
  const rows = [
    {key: '1', _star: true, _tags: ['易混']},
    {key: '2', _star: false, _tags: ['必背']},
    {key: '3', _star: true, _tags: ['必背', '秒杀技巧']}
  ];
  assert.equal(api.filterMarked(rows, '').length, 3);
  assert.deepEqual(api.filterMarked(rows, '★').map(function (r) { return r.key; }), ['1', '3']);
  assert.deepEqual(api.filterMarked(rows, '必背').map(function (r) { return r.key; }), ['2', '3']);
  assert.deepEqual(api.filterMarked(rows, '秒杀技巧').map(function (r) { return r.key; }), ['3']);
});

test('pickSimilar prefers same 考点, falls back to 题型, and skips the seed', function () {
  const rows = [
    {key: 'p#1#yy', src: '套题1', q: 1, mod: 'yy', kd: '主旨概括', type: '片段阅读'},
    {key: 'p#2#yy', src: '套题1', q: 2, mod: 'yy', kd: '主旨概括', type: '片段阅读'},
    {key: 'p#3#yy', src: '套题2', q: 3, mod: 'yy', kd: '细节判断', type: '片段阅读'},
    {key: 'p#4#sl', src: '套题2', q: 4, mod: 'sl', kd: '工程问题', type: '计算'}
  ];
  const recs = api.pickSimilar(rows[0], rows, {limit: 5, bankKeys: {'套题1#2': 1}, masteredKeys: {}});
  assert.equal(recs.some(function (x) { return x.r.key === 'p#1#yy'; }), false);
  assert.equal(recs[0].r.key, 'p#2#yy');
  assert.equal(recs[0].why, '同考点同题型');
  assert.equal(recs[0].inBank, true);
  assert.equal(recs[1].r.key, 'p#3#yy');
  assert.equal(recs[1].why, '同题型');
  assert.equal(recs.length, 2);

  const none = api.pickSimilar({key: 'x', kd: '（未填考点）', type: ''}, rows, {limit: 5});
  assert.equal(none.length, 0);
});

test('exam, week and similar UI hooks are present in the page', function () {
  assert.match(html, /id="examCard"/);
  assert.match(html, /id="weekCard"/);
  assert.match(html, /id="s_examDate"/);
  assert.match(html, /id="s_targetScore"/);
  assert.match(html, /function renderExam\(/);
  assert.match(html, /function renderWeek\(/);
  assert.match(html, /similarHtml\(it,\s*\{append:true\}\)/);
  assert.match(html, /similarResultHtml\(a\.items\)/);
  assert.match(html, /function renderDay\(/);
  assert.match(html, /renderExam\(\);renderDay\(\)/);
  assert.match(html, /try\{renderWeek\(\)\}/);
  assert.match(html, /s\.examDate=/);
  assert.doesNotMatch(html, /模块限时训练/);
  assert.doesNotMatch(html, /备份提醒/);
});
