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

test('APP_VER matches app-ver.json and is at least 2026120114', function () {
  assert.ok(appVer);
  assert.equal(appVer, verFile.appVer);
  assert.ok(appVer >= 2026120114);
});

test('settings UI has font size steps and contrast toggle', function () {
  assert.ok(html.indexOf('id="s_fontSize"') > 0);
  assert.ok(html.indexOf('data-fs="std"') > 0);
  assert.ok(html.indexOf('data-fs="large"') > 0);
  assert.ok(html.indexOf('data-fs="xlarge"') > 0);
  assert.ok(html.indexOf('id="s_contrast"') > 0);
  assert.ok(html.indexOf('增强对比') > 0);
  assert.ok(html.indexOf('html[data-font="large"]') > 0);
  assert.ok(html.indexOf('html[data-contrast="on"]') > 0);
  assert.ok(html.indexOf('html[data-theme="dark"][data-contrast="on"]') > 0);
});

test('whats-new banner slot and dismiss control exist', function () {
  assert.ok(html.indexOf('id="whatsNew"') > 0);
  assert.ok(html.indexOf('id="wn_ok"') > 0 || html.indexOf('知道了') > 0);
  assert.ok(html.indexOf('function renderWhatsNew(') > 0);
  assert.ok(html.indexOf('function dismissWhatsNew(') > 0);
});

test('undo, drag-drop, print and keyboard hooks exist', function () {
  assert.ok(html.indexOf('function offerUndo(') > 0);
  assert.ok(html.indexOf('function doUndo(') > 0);
  assert.ok(html.indexOf('id="dropMask"') > 0);
  assert.ok(html.indexOf('function bindDropImport(') > 0);
  assert.ok(html.indexOf('function handleDroppedFiles(') > 0);
  assert.ok(html.indexOf('function practiceKeyMap(') > 0);
  assert.ok(html.indexOf('id="weekSheet"') > 0);
  assert.ok(html.indexOf('function printWeek(') > 0);
  assert.ok(html.indexOf('page-break-inside:avoid') > 0);
  assert.ok(/\.ho-q img/.test(html));
  assert.ok(html.indexOf('function exportFileName(') > 0);
  assert.ok(html.indexOf('function speakStem(') > 0);
  assert.ok(html.indexOf('id="pr_speak"') > 0);
});

const a11y = new Function(
  extractFn('normFontSize') + extractFn('normContrast') + extractFn('a11yScale') + extractFn('fsPx') +
  'return {normFontSize:normFontSize,normContrast:normContrast,a11yScale:a11yScale,fsPx:fsPx};'
)();

test('font size and contrast normalize and persist through settings defaults', function () {
  assert.equal(a11y.normFontSize('std'), 'std');
  assert.equal(a11y.normFontSize('large'), 'large');
  assert.equal(a11y.normFontSize('xlarge'), 'xlarge');
  assert.equal(a11y.normFontSize('huge'), 'std');
  assert.equal(a11y.normFontSize(''), 'std');
  assert.equal(a11y.normFontSize(null), 'std');
  assert.equal(a11y.normContrast(true), true);
  assert.equal(a11y.normContrast('on'), true);
  assert.equal(a11y.normContrast(1), true);
  assert.equal(a11y.normContrast(false), false);
  assert.equal(a11y.normContrast('off'), false);
  assert.equal(a11y.a11yScale({fontSize:'std'}), 1);
  assert.ok(a11y.a11yScale({fontSize:'large'}) > 1);
  assert.ok(a11y.a11yScale({fontSize:'xlarge'}) > a11y.a11yScale({fontSize:'large'}));
  assert.equal(a11y.fsPx(10, {fontSize:'std'}), 10);
  assert.ok(a11y.fsPx(10, {fontSize:'large'}) > 10);
});

const norm = new Function(
  'function clone(o){return JSON.parse(JSON.stringify(o))}' +
  'function num(v){v=parseFloat(v);return isFinite(v)?v:null}' +
  'function normHm(t,fb){var p=String(t||"").split(":");var h=+p[0],m=+p[1];if(!isFinite(h)||!isFinite(m))return fb||"19:00";h=Math.max(0,Math.min(23,h|0));m=Math.max(0,Math.min(59,m|0));return (h<10?"0":"")+h+":"+(m<10?"0":"")+m}' +
  'function normEn(o){return o||{}}' +
  'var DEF_RULE={recentN:6,threshold:3,perError:1,maxDeduct:10,zx:"x",alias:"",rangeCheck:true,exclM:true};' +
  'var DEF_TIERS=[[0,"入门"]];' +
  'var DEF_LAYOUT={yy:{t:40,s:0.8},cs:{t:20,s:0.5}};' +
  'var MODS=[{k:"yy"},{k:"cs"}];' +
  extractFn('normFontSize') + extractFn('normContrast') + extractFn('normSettings') +
  'return {normSettings:normSettings};'
)();

test('normSettings keeps fontSize and contrast so they sync with settings', function () {
  const a = norm.normSettings({fontSize:'large', contrast:true, theme:'dark'});
  assert.equal(a.fontSize, 'large');
  assert.equal(a.contrast, true);
  assert.equal(a.theme, 'dark');
  const b = norm.normSettings({fontSize:'nope', contrast:'off'});
  assert.equal(b.fontSize, 'std');
  assert.equal(b.contrast, false);
  const c = norm.normSettings({});
  assert.equal(c.fontSize, 'std');
  assert.equal(c.contrast, false);
  const d = norm.normSettings({fontSize:'xlarge', contrast:'on'});
  assert.equal(d.fontSize, 'xlarge');
  assert.equal(d.contrast, true);
});

const wn = new Function(
  extractVar('APP_VER') +
  extractVar('CHANGELOG') +
  extractFn('whatsNewEntries') + extractFn('whatsNewNotes') + extractFn('shouldShowWhatsNew') +
  extractFn('whatsNewSeen') + extractFn('dismissWhatsNew') +
  'return {APP_VER:APP_VER,CHANGELOG:CHANGELOG,entries:whatsNewEntries,notes:whatsNewNotes,should:shouldShowWhatsNew,seen:whatsNewSeen,dismiss:dismissWhatsNew};'
)();

test('whats-new notes are keyed by APP_VER and stay short after a jump', function () {
  assert.ok(Array.isArray(wn.CHANGELOG) && wn.CHANGELOG.length >= 3);
  assert.ok(wn.CHANGELOG.some(function (e) { return e.ver === wn.APP_VER && e.items && e.items.length; }));
  assert.equal(wn.should(wn.APP_VER, wn.APP_VER), false);
  assert.equal(wn.notes(wn.APP_VER, wn.APP_VER).length, 0);
  const fromOld = wn.notes(wn.APP_VER, 2026120111);
  assert.ok(fromOld.length >= 1);
  assert.ok(fromOld.every(function (x) { return x.ver > 2026120111 && x.ver <= wn.APP_VER; }));
  const firstVisit = wn.notes(wn.APP_VER, 0);
  assert.ok(firstVisit.length >= 1);
  assert.ok(firstVisit.length <= 8);
  const all = wn.entries(wn.APP_VER, 0);
  if (all.reduce(function (n, e) { return n + (e.items || []).length; }, 0) > 8) {
    assert.ok(firstVisit.length <= 8);
  }
});

test('dismissing whats-new stores the version and does not reappear until the next bump', function () {
  const mem = {};
  const st = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
    setItem: function (k, v) { mem[k] = String(v); }
  };
  const P = 'xingce_rpg_';
  const api = new Function(
    'P', 'st', 'APP_VER',
    extractFn('whatsNewSeen') +
    extractFn('dismissWhatsNew') +
    'return {seen:function(){return whatsNewSeen(st)},dismiss:function(v){return dismissWhatsNew(v,st)}};'
  )(P, st, wn.APP_VER);
  assert.equal(api.seen(), 0);
  api.dismiss(wn.APP_VER);
  assert.equal(api.seen(), wn.APP_VER);
  assert.equal(wn.should(wn.APP_VER, api.seen()), false);
  assert.equal(wn.should(wn.APP_VER + 1, api.seen()), true);
});

const undo = new Function(
  extractFn('undoSoftDel') +
  'return {undoSoftDel:undoSoftDel};'
)();

test('undo restores a soft-deleted item', function () {
  const list = [{id:'a', del:false, upd:'old'}, {id:'b', del:false, upd:'keep'}];
  const restore = undo.undoSoftDel(list, 'a', function (x) { x.ov = {del:1}; });
  assert.equal(list[0].del, true);
  assert.ok(list[0].upd !== 'old');
  assert.equal(list[0].ov.del, 1);
  assert.equal(list[1].del, false);
  restore();
  assert.equal(list[0].del, false);
  assert.equal(list[0].upd, 'old');
  assert.equal(list[1].del, false);
});

test('export filenames include a date', function () {
  const api = new Function(extractFn('exportFileName') + 'return {exportFileName:exportFileName};')();
  assert.equal(api.exportFileName('行测成长记备份', 'json', '2026-12-01'), '行测成长记备份_2026-12-01.json');
  assert.equal(api.exportFileName('给助手的数据', 'json', '2026-12-01'), '给助手的数据_2026-12-01.json');
  assert.equal(api.exportFileName('错题讲义', '', '2026-12-01'), '错题讲义_2026-12-01');
  assert.ok(/_2026-12-01\.json$/.test(api.exportFileName('本周学习报告', 'json', '2026-12-01')));
  assert.match(html, /exportFileName\('行测成长记备份'/);
  assert.match(html, /exportFileName\('给助手的数据'/);
  assert.match(html, /withPrintTitle\('错题讲义'/);
  assert.match(html, /withPrintTitle\('本周学习报告'/);
});

test('practice keys map A–D, 1–4, and prev/next arrows', function () {
  const api = new Function(extractFn('practiceKeyMap') + 'return {map:practiceKeyMap};')();
  assert.deepEqual(api.map('a'), {type:'opt', ch:'A'});
  assert.deepEqual(api.map('B'), {type:'opt', ch:'B'});
  assert.deepEqual(api.map('3'), {type:'opt', ch:'C'});
  assert.deepEqual(api.map('4'), {type:'opt', ch:'D'});
  assert.deepEqual(api.map('ArrowRight'), {type:'next'});
  assert.deepEqual(api.map('ArrowLeft'), {type:'prev'});
  assert.equal(api.map('Escape'), null);
  assert.equal(api.map(''), null);
});

test('print CSS keeps figures and week blocks from splitting mid-item', function () {
  assert.match(html, /page-break-inside:\s*avoid/);
  assert.match(html, /break-inside:\s*avoid/);
  assert.ok(html.indexOf('.ho-q img') >= 0);
  assert.ok(html.indexOf('.wk-block') >= 0);
});
