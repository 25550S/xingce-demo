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

test('APP_VER matches app-ver.json and is 2026120303', function () {
  const pageVer = (html.match(/var APP_VER=(\d+);/) || [])[1];
  assert.equal(Number(pageVer), 2026120303);
  assert.equal(verFile.appVer, 2026120303);
  assert.match(html, /ver:2026120303/);
  assert.match(html, /已同步过进度的设备也会拉下题库/);
  assert.match(html, /导入的套卷改走独立同步文件/);
  assert.match(html, /不再一律显示网络暂不可用/);
  assert.match(html, /电脑导入的套卷和图包会自动同步到手机/);
  assert.match(html, /把材料放到选项上面/);
});

test('private papers are not published in public tiku paths', function () {
  assert.doesNotMatch(html, /qbank:typeof userQbPack==='function'\?userQbPack\(\):undefined/);
  assert.match(html, /var GH_QB='xingce-growth-qbank\.json'/);
  assert.match(html, /var GH_FIG='xingce-growth-figs\.json'/);
  assert.match(html, /function syncUserQb\(/);
  assert.match(html, /function stripPackQb\(/);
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
  extractVar('GH_QB') +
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
  extractFn('stripPackQb') +
  extractFn('syncErrText') +
  extractFn('isFetchFail') +
  extractFn('isCodeErr') +
  extractFn('classifyGhErr') +
  extractFn('syncFailNext') +
  'function figCount(d){return Object.keys((d&&d.q)||{}).length+Object.keys((d&&d.m)||{}).length}' +
  'function qbPut(name,obj){QB[name]=obj;return Promise.resolve()}' +
  'function qbDel(name){delete QB[name];return Promise.resolve()}' +
  extractFn('parseWhen') +
  extractFn('pQbHasExtra') +
  extractFn('pQbCloudHasExtra') +
  extractFn('applySyncedQb') +
  'return {QB:QB,get qb(){return QB},setQb:function(v){QB=v;},' +
  'isUserPaper:isUserPaper,paperStamp:paperStamp,paperWeight:paperWeight,cloneQbPaper:cloneQbPaper,' +
  'pickQbPaper:pickQbPaper,userQbPack:userQbPack,mergeUserQb:mergeUserQb,' +
  'pQbHasExtra:pQbHasExtra,pQbCloudHasExtra:pQbCloudHasExtra,applySyncedQb:applySyncedQb,' +
  'markUserQbDeleted:markUserQbDeleted,unmarkUserQbDeleted:unmarkUserQbDeleted,' +
  'markFigDeleted:markFigDeleted,unmarkFigDeleted:unmarkFigDeleted,' +
  'loadQbDeleted:loadQbDeleted,loadFigDeleted:loadFigDeleted,' +
  'fnv1a:fnv1a,figSafeId:figSafeId,figPackHash:figPackHash,figSplitChunks:figSplitChunks,' +
  'figJoinChunks:figJoinChunks,figChunkName:figChunkName,figEncodeRec:figEncodeRec,figDecodeRec:figDecodeRec,' +
  'figManifestPack:figManifestPack,mergeFigManifest:mergeFigManifest,' +
  'packJsonSize:packJsonSize,SYNC_JSON_MAX:SYNC_JSON_MAX,FIG_CHUNK_N:FIG_CHUNK_N,' +
  'packTooLargeMsg:packTooLargeMsg,isSizeErr:isSizeErr,classifyGhErr:classifyGhErr,syncFailNext:syncFailNext,' +
  'stripPackQb:stripPackQb,syncErrText:syncErrText,isFetchFail:isFetchFail,isCodeErr:isCodeErr,' +
  'GH_FIG:GH_FIG,GH_QB:GH_QB,P:P};'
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
  assert.match(html, /进度已同步，但题库同步失败/);
});

test('classifyGhErr does not call a no-status failure a network outage', function () {
  const fetchErr = new TypeError('Failed to fetch');
  const fetchMsg = api.classifyGhErr(fetchErr, true);
  assert.doesNotMatch(fetchMsg, /网络暂不可用/);
  assert.match(fetchMsg, /未能完成同步请求|数据包太大/);
  assert.match(api.syncFailNext(fetchMsg), /立即同步|体积过大/);

  const codeErr = new TypeError('Cannot read properties of undefined (reading \'qbank\')');
  const codeMsg = api.classifyGhErr(codeErr, true);
  assert.doesNotMatch(codeMsg, /网络暂不可用/);
  assert.match(codeMsg, /程序出错/);
  assert.match(api.syncFailNext(codeMsg), /导出备份|立即同步/);

  const bare = api.classifyGhErr(undefined, true);
  assert.doesNotMatch(bare, /网络暂不可用/);
  assert.match(bare, /未能完成同步请求|数据包太大/);
});

test('stripPackQb drops qbank so the progress gist stays small', function () {
  const pack = {app: '行测成长记', version: 3, papers: [{id: 'a'}], qbank: {papers: {'四川26省考': userPaper('四川26省考')}, deleted: {}}};
  const slim = api.stripPackQb(pack);
  assert.equal('qbank' in slim, false);
  assert.equal(slim.papers[0].id, 'a');
  assert.ok(pack.qbank, 'original pack is not mutated');
  assert.equal(api.GH_QB, 'xingce-growth-qbank.json');
});

test('qBody stacked order is 题干 then 材料 then 选项; desktop 资料 stays side-by-side', function () {
  assert.match(html, /else if\(matHtml\)h\+='<div class="q-stemcol">'\+stemHtml\+'<\/div><div class="q-matcol">'\+matHtml\+'<\/div><div class="q-qcol">'\+optsHtml\+'<\/div>'/);
  assert.match(html, /var side=!!\(zl&&matHtml&&wide\)/);
  assert.doesNotMatch(html, /\.q-zl \.q-qcol\{order:1\}/);
});


test('same-path source still calls applySyncedQb on pack.qbank', function () {
  const i = html.indexOf('function syncNow(');
  const j = html.indexOf('function maybeAuto(', i);
  const body = html.slice(i, j);
  assert.match(body, /plan==='down'/);
  assert.match(body, /applySyncedQb\(pack&&pack\.qbank\)/);
  assert.match(body, /r&&r\.n>0&&typeof renderAll==='function'\)renderAll\(\)/);
  assert.match(body, /then\(withQb\)\.then\(withFigs\)/);
  assert.match(html, /pQbCloudHasExtra\(local,pack\)\)return'down'/);
});

test('pQbCloudHasExtra sees cloud-only user papers and honors tombstones', function () {
  const paper = userPaper('四川26省考');
  const empty = {qbank: {papers: {}, deleted: {}}};
  const cloud = {qbank: {papers: {'四川26省考': paper}, deleted: {}}};
  assert.equal(api.pQbHasExtra(empty, cloud), false, 'local has no extra');
  assert.equal(api.pQbCloudHasExtra(empty, cloud), true);
  assert.equal(api.pQbCloudHasExtra(
    {qbank: {papers: {}, deleted: {'四川26省考': '2026-12-04T00:00:00.000Z'}}},
    cloud
  ), false, 'tombstone newer than the paper blocks pull');
  assert.equal(api.pQbCloudHasExtra(
    {qbank: {papers: {}, deleted: {'四川26省考': '2026-12-01T00:00:00.000Z'}}},
    {qbank: {papers: {'四川26省考': userPaper('四川26省考', {updatedAt: '2026-12-03T00:00:00.000Z'})}, deleted: {}}}
  ), true, 're-import newer than tombstone is not blocked');
  assert.equal(api.pQbCloudHasExtra(
    {qbank: {papers: {'四川26省考': paper}, deleted: {}}},
    cloud
  ), false);
});

test('applySyncedQb writes a missing user paper and leaves builtin banks alone', async function () {
  api.setQb({
    '套题1': {name: '套题1', file: '内置题库', builtin: true, qs: {1: {s: '内置'}}, count: 1}
  });
  const r = await api.applySyncedQb({papers: {'四川26省考': userPaper('四川26省考')}, deleted: {}});
  assert.ok(r.n > 0);
  assert.ok(api.qb['四川26省考']);
  assert.equal(Object.keys(api.qb['四川26省考'].qs).length, 2);
  assert.equal(api.qb['套题1'].builtin, true);
  assert.equal(api.qb['套题1'].qs[1].s, '内置');
  const again = await api.applySyncedQb({papers: {'四川26省考': userPaper('四川26省考')}, deleted: {}});
  assert.equal(again.n, 0, 'idempotent when the paper is already present');
});


function makeQbSyncWorld(opts) {
  opts = opts || {};
  const store = Object.assign({}, opts.store || {});
  const els = {};
  const localStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  };
  function $(id) {
    if (!els[id]) els[id] = {id: id, innerHTML: '', style: {display: 'none'}, textContent: '', onclick: null};
    return els[id];
  }
  const location = {protocol: 'https:', host: '25550s.github.io', href: 'https://25550s.github.io/xingce-demo/', reload: function () { location.reloaded = true; }};
  const S = {
    settings: {}, papers: [], errbooks: {}, ans: {}, redo: [], marks: {tags: ['易混', '再看'], m: {}},
    mast: {}, qedit: {}, day: {}, ui: {}, pet: null, mood: {}, sucai: {items: []}, vocab: {items: []}, cards: {items: []}, zzrecite: {items: []}, meta: {},
  };
  Object.assign(S, opts.S || {});
  const renders = {n: 0};
  const code = [
    'var APP_VER=2026120303;',
    'var P="xingce_rpg_";',
    'var QUIET=false,SES=null,SYNC_TEST=null,IDB_OK=false,QB=' + JSON.stringify(opts.QB || {}) + ';',
    'var SYNC_TIMER=null,SYNC_ST={msg:"",ok:null,at:""},SYNC_INFLIGHT=null,SYNC_QUEUED=false,SYNC_LAST_AUTO=0,SYNC_FAST=false,SYNC_GEN=0,APP_STALE=false,APP_VER_OK=false,APP_REMOTE_VER=0,APP_VER_P=null;',
    'var GH_FILE="xingce-growth-sync.json",GH_DESC="d",GH_API="https://api.github.com/gists";',
    'var LS_TOK=P+"gh_token",LS_GIST=P+"gh_gist_id",LS_CLOUD=P+"gh_cloud_at",LS_DIRTY=P+"gh_dirty",LS_SNAP=P+"presync_snap";',
    'var renders=arguments[8];',
    'function toast(m){}',
    'function renderAll(){renders.n++}',
    'function go(){}',
    'function esc(s){return String(s==null?"":s)}',
    'function migrateGkPack(){return false}',
    'function normSettings(x){return x&&typeof x==="object"?x:{}}',
    'function normPapers(x){return Array.isArray(x)?x:[]}',
    'function normEb(x){return x&&typeof x==="object"?x:{}}',
    'function normMarks(m){m=m&&typeof m==="object"?m:{};return{tags:Array.isArray(m.tags)&&m.tags.length?m.tags:["易混","再看"],m:m.m&&typeof m.m==="object"?m.m:{}}}',
    'function normObj(o){return o&&typeof o==="object"&&!Array.isArray(o)?o:{}}',
    'function normQedit(m){return m&&typeof m==="object"?m:{}}',
    'function normDay(d){return d&&typeof d==="object"?d:{}}',
    'function normUi(u){return u&&typeof u==="object"?u:{}}',
    'function normPet(p){return p||null}',
    'function normMood(m){return m&&typeof m==="object"?m:{}}',
    'function mergeDay(a,b){return a||b||{}}',
    'function mergeUi(a,b){return a||b||{}}',
    'function mergePet(a,b){return a||b}',
    'function mergeMood(a,b){var o={};a=a||{};b=b||{};Object.keys(a).concat(Object.keys(b)).forEach(function(k){o[k]=a[k]||b[k]});return o}',
    'function dayHas(d){return!!(d&&typeof d==="object"&&Object.keys(d).length)}',
    'function isHttp(){return location.protocol==="http:"||location.protocol==="https:"}',
    'var TIKU_REPO="25550S/xingce-demo";',
    'function save(k){try{localStorage.setItem(P+k,JSON.stringify(S[k]))}catch(e){}if(!QUIET&&k!=="meta"&&typeof bumpSync==="function")bumpSync(false)}',
    'function uid(){return "u"+Math.random().toString(36).slice(2)}',
    'var SC_KINDS={word:"好词",sent:"好句",case:"案例"};',
    'function saveAll(){["settings","papers","errbooks","meta","ans","redo","marks","mast","qedit","day","ui","pet","mood","sucai","vocab","cards","zzrecite"].forEach(save)}',
    'function qbPut(name,obj){QB[name]=obj;return Promise.resolve()}',
    'function qbDel(name){delete QB[name];return Promise.resolve()}',
    extractFn('lsGet'), extractFn('lsSet'),
    extractFn('getToken'), extractFn('getGistId'), extractFn('getCloudAt'),
    extractFn('isDirty'), extractFn('setDirty'), extractFn('setCloudAt'),
    extractFn('localUpdatedAt'), extractFn('bumpSync'), extractFn('scheduleSync'),
    'scheduleSync=function(){};',
    extractFn('syncPack'), extractFn('dataScore'), extractFn('hasUserData'),
    extractFn('lsUserPack'), extractFn('combineLocal'), extractFn('captureLocal'),
    extractFn('applyPack'),
    extractFn('sessionBlocksPull'), extractFn('loadSnaps'), extractFn('savePresyncSnap'),
    extractFn('safeApplyPack'),
    extractFn('parseWhen'), extractFn('fileAt'), extractFn('isoMax'), extractFn('unionMap'),
    extractFn('mergeAns'), extractFn('paperKey'), extractFn('mergePapers'), extractFn('normOnotes'), extractFn('mergeOnotes'), extractFn('mergeRedo'),
    extractFn('mergeMarks'), extractFn('mergeErrbooks'), extractFn('mergeMeta'), extractFn('mergeQedit'),
    extractFn('normSucai'), extractFn('mergeSucai'), extractFn('sucaiHasExtra'), extractFn('sucaiItems'), extractFn('sucaiLiveCount'),
    extractFn('vocabNorm'), extractFn('normVocabItem'), extractFn('normVocab'), extractFn('vocabItems'), extractFn('vocabLiveCount'), extractFn('mergeVocab'), extractFn('vocabHasExtra'),
    extractFn('normCardItem'), extractFn('normCards'), extractFn('cardItems'), extractFn('cardsLiveCount'), extractFn('mergeCards'), extractFn('cardsHasExtra'),
    extractFn('zzNormItem'), extractFn('zzNormEdits'), extractFn('normZz'), extractFn('mergeZz'), extractFn('zzHasExtra'), extractFn('zzItems'), extractFn('zzLiveCount'),
    extractFn('mergePack'),
    extractFn('fmtSyncTime'), extractFn('setSyncSt'), extractFn('syncFailNext'), extractFn('syncFailHtml'), extractFn('syncStHtml'), extractFn('syncBarHtml'),
    extractFn('bindSyncBar'), extractFn('renderSync'),
    extractFn('okMsg'), extractFn('finishOk'),
    extractFn('parseAppVer'), extractFn('gateCloudWrite'), extractFn('verUrls'),
    extractFn('fetchAppVerFile'), extractFn('renderVerBanner'), extractFn('markAppStale'),
    extractFn('ensureAppVer'), extractFn('canCloudWrite'),
    extractFn('recId'), extractFn('extraKeys'), extractFn('dayHasExtra'),
    extractFn('localHasExtra'), extractFn('pQbHasExtra'), extractFn('pQbCloudHasExtra'), extractFn('syncPlan'),
    extractFn('loadDeletedMap'), extractFn('saveDeletedMap'), extractFn('LS_QB_DEL'), extractFn('loadQbDeleted'), extractFn('saveQbDeleted'),
    extractFn('isUserPaper'), extractFn('paperStamp'), extractFn('paperWeight'), extractFn('cloneQbPaper'), extractFn('pickQbPaper'),
    extractFn('userQbPapersMap'), extractFn('userQbPack'), extractFn('qbankPaperCount'), extractFn('mergeTombstones'), extractFn('mergeUserQb'),
    extractFn('applySyncedQb'),
    extractVar('GH_FILE'), extractVar('GH_DESC'), extractVar('GH_API'), extractVar('GH_FIG'), extractVar('GH_QB'),
    extractVar('FIG_CHUNK_N'), extractVar('SYNC_JSON_MAX'),
    extractFn('fnv1a'), extractFn('figSplitChunks'), extractFn('figJoinChunks'),
    extractFn('packJsonSize'), extractFn('stripPackQb'),
    extractFn('gistReadFile'), extractFn('gistPatchFiles'),
    extractFn('qbChunkName'), extractFn('parseUserQbText'), extractFn('qbFingerprint'), extractFn('syncUserQb'),
    extractFn('syncErrText'), extractFn('isFetchFail'), extractFn('isCodeErr'),
    extractFn('classifyGhErr'),
    extractFn('loadCloud'), extractFn('pushPack'), extractFn('syncNow'),
    'return {S:S,localStorage:localStorage,get APP_VER(){return APP_VER},',
    'get SYNC_ST(){return SYNC_ST},get SYNC_INFLIGHT(){return SYNC_INFLIGHT},',
    'isDirty:isDirty,setDirty:setDirty,getCloudAt:getCloudAt,setCloudAt:setCloudAt,',
    'syncPack:syncPack,syncNow:syncNow,syncPlan:syncPlan,pQbCloudHasExtra:pQbCloudHasExtra,pQbHasExtra:pQbHasExtra,',
    'localHasExtra:localHasExtra,applySyncedQb:applySyncedQb,syncUserQb:syncUserQb,stripPackQb:stripPackQb,',
    'GH_QB:GH_QB,',
    'set SYNC_TEST(v){SYNC_TEST=v},get SYNC_TEST(){return SYNC_TEST},',
    'setToken:function(t){lsSet(LS_TOK,t)},setGist:function(id){lsSet(LS_GIST,id)},',
    'resetVer:function(){APP_STALE=false;APP_VER_OK=false;APP_REMOTE_VER=0;APP_VER_P=null;},',
    'get qb(){return QB},setQb:function(v){QB=v;},',
    'get renders(){return renders.n}',
    '};'
  ].join('\n');
  return new Function('S', 'localStorage', '$', 'location', 'document', 'window', 'fetch', 'els', 'renders', code)(
    S, localStorage, $, location, {getElementById: $, querySelectorAll: function(){return []}, addEventListener: function(){}}, {location: location}, opts.fetch || function () { return Promise.reject(new Error('no-fetch')); }, els, renders
  );
}

function baseCloudPack(stamp, errbooks, extra) {
  return Object.assign({
    app: '行测成长记', version: 3, appVer: 2026120303, updatedAt: stamp,
    settings: {}, papers: [], errbooks: errbooks, ans: {}, redo: [],
    marks: {m: {}}, mast: {}, qedit: {}, day: {}, ui: {}, mood: {},
    sucai: {items: []}, vocab: {items: []}, cards: {items: []}, zzrecite: {items: []},
    meta: {lastBackup: ''}
  }, extra || {});
}

function worldWithProgress(stamp, errbooks, builtin) {
  return makeQbSyncWorld({
    S: {errbooks: errbooks, meta: {updatedAt: stamp, localAt: stamp}},
    QB: builtin,
    store: {
      xingce_rpg_gh_token: 'ghp_testtoken1234567890',
      xingce_rpg_gh_gist_id: 'g1',
      xingce_rpg_gh_cloud_at: stamp,
      xingce_rpg_gh_dirty: '0',
      xingce_rpg_meta: JSON.stringify({updatedAt: stamp, localAt: stamp}),
      xingce_rpg_errbooks: JSON.stringify(errbooks)
    }
  });
}

test('legacy pack.qbank still applies when last===stamp and !dirty', async function () {
  const stamp = '2026-12-03T10:00:00.000Z';
  const errbooks = {cs: {'常识判断': {name: '常识判断', rows: [{id: 'e1', n: 11, q: '题'}]}}};
  const sichuan = userPaper('四川26省考');
  const cloudPack = baseCloudPack(stamp, errbooks, {qbank: {papers: {'四川26省考': sichuan}, deleted: {}}});
  const builtin = {'套题1': {name: '套题1', file: '内置题库', builtin: true, qs: {1: {s: '内置'}}, count: 1}};
  const w = worldWithProgress(stamp, errbooks, builtin);
  assert.equal(w.isDirty(), false);
  assert.notEqual(w.syncPlan(w.syncPack(), cloudPack, stamp, stamp, false), 'same');
  const pushed = [];
  w.SYNC_TEST = {
    fetchAppVer: function () { return Promise.resolve({appVer: 2026120303}); },
    loadCloud: function () { return Promise.resolve({gist: {id: 'g1', files: {}}, pack: cloudPack, stamp: stamp}); },
    pushPack: function (pack) { pushed.push(pack); return Promise.resolve({id: 'g1', updated_at: stamp}); },
    gistPatchFiles: function () { return Promise.resolve({id: 'g1'}); }
  };
  const res = await w.syncNow({trigger: 'manual'});
  assert.equal(res.ok, true);
  assert.ok(w.qb['四川26省考'], 'legacy cloud paper is written to local QB');
  assert.equal(w.qb['套题1'].builtin, true, 'builtin bank is not removed');
  pushed.forEach(function (pack) {
    assert.equal('qbank' in pack, false, 'rewritten progress pack must not carry qbank');
  });
});

test('syncNow writes dedicated gist qbank when last===stamp and !dirty even if local never imported the paper', async function () {
  const stamp = '2026-12-03T10:00:00.000Z';
  const errbooks = {cs: {'常识判断': {name: '常识判断', rows: [{id: 'e1', n: 11, q: '题'}]}}};
  const sichuan = userPaper('四川26省考');
  const cloudPack = baseCloudPack(stamp, errbooks);
  const builtin = {'套题1': {name: '套题1', file: '内置题库', builtin: true, qs: {1: {s: '内置'}}, count: 1}};
  const w = worldWithProgress(stamp, errbooks, builtin);
  assert.equal(w.isDirty(), false);
  assert.equal(w.getCloudAt(), stamp);
  assert.equal('qbank' in w.syncPack(), false, 'progress pack no longer embeds the question bank');
  assert.equal(w.syncPlan(w.syncPack(), cloudPack, stamp, stamp, false), 'same');
  const qbPatches = [];
  w.SYNC_TEST = {
    fetchAppVer: function () { return Promise.resolve({appVer: 2026120303}); },
    loadCloud: function () {
      return Promise.resolve({
        gist: {
          id: 'g1',
          files: {
            'xingce-growth-qbank.json': {
              content: JSON.stringify({app: '行测成长记题库', papers: {'四川26省考': sichuan}, deleted: {}})
            }
          }
        },
        pack: cloudPack,
        stamp: stamp
      });
    },
    pushPack: function () { return Promise.reject(new Error('same path must not push the progress pack')); },
    gistPatchFiles: function (gist, files) { qbPatches.push(files); return Promise.resolve({id: 'g1'}); }
  };
  const res = await w.syncNow({trigger: 'manual'});
  assert.equal(res.ok, true);
  assert.ok(w.qb['四川26省考'], 'cloud paper is written to local QB');
  assert.equal(Object.keys(w.qb['四川26省考'].qs).length, 2);
  assert.equal(w.qb['套题1'].builtin, true, 'builtin bank is not removed');
  assert.ok(w.renders > 0, 'question bank list is refreshed');
});
