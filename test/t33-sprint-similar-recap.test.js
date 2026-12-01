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

test('APP_VER bumped and matches app-ver.json', function () {
  const m = html.match(/var APP_VER=(\d+);/);
  assert.ok(m);
  assert.equal(+m[1], verFile.appVer);
  assert.ok(verFile.appVer >= 2026120113);
});

test('UI hooks for similar skip, sprint mode, recap card and 时政收入 exist', function () {
  assert.match(html, /data-sim="skip"/);
  assert.match(html, /开始做这几题/);
  assert.match(html, /id="s_sprintOn"/);
  assert.match(html, /function sprintWindow\(/);
  assert.match(html, /function buildSprintList\(/);
  assert.match(html, /function buildWeekRecap\(/);
  assert.match(html, /id="recapBox"/);
  assert.match(html, /id="recap_dl"/);
  assert.match(html, /id="ov_recapGo"/);
  assert.match(html, /id="sc_q_go"/);
  assert.match(html, /function scFromPoint\(/);
  assert.match(html, /function wireZhengzhiSucai\(/);
  assert.match(html, /考前冲刺清单/);
  assert.match(html, /html\[data-theme="dark"\] \.simbox/);
});

const api = new Function(
  'function ymd(d){function pad(n){return(n<10?"0":"")+n}return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}' +
  'function addDays(s,n){var p=s.split("-");var d=new Date(+p[0],+p[1]-1,+p[2]);d.setDate(d.getDate()+n);return ymd(d)}' +
  extractVar('SPRINT_DAYS') +
  extractFn('daysUntil') + extractFn('weekStart') + extractFn('weekBounds') + extractFn('inRange') +
  extractFn('attDay') + extractFn('kdClean') + extractFn('rowType') + extractFn('redoAcc') +
  extractFn('buildWeekReport') + extractFn('pickSimilar') +
  extractFn('sprintWindow') + extractFn('buildSprintList') +
  extractFn('weekCauseRank') + extractFn('weekFocusList') + extractFn('isSunday') + extractFn('buildWeekRecap') +
  'return {SPRINT_DAYS:SPRINT_DAYS,daysUntil:daysUntil,weekStart:weekStart,weekBounds:weekBounds,pickSimilar:pickSimilar,sprintWindow:sprintWindow,buildSprintList:buildSprintList,weekCauseRank:weekCauseRank,weekFocusList:weekFocusList,isSunday:isSunday,buildWeekRecap:buildWeekRecap,buildWeekReport:buildWeekReport};'
)();

test('pickSimilar prefers 考点 and 题型 together, then falls back to 模块 or 错题本', function () {
  const rows = [
    {key: 's', src: '本A', q: 1, mod: 'zz', kd: '新时代', type: '单选'},
    {key: 'both', src: '本B', q: 2, mod: 'zz', kd: '新时代', type: '单选'},
    {key: 'kd', src: '本C', q: 3, mod: 'zz', kd: '新时代', type: '多选'},
    {key: 'typ', src: '本D', q: 4, mod: 'cs', kd: '会议精神', type: '单选'},
    {key: 'mod', src: '本E', q: 5, mod: 'zz', kd: '唯物史观', type: '判断'},
    {key: 'book', src: '本A', q: 6, mod: 'cs', kd: '地理', type: '常识'},
    {key: 'other', src: '本F', q: 7, mod: 'sl', kd: '工程问题', type: '计算'}
  ];
  const recs = api.pickSimilar(rows[0], rows, {limit: 5, bankKeys: {'本B#2': 1}, masteredKeys: {}});
  assert.deepEqual(recs.map(function (x) { return x.r.key; }), ['both', 'kd', 'typ', 'mod', 'book']);
  assert.equal(recs[0].why, '同考点同题型');
  assert.equal(recs[0].inBank, true);
  assert.equal(recs[1].why, '同考点');
  assert.equal(recs[2].why, '同题型');
  assert.equal(recs[3].why, '同模块');
  assert.equal(recs[4].why, '同错题本');
  assert.ok(!recs.some(function (x) { return x.r.key === 's' || x.r.key === 'other'; }));

  const top3 = api.pickSimilar(rows[0], rows, {limit: 3});
  assert.equal(top3.length, 3);
  assert.deepEqual(top3.map(function (x) { return x.why; }), ['同考点同题型', '同考点', '同题型']);

  const onlyFb = api.pickSimilar(
    {key: 'z', src: '手册', q: 1, mod: 'zz', kd: '单独考点', type: '单独题型'},
    [
      {key: 'z', src: '手册', q: 1, mod: 'zz', kd: '单独考点', type: '单独题型'},
      {key: 'm', src: '别的', q: 2, mod: 'zz', kd: '别的考点', type: '别的题型'},
      {key: 'b', src: '手册', q: 3, mod: 'cs', kd: '地理', type: '常识'}
    ],
    {limit: 3}
  );
  assert.deepEqual(onlyFb.map(function (x) { return x.why + ':' + x.r.key; }), ['同模块:m', '同错题本:b']);
});

test('sprintWindow is active only within 30 days when enabled and a date is set', function () {
  assert.equal(api.SPRINT_DAYS, 30);
  const none = api.sprintWindow({today: '2026-12-01'});
  assert.equal(none.active, false);
  assert.equal(none.reason, 'no-date');

  const far = api.sprintWindow({examDate: '2027-01-01', today: '2026-12-01'});
  assert.equal(far.daysLeft, 31);
  assert.equal(far.active, false);
  assert.equal(far.reason, 'far');

  const edge = api.sprintWindow({examDate: '2026-12-31', today: '2026-12-01'});
  assert.equal(edge.daysLeft, 30);
  assert.equal(edge.active, true);
  assert.equal(edge.reason, 'sprint');

  const mid = api.sprintWindow({examDate: '2026-12-15', today: '2026-12-01'});
  assert.equal(mid.daysLeft, 14);
  assert.equal(mid.active, true);

  const todayExam = api.sprintWindow({examDate: '2026-12-01', today: '2026-12-01'});
  assert.equal(todayExam.active, true);
  assert.equal(todayExam.todayExam, true);
  assert.equal(todayExam.reason, 'today');

  const past = api.sprintWindow({examDate: '2026-11-30', today: '2026-12-01'});
  assert.equal(past.active, false);
  assert.equal(past.reason, 'past');

  const off = api.sprintWindow({examDate: '2026-12-15', today: '2026-12-01', sprintOff: true});
  assert.equal(off.active, false);
  assert.equal(off.reason, 'off');
  assert.equal(off.daysLeft, 14);

  const list = api.buildSprintList({
    examDate: '2026-12-15', today: '2026-12-01',
    due: {n: 5, n3: 2, n7: 3, list: []},
    causes: [{cause: '偷换概念', n: 8}, {cause: '没看清', n: 4}, {cause: '不会算', n: 2}, {cause: '多余', n: 1}],
    cardsN: 7
  });
  assert.equal(list.win.active, true);
  assert.equal(list.due.n, 5);
  assert.equal(list.causes.length, 3);
  assert.equal(list.cardsN, 7);
});

test('weekly recap counts questions, accuracy change, top 3 错因 and next-week focus', function () {
  assert.equal(api.weekStart('2026-12-01'), '2026-11-30');
  assert.equal(api.isSunday('2026-12-06'), true);
  assert.equal(api.isSunday('2026-12-01'), false);

  const papers = [
    {date: '2026-12-02', name: '套题1', qs: 130},
    {date: '2026-11-25', name: '套题0', qs: 130}
  ];
  const attempts = [
    {at: '2026-11-25T10:00:00', items: [
      {key: 'a#1#yy', kd: '主旨概括', ans: 'A', ch: 'B', cause: '偷换概念'},
      {key: 'a#2#yy', kd: '细节判断', ans: 'A', ch: 'A', cause: ''}
    ]},
    {at: '2026-12-02T10:00:00', items: [
      {key: 'a#1#yy', kd: '主旨概括', ans: 'A', ch: 'A', cause: '偷换概念'},
      {key: 'b#3#yy', kd: '主旨概括', ans: 'B', ch: 'B', cause: '偷换概念'},
      {key: 'c#4#sl', kd: '工程问题', ans: 'C', ch: 'D', cause: '没看清'},
      {key: 'd#5#sl', kd: '工程问题', ans: 'A', ch: 'B', cause: '没看清'},
      {key: 'e#6#sl', kd: '排列组合', ans: 'A', ch: 'B', cause: '不会算'},
      {key: 'f#7#yy', kd: '（未填考点）', ans: 'A', ch: 'B', cause: '（未填错因）'}
    ]}
  ];
  const rec = api.buildWeekRecap({
    today: '2026-12-06',
    papers: papers,
    attempts: attempts,
    dueN: 4,
    cardsN: 9
  });
  assert.equal(rec.from, '2026-11-30');
  assert.equal(rec.to, '2026-12-06');
  assert.equal(rec.isSunday, true);
  assert.equal(rec.papers, 1);
  assert.equal(rec.paperQs, 130);
  assert.equal(rec.redoQs, 6);
  assert.equal(rec.questions, 136);
  assert.equal(rec.prevAcc, 50);
  assert.ok(rec.acc != null);
  assert.equal(rec.prevAcc, 50);
  assert.equal(rec.accDelta, -16.7);
  assert.deepEqual(rec.causes.map(function (c) { return c.cause + ':' + c.n; }), ['偷换概念:2', '没看清:2', '不会算:1']);
  assert.ok(rec.focus.some(function (s) { return /工程问题/.test(s); }));
  assert.ok(rec.focus.some(function (s) { return /偷换概念/.test(s); }));
  assert.ok(rec.focus.some(function (s) { return /到期重做 4/.test(s); }));
  assert.ok(rec.focus.some(function (s) { return /速记卡 9/.test(s); }));
});

test('week recap can be generated on a weekday, not only Sunday', function () {
  const rec = api.buildWeekRecap({
    today: '2026-12-01',
    papers: [{date: '2026-12-01', name: '套题1', qs: 10}],
    attempts: [{at: '2026-12-01T08:00:00', items: [{key: '1', kd: '主旨概括', ans: 'A', ch: 'A', cause: '粗心'}]}]
  });
  assert.equal(rec.isSunday, false);
  assert.equal(rec.questions, 11);
  assert.equal(rec.causes[0].cause, '粗心');
});
