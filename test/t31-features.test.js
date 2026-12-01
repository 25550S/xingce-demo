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
  extractVar('STUDY_TZ') +
  'function pad(n){return n<10?"0"+n:""+n}' +
  'function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}' +
  'function esc(s){return String(s==null?"":s)}' +
  'function r1(x){return Math.round(x*10)/10}' +
  extractFn('addDays') +
  extractFn('ymdInTz') +
  extractFn('studyToday') +
  extractFn('paperQuestionCount') +
  extractFn('studyDayMap') +
  extractFn('studyStreak') +
  extractFn('studyMonthCells') +
  extractFn('okIt') +
  extractFn('isGuess') +
  extractFn('mastInfo') +
  extractFn('mastered') +
  extractFn('remDue') +
  extractFn('mergeRedo') +
  extractFn('normOnotes') +
  extractFn('mergeOnotes') +
  extractFn('parseWhen') +
  extractFn('kdClean') +
  extractFn('kdAccAttempts') +
  extractFn('kdAccSeries') +
  extractFn('kdAccList') +
  extractFn('chartMinW') +
  extractFn('chartScroll') +
  extractFn('yAxisOverlay') +
  extractFn('lineSVG') +
  extractFn('th') +
  extractFn('setChartAxis') +
  'var CH_AXIS=null,ACC="#2f3e8f";' +
  'function histOf(key,until){var h=HIST[key]||[];return until?h.filter(function(x){return x.d<=until}):h}' +
  'var HIST={},MAST={};' +
  // mastInfo uses S.mast and histOf
  'var S={mast:MAST,redo:[],papers:[]};' +
  'return {APP_VER:APP_VER,STUDY_TZ:STUDY_TZ,ymdInTz:ymdInTz,studyToday:studyToday,' +
  'paperQuestionCount:paperQuestionCount,studyDayMap:studyDayMap,studyStreak:studyStreak,' +
  'studyMonthCells:studyMonthCells,okIt:okIt,isGuess:isGuess,mastInfo:mastInfo,mastered:mastered,' +
  'remDue:remDue,mergeRedo:mergeRedo,kdAccAttempts:kdAccAttempts,kdAccSeries:kdAccSeries,' +
  'kdAccList:kdAccList,chartMinW:chartMinW,chartScroll:chartScroll,lineSVG:lineSVG,' +
  'addDays:addDays,HIST:HIST,MAST:MAST,S:S,setHist:function(h){HIST=h;},setMast:function(m){MAST=m;S.mast=m;}};'
)();

test('APP_VER matches app-ver.json and is at least 2026120111', function () {
  assert.equal(api.APP_VER, appVer.appVer);
  assert.ok(api.APP_VER >= 2026120111);
});

// ---- 蒙对 ----
test('蒙对 is not a solid correct attempt and does not count as mastered', function () {
  assert.equal(api.okIt({ans: 'A', ch: 'A'}), true);
  assert.equal(api.okIt({ans: 'A', ch: 'A', rev: true}), false);
  assert.equal(api.okIt({ans: 'A', ch: 'A', guess: true}), false);
  assert.equal(api.okIt({ans: 'A', ch: 'B'}), false);
  assert.equal(api.isGuess({guess: true}), true);
  assert.equal(api.isGuess({}), false);
  assert.equal(api.isGuess(null), false);

  const key = '套题1#1#yy';
  api.S.mast = {};
  api.HIST[key] = [
    {d: '2026-11-20', at: '2026-11-20T10:00:00.000Z', it: {ans: 'A', ch: 'A', guess: true}},
    {d: '2026-11-21', at: '2026-11-21T10:00:00.000Z', it: {ans: 'A', ch: 'A', guess: true}}
  ];
  assert.equal(api.mastered(key), false, 'two 蒙对 does not master');

  api.HIST[key] = [
    {d: '2026-11-20', at: '2026-11-20T10:00:00.000Z', it: {ans: 'A', ch: 'A'}},
    {d: '2026-11-21', at: '2026-11-21T10:00:00.000Z', it: {ans: 'A', ch: 'A', guess: true}}
  ];
  assert.equal(api.mastered(key), false, 'solid then 蒙对 is not two solid in a row');

  api.HIST[key] = [
    {d: '2026-11-20', at: '2026-11-20T10:00:00.000Z', it: {ans: 'A', ch: 'A', guess: true}},
    {d: '2026-11-21', at: '2026-11-21T10:00:00.000Z', it: {ans: 'A', ch: 'A'}},
    {d: '2026-11-22', at: '2026-11-22T10:00:00.000Z', it: {ans: 'A', ch: 'A'}}
  ];
  assert.equal(api.mastered(key), true, 'two later solid corrects still master');

  api.HIST[key] = [
    {d: '2026-11-20', at: '2026-11-20T10:00:00.000Z', it: {ans: 'A', ch: 'A'}},
    {d: '2026-11-21', at: '2026-11-21T10:00:00.000Z', it: {ans: 'A', ch: 'A'}}
  ];
  assert.equal(api.mastered(key), true, 'records without guess field still master as before');
});

test('蒙对 does not complete the 3/7-day redo reminder', function () {
  const r = {d: '2026-11-28', key: '套题1#2#yy'};
  api.S.mast = {};
  api.HIST[r.key] = [{d: '2026-12-01', at: '2026-12-01T18:00:00.000Z', it: {ch: 'B', ans: 'B', guess: true}}];
  const still = api.remDue(r, '2026-12-01');
  assert.deepEqual(still.map(function (x) { return x.k; }), [3], '蒙对 on the due day does not finish the 3-day slot');

  api.HIST[r.key] = [{d: '2026-12-01', at: '2026-12-01T18:00:00.000Z', it: {ch: 'B', ans: 'B'}}];
  const done = api.remDue(r, '2026-12-01');
  assert.equal(done.length, 0, 'a solid answer on the due day still completes the slot');
});

test('mergeRedo keeps 蒙对 marks and does not invent them on old records', function () {
  const old = {id: 'a1', at: '2026-12-01T10:00:00.000Z', label: '重做', items: [{key: 'k1', ans: 'A', ch: 'A'}]};
  const neu = {id: 'a1', at: '2026-12-01T10:00:00.000Z', upd: '2026-12-01T12:00:00.000Z', label: '重做', items: [{key: 'k1', ans: 'A', ch: 'A', guess: true}]};
  const merged = api.mergeRedo([neu], [old]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].items[0].guess, true);

  const onlyOld = api.mergeRedo([old], [old]);
  assert.equal(onlyOld[0].items[0].guess, undefined);

  const both = api.mergeRedo(
    [{id: 'b', at: '2026-12-01T11:00:00.000Z', items: [{key: 'k2', ch: 'A'}]}],
    [{id: 'a', at: '2026-12-01T10:00:00.000Z', items: [{key: 'k1', ch: 'A', guess: true}]}]
  );
  assert.equal(both.length, 2);
  assert.equal(both.filter(function (x) { return x.id === 'a'; })[0].items[0].guess, true);
});

test('UI has a 蒙对 control on redo and result, and help text states the rule', function () {
  assert.match(html, /function guessBtn\(/);
  assert.match(html, /data-guess=/);
  assert.match(html, /蒙对不算已掌握/);
  assert.match(html, /第 3、第 7 天/);
});

// ---- 考点正确率走势 ----
test('考点正确率 series uses the last N attempts and a rolling window', function () {
  const atts = [
    {at: '2026-11-01T12:00:00.000Z', items: [
      {kd: '主旨', mod: 'yy', key: 'a', ans: 'A', ch: 'B'},
      {kd: '主旨', mod: 'yy', key: 'b', ans: 'A', ch: 'A'}
    ]},
    {at: '2026-11-10T12:00:00.000Z', items: [
      {kd: '主旨', mod: 'yy', key: 'c', ans: 'A', ch: 'A'},
      {kd: '细节', mod: 'yy', key: 'd', ans: 'A', ch: 'B'}
    ]},
    {at: '2026-11-20T12:00:00.000Z', items: [
      {kd: '主旨', mod: 'yy', key: 'e', ans: 'A', ch: 'A'}
    ]}
  ];
  const att = api.kdAccAttempts(atts, {mod: 'yy', kd: '主旨'});
  assert.equal(att.length, 4);
  assert.deepEqual(att.map(function (x) { return x.ok; }), [false, true, true, true]);

  const ser = api.kdAccSeries(att, {n: 8, win: 3});
  assert.equal(ser.length, 4);
  // rolling 3 (or fewer): 0/1=0, 1/2=50, 2/3≈66.7, 3/3=100
  assert.equal(ser[0].acc, 0);
  assert.equal(ser[1].acc, 50);
  assert.equal(ser[2].acc, 66.7);
  assert.equal(ser[3].acc, 100);

  const list = api.kdAccList(atts, {n: 8, win: 3});
  const zhu = list.filter(function (x) { return x.kd === '主旨'; })[0];
  assert.ok(zhu);
  assert.equal(zhu.n, 4);
  assert.equal(zhu.acc, 100);

  const onlyDetail = api.kdAccAttempts(atts, {kd: '细节'});
  assert.equal(onlyDetail.length, 1);
  const none = api.kdAccAttempts(atts, {mod: 'sl'});
  assert.equal(none.length, 0);
});

test('总览 has a 考点正确率走势 card', function () {
  assert.match(html, /id="kdAccCard"/);
  assert.match(html, /考点正确率走势/);
});

// ---- 打卡日历 / 连续学习 ----
test('study days use America/Denver and count paper, redo, and practice questions', function () {
  assert.equal(api.STUDY_TZ, 'America/Denver');
  // 2026-12-02T05:30Z = Dec 1, 22:30 MST
  assert.equal(api.ymdInTz('2026-12-02T05:30:00.000Z', 'America/Denver'), '2026-12-01');
  // 2026-12-02T07:30Z = Dec 2, 00:30 MST
  assert.equal(api.ymdInTz('2026-12-02T07:30:00.000Z', 'America/Denver'), '2026-12-02');

  const papers = [
    {date: '2026-11-29', mods: {yy: {t: 40}, sl: {t: 10}}},
    {date: '2026-11-30', mods: {yy: {t: 20}}}
  ];
  const redo = [
    {at: '2026-12-01T18:00:00.000Z', n: 8, items: new Array(8).fill({})}, // Dec 1 11:00 MST
    {at: '2026-12-02T05:30:00.000Z', n: 5, label: '组卷：薄弱', items: new Array(5).fill({})} // still Dec 1 Denver
  ];
  const map = api.studyDayMap({papers: papers, redo: redo, tz: 'America/Denver'});
  assert.equal(map['2026-11-29'].q, 50);
  assert.equal(map['2026-11-30'].q, 20);
  assert.equal(map['2026-12-01'].q, 13, 'two redo sessions land on Dec 1 Denver');
  assert.ok(!map['2026-12-02']);

  assert.equal(api.studyStreak(map, '2026-12-01'), 3);
  assert.equal(api.studyStreak(map, '2026-12-02'), 3, 'grace: not having studied yet today keeps yesterday streak');
  assert.equal(api.studyStreak(map, '2026-12-03'), 0);

  const cells = api.studyMonthCells('2026-12', map);
  assert.equal(cells.filter(function (c) { return c.d === '2026-12-01'; })[0].q, 13);
  assert.ok(cells.length >= 31);
});

test('总览 has a compact 学习打卡 calendar card', function () {
  assert.match(html, /id="calCard"/);
  assert.match(html, /连续学习/);
  assert.match(html, /学习打卡/);
});

// ---- 图表手机适配 ----
test('charts can scroll horizontally on a phone-width plot and labels do not collapse', function () {
  const labels = Array.from({length: 16}, function (_, i) { return '套题' + (i + 1); });
  const vals = labels.map(function (_, i) { return 60 + i; });
  const svg = api.lineSVG(vals, labels, {dense: true, cid: 'phone'});
  labels.forEach(function (l) {
    assert.ok(svg.indexOf('>' + l + '</text>') >= 0, 'dense mode keeps label ' + l);
  });
  const wrap = api.chartScroll(svg, 16, {enable: true, slot: 64});
  assert.match(wrap, /ch-scroll/);
  assert.match(wrap, /min-width:1064px/);
  assert.equal(api.chartMinW(16, 64), 40 + 16 * 64);
  const desk = api.chartScroll(svg, 16, {enable: false});
  assert.doesNotMatch(desk, /min-width:1064px/);
  assert.match(html, /\.ch-scroll\{[^}]*overflow-x:auto/);
  assert.match(html, /\.hbar\{[^}]*minmax\(72px,120px\)/);
});
