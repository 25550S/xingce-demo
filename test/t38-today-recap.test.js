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
  extractVar('DT_T0') +
  'function pad(n){return n<10?"0"+n:""+n}' +
  'function ymd(d){d=d instanceof Date?d:new Date(d);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}' +
  'function today(){return ymd(new Date())}' +
  'function esc(s){return String(s==null?"":s)}' +
  extractFn('addDays') +
  extractFn('paperQuestionCount') +
  extractFn('recapStudyDate') +
  extractFn('recapDateOf') +
  extractFn('recapFmtDate') +
  extractFn('recapStoreItems') +
  extractFn('recapReviewedOn') +
  extractFn('recapReciteStore') +
  extractFn('recapHasRecite') +
  extractFn('todayRecap') +
  extractFn('recapLine') +
  extractFn('recapIsEvening') +
  extractFn('recapShouldAuto') +
  extractFn('dayRecapSheetHtml') +
  extractFn('dayRecapCardHtml') +
  extractFn('normUi') +
  'return {APP_VER:APP_VER,DT_T0:DT_T0,recapStudyDate:recapStudyDate,recapDateOf:recapDateOf,recapFmtDate:recapFmtDate,todayRecap:todayRecap,recapLine:recapLine,recapIsEvening:recapIsEvening,recapShouldAuto:recapShouldAuto,recapSheetHtml:dayRecapSheetHtml,recapCardHtml:dayRecapCardHtml,normUi:normUi,paperQuestionCount:paperQuestionCount};'
)();

function isoLocal(y, m, d, hh, mm) {
  const dt = new Date(y, m - 1, d, hh, mm || 0, 0);
  return dt.toISOString();
}

test('APP_VER matches app-ver.json and is at least 2026120115', function () {
  assert.equal(api.APP_VER, appVer.appVer);
  assert.ok(api.APP_VER >= 2026120115);
  assert.match(html, new RegExp('var APP_VER=' + api.APP_VER + ';'));
});

test('UI has 今日回顾 card, evening sheet, start button, and dark styles', function () {
  assert.match(html, /id="ovDayRecap"/);
  assert.match(html, /id="dayRecapMask"/);
  assert.match(html, /id="ov_dayRecapOpen"/);
  assert.match(html, /id="ov_dayRecapDue"/);
  assert.match(html, /开始今日重做/);
  assert.match(html, /今日回顾/);
  assert.match(html, /html\[data-theme="dark"\] \.dayrecap-pop/);
  assert.match(html, /html\[data-theme="dark"\] \.ov-dayrecap/);
  assert.match(html, /<h3>27\. 今日回顾<\/h3>/);
});

test('recapStudyDate uses the same 6:00 cutoff as 今日任务', function () {
  assert.equal(api.DT_T0, 360);
  assert.equal(api.recapStudyDate(new Date(2026, 11, 1, 21, 0, 0)), '2026-12-01');
  assert.equal(api.recapStudyDate(new Date(2026, 11, 2, 5, 59, 0)), '2026-12-01');
  assert.equal(api.recapStudyDate(new Date(2026, 11, 2, 6, 0, 0)), '2026-12-02');
  assert.equal(api.recapDateOf(new Date(2026, 11, 2, 5, 30, 0)), '2026-12-01');
  assert.equal(api.recapDateOf(new Date(2026, 11, 2, 6, 0, 0)), '2026-12-02');
});

test('todayRecap counts papers, redo questions/accuracy, cards, recite, and due', function () {
  const evening = new Date(2026, 11, 1, 21, 15, 0);
  const earlyMorning = new Date(2026, 11, 2, 5, 20, 0);
  const papers = [
    { name: '模考A', date: '2026-12-01', mods: { zz: { t: 20 }, yy: { t: 40 } } },
    { name: '昨天的卷', date: '2026-11-30', mods: { zz: { t: 20 } } },
    { name: '明天的卷', date: '2026-12-02', mods: { zz: { t: 15 } } }
  ];
  const redo = [
    { at: isoLocal(2026, 12, 1, 10, 0), n: 10, graded: 10, cor: 7, items: new Array(10) },
    { at: earlyMorning.toISOString(), n: 5, graded: 4, cor: 3, items: new Array(5) },
    { at: isoLocal(2026, 11, 30, 21, 0), n: 8, graded: 8, cor: 8, items: new Array(8) }
  ];
  const cards = { items: [
    { id: 'c1', front: '党的领导', revAt: '2026-12-01', upd: isoLocal(2026, 12, 1, 20, 0) },
    { id: 'c2', front: '五个必由之路', revAt: '2026-12-02', upd: earlyMorning.toISOString() },
    { id: 'c3', front: '旧卡', revAt: '2026-11-30', upd: isoLocal(2026, 11, 30, 22, 0) },
    { id: 'c4', front: '已删', revAt: '2026-12-01', del: true }
  ] };
  const recite = { items: [
    { title: '第一部分', revAt: '2026-12-01' },
    { title: '昨天的', revAt: '2026-11-30' }
  ] };
  const due = { n: 6, n3: 4, n7: 2, list: [{ k: 3 }, { k: 7 }] };

  const r = api.todayRecap({
    now: evening,
    papers: papers,
    redo: redo,
    cards: cards,
    recite: recite,
    hasRecite: true,
    due: due
  });

  assert.equal(r.date, '2026-12-01');
  assert.equal(r.papers, 1);
  assert.deepEqual(r.paperNames, ['模考A']);
  assert.equal(r.paperQs, 60);
  assert.equal(r.practice, 2, 'evening attempt + 5:20am attempt belong to 12-01');
  assert.equal(r.questions, 15);
  assert.equal(r.graded, 14);
  assert.equal(r.cor, 10);
  assert.equal(r.acc, 71);
  assert.equal(r.cards, 2, 'revAt on 12-01 plus early-morning review mapped by upd');
  assert.ok(r.cardTitles.indexOf('党的领导') >= 0);
  assert.ok(r.cardTitles.indexOf('五个必由之路') >= 0);
  assert.equal(r.recite, 1);
  assert.deepEqual(r.reciteTitles, ['第一部分']);
  assert.equal(r.hasRecite, true);
  assert.equal(r.due, 6);
  assert.equal(r.due3, 4);
  assert.equal(r.due7, 2);
  assert.equal(r.empty, false);

  const line = api.recapLine(r);
  assert.match(line, /套卷 1 套/);
  assert.match(line, /重做 15 题/);
  assert.match(line, /正确率 71%/);
  assert.match(line, /速记 2 张/);
  assert.match(line, /背诵 1 条/);

  const later = api.todayRecap({
    now: new Date(2026, 11, 2, 6, 5, 0),
    papers: papers,
    redo: redo,
    cards: cards,
    recite: recite,
    hasRecite: true,
    due: { n: 0, n3: 0, n7: 0, list: [] }
  });
  assert.equal(later.date, '2026-12-02');
  assert.equal(later.papers, 1);
  assert.equal(later.paperNames[0], '明天的卷');
  assert.equal(later.questions, 0, '5:20am redo stays on the previous study day');
  assert.equal(later.cards, 0);
  assert.equal(later.recite, 0);
});

test('todayRecap is empty when there is no work, and recapShouldAuto respects evening and seen date', function () {
  const evening = new Date(2026, 11, 1, 19, 0, 0);
  const afternoon = new Date(2026, 11, 1, 15, 0, 0);
  const empty = api.todayRecap({ now: evening, papers: [], redo: [], cards: { items: [] }, due: { n: 0, n3: 0, n7: 0, list: [] } });
  assert.equal(empty.empty, true);
  assert.equal(empty.papers, 0);
  assert.equal(empty.questions, 0);
  assert.equal(empty.acc, null);
  assert.equal(api.recapLine(empty), '今天还没有做题或背诵');

  assert.equal(api.recapIsEvening(evening, '19:00'), true);
  assert.equal(api.recapIsEvening(afternoon, '19:00'), false);
  assert.equal(api.recapIsEvening(new Date(2026, 11, 2, 5, 0, 0), '19:00'), true);

  const withDue = Object.assign({}, empty, { due: 3 });
  assert.equal(api.recapShouldAuto({ now: evening, seen: '', recap: withDue, from: '19:00' }), true);
  assert.equal(api.recapShouldAuto({ now: evening, seen: '2026-12-01', recap: withDue, from: '19:00', date: '2026-12-01' }), false);
  assert.equal(api.recapShouldAuto({ now: afternoon, seen: '', recap: withDue, from: '19:00' }), false);
  assert.equal(api.recapShouldAuto({ now: evening, seen: '', recap: empty, from: '19:00' }), false);
});

test('recap card and sheet html include counts and a start button when due remains', function () {
  const r = {
    date: '2026-12-01', papers: 1, paperNames: ['模考A'], paperQs: 60,
    practice: 1, questions: 10, graded: 10, cor: 8, acc: 80,
    cards: 2, cardTitles: ['党的领导', '五个必由之路'],
    recite: 0, reciteTitles: [], hasRecite: false,
    due: 3, due3: 2, due7: 1, empty: false
  };
  const card = api.recapCardHtml(r);
  assert.match(card, /id="ovDayRecap"/);
  assert.match(card, /今日回顾/);
  assert.match(card, /重做 10 题/);
  assert.match(card, /正确率 80%/);
  assert.match(card, /还剩 <b>3<\/b> 道到期重做/);
  assert.match(card, /id="ov_dayRecapDue"/);
  const sheet = api.recapSheetHtml(r);
  assert.match(sheet, /12月1日/);
  assert.match(sheet, /id="dayRecap_dueGo"/);
  assert.match(sheet, /开始今日重做/);
  assert.match(sheet, /模考A/);
});

test('normUi keeps recapSeen and ovHide', function () {
  const u = api.normUi({ fold: { a: 1 }, at: 't', ovHide: true, recapSeen: '2026-12-01', extra: 1 });
  assert.equal(u.ovHide, true);
  assert.equal(u.recapSeen, '2026-12-01');
  assert.deepEqual(u.fold, { a: 1 });
  assert.equal(api.normUi({ recapSeen: 'bad' }).recapSeen, '');
});
