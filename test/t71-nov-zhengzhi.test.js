const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const verFile = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));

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

function novPack() {
  const a = html.indexOf('<script type="application/json" id="zzNovData">');
  const b = html.indexOf('</script>', a);
  return JSON.parse(html.slice(a + '<script type="application/json" id="zzNovData">'.length, b));
}

test('version 2026121002 is the November study page', function () {
  const m = html.match(/var APP_VER=(\d+);/);
  assert.equal(+m[1], 2026121002);
  assert.equal(verFile.appVer, 2026121002);
  assert.match(html, /政治理论改为 2026年11月时政学习页/);
  assert.equal((html.match(/<html lang=/g) || []).length, 1);
});

test('November page keeps the old handbook and error book', function () {
  assert.match(html, /id="zz_nov"/);
  assert.match(html, /id="zz_legacy"/);
  assert.match(html, /旧手册/);
  assert.match(html, /错题本/);
  assert.match(html, /id="zz_backNov"/);
  assert.match(html, /笔记已保存/);
  assert.match(html, /2026年11月/);
  assert.match(html, /收起 ‹/);
});

test('ten topics, cloze answers, 32 questions, and deduped news are embedded', function () {
  const pack = novPack();
  assert.equal(pack.topics.length, 10);
  assert.equal(pack.questions.length, 32);
  assert.deepEqual(pack.questions.map(function (q) { return q.topic; }).filter(function (t, i, a) { return a.indexOf(t) === i; }),
    ['t1','t2','t3','t4','t5','t6','t7','t8','t9','t10']);
  const q1 = pack.questions[0];
  assert.equal(q1.n, 1);
  assert.equal(q1.ans, 'C');
  assert.equal(q1.opts.length, 4);
  assert.match(q1.why, /新时代中国特色社会主义/);
  pack.questions.forEach(function (q) {
    assert.equal(q.opts.length, 4, 'Q' + q.n);
    assert.match(q.ans, /^[A-D]$/);
    assert.ok(q.why);
  });
  const t1 = pack.topics[0];
  assert.match(t1.title, /孙中山先生诞辰 160 周年/);
  assert.match(t1.paras.join('\n'), /伟大的民族英雄、伟大的爱国主义者、中国民主革命的伟大先驱/);
  const know = JSON.stringify(t1.know);
  assert.equal(know.indexOf('改革创新精神'), -1);
  assert.equal(know.indexOf('两个确立'), -1);
  assert.equal(know.indexOf('武装斗争'), -1);
  assert.match(know, /高扬爱国主义精神/);
  const answers = [];
  t1.cloze.forEach(function (sec) {
    sec.items.forEach(function (it) {
      it.parts.forEach(function (p) { if (p.a) answers.push(p.a); });
    });
  });
  assert.ok(answers.indexOf('两个结合') >= 0);
  assert.ok(answers.indexOf('爱国主义') >= 0);
  assert.ok(answers.indexOf('新民主主义革命') >= 0);
  const cats = ['重要讲话','科技','外交','民生','经济','体育','其他'];
  cats.forEach(function (c) { assert.ok(pack.news[c] && pack.news[c].length, c); });
  const speech = pack.news['重要讲话'].map(function (x) { return x.title; }).join('\n');
  assert.match(speech, /黄河保护治理/);
  assert.match(speech, /国有企业党的建设/);
});

const api = new Function(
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
  'function parseWhen(s){if(!s)return 0;var t=Date.parse(s);return isNaN(t)?0:t}' +
  'return {normZz:normZz,mergeZz:mergeZz,zzHasExtra:zzHasExtra,zzLiveCount:zzLiveCount,zzNormNov:zzNormNov};'
)();

test('notes and quiz survive normZz and merge by time', function () {
  const older = {id:'s1', tool:'pen', color:'red', pts:[{p:0,c:3,x:0.2,y:0.4,r:0.5}], upd:'2026-12-10T01:00:00.000Z'};
  const newer = {id:'s1', tool:'hi', color:'blue', pts:[{p:0,c:8,x:0.5,y:0.2,r:0.8}], upd:'2026-12-10T03:00:00.000Z'};
  const other = {id:'s2', tool:'pen', color:'black', pts:[{p:1,m:1,x:1.2,y:0.3,r:0.4}], upd:'2026-12-10T02:00:00.000Z'};
  const local = api.normZz({items:[{id:'a', box:1, upd:'2026-12-01T00:00:00.000Z'}], nov:{topics:{t1:{ink:{strokes:[newer, other], upd:'2026-12-10T03:00:00.000Z'}, quiz:{'1':{pick:'C', ok:true, upd:'2026-12-10T04:00:00.000Z'}}, recite:{'0:0':{box:2, due:'2026-12-13', result:'ok', upd:'2026-12-10T04:00:00.000Z'}}}}}});
  assert.equal(local.nov.topics.t1.ink.strokes.length, 2);
  assert.equal(local.nov.topics.t1.quiz['1'].pick, 'C');
  assert.equal(local.items[0].box, 1);
  assert.ok(api.zzLiveCount(local) >= 4);
  const cloud = api.normZz({nov:{topics:{t1:{ink:{strokes:[older], upd:'2026-12-10T01:00:00.000Z'}, quiz:{'1':{pick:'A', ok:false, upd:'2026-12-10T01:00:00.000Z'}}}}}});
  const merged = api.mergeZz(local, cloud);
  const strokes = merged.nov.topics.t1.ink.strokes;
  const s1 = strokes.filter(function (s) { return s.id === 's1'; })[0];
  assert.equal(s1.tool, 'hi');
  assert.equal(s1.color, 'blue');
  assert.ok(strokes.some(function (s) { return s.id === 's2' && s.pts[0].m === 1; }));
  assert.equal(merged.nov.topics.t1.quiz['1'].pick, 'C');
  assert.equal(merged.items[0].id, 'a');
  const wiped = api.normZz({items:[]});
  const kept = api.mergeZz(local, wiped);
  assert.equal(kept.nov.topics.t1.ink.strokes.length, 2);
  assert.equal(api.zzHasExtra({zzrecite:local}, {zzrecite:cloud}), true);
});

test('a newer deletion removes the stroke on merge', function () {
  const live = {id:'s1', tool:'pen', color:'red', pts:[{p:0,c:1,x:0,y:0,r:0.5}], upd:'2026-12-10T01:00:00.000Z'};
  const gone = {id:'s1', tool:'pen', color:'red', pts:[{p:0,c:1,x:0,y:0,r:0.5}], del:true, upd:'2026-12-10T05:00:00.000Z'};
  const a = api.normZz({nov:{topics:{t1:{ink:{strokes:[live]}}}}});
  const b = api.normZz({nov:{topics:{t1:{ink:{strokes:[gone]}}}}});
  const m = api.mergeZz(a, b);
  assert.equal(m.nov.topics.t1.ink.strokes[0].del, true);
  assert.equal(api.zzLiveCount(m), 0);
});
