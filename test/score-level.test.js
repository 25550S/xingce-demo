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
  'function r1(x){return Math.round(x*10)/10}' +
  extractVar('SCORE_BASE') +
  extractFn('paperAvgOf') +
  extractFn('corrScore') +
  extractFn('trimLevelScores') +
  extractFn('levelNote') +
  extractFn('paperKey') +
  extractFn('mergePapers') +
  'return {SCORE_BASE:SCORE_BASE,paperAvgOf:paperAvgOf,corrScore:corrScore,trimLevelScores:trimLevelScores,levelNote:levelNote,paperKey:paperKey,mergePapers:mergePapers};'
)();

test('SCORE_BASE is 60', function () {
  assert.equal(api.SCORE_BASE, 60);
});

test('corrScore: no average uses raw total', function () {
  assert.equal(api.corrScore(72, null), 72);
  assert.equal(api.corrScore(72, undefined), 72);
  assert.equal(api.corrScore(72, ''), 72);
  assert.equal(api.corrScore(72, 'x'), 72);
  assert.equal(api.corrScore(null, 60), null);
});

test('corrScore: BASE + (myScore − paperAvg)', function () {
  assert.equal(api.corrScore(70, 62), 68);        // 60 + 8
  assert.equal(api.corrScore(50, 70), 40);        // 60 - 20
  assert.equal(api.corrScore(62, 62), 60);
  assert.equal(api.corrScore(70.15, 62.1), 68.1); // 68.05 → 68.1
  assert.equal(api.corrScore(70.14, 62.1), 68);   // 68.04 → 68.0
});

test('paperAvgOf treats empty as missing', function () {
  assert.equal(api.paperAvgOf({avg: 65.5}), 65.5);
  assert.equal(api.paperAvgOf({avg: '58'}), 58);
  assert.equal(api.paperAvgOf({avg: null}), null);
  assert.equal(api.paperAvgOf({avg: ''}), null);
  assert.equal(api.paperAvgOf({}), null);
  assert.equal(api.paperAvgOf(null), null);
});

test('trimLevelScores: n<=3 is a plain average', function () {
  assert.equal(api.trimLevelScores([]), null);
  const one = api.trimLevelScores([70]);
  assert.deepEqual({avg: one.avg, n: one.n, dropped: one.dropped, rule: one.rule}, {avg: 70, n: 1, dropped: 0, rule: 'plain'});
  const two = api.trimLevelScores([50, 70]);
  assert.equal(two.avg, 60);
  assert.equal(two.rule, 'plain');
  const three = api.trimLevelScores([50, 60, 70]);
  assert.equal(three.avg, 60);
  assert.equal(three.dropped, 0);
  assert.equal(three.rule, 'plain');
});

test('trimLevelScores: 4–5 drop the single most extreme (tie → higher)', function () {
  const four = api.trimLevelScores([50, 60, 61, 62]); // mean 58.25, drop 50
  assert.equal(four.rule, 'oneExtreme');
  assert.equal(four.dropped, 1);
  assert.equal(four.n, 4);
  assert.equal(four.used, 3);
  assert.equal(four.avg, 61);

  const five = api.trimLevelScores([40, 70, 71, 72, 73]); // mean 65.2, drop 40
  assert.equal(five.rule, 'oneExtreme');
  assert.equal(five.avg, 71.5);

  const tie = api.trimLevelScores([50, 60, 60, 70]); // mean 60, both ends d=10, drop higher 70
  assert.equal(tie.avg, 56.7); // (50+60+60)/3 = 56.666… → 56.7
  assert.deepEqual(tie.scores, [50, 60, 60]);
});

test('trimLevelScores: n>=6 drop highest and lowest, average the rest', function () {
  const six = api.trimLevelScores([50, 60, 62, 64, 66, 90]);
  assert.equal(six.rule, 'highlow');
  assert.equal(six.dropped, 2);
  assert.equal(six.used, 4);
  assert.equal(six.avg, 63); // 60+62+64+66

  const seven = api.trimLevelScores([40, 50, 55, 60, 65, 70, 99]);
  assert.equal(seven.avg, 60); // 50+55+60+65+70
  assert.equal(seven.used, 5);

  // unsorted input still drops global min/max
  const mixed = api.trimLevelScores([90, 62, 50, 66, 64, 60]);
  assert.equal(mixed.avg, 63);
});

test('levelNote wording matches the fallback rule', function () {
  assert.equal(
    api.levelNote({rule: 'highlow', n: 6, withAvg: 3}),
    '按难度校正，去掉最高最低。最近 6 套中有 3 套填写了平均分。'
  );
  assert.equal(
    api.levelNote({rule: 'oneExtreme', n: 4, withAvg: 1}),
    '按难度校正，去掉最偏离的一套。最近 4 套中有 1 套填写了平均分。'
  );
  assert.equal(
    api.levelNote({rule: 'plain', n: 2, withAvg: 0}),
    '按难度校正。最近 2 套中有 0 套填写了平均分。'
  );
});

test('mergePapers keeps avg when the newer copy omitted it', function () {
  const older = [{id: 'a', name: '套题1', date: '2026-01-01', avg: 65, mods: {}}];
  const newerMissing = [{id: 'a', name: '套题1', date: '2026-01-01', mods: {t: 1}}];
  const kept = api.mergePapers(newerMissing, older);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].avg, 65);
  assert.equal(kept[0].mods.t, 1);

  const newerHas = [{id: 'a', name: '套题1', date: '2026-01-01', avg: 70, mods: {}}];
  const overwritten = api.mergePapers(newerHas, older);
  assert.equal(overwritten[0].avg, 70);

  const onlyNew = api.mergePapers([{id: 'b', name: '套题2', date: '2026-02-01', avg: 58}], []);
  assert.equal(onlyNew[0].avg, 58);
});

test('UI stores and explains the optional 平均分 field', function () {
  assert.ok(html.indexOf('id="p_avg"') > 0);
  assert.ok(html.indexOf('id="pd_avg"') > 0);
  assert.ok(html.indexOf('placeholder="如粉笔全站平均分"') > 0);
  assert.ok(html.indexOf('var DEF_RULE={recentN:6,') > 0);
  assert.ok(html.indexOf("var N=+S.settings.recentN||6") > 0);
  // charts still use raw paperScore totals, not correctedScore
  const lineStart = html.indexOf('function lineSVG');
  const lineEnd = html.indexOf('\nfunction ', lineStart + 1);
  const lineFn = html.slice(lineStart, lineEnd);
  assert.ok(lineFn.indexOf('correctedScore') < 0);
  assert.ok(html.indexOf("取最近套卷数:S.settings.recentN") > 0);
});
