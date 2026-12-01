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
  'function esc(s){return String(s==null?"":s)}' +
  'function r1(x){return Math.round(x*10)/10}' +
  'function th(n,fb){return fb}' +
  'var ACC="#2f3e8f";' +
  'function normName(s){return String(s||"").trim()}' +
  extractFn('shortMD') +
  extractFn('parseCauseBookId') +
  extractFn('causeBookId') +
  extractFn('redoItemFile') +
  extractFn('timeTrendRedo') +
  extractFn('timeTrendSummary') +
  extractFn('lineSVG') +
  extractFn('renderTimeTrend') +
  'var S={redo:[],errbooks:{yy:{},sl:{},zz:{}}};' +
  'return {APP_VER:APP_VER,S:S,shortMD:shortMD,parseCauseBookId:parseCauseBookId,causeBookId:causeBookId,redoItemFile:redoItemFile,timeTrendRedo:timeTrendRedo,timeTrendSummary:timeTrendSummary,lineSVG:lineSVG,renderTimeTrend:renderTimeTrend};'
)();

function sec(n, file, mod) {
  return {mod: mod || 'yy', file: file || '', t: n * 1000};
}

test('APP_VER matches app-ver.json and is at least 2026120112', function () {
  assert.equal(api.APP_VER, appVer.appVer);
  assert.ok(api.APP_VER >= 2026120112);
  assert.match(html, new RegExp('var APP_VER=' + api.APP_VER + ';'));
});

test('用时走势 card has no 套卷用时 series', function () {
  const fn = extractFn('renderTimeTrend');
  assert.doesNotMatch(fn, /套卷用时（分钟）/);
  assert.doesNotMatch(fn, /id="tmPaper"/);
  assert.doesNotMatch(fn, /ZC\.tmP/);
  assert.doesNotMatch(fn, /示例数据/);
  assert.match(fn, /重做平均每题（秒）/);
  assert.match(fn, /最近一次/);
  assert.match(fn, /近.*次平均/);
  assert.match(fn, /最快/);
  assert.match(fn, /id="tmRedo"/);
  assert.match(fn, /listCauseBooks/);
  assert.match(html, /id="timeCard"/);
  assert.match(html, /id="p_tm"/); // registration form may still have 套卷用时
  assert.doesNotMatch(html, /grid g2" style="margin-top:12px"><div><h3 style="margin-top:0">套卷用时/);
});

test('shortMD formats ISO dates as M/D', function () {
  assert.equal(api.shortMD('2026-10-08T12:00:00.000Z'), '10/8');
  assert.equal(api.shortMD('2026-11-30T08:01:00+08:00'), '11/30');
  assert.equal(api.shortMD('2026-11-01'), '11/1');
});

test('timeTrendRedo filters sessions by 错题本, including a file lookup fallback', function () {
  api.S.errbooks.yy['选词填空错题本.xlsx'] = {rows: [{src: '套题3', q: 21}]};
  api.S.errbooks.yy['中心理解错题本_来源补全.xlsx'] = {rows: [{src: '套题5', q: 1}]};
  api.S.errbooks.sl['数量关系错题本.xlsx'] = {rows: [{src: '套题3', q: 80}]};
  api.S.errbooks.zz['政治理论错题本.xlsx'] = {rows: []};

  const redo = [
    {at: '2026-11-20T10:00:00Z', label: '选词', n: 2, time: 2 * 40 * 1000, items: [
      sec(40, '选词填空错题本.xlsx', 'yy'),
      sec(40, '选词填空错题本.xlsx', 'yy')
    ]},
    {at: '2026-11-21T10:00:00Z', label: '混合', n: 3, time: (30 + 50 + 70) * 1000, items: [
      sec(30, '选词填空错题本.xlsx', 'yy'),
      sec(50, '中心理解错题本_来源补全.xlsx', 'yy'),
      sec(70, '数量关系错题本.xlsx', 'sl')
    ]},
    {at: '2026-11-22T10:00:00Z', label: '旧记录无file', n: 1, time: 45 * 1000, items: [
      {mod: 'yy', key: '套题3#21#yy', paper: '套题3', q: 21, t: 45000}
    ]}
  ];

  const all = api.timeTrendRedo(redo, 'all');
  assert.equal(all.length, 3);
  assert.equal(all[0].avgSec, 40);
  assert.equal(all[1].avgSec, 50);
  assert.equal(all[2].avgSec, 45);

  const xc = api.timeTrendRedo(redo, 'yy::选词填空错题本.xlsx');
  assert.equal(xc.length, 3);
  assert.equal(xc[0].avgSec, 40);
  assert.equal(xc[0].n, 2);
  assert.equal(xc[1].avgSec, 30);
  assert.equal(xc[1].n, 1);
  assert.equal(xc[2].avgSec, 45); // resolved via errbook key
  assert.equal(xc[2].n, 1);

  const zx = api.timeTrendRedo(redo, 'yy::中心理解错题本_来源补全.xlsx');
  assert.equal(zx.length, 1);
  assert.equal(zx[0].avgSec, 50);
  assert.equal(zx[0].n, 1);

  const empty = api.timeTrendRedo(redo, 'zz::政治理论错题本.xlsx');
  assert.equal(empty.length, 0);

  const sl = api.timeTrendRedo(redo, 'sl::数量关系错题本.xlsx');
  assert.equal(sl.length, 1);
  assert.equal(sl[0].avgSec, 70);
});

test('timeTrendSummary reports last, last-7 average, fastest, and trend vs previous 7', function () {
  const pts = [];
  for (let i = 0; i < 14; i++) pts.push({avgSec: i < 7 ? 40 : 30, at: '2026-11-' + String(i + 1).padStart(2, '0')});
  const s = api.timeTrendSummary(pts);
  assert.equal(s.last, 30);
  assert.equal(s.avg7, 30);
  assert.equal(s.fastest, 30);
  assert.equal(s.trend.dir, 'fast');
  assert.equal(s.trend.diff, 10);
  assert.equal(s.trend.prevN, 7);

  const slow = api.timeTrendSummary([
    {avgSec: 20}, {avgSec: 20}, {avgSec: 20}, {avgSec: 20}, {avgSec: 20}, {avgSec: 20}, {avgSec: 20},
    {avgSec: 30}, {avgSec: 30}, {avgSec: 30}, {avgSec: 30}, {avgSec: 30}, {avgSec: 30}, {avgSec: 30}
  ]);
  assert.equal(slow.trend.dir, 'slow');
  assert.equal(slow.trend.diff, 10);

  const short = api.timeTrendSummary([{avgSec: 40}, {avgSec: 32}]);
  assert.equal(short.last, 32);
  assert.equal(short.avg7, 36);
  assert.equal(short.fastest, 32);
  assert.equal(short.trend, null);
});

test('time chart x labels stay sparse and angled, and only extrema values are written', function () {
  const labels = ['10/8', '10/10', '10/12', '10/14', '10/16', '10/18', '10/20', '10/22', '10/25', '10/27',
    '10/29', '11/1', '11/3', '11/5', '11/8', '11/10', '11/13', '11/15', '11/18', '11/20',
    '11/22', '11/24', '11/26', '11/28', '11/30'];
  const vals = [48.6, 46.2, 51.0, 44.8, 43.1, 47.5, 42.0, 40.6, 39.8, 45.2,
    38.4, 37.1, 36.5, 41.3, 35.0, 34.2, 33.8, 39.1, 32.4, 31.0,
    29.6, 34.5, 28.2, 26.8, 31.4];
  const svg = api.lineSVG(vals, labels, {angle: true, sparse: true, maxLabs: 7, mark: 'extrema', fill: true, cid: 'tmR'});
  assert.match(svg, /rotate\(-32 /);
  assert.match(svg, />10\/8</);
  assert.match(svg, />11\/30</);
  const xLabs = labels.filter(function (l) { return svg.indexOf('>' + l + '<') >= 0; });
  assert.ok(xLabs.length < 14, 'x labels should be sparse, got ' + xLabs.length + ': ' + xLabs.join(','));
  assert.ok(xLabs.length >= 4);
  // value labels: peak 51, fastest 26.8, last 31.4 — not every point
  assert.match(svg, />51</);
  assert.match(svg, />26.8</);
  assert.match(svg, />31.4</);
  assert.doesNotMatch(svg, />42</);
  assert.doesNotMatch(svg, />39.8</);
});

test('default lineSVG still labels every zoomed window point (unrelated charts unchanged)', function () {
  const labels = Array.from({length: 30}, function (_, i) { return '套题' + (i + 1); });
  const vals = labels.map(function (_, i) { return 50 + (i % 7); });
  const zoomed = api.lineSVG(vals, labels, {win: {a: 10, b: 17}, cid: 'trend'});
  const count = labels.filter(function (l) { return zoomed.indexOf('>' + l + '</text>') >= 0; }).length;
  assert.equal(count, 8);
});
