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

test('APP_VER matches app-ver.json and is 2026120302', function () {
  const pageVer = (html.match(/var APP_VER=(\d+);/) || [])[1];
  assert.equal(Number(pageVer), 2026120302);
  assert.equal(verFile.appVer, 2026120302);
  assert.match(html, /ver:2026120302/);
  assert.match(html, /电脑导入的套卷和图包会自动同步到手机/);
  assert.match(html, /把材料放到选项上面/);
});

test('private papers are not published in public tiku paths', function () {
  assert.match(html, /qbank:typeof userQbPack==='function'\?userQbPack\(\):undefined/);
  assert.match(html, /var GH_FIG='xingce-growth-figs\.json'/);
  assert.doesNotMatch(html, /tiku\/qb\.json.*userQbPack/);
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  assert.match(readme, /不会出现你的错题本或私人试卷/);
  assert.equal(fs.existsSync(path.join(__dirname, '..', 'tiku', 'qb.json')), true);
});

const store = {};
const localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; }
};

const api = new Function(
  'localStorage',
  extractVar('P') +
  extractVar('GH_FIG') +
  extractVar('FIG_CHUNK_N') +
  extractVar('SYNC_JSON_MAX') +
  'var QB={};' +
  extractFn('lsGet') +
  extractFn('lsSet') +
  extractFn('parseWhen') +
  extractFn('loadDeletedMap') +
  extractFn('saveDeletedMap') +
  extractFn('LS_QB_DEL') +
  extractFn('LS_FIG_DEL') +
  extractFn('loadQbDeleted') +
  extractFn('saveQbDeleted') +
  extractFn('loadFigDeleted') +
  extractFn('saveFigDeleted') +
  extractFn('markDeleted') +
  extractFn('unmarkDeleted') +
  extractFn('markUserQbDeleted') +
  extractFn('unmarkUserQbDeleted') +
  extractFn('markFigDeleted') +
  extractFn('unmarkFigDeleted') +
  extractFn('isUserPaper') +
  extractFn('paperStamp') +
  extractFn('paperWeight') +
  extractFn('cloneQbPaper') +
  extractFn('pickQbPaper') +
  extractFn('userQbPapersMap') +
  extractFn('userQbPack') +
  extractFn('qbankPaperCount') +
  extractFn('mergeTombstones') +
  extractFn('mergeUserQb') +
  extractFn('fnv1a') +
  extractFn('figSafeId') +
  extractFn('figPackHash') +
  extractFn('figSplitChunks') +
  extractFn('figJoinChunks') +
  extractFn('figChunkName') +
  extractFn('figEncodeRec') +
  extractFn('figDecodeRec') +
  extractFn('figManifestPack') +
  extractFn('mergeFigManifest') +
  extractFn('packJsonSize') +
  extractFn('packTooLargeMsg') +
  extractFn('isSizeErr') +
  extractFn('classifyGhErr') +
  extractFn('syncFailNext') +
  'function figCount(d){return Object.keys((d&&d.q)||{}).length+Object.keys((d&&d.m)||{}).length}' +
  'return {QB:QB,get qb(){return QB},setQb:function(v){QB=v;},' +
  'isUserPaper:isUserPaper,paperStamp:paperStamp,paperWeight:paperWeight,cloneQbPaper:cloneQbPaper,' +
  'pickQbPaper:pickQbPaper,userQbPack:userQbPack,mergeUserQb:mergeUserQb,' +
  'markUserQbDeleted:markUserQbDeleted,unmarkUserQbDeleted:unmarkUserQbDeleted,' +
  'markFigDeleted:markFigDeleted,unmarkFigDeleted:unmarkFigDeleted,' +
  'loadQbDeleted:loadQbDeleted,loadFigDeleted:loadFigDeleted,' +
  'fnv1a:fnv1a,figSafeId:figSafeId,figPackHash:figPackHash,figSplitChunks:figSplitChunks,' +
  'figJoinChunks:figJoinChunks,figChunkName:figChunkName,figEncodeRec:figEncodeRec,figDecodeRec:figDecodeRec,' +
  'figManifestPack:figManifestPack,mergeFigManifest:mergeFigManifest,' +
  'packJsonSize:packJsonSize,SYNC_JSON_MAX:SYNC_JSON_MAX,FIG_CHUNK_N:FIG_CHUNK_N,' +
  'packTooLargeMsg:packTooLargeMsg,isSizeErr:isSizeErr,classifyGhErr:classifyGhErr,syncFailNext:syncFailNext,' +
  'GH_FIG:GH_FIG,P:P};'
)(localStorage);

function userPaper(name, opts) {
  opts = opts || {};
  const qs = opts.qs || {11: {m: 'cs', s: '常识题干', o: ['A', 'B', 'C', 'D']}, 12: {m: 'cs', s: '第二题', o: ['A', 'B', 'C', 'D']}};
  return {
    name: name,
    file: opts.file || (name + '.txt'),
    qs: qs,
    mats: opts.mats || [],
    count: Object.keys(qs).length,
    figs: 0,
    builtin: false,
    layout: opts.layout || {cs: {t: 20, r: '11-30'}},
    importedAt: opts.importedAt || '2026-12-03T01:00:00.000Z',
    updatedAt: opts.updatedAt || opts.importedAt || '2026-12-03T01:00:00.000Z',
    at: opts.at || ''
  };
}

test('isUserPaper excludes builtin / 内置题库 papers', function () {
  assert.equal(api.isUserPaper(userPaper('四川26省考')), true);
  assert.equal(api.isUserPaper({name: '套题1', file: '内置题库', builtin: true, qs: {1: {s: 'x'}}}), false);
  assert.equal(api.isUserPaper({name: '套题1', file: '内置题库', qs: {1: {s: 'x'}}}), false);
  assert.equal(api.isUserPaper(null), false);
});

test('userQbPack only includes imported papers and keeps layout', function () {
  api.setQb({
    '套题1': {name: '套题1', file: '内置题库', builtin: true, qs: {1: {s: '内置'}}, count: 1},
    '四川26省考': userPaper('四川26省考')
  });
  const pack = api.userQbPack();
  assert.equal(pack.papers['套题1'], undefined);
  assert.ok(pack.papers['四川26省考']);
  assert.equal(pack.papers['四川26省考'].layout.cs.r, '11-30');
  assert.equal(pack.papers['四川26省考'].builtin, false);
  assert.equal(Object.keys(pack.papers['四川26省考'].qs).length, 2);
});

test('pickQbPaper prefers newer import and never lets an empty pack overwrite a complete one', function () {
  const full = userPaper('四川26省考', {updatedAt: '2026-12-01T10:00:00.000Z'});
  const empty = userPaper('四川26省考', {qs: {}, updatedAt: '2026-12-03T10:00:00.000Z'});
  const picked = api.pickQbPaper(full, empty);
  assert.equal(api.paperWeight(picked), 2);
  assert.equal(picked.updatedAt, '2026-12-01T10:00:00.000Z');

  const newerFull = userPaper('四川26省考', {
    qs: {11: {s: '新'}, 12: {s: '新2'}, 13: {s: '新3'}},
    updatedAt: '2026-12-03T12:00:00.000Z'
  });
  const picked2 = api.pickQbPaper(full, newerFull);
  assert.equal(api.paperWeight(picked2), 3);
  assert.equal(picked2.updatedAt, '2026-12-03T12:00:00.000Z');
});

test('mergeUserQb keeps both unique papers, applies tombstones, and does not delete a newer re-import', function () {
  const local = {
    papers: {A: userPaper('A', {updatedAt: '2026-12-02T00:00:00.000Z'}), C: userPaper('C', {updatedAt: '2026-12-02T00:00:00.000Z'})},
    deleted: {}
  };
  const cloud = {
    papers: {B: userPaper('B'), A: userPaper('A', {qs: {1: {s: '旧'}}, updatedAt: '2026-12-01T00:00:00.000Z'})},
    deleted: {C: '2026-12-03T00:00:00.000Z'}
  };
  const m = api.mergeUserQb(local, cloud);
  assert.ok(m.papers.A);
  assert.equal(Object.keys(m.papers.A.qs).length, 2, 'newer complete A wins');
  assert.ok(m.papers.B);
  assert.equal(m.papers.C, undefined, 'tombstone removes older C');
  assert.ok(m.deleted.C);

  const reimp = {
    papers: {C: userPaper('C', {updatedAt: '2026-12-04T00:00:00.000Z'})},
    deleted: {}
  };
  const m2 = api.mergeUserQb(reimp, {papers: {}, deleted: {C: '2026-12-03T00:00:00.000Z'}});
  assert.ok(m2.papers.C, 're-import after tombstone is kept');
  assert.equal(m2.deleted.C, undefined);
});

test('fig chunks round-trip and stay under the per-file budget', function () {
  assert.ok(api.FIG_CHUNK_N <= 700000);
  const rec = {d: {q: {'1': 'data:image/png;base64,' + 'A'.repeat(90000)}, m: {'1-5': 'data:image/png;base64,' + 'B'.repeat(80000)}}, ix: {q: {1: [10, 10]}, m: {'1-5': [20, 20]}}, n: 2, updatedAt: '2026-12-03T02:00:00.000Z'};
  const encoded = api.figManifestPack('四川26省考', rec);
  assert.equal(encoded.name, '四川26省考');
  assert.equal(encoded.hash, api.figPackHash(rec.d, rec.n));
  assert.ok(encoded.chunks >= 1);
  encoded.parts.forEach(function (part) {
    assert.ok(part.length <= api.FIG_CHUNK_N);
  });
  const back = api.figDecodeRec(api.figJoinChunks(encoded.parts));
  assert.equal(back.n, 2);
  assert.equal(back.d.q['1'].length, rec.d.q['1'].length);
  assert.deepEqual(back.ix, rec.ix);
  assert.equal(api.figChunkName(encoded.id, 0), 'xingce-fig-' + encoded.id + '-0.json');
  assert.equal(encoded.id, api.figSafeId('四川26省考'));
});

test('mergeFigManifest prefers a newer complete pack and honors deletions', function () {
  const local = {
    packs: {甲: {id: 'a', n: 10, hash: 'h1', updatedAt: '2026-12-03T10:00:00.000Z'}},
    deleted: {}
  };
  const cloud = {
    packs: {
      甲: {id: 'a', n: 0, hash: 'empty', updatedAt: '2026-12-04T10:00:00.000Z'},
      乙: {id: 'b', n: 4, hash: 'h2', updatedAt: '2026-12-03T08:00:00.000Z'}
    },
    deleted: {}
  };
  const m = api.mergeFigManifest(local, cloud);
  assert.equal(m.packs['甲'].n, 10, 'empty cloud pack must not replace a complete local pack');
  assert.equal(m.packs['乙'].n, 4);

  const gone = api.mergeFigManifest(
    {packs: {乙: {id: 'b', n: 4, hash: 'h2', updatedAt: '2026-12-01T00:00:00.000Z'}}, deleted: {乙: '2026-12-03T00:00:00.000Z'}},
    {packs: {乙: {id: 'b', n: 4, hash: 'h2', updatedAt: '2026-12-01T00:00:00.000Z'}}, deleted: {}}
  );
  assert.equal(gone.packs['乙'], undefined);
  assert.ok(gone.deleted['乙']);
});

test('size errors have a clear next step and do not go into the public repo', function () {
  const msg = api.classifyGhErr({status: 413, j: {message: 'too large'}});
  assert.match(msg, /体积过大/);
  assert.match(api.syncFailNext(msg), /图包/);
  const msg2 = api.classifyGhErr({status: 422, j: {message: 'Validation Failed: size limit'}});
  assert.match(msg2, /体积过大/);
  assert.ok(api.SYNC_JSON_MAX <= 950000);
  assert.ok(api.packJsonSize({a: 1}) > 0);
  assert.match(api.packTooLargeMsg(1600000, 'fig'), /约 1600 KB/);
  assert.match(html, /进度已同步，但图包同步失败/);
});

test('qBody stacked order is 题干 then 材料 then 选项; desktop 资料 stays side-by-side', function () {
  assert.match(html, /else if\(matHtml\)h\+='<div class="q-stemcol">'\+stemHtml\+'<\/div><div class="q-matcol">'\+matHtml\+'<\/div><div class="q-qcol">'\+optsHtml\+'<\/div>'/);
  assert.match(html, /var side=!!\(zl&&matHtml&&wide\)/);
  assert.doesNotMatch(html, /\.q-zl \.q-qcol\{order:1\}/);
});
