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
  'function pad(n){return n<10?"0"+n:""+n}' +
  'function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}' +
  'function today(){return ymd(new Date())}' +
  'function esc(s){return String(s==null?"":s)}' +
  extractFn('addDays') +
  extractFn('weekStart') +
  extractFn('weekBounds') +
  extractFn('inRange') +
  extractFn('attDay') +
  extractFn('redoAcc') +
  extractFn('monthBounds') +
  extractFn('studyReportBounds') +
  extractFn('reportAttDay') +
  extractFn('studyReportFilename') +
  extractFn('buildStudyReport') +
  extractFn('studyReportAoa') +
  extractFn('aoaToCsv') +
  extractFn('pracFocusOn') +
  extractFn('pracFocusDefault') +
  extractFn('pracFocusHideList') +
  extractFn('setPracFocus') +
  extractFn('togglePracFocus') +
  extractFn('applyPracFocus') +
  extractFn('normUi') +
  'var SES=null;' +
  'return {APP_VER:APP_VER,addDays:addDays,weekStart:weekStart,weekBounds:weekBounds,inRange:inRange,attDay:attDay,redoAcc:redoAcc,monthBounds:monthBounds,studyReportBounds:studyReportBounds,reportAttDay:reportAttDay,studyReportFilename:studyReportFilename,buildStudyReport:buildStudyReport,studyReportAoa:studyReportAoa,aoaToCsv:aoaToCsv,pracFocusOn:pracFocusOn,pracFocusDefault:pracFocusDefault,pracFocusHideList:pracFocusHideList,setPracFocus:setPracFocus,togglePracFocus:togglePracFocus,normUi:normUi,getSES:function(){return SES},setSES:function(s){SES=s;}};'
)();

test('APP_VER matches app-ver.json and is at least 2026120117', function () {
  assert.equal(api.APP_VER, appVer.appVer);
  assert.ok(api.APP_VER >= 2026120117);
  assert.match(html, new RegExp('var APP_VER=' + api.APP_VER + ';'));
});

test('report totals: weekly questions, accuracy and redo completion', function () {
  // 2026-12-01 is Tuesday; week is 2026-11-30 to 2026-12-06
  const today = '2026-12-01';
  const wb = api.studyReportBounds('week', today);
  assert.equal(wb.from, '2026-11-30');
  assert.equal(wb.to, '2026-12-06');

  const papers = [
    {date: '2026-11-29', qs: 100, name: 'before'},
    {date: '2026-11-30', qs: 120, name: 'A'},
    {date: '2026-12-02', qs: 80, name: 'B'},
    {date: '2026-12-07', qs: 50, name: 'after'}
  ];
  const attempts = [
    {at: '2026-11-29T12:00:00', n: 10, graded: 10, cor: 9, items: [
      {ans: 'A', ch: 'A', book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
      {ans: 'A', ch: 'B', book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'}
    ]},
    {at: '2026-12-01T15:00:00', n: 10, graded: 10, cor: 8, items: [
      {ans: 'A', ch: 'A', book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
      {ans: 'A', ch: 'A', book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
      {ans: 'A', ch: 'A', book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
      {ans: 'A', ch: 'A', book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
      {ans: 'A', ch: 'B', book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
      {ans: 'A', ch: 'A', book: 'sl::数量.xlsx', file: '数量.xlsx'},
      {ans: 'A', ch: 'A', book: 'sl::数量.xlsx', file: '数量.xlsx'},
      {ans: 'A', ch: 'B', book: 'sl::数量.xlsx', file: '数量.xlsx'},
      {ans: 'A', ch: 'A', book: 'sl::数量.xlsx', file: '数量.xlsx'},
      {ans: 'A', ch: 'A', book: 'sl::数量.xlsx', file: '数量.xlsx'}
    ]},
    {at: '2026-12-07T12:00:00', n: 4, graded: 4, cor: 4, items: [
      {ans: 'A', ch: 'A', book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'}
    ]}
  ];
  const dueItems = [
    {due: '2026-11-29', done: true, book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
    {due: '2026-11-30', done: true, book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
    {due: '2026-12-01', done: true, book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
    {due: '2026-12-03', done: false, book: 'yy::中心理解.xlsx', file: '中心理解.xlsx'},
    {due: '2026-12-04', done: true, book: 'sl::数量.xlsx', file: '数量.xlsx'},
    {due: '2026-12-07', done: false, book: 'sl::数量.xlsx', file: '数量.xlsx'}
  ];
  const books = [
    {id: 'yy::中心理解.xlsx', label: '中心理解', file: '中心理解.xlsx', mastered: 4, total: 20},
    {id: 'sl::数量.xlsx', label: '数量关系', file: '数量.xlsx', mastered: 1, total: 10}
  ];
  const rep = api.buildStudyReport({today: today, kind: 'week', papers: papers, attempts: attempts, dueItems: dueItems, books: books});
  assert.equal(rep.from, '2026-11-30');
  assert.equal(rep.to, '2026-12-06');
  assert.equal(rep.papers, 2);
  assert.equal(rep.paperQs, 200);
  assert.equal(rep.redoQs, 10);
  assert.equal(rep.questions, 210);
  assert.equal(rep.acc, 80);
  assert.equal(rep.dueN, 4);
  assert.equal(rep.dueDone, 3);
  assert.equal(rep.redoRate, 75);
  const yy = rep.books.filter(function (b) { return b.label === '中心理解'; })[0];
  const sl = rep.books.filter(function (b) { return b.label === '数量关系'; })[0];
  assert.equal(yy.redoQs, 5);
  assert.equal(yy.acc, 80);
  assert.equal(yy.dueN, 3);
  assert.equal(yy.dueDone, 2);
  assert.equal(yy.redoRate, 66.7);
  assert.equal(yy.mastered, 4);
  assert.equal(yy.total, 20);
  assert.equal(sl.redoQs, 5);
  assert.equal(sl.acc, 80);
  assert.equal(sl.dueN, 1);
  assert.equal(sl.dueDone, 1);
  assert.equal(sl.redoRate, 100);
});

test('report totals: monthly bounds and empty range stay at zero', function () {
  const mb = api.studyReportBounds('month', '2026-12-01');
  assert.equal(mb.from, '2026-12-01');
  assert.equal(mb.to, '2026-12-31');
  const empty = api.buildStudyReport({today: '2026-12-01', kind: 'month', papers: [], attempts: [], dueItems: [], books: []});
  assert.equal(empty.questions, 0);
  assert.equal(empty.paperQs, 0);
  assert.equal(empty.redoQs, 0);
  assert.equal(empty.acc, null);
  assert.equal(empty.dueN, 0);
  assert.equal(empty.redoRate, null);
  assert.equal(empty.title, '本月学习报表');
});

test('report filename includes the date range', function () {
  const name = api.studyReportFilename({from: '2026-11-30', to: '2026-12-06'}, 'xlsx');
  assert.equal(name, '行测成长记学习报表_20261130-20261206.xlsx');
  assert.equal(api.studyReportFilename({from: '2026-12-01', to: '2026-12-31'}, 'pdf'), '行测成长记学习报表_20261201-20261231.pdf');
  assert.equal(api.studyReportFilename({from: '2026-11-30', to: '2026-12-06'}, 'csv'), '行测成长记学习报表_20261130-20261206.csv');
});

test('report uses the same local calendar day as 今日任务 (today / attDay)', function () {
  const src = extractFn('collectStudyReportInput') + extractFn('reportAttDay') + extractFn('buildStudyReport');
  assert.match(src, /today\(\)/);
  assert.match(extractFn('reportAttDay'), /ymd\(new Date\(a\.at\)\)/);
  assert.equal(api.reportAttDay({at: '2026-12-01T15:30:00'}), api.attDay({at: '2026-12-01T15:30:00'}));
  assert.match(html, /与当日任务相同的本地日历日/);
  assert.match(html, /id="s_rptCard"/);
  assert.match(html, /id="rpt_week_xlsx"/);
  assert.match(html, /id="s_rpt_go"/);
});

test('focus mode defaults off and hides overview, stats and extra chrome', function () {
  const ui = api.normUi({});
  assert.equal(ui.pracFocusDefault, false);
  assert.equal(api.pracFocusDefault({}), false);
  assert.equal(api.pracFocusDefault({pracFocusDefault: true}), true);
  assert.equal(api.pracFocusOn(), false);

  api.setSES({done: false, focus: false});
  assert.equal(api.pracFocusOn(), false);
  api.setPracFocus(true);
  assert.equal(api.getSES().focus, true);
  assert.equal(api.pracFocusOn(), true);
  api.setSES({done: true, focus: true});
  assert.equal(api.pracFocusOn(), false, 'result screen is not focus chrome');

  const hide = api.pracFocusHideList();
  ['#nav', 'main .tab', '#petPop', '.simbox', '#pr_qedit', '.prcard-btn', '#pr_inkBtn', '.prink-bar', '.pr-extra', '.pr-kbd'].forEach(function (sel) {
    assert.ok(hide.indexOf(sel) >= 0, 'hide list has ' + sel);
  });

  const cssStart = html.indexOf('body.prac-focus #nav');
  assert.ok(cssStart >= 0, 'focus css present');
  const cssEnd = html.indexOf('{display:none!important}', cssStart);
  const block = html.slice(cssStart, cssEnd + 24);
  hide.forEach(function (sel) {
    assert.ok(block.indexOf(sel) >= 0, 'css hides ' + sel + ' in ' + block);
  });
  assert.match(html, /#practice\.prac-focus \.prt/);
  assert.match(html, /#practice\.prac-focus #pr_focus/);
  assert.match(html, /id="pr_focus"/);
  assert.match(html, /id="s_pracFocusDefault"/);
  assert.match(extractFn('startSession'), /pracFocusDefault\(S\.ui\)/);
  assert.match(extractFn('renderQ'), /pr-extra/);
  assert.match(extractFn('renderQ'), /pr-kbd/);
  assert.match(extractFn('renderQ'), /togglePracFocus/);
});

test('speech notes sit on 复盘笔记 and 申论素材, and only start on mic tap', function () {
  assert.match(extractFn('renderQ'), /noteEditHtml\('pr_note'/);
  assert.match(extractFn('renderResult'), /noteEditHtml\('rs_note_'/);
  assert.match(extractFn('scFormHtml'), /micBtnHtml\('sc_f_body'\)/);
  assert.match(extractFn('micStart'), /rec\.start\(\)/);
  assert.match(extractFn('micStart'), /没有麦克风权限/);
  assert.match(extractFn('micStart'), /当前浏览器不支持语音输入/);
  assert.doesNotMatch(html.slice(html.indexOf('function bindPetCfg')), /micStart\(\)/);
  // permission / recognition starts only inside micStart, which is bound to the mic button
  assert.match(extractFn('bindMic'), /micStart\(b\.getAttribute\('data-mic'\)\)/);
  assert.doesNotMatch(extractFn('init') || 'function init(){}', /micStart|getUserMedia|webkitSpeechRecognition/);
  assert.match(html, /语音输入/);
  assert.match(html, /Web Speech API/);
});
