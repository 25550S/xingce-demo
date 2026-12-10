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

const BANNER = '当前页面不是最新版，请刷新后再保存，以免旧数据覆盖新数据。';

test('app-ver.json matches APP_VER in the page', function () {
  const pageVer = (html.match(/var APP_VER=(\d+);/) || [])[1];
  assert.ok(pageVer, 'APP_VER missing');
  assert.equal(verFile.appVer, Number(pageVer));
  assert.ok(html.indexOf('id="verBanner"') > 0);
  assert.ok(html.indexOf(BANNER) > 0);
});

const pure = new Function(
  extractVar('APP_VER') +
  extractFn('parseAppVer') +
  extractFn('gateCloudWrite') +
  'return {APP_VER:APP_VER,parseAppVer:parseAppVer,gateCloudWrite:gateCloudWrite};'
)();

test('parseAppVer accepts number, numeric string, and {appVer}/{v}', function () {
  assert.equal(pure.parseAppVer(2026120102), 2026120102);
  assert.equal(pure.parseAppVer('2026120102'), 2026120102);
  assert.equal(pure.parseAppVer({appVer: 2026120102}), 2026120102);
  assert.equal(pure.parseAppVer({v: 2026120103}), 2026120103);
  assert.equal(pure.parseAppVer(null), 0);
  assert.equal(pure.parseAppVer({}), 0);
  assert.equal(pure.parseAppVer('nope'), 0);
});

test('version gate: stale file blocks; current file allows', function () {
  const v = pure.APP_VER;
  assert.equal(pure.gateCloudWrite(v, v + 1, true, 0), 'stale');
  assert.equal(pure.gateCloudWrite(v, v, true, v + 99), 'ok');
  assert.equal(pure.gateCloudWrite(v, v - 1, true, v + 99), 'ok');
});

test('version gate: when the version file is missing, fall back to cloud appVer', function () {
  const v = pure.APP_VER;
  assert.equal(pure.gateCloudWrite(v, 0, false, v + 1), 'stale');
  assert.equal(pure.gateCloudWrite(v, 0, false, v), 'ok');
  assert.equal(pure.gateCloudWrite(v, 0, false, 0), 'ok');
  assert.equal(pure.gateCloudWrite(v, 0, false, null), 'ok');
});

test('version gate: offline / no version info must not brick first use', function () {
  const v = pure.APP_VER;
  assert.equal(pure.gateCloudWrite(v, 0, false, 0), 'ok');
  assert.equal(pure.gateCloudWrite(v, 0, false, undefined), 'ok');
});

function makeWorld(opts) {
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
    mast: {}, qedit: {}, day: {}, ui: {}, pet: null, mood: {}, sucai: {items: []}, vocab: {items: []}, cards: {items: []}, meta: {},
  };
  Object.assign(S, opts.S || {});
  const code = [
    'var APP_VER=2026120102;',
    'var P="xingce_rpg_";',
    'var QUIET=false,SES=null,SYNC_TEST=null;',
    'var SYNC_TIMER=null,SYNC_ST={msg:"",ok:null,at:""},SYNC_INFLIGHT=null,SYNC_QUEUED=false,SYNC_LAST_AUTO=0,SYNC_FAST=false,SYNC_GEN=0,APP_STALE=false,APP_VER_OK=false,APP_REMOTE_VER=0,APP_VER_P=null;',
    'var GH_FILE="xingce-growth-sync.json",GH_DESC="d",GH_API="https://api.github.com/gists";',
    'var LS_TOK=P+"gh_token",LS_GIST=P+"gh_gist_id",LS_CLOUD=P+"gh_cloud_at",LS_DIRTY=P+"gh_dirty",LS_SNAP=P+"presync_snap";',
    'function toast(m){}',
    'function renderAll(){}',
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
    'function saveAll(){["settings","papers","errbooks","meta","ans","redo","marks","mast","qedit","day","ui","pet","mood","sucai","vocab","cards"].forEach(save)}',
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
    extractFn('zzNormPt'), extractFn('zzNormStroke'), extractFn('zzNormReciteItem'), extractFn('zzNormQuizItem'), extractFn('zzNormTopicProg'), extractFn('zzNormNov'), extractFn('zzPickNewer'), extractFn('zzMergeKeyed'), extractFn('zzMergeInk'), extractFn('zzMergeNov'), extractFn('zzNovLive'), extractFn('zzNovAhead'), extractFn('zzNormItem'), extractFn('zzNormEdits'), extractFn('normZz'), extractFn('mergeZz'), extractFn('zzHasExtra'), extractFn('zzItems'), extractFn('zzLiveCount'),
    extractVar('CSMAP_LAYERS'), extractVar('CSMAP_ERAS'), extractVar('CSMAP_Y0'),
    'var CS_PRESET_PACK=null,CS_ADD_KIND="capital";',
    extractFn('csmapNow'), extractFn('csmapEraOf'), extractFn('csmapClampY'), extractFn('csmapLayerSet'), extractFn('csmapKindOf'), extractFn('csmapDefLayers'), extractFn('csmapNormLayers'), extractFn('csmapNormPoint'), extractFn('csmapNormLink'), extractFn('csmapMergeById'), extractFn('csmapUnpack'), extractFn('csmapPresets'), extractFn('csmapSeedMerge'), extractFn('csmapUpgradePoint'), extractFn('csmapApplySeed'), extractFn('normCsmap'), extractFn('csmapBoot'), extractFn('mergeCsmap'), extractFn('csmapLivePoints'), extractFn('csmapLiveLinks'), extractFn('csmapLiveCount'), extractFn('csmapHasExtra'),
    extractFn('mergePack'),
    extractFn('fmtSyncTime'), extractFn('setSyncSt'), extractFn('syncFailNext'), extractFn('syncFailHtml'), extractFn('syncStHtml'), extractFn('syncBarHtml'),
    extractFn('bindSyncBar'), extractFn('renderSync'),
    extractFn('okMsg'), extractFn('finishOk'),
    extractFn('parseAppVer'), extractFn('gateCloudWrite'), extractFn('verUrls'),
    extractFn('fetchAppVerFile'), extractFn('renderVerBanner'), extractFn('markAppStale'),
    extractFn('ensureAppVer'), extractFn('canCloudWrite'),
    extractFn('recId'), extractFn('extraKeys'), extractFn('dayHasExtra'),
    extractFn('localHasExtra'), extractFn('syncPlan'),
    extractFn('syncErrText'), extractFn('isFetchFail'), extractFn('isCodeErr'), extractFn('isOfflineNow'), extractFn('classifyGhErr'),
    extractFn('loadCloud'), extractFn('pushPack'), extractFn('syncNow'),
    'return {S:S,$,els:els,localStorage:localStorage,location:location,get APP_VER(){return APP_VER},set APP_VER(v){APP_VER=v},',
    'get APP_STALE(){return APP_STALE},get APP_VER_OK(){return APP_VER_OK},get APP_REMOTE_VER(){return APP_REMOTE_VER},',
    'get SYNC_GEN(){return SYNC_GEN},get SYNC_QUEUED(){return SYNC_QUEUED},get SYNC_INFLIGHT(){return SYNC_INFLIGHT},',
    'get SYNC_ST(){return SYNC_ST},',
    'isDirty:isDirty,setDirty:setDirty,getCloudAt:getCloudAt,setCloudAt:setCloudAt,',
    'bumpSync:bumpSync,syncPack:syncPack,finishOk:finishOk,syncNow:syncNow,syncPlan:syncPlan,',
    'localHasExtra:localHasExtra,mergePack:mergePack,gateCloudWrite:gateCloudWrite,parseAppVer:parseAppVer,',
    'canCloudWrite:canCloudWrite,ensureAppVer:ensureAppVer,markAppStale:markAppStale,renderVerBanner:renderVerBanner,',
    'set SYNC_TEST(v){SYNC_TEST=v},get SYNC_TEST(){return SYNC_TEST},',
    'setToken:function(t){lsSet(LS_TOK,t)},setGist:function(id){lsSet(LS_GIST,id)},',
    'resetVer:function(){APP_STALE=false;APP_VER_OK=false;APP_REMOTE_VER=0;APP_VER_P=null;},',
    'setAppVer:function(v){APP_VER=v},',
    'bannerText:function(){return (els.verBanner&&els.verBanner.innerHTML)||""},',
    'applyPack:applyPack,captureLocal:captureLocal,save:save,saveAll:saveAll',
    '};'
  ].join('\n');

  const world = new Function('S', 'localStorage', '$', 'location', 'document', 'window', 'fetch', 'els', code)(
    S, localStorage, $, location, {getElementById: $, querySelectorAll: function(){return []}, addEventListener: function(){}}, {location: location}, opts.fetch || function () { return Promise.reject(new Error('no-fetch')); }, els
  );
  return world;
}

function paper(id, name) {
  return {id: id, name: name || ('卷' + id), date: '2026-11-01', mods: {}};
}
function redo(id, label) {
  return {id: id, at: '2026-12-01T10:00:00.000Z', label: label || ('重做' + id), n: 1};
}

test('syncPlan: first connect with local and cloud data merges', function () {
  const w = makeWorld();
  const local = {app: '行测成长记', version: 3, updatedAt: '2026-12-01T10:00:00.000Z', papers: [paper('a')], redo: [redo('r1')], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  const cloud = {app: '行测成长记', version: 3, updatedAt: '2026-12-01T09:00:00.000Z', papers: [paper('b')], redo: [], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  assert.equal(w.syncPlan(local, cloud, cloud.updatedAt, '', true), 'merge');
  assert.equal(w.syncPlan(local, cloud, cloud.updatedAt, '', false), 'merge');
});

test('syncPlan: if local has records the cloud is missing, do not wholesale-overwrite', function () {
  const w = makeWorld();
  const local = {updatedAt: '2026-12-01T12:00:00.000Z', papers: [paper('a')], redo: [redo('new')], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  const cloud = {updatedAt: '2026-12-01T13:00:00.000Z', papers: [paper('a')], redo: [], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  // dirty=false, cloud stamp changed — old code would pull and drop the redo
  assert.equal(w.syncPlan(local, cloud, cloud.updatedAt, '2026-12-01T11:00:00.000Z', false), 'merge');
  assert.ok(w.localHasExtra(local, cloud));
  const noExtra = {updatedAt: local.updatedAt, papers: [paper('a')], redo: [], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  assert.equal(w.syncPlan(noExtra, cloud, cloud.updatedAt, '2026-12-01T11:00:00.000Z', false), 'down');
});

test('finishOk keeps the dirty flag when a newer local mutation happened during upload', function () {
  const w = makeWorld();
  w.setDirty(true);
  const gen = w.SYNC_GEN;
  w.setDirty(true);
  // bumpSync would increment; simulate a mutation after gen snapshot
  w.S.meta = {updatedAt: '2026-12-01T12:00:00.000Z'};
  // increment by calling bumpSync with no token (scheduleSync no-ops)
  w.bumpSync();
  assert.ok(w.SYNC_GEN !== gen);
  const r = w.finishOk('up', '2026-12-01T11:00:00.000Z', false, gen);
  assert.equal(r.pending, true);
  assert.equal(w.isDirty(), true);
  assert.equal(w.getCloudAt(), '2026-12-01T11:00:00.000Z');
});

test('finishOk clears the dirty flag when nothing new was saved during upload', function () {
  const w = makeWorld();
  w.setDirty(true);
  const gen = w.SYNC_GEN;
  const r = w.finishOk('up', '2026-12-01T11:00:00.000Z', false, gen);
  assert.equal(r.pending, false);
  assert.equal(w.isDirty(), false);
});

function hookWorld(w, cloudState) {
  const pushes = [];
  let releasePush;
  let holdPush = false;
  let pushHeld = new Promise(function (res) { releasePush = res; });
  w.SYNC_TEST = {
    fetchAppVer: function () { return Promise.resolve({appVer: w.APP_VER}); },
    loadCloud: function () {
      return Promise.resolve({gist: {id: 'g1'}, pack: cloudState.pack, stamp: cloudState.stamp || (cloudState.pack && cloudState.pack.updatedAt) || ''});
    },
    pushPack: function (pack, gist) {
      const rec = {pack: JSON.parse(JSON.stringify(pack)), gist: gist};
      pushes.push(rec);
      if (holdPush) {
        return pushHeld.then(function () { return {id: 'g1', updated_at: pack.updatedAt}; });
      }
      return Promise.resolve({id: 'g1', updated_at: pack.updatedAt});
    }
  };
  return {
    pushes: pushes,
    hold: function () {
      holdPush = true;
      pushHeld = new Promise(function (res) { releasePush = res; });
    },
    release: function () { holdPush = false; releasePush(); },
    setCloud: function (pack, stamp) { cloudState.pack = pack; cloudState.stamp = stamp || (pack && pack.updatedAt) || ''; }
  };
}

test('stale client must not upload; current client may', async function () {
  const w = makeWorld();
  w.setToken('ghp_testdevtoken000000');
  w.S.papers = [paper('a')];
  w.S.meta = {updatedAt: '2026-12-01T10:00:00.000Z'};
  w.saveAll();
  w.setDirty(true);
  w.setCloudAt('2026-12-01T10:00:00.000Z');
  const cloud = {app: '行测成长记', version: 3, appVer: 2026120102, updatedAt: '2026-12-01T10:00:00.000Z', papers: [paper('a')], redo: [], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  const h = hookWorld(w, {pack: cloud, stamp: cloud.updatedAt});

  // current
  w.SYNC_TEST.fetchAppVer = function () { return Promise.resolve({appVer: 2026120102}); };
  w.resetVer();
  const ok = await w.syncNow({trigger: 'test'});
  assert.equal(ok.reason, undefined);
  assert.ok(h.pushes.length >= 1, 'current client uploaded');

  // stale via version file
  const pushesBefore = h.pushes.length;
  w.setDirty(true);
  w.S.redo = [redo('x')];
  w.S.meta.updatedAt = '2026-12-01T11:00:00.000Z';
  w.saveAll();
  w.SYNC_TEST.fetchAppVer = function () { return Promise.resolve({appVer: 2026120199}); };
  w.resetVer();
  w.setAppVer(2026120102);
  const stale = await w.syncNow({trigger: 'test'});
  assert.equal(stale.reason, 'stale');
  assert.equal(h.pushes.length, pushesBefore, 'stale client did not upload');
  assert.equal(w.APP_STALE, true);
  assert.ok(w.bannerText().indexOf(BANNER) >= 0);
  assert.ok(w.S.redo.some(function (r) { return r.id === 'x'; }), 'local redo still present');
});

test('fallback to cloud appVer when the version file is missing still blocks a stale page', async function () {
  const w = makeWorld();
  w.setToken('ghp_testdevtoken000000');
  w.setAppVer(2026120102);
  w.S.papers = [paper('a')];
  w.S.meta = {updatedAt: '2026-12-01T10:00:00.000Z'};
  w.saveAll();
  w.setDirty(true);
  w.setCloudAt('2026-12-01T10:00:00.000Z');
  const cloud = {app: '行测成长记', version: 3, appVer: 2026120199, updatedAt: '2026-12-01T10:00:00.000Z', papers: [paper('a')], redo: [], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  const h = hookWorld(w, {pack: cloud, stamp: cloud.updatedAt});
  w.SYNC_TEST.fetchAppVer = function () { return Promise.reject(new Error('offline')); };
  w.resetVer();
  const r = await w.syncNow({trigger: 'test'});
  assert.equal(r.reason, 'stale');
  assert.equal(h.pushes.length, 0);
  assert.ok(w.bannerText().indexOf(BANNER) >= 0);
});

test('offline / no version info does not brick first use and still allows upload', async function () {
  const w = makeWorld();
  w.setToken('ghp_testdevtoken000000');
  w.S.papers = [paper('a')];
  w.S.meta = {updatedAt: '2026-12-01T10:00:00.000Z'};
  w.saveAll();
  w.setDirty(true);
  const cloud = {app: '行测成长记', version: 3, updatedAt: '2026-12-01T09:00:00.000Z', papers: [], redo: [], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  const h = hookWorld(w, {pack: cloud, stamp: cloud.updatedAt});
  w.SYNC_TEST.fetchAppVer = function () { return Promise.reject(new Error('offline')); };
  w.resetVer();
  const r = await w.syncNow({trigger: 'test'});
  assert.notEqual(r.reason, 'stale');
  assert.ok(h.pushes.length >= 1, 'upload proceeded without version info');
  assert.equal(w.APP_STALE, false);
  assert.equal((h.pushes[0].pack.appVer), 2026120102);
});

test('race: save during in-flight upload keeps the pending flag and does not drop the new redo', async function () {
  const w = makeWorld();
  w.setToken('ghp_testdevtoken000000');
  w.S.papers = [paper('a')];
  w.S.redo = [];
  w.S.meta = {updatedAt: '2026-12-01T10:00:00.000Z'};
  w.saveAll();
  w.setDirty(true);
  const cloudPack = {app: '行测成长记', version: 3, appVer: 2026120102, updatedAt: '2026-12-01T10:00:00.000Z', papers: [paper('a')], redo: [], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  w.setCloudAt(cloudPack.updatedAt);
  const h = hookWorld(w, {pack: cloudPack, stamp: cloudPack.updatedAt});
  h.hold();

  const first = w.syncNow({trigger: 'edit'});
  // Wait until the in-flight upload is blocked in pushPack
  await new Promise(function (r) { setImmediate(r); });
  await new Promise(function (r) { setTimeout(r, 10); });
  assert.ok(w.SYNC_INFLIGHT, 'upload should be in flight');
  assert.equal(h.pushes.length, 1, 'first upload captured the pre-redo pack');
  assert.equal((h.pushes[0].pack.redo || []).length, 0);

  // New redo while the first upload is still in flight
  w.S.redo = [redo('r-new', '图推第3题')];
  w.save('redo');
  assert.equal(w.isDirty(), true);

  h.release();
  const res = await first;
  assert.equal(w.isDirty(), true, 'pending flag stays set after the in-flight upload completes');
  assert.equal(res.pending, true);
  assert.ok(w.S.redo.some(function (x) { return x.id === 'r-new'; }));

  // Next sync sees older cloud data (no new redo, different stamp) — must not drop the redo
  const older = {app: '行测成长记', version: 3, appVer: 2026120102, updatedAt: '2026-12-01T10:05:00.000Z', papers: [paper('a')], redo: [], errbooks: {}, marks: {m: {}}, mast: {}, qedit: {}, day: {}, mood: {}};
  h.setCloud(older, older.updatedAt);
  w.resetVer();
  w.SYNC_TEST.fetchAppVer = function () { return Promise.resolve({appVer: 2026120102}); };
  const second = await w.syncNow({trigger: 'queued'});
  assert.ok(w.S.redo.some(function (x) { return x.id === 'r-new'; }), 'local redo still present after next sync');
  const uploaded = h.pushes[h.pushes.length - 1].pack;
  assert.ok((uploaded.redo || []).some(function (x) { return x.id === 'r-new'; }), 'next upload includes the new redo');
  assert.notEqual(second.kind, 'down');
});
