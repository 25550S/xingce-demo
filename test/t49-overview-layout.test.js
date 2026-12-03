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

function make() {
  const src =
    'var S={ui:null};var saved=[];function save(k){saved.push(k)}function toast(){}' +
    extractFn('parseWhen') +
    extractVar('OV_TOP') + extractVar('OV_GROUPS') +
    ['ovKnownTop', 'ovModDefault', 'ovDefaultLayout', 'normOv', 'ovLayout', 'ovTopItems', 'ovMode', 'ovMoveTop',
      'ovSetTopOn', 'ovSetMode', 'ovSetGroupOpen', 'ovSaveUi', 'ovCommit', 'ovFolded', 'ovReset', 'normUi', 'mergeUi'].map(extractFn).join('') +
    'return{S:S,saved:saved,OV_TOP:OV_TOP,OV_GROUPS:OV_GROUPS,normOv:normOv,ovLayout:ovLayout,ovTopItems:ovTopItems,ovMode:ovMode,' +
    'ovMoveTop:ovMoveTop,ovSetTopOn:ovSetTopOn,ovSetMode:ovSetMode,ovSetGroupOpen:ovSetGroupOpen,ovCommit:ovCommit,ovFolded:ovFolded,' +
    'ovReset:ovReset,normUi:normUi,mergeUi:mergeUi,ovDefaultLayout:ovDefaultLayout};';
  return new Function(src)();
}

test('layout defaults: 当日任务 first, nothing hidden, groups closed, sparse mods', () => {
  const A = make();
  const d = A.normOv(null);
  assert.deepEqual(d.order, ['day', 'sync', 'stats', 'todo', 'dogo', 'sprint']);
  assert.deepEqual(d.off, {});
  assert.deepEqual(d.mods, {});
  assert.deepEqual(d.gopen, {});
  assert.deepEqual(A.normOv('junk'), d);
  assert.equal(A.ovTopItems(d)[0].n, '当日任务');
  assert.ok(A.ovTopItems(d).every((x) => x.on));
  // defaults per module: summary-like cards fold, the rest show
  ['dayrecap', 'exam', 'level', 'bd'].forEach((k) => assert.equal(A.ovMode(d, k), 'fold', k));
  ['recap', 'week', 'due', 'weak', 'book', 'focus', 'cause', 'kdacc', 'tm', 'dim', 'cal', 'trend', 'prog']
    .forEach((k) => assert.equal(A.ovMode(d, k), 'show', k));
  assert.equal(A.OV_GROUPS.length, 3);
});

test('layout merge: unknown keys dropped, missing top items appended, bad modes ignored, defaults not stored', () => {
  const A = make();
  const n = A.normOv({
    order: ['stats', 'bogus', 'day', 'stats'],
    off: {sync: 1, nope: 1, todo: 0},
    mods: {weak: 'hide', exam: 'fold', cal: 'wat', nothing: 'hide', level: 'show'},
    gopen: {g2: 1, g9: 1}
  });
  assert.deepEqual(n.order, ['stats', 'day', 'sync', 'todo', 'dogo', 'sprint']);
  assert.deepEqual(n.off, {sync: 1});
  assert.deepEqual(n.mods, {weak: 'hide', level: 'show'});
  assert.deepEqual(n.gopen, {g2: 1});
  assert.deepEqual(A.normOv(n), n, 'normalizing twice is stable');
  // JSON round trip keeps it (this is what sync does)
  assert.deepEqual(A.normOv(JSON.parse(JSON.stringify(n))), n);
});

test('layout edits are pure and keep the config valid', () => {
  const A = make();
  const d = A.normOv(null);
  const moved = A.ovMoveTop(d, 'stats', -1);
  assert.deepEqual(moved.order.slice(0, 3), ['day', 'stats', 'sync']);
  assert.deepEqual(d.order.slice(0, 3), ['day', 'sync', 'stats'], 'input is not changed');
  assert.deepEqual(A.ovMoveTop(d, 'day', -1).order, d.order, 'first item cannot go up');
  assert.deepEqual(A.ovMoveTop(d, 'sprint', 1).order, d.order, 'last item cannot go down');
  assert.deepEqual(A.ovSetTopOn(d, 'day', false).off, {day: 1});
  assert.deepEqual(A.ovSetTopOn(A.ovSetTopOn(d, 'day', false), 'day', true).off, {});
  const m = A.ovSetMode(d, 'weak', 'hide');
  assert.equal(A.ovMode(m, 'weak'), 'hide');
  assert.deepEqual(A.ovSetMode(m, 'weak', 'show').mods, {}, 'back to default is not stored');
  assert.equal(A.ovMode(A.ovSetMode(d, 'level', 'show'), 'level'), 'show');
  assert.deepEqual(A.ovSetMode(d, 'not-a-module', 'hide').mods, {});
  assert.deepEqual(A.ovSetGroupOpen(d, 'g1', true).gopen, {g1: 1});
  assert.deepEqual(A.ovSetGroupOpen(A.ovSetGroupOpen(d, 'g1', true), 'g1', false).gopen, {});
});

test('reset restores defaults, clears remembered folds, stamps time and saves ui', () => {
  const A = make();
  A.S.ui = {fold: {day: true, due: false}, at: '2020-01-01T00:00:00.000Z', pracFocusDefault: true, recapSeen: '2026-12-01',
    ov: {order: ['stats', 'day'], off: {sync: 1}, mods: {weak: 'hide'}, gopen: {g1: 1}}};
  A.ovReset();
  assert.deepEqual(A.S.ui.ov, A.ovDefaultLayout());
  assert.deepEqual(A.S.ui.fold, {});
  assert.ok(Date.parse(A.S.ui.at) > Date.parse('2024-01-01'));
  assert.equal(A.S.ui.pracFocusDefault, true, 'unrelated ui settings stay');
  assert.equal(A.S.ui.recapSeen, '2026-12-01');
  assert.deepEqual(A.saved, ['ui']);
});

test('fold state: explicit user choice wins, otherwise the module default', () => {
  const A = make();
  A.S.ui = A.normUi(null);
  assert.equal(A.ovFolded('exam'), true);
  assert.equal(A.ovFolded('due'), false);
  assert.equal(A.ovFolded('day'), false);
  A.S.ui.fold = {exam: false, due: true};
  assert.equal(A.ovFolded('exam'), false);
  assert.equal(A.ovFolded('due'), true);
  A.S.ui.ov = A.ovSetMode(A.ovLayout(), 'weak', 'fold');
  assert.equal(A.ovFolded('weak'), true);
});

test('ui sync: normUi keeps ov, newer ui wins as a whole, both sync paths carry S.ui', () => {
  const A = make();
  const lay = A.ovSetMode(A.ovSetTopOn(A.normOv(null), 'sync', false), 'weak', 'hide');
  const u = A.normUi({fold: {exam: false}, at: '2026-12-03T10:00:00.000Z', ov: lay, ovHide: true, recapSeen: '2026-12-02'});
  assert.deepEqual(u.ov, lay);
  assert.equal(u.ovHide, true);
  assert.equal(u.recapSeen, '2026-12-02');
  assert.deepEqual(A.normUi(null).ov, A.ovDefaultLayout(), 'old data without ov gets defaults');
  const older = A.normUi({at: '2026-12-01T00:00:00.000Z', ov: A.normOv(null)});
  assert.deepEqual(A.mergeUi(u, older).ov, lay);
  assert.deepEqual(A.mergeUi(older, u).ov, lay);
  // Gist: syncPack ships the whole S.ui; apply and merge go through normUi / mergeUi
  assert.match(html, /function syncPack\(\)\{return\{[^]*?\bui:S\.ui\b/);
  assert.match(html, /if\(d\.ui\)S\.ui=normUi\(d\.ui\)/);
  assert.match(html, /ui:mergeUi\(newer\.ui,older\.ui\)/);
  // Supabase: the ui section (label 界面) is one of the synced sections
  assert.match(html, /var SB_SECS=\[[^\]]*'ui'[^\]]*\]/);
});

test('page structure: 当日任务 is the first thing in the overview, groups and settings card exist', () => {
  const home = html.slice(html.indexOf('<section class="tab on" id="t-home">'), html.indexOf('<section class="tab" id="t-papers">'));
  assert.ok(home.indexOf('id="ovi_day"') < home.indexOf('id="ovi_sync"'));
  assert.ok(home.indexOf('id="dtCard"') > home.indexOf('id="ovi_day"') && home.indexOf('id="dtCard"') < home.indexOf('id="ovi_sync"'));
  assert.ok(home.indexOf('id="dtCard"') < home.indexOf('id="ovLower"'), '当日任务 is outside the collapsible groups');
  const lower = home.slice(home.indexOf('id="ovLower"'));
  assert.equal((lower.match(/data-gh="g\d"/g) || []).length, 3);
  assert.equal(lower.indexOf('id="dtCard"'), -1);
  ['exam', 'week', 'due', 'weak', 'book', 'focus', 'cause', 'kdacc', 'tm', 'level', 'dim', 'cal', 'trend', 'prog', 'bd'].forEach((k) => {
    assert.ok(lower.includes('data-fk="' + k + '"'), k);
  });
  assert.ok(lower.includes('id="ovBoxDayRecap"') && lower.includes('id="ovBoxRecap"'));
  ['dayrecap', 'recap'].forEach((k) => assert.ok(html.includes('data-fk="' + k + '"')));
  assert.ok(home.includes('id="h_more"') && home.includes('id="h_menu"'));
  assert.ok(home.indexOf('id="h_menu"') < home.indexOf('id="h_copy"') && home.indexOf('id="h_copy"') < home.indexOf('id="h_pkg"') && home.indexOf('id="h_pkg"') < home.indexOf('id="ovDash"'));
  assert.ok(home.includes('id="bookCard"') && home.includes('id="examCard"') && home.includes('id="dueCard"') && home.includes('id="weakCard"'));
  assert.ok(html.includes('id="ovCfgCard"') && html.includes('id="ovcfg_reset"') && html.includes('id="set_layout"'));
  assert.ok(!html.includes('id="ovFoldBar"'));
});

test('phone first screen: four stats in one row, one-line sync bar', () => {
  const css = html.slice(0, html.indexOf('</style>'));
  assert.match(css, /@media\(max-width:720px\)\{[^}]*ov-stats\{grid-template-columns:repeat\(4,1fr\)\}/s);
  assert.match(css, /#syncBar\{flex-wrap:nowrap!important/);
  assert.match(css, /\.ov-stat \.sub\{display:none\}/);
});

test('duplicates: 薄弱考点 / 到期重做 short lists are gone from the top; timers follow the fold state', () => {
  const fn = extractFn('renderOverview');
  assert.ok(!fn.includes('<h2>薄弱考点</h2>'));
  assert.ok(!fn.includes('<h2 style="margin:0">到期重做</h2>'));
  assert.ok(!fn.includes('ovHide'));
  assert.ok(html.includes("!ovFolded('day'))renderDay()") && html.includes("!ovFolded('day'))dtPaintTimers()"));
});

test('version and changelog', () => {
  assert.ok(appVer.appVer >= 2026120307);
  assert.match(html, new RegExp('var APP_VER=' + appVer.appVer + ';'));
  assert.match(html, /\{ver:2026120306,items:\[/);
  assert.match(html, /\{ver:2026120307,items:\[/);
});
