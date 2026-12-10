const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const verFile = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));
const pack = JSON.parse(fs.readFileSync(path.join(root, 'tiku', 'zhengzhi.json'), 'utf8'));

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

test('APP_VER bumped and matches app-ver.json', function () {
  const m = html.match(/var APP_VER=(\d+);/);
  assert.ok(m);
  assert.equal(+m[1], verFile.appVer);
  assert.ok(verFile.appVer >= 2026120114);
});

test('UI has 政治理论 tab, panes, import, and help', function () {
  assert.ok(html.indexOf('data-t="zz"') > 0);
  assert.ok(html.indexOf('id="t-zz"') > 0);
  assert.ok(html.indexOf('id="zz_side"') > 0);
  assert.ok(html.indexOf('id="zz_impBtn"') > 0);
  assert.ok(html.indexOf('data-zzp="shizheng"') > 0);
  assert.ok(html.indexOf('data-zzp="errs"') > 0);
  assert.match(html, /今日待背/);
  assert.match(html, /转速记卡/);
  assert.match(html, /\d+\. 政治理论</);
  assert.match(html, /tiku\/zhengzhi\.json/);
  assert.match(html, /html\[data-theme="dark"\] \.zz-easy/);
});

test('handbook extraction shape, wording, and skipped ads', function () {
  assert.ok(pack.books && pack.books[0]);
  const book = pack.books[0];
  assert.equal(book.parts.length, 2);
  assert.equal(book.parts[0].title, '第一篇 党的创新理论');
  assert.equal(book.parts[1].title, '第二篇 党和国家方针政策');
  let sections = 0, points = 0, examples = 0;
  book.parts.forEach(function (p) {
    p.chapters.forEach(function (ch) {
      examples += (ch.examples || []).length;
      (ch.sections || []).forEach(function (s) {
        sections++;
        points += (s.points || []).length;
        examples += (s.examples || []).length;
        (s.points || []).forEach(function (pt) {
          assert.ok(pt.id);
          assert.ok(Array.isArray(pt.blanks));
          const blob = (pt.title || '') + (pt.body || '') + (pt.easies || []).join('');
          assert.equal(/关注.?花生十三/.test(blob), false);
          assert.equal(/第\s*\d+\s*页/.test(blob), false);
        });
      });
    });
  });
  assert.equal(sections, 23);
  assert.ok(points >= 160 && points <= 220, 'points ' + points);
  assert.ok(examples >= 50, 'examples ' + examples);

  const intro = book.parts[0].chapters[0].sections[0];
  assert.equal(intro.title, '第一节 绪论');
  const titles = intro.points.map(function (p) { return p.title; });
  assert.deepEqual(titles, [
    '公开问世',
    '直接理论来源',
    '鲜明特征',
    '哲学的含义',
    '哲学的基本问题',
    '哲学基本派别 · 唯物主义',
    '哲学基本派别 · 唯心主义'
  ]);
  assert.match(intro.points[0].body, /共产党宣言/);
  assert.match(intro.points[0].body, /陈望道/);
  assert.match(intro.points[1].body, /德国的古典哲学/);
  assert.match(intro.points[1].body, /空想社会主义/);
  assert.match(intro.points[2].body, /科学性、革命性、实践性、人民性、发展性/);
  assert.ok((intro.points[3].easies || []).some(function (s) { return /哲学等同于世界观/.test(s); }));
  assert.equal((intro.examples || []).length, 2);

  const months = book.parts[1].chapters[1].sections.map(function (s) { return s.month; });
  assert.deepEqual(months, ['2025-10','2025-11','2025-12','2026-01','2026-02','2026-03','2026-04','2026-05']);
});

function stub() {
  return new Function(
    extractFn('zzNormPt') +
    extractFn('zzNormStroke') +
    extractFn('zzNormReciteItem') +
    extractFn('zzNormQuizItem') +
    extractFn('zzNormTopicProg') +
    extractFn('zzNormNov') +
    extractFn('zzPickNewer') +
    extractFn('zzMergeKeyed') +
    extractFn('zzMergeInk') +
    extractFn('zzMergeNov') +
    extractFn('zzNovLive') +
    extractFn('zzNovAhead') +
    extractFn('zzNormItem') +
    extractFn('zzNormEdits') +
    extractFn('normZz') +
    extractFn('zzItems') +
    extractFn('zzLiveCount') +
    extractFn('mergeZz') +
    extractFn('zzHasExtra') +
    extractFn('zzSchedule') +
    extractFn('zzIsDue') +
    extractFn('zzApplyEdit') +
    extractFn('zzMergeIncomingPoint') +
    extractFn('zzValidatePack') +
    extractFn('zzPointId') +
    'function parseWhen(s){if(s==null||s==="")return 0;if(typeof s==="number"&&isFinite(s))return s;var t=Date.parse(s);return isNaN(t)?0:t}' +
    'function today(){return "2026-12-01"}' +
    'function addDays(s,n){var p=s.split("-");var d=new Date(+p[0],+p[1]-1,+p[2]);d.setDate(d.getDate()+n);var y=d.getFullYear(),m=d.getMonth()+1,da=d.getDate();return y+"-"+(m<10?"0":"")+m+"-"+(da<10?"0":"")+da}' +
    'return {normZz:normZz,mergeZz:mergeZz,zzHasExtra:zzHasExtra,zzSchedule:zzSchedule,zzIsDue:zzIsDue,zzApplyEdit:zzApplyEdit,zzMergeIncomingPoint:zzMergeIncomingPoint,zzValidatePack:zzValidatePack,zzLiveCount:zzLiveCount,zzPointId:zzPointId};'
  )();
}

const api = stub();

test('review schedule is 1 day, then 3, then 7; fail resets to 1', function () {
  let it = {id: 'p1', box: 0, due: '', mastered: false};
  it = api.zzSchedule(it, true, '2026-12-01');
  assert.equal(it.box, 1);
  assert.equal(it.due, '2026-12-02');
  assert.equal(it.mastered, false);
  assert.equal(api.zzIsDue(it, '2026-12-01'), false);
  assert.equal(api.zzIsDue(it, '2026-12-02'), true);
  it = api.zzSchedule(it, true, '2026-12-02');
  assert.equal(it.box, 2);
  assert.equal(it.due, '2026-12-05');
  it = api.zzSchedule(it, true, '2026-12-05');
  assert.equal(it.box, 3);
  assert.equal(it.due, '2026-12-12');
  assert.equal(it.mastered, true);
  assert.equal(api.zzIsDue(it, '2026-12-12'), false);
  it = api.zzSchedule(it, false, '2026-12-12');
  assert.equal(it.box, 0);
  assert.equal(it.due, '2026-12-13');
  assert.equal(it.mastered, false);
});

test('user edits win over re-import', function () {
  let edits = api.zzApplyEdit({}, 'huasheng-2026:a', {title: '我改的标题', body: '我改的正文'});
  assert.equal(edits['huasheng-2026:a'].ov.title, 1);
  const incoming = {id: 'huasheng-2026:a', title: '公开问世', body: '标志：《共产党宣言》', easies: [], blanks: []};
  const got = api.zzMergeIncomingPoint(edits['huasheng-2026:a'], incoming);
  assert.equal(got.title, '我改的标题');
  assert.equal(got.body, '我改的正文');
  const fresh = api.zzMergeIncomingPoint(null, incoming);
  assert.equal(fresh.title, '公开问世');
});

test('sync merge keeps the newer local extra item', function () {
  const local = api.normZz({items: [{id: 'a', box: 2, due: '2026-12-10', upd: '2026-12-01T12:00:00.000Z'}], edits: {x: {title: 'L', upd: '2026-12-01T13:00:00.000Z', ov: {title: 1}}}});
  const cloud = api.normZz({items: [{id: 'a', box: 0, due: '2026-12-02', upd: '2026-12-01T08:00:00.000Z'}], edits: {x: {title: 'C', upd: '2026-12-01T10:00:00.000Z', ov: {title: 1}}}});
  const m = api.mergeZz(local, cloud);
  assert.equal(m.items[0].box, 2);
  assert.equal(m.edits.x.title, 'L');
  assert.equal(api.zzHasExtra({zzrecite: local}, {zzrecite: cloud}), true);
  assert.equal(api.zzHasExtra({zzrecite: cloud}, {zzrecite: local}), false);
});

test('handbook JSON validates and cloze blanks are reserved', function () {
  const v = api.zzValidatePack(pack);
  assert.ok(v);
  assert.ok(v.books.length >= 1);
  const pt = pack.books[0].parts[0].chapters[0].sections[0].points[0];
  assert.deepEqual(pt.blanks, []);
  assert.equal(api.zzValidatePack({foo: 1}), null);
});
