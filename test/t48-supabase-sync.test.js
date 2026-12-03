const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const START = '// ---------- 专用数据库同步（Supabase';
const END = '// ---------- 当日任务 + 精力曲线 ----------';
const block = html.slice(html.indexOf(START), html.indexOf(END));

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

// 内存版 Supabase：REST 表 + Storage，按 Bearer 区分用户
function fakeServer() {
  const db = {sync_records: [], suites: []}, objects = {};
  let clock = Date.parse('2026-12-03T00:00:00Z');
  const calls = [];
  function uidOf(o) { const a = (o.headers && o.headers.Authorization) || ''; return a.replace('Bearer tok-', ''); }
  function resp(status, body) { const t = typeof body === 'string' ? body : JSON.stringify(body); return Promise.resolve({ok: status < 300, status, text: async () => t}); }
  async function fetch(u, o) {
    o = o || {}; const url = new URL(u); const p = url.pathname; calls.push((o.method || 'GET') + ' ' + p);
    if (p === '/auth/v1/token') {
      const b = JSON.parse(o.body);
      if (url.searchParams.get('grant_type') === 'password') {
        if (b.password !== 'pw123456') return resp(400, {code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials'});
        return resp(200, {access_token: 'tok-u1', refresh_token: 'r1', expires_in: 3600, user: {id: 'u1', email: b.email}});
      }
      return resp(200, {access_token: 'tok-u1', refresh_token: 'r2', expires_in: 3600, user: {id: 'u1'}});
    }
    const uid = uidOf(o);
    if (!uid) return resp(401, {message: 'no auth'});
    if (p === '/rest/v1/sync_records' && (o.method || 'GET') === 'GET') {
      const gt = url.searchParams.get('updated_at');
      let rows = db.sync_records.filter(r => r.user_id === uid);
      if (gt) { const t = gt.replace(/^gt\./, ''); rows = rows.filter(r => r.updated_at > t); }
      return resp(200, rows.map(r => ({section: r.section, data: r.data, hash: r.hash, updated_at: r.updated_at})));
    }
    if (p === '/rest/v1/sync_records' && o.method === 'POST') {
      JSON.parse(o.body).forEach(function (r) {
        assert.equal(r.user_id, uid);
        clock += 1000; const row = Object.assign({}, r, {updated_at: new Date(clock).toISOString()});
        const i = db.sync_records.findIndex(x => x.user_id === uid && x.section === r.section);
        if (i >= 0) db.sync_records[i] = row; else db.sync_records.push(row);
      });
      return resp(201, '');
    }
    if (p === '/rest/v1/suites' && (o.method || 'GET') === 'GET') return resp(200, db.suites.filter(r => r.user_id === uid));
    if (p === '/rest/v1/suites' && o.method === 'POST') {
      JSON.parse(o.body).forEach(function (r) {
        const i = db.suites.findIndex(x => x.user_id === uid && x.kind === r.kind && x.name === r.name);
        if (i >= 0) db.suites[i] = r; else db.suites.push(r);
      });
      return resp(201, '');
    }
    let m = p.match(/^\/storage\/v1\/object\/suites\/(.+)$/);
    if (m && o.method === 'POST') {
      if (m[1].split('/')[0] !== uid) return resp(400, {statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy'});
      assert.match(m[1], /^[A-Za-z0-9._/-]+$/);
      objects[m[1]] = o.body; return resp(200, {Key: m[1]});
    }
    m = p.match(/^\/storage\/v1\/object\/authenticated\/suites\/(.+)$/);
    if (m) { if (m[1].split('/')[0] !== uid || !(m[1] in objects)) return resp(400, {statusCode: '404', message: 'Object not found'}); return resp(200, objects[m[1]]); }
    return resp(404, {message: 'unknown ' + p});
  }
  return {fetch, db, objects, calls};
}

function makeDevice(server, opts) {
  opts = opts || {};
  const store = {};
  const localStorage = {
    getItem: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  };
  const env = {
    S: Object.assign({settings: {theme: 'light'}, papers: [], errbooks: {}, ans: {}, redo: [], marks: {tags: ['易混'], m: {}}, mast: {}, qedit: {}, day: {}, ui: {}, pet: null, mood: {}, sucai: {items: []}, vocab: {items: []}, cards: {items: []}, zzrecite: {items: []}, meta: {lastBackup: ''}}, opts.S || {}),
    QB: opts.QB || {}, FIGS: opts.FIGS || [], applied: 0, blocked: false
  };
  const code = [
    "var P='';",
    extractFn('lsGet'), extractFn('lsSet'), extractFn('utf8Bytes'),
    extractFn('attachSyncErr'), extractFn('syncErrText'), extractFn('isFetchFail'), extractFn('isCodeErr'), extractFn('isOfflineNow'), extractFn('netOnline'),
    "function $(){return null}function esc(s){return String(s)}function getToken(){return ''}function setDirty(){}function renderAll(){}function fmtSyncTime(){return '10:00'}",
    "function localUpdatedAt(){return env.S.meta.updatedAt||''}",
    "function syncPack(){var S=env.S;return{app:'x',updatedAt:S.meta.updatedAt||'',settings:S.settings,papers:S.papers,errbooks:S.errbooks,ans:S.ans,redo:S.redo,marks:S.marks,mast:S.mast,qedit:S.qedit,day:S.day,ui:S.ui,pet:S.pet,mood:S.mood,sucai:S.sucai,vocab:S.vocab,cards:S.cards,zzrecite:S.zzrecite,meta:{lastBackup:S.meta.lastBackup||''}}}",
    "function sessionBlocksPull(){return env.blocked}",
    "function safeApplyPack(d){env.applied++;var S=env.S;['settings','papers','errbooks','ans','redo','marks','mast','qedit','day','ui','pet','mood','sucai','vocab','cards','zzrecite'].forEach(function(k){S[k]=d[k]});S.meta.updatedAt=d.updatedAt;return{deferred:false}}",
    // 简化合并：数组按 id 并集，对象按键并集（真实 mergePack 由其他测试覆盖）
    "function mergePack(a,b){function u(x,y){if(Array.isArray(x)||Array.isArray(y)){var m={},o=[];(y||[]).concat(x||[]).forEach(function(it){var k=it&&it.id||JSON.stringify(it);if(!m[k]){m[k]=1;o.push(it)}});return o}if(x&&y&&typeof x==='object'&&typeof y==='object'){var r=Object.assign({},y);for(var k in x)r[k]=k in y?u(x[k],y[k]):x[k];return r}return x!=null?x:y}var o={};for(var k in a)o[k]=u(a[k],b[k]);for(var k2 in b)if(!(k2 in o))o[k2]=b[k2];return o}",
    "var QB=env.QB;function qbPut(n,o){QB[n]=o;return Promise.resolve()}",
    "function figCount(d){return Object.keys((d&&d.q)||{}).length+Object.keys((d&&d.m)||{}).length}function figIxHas(ix){return!!(ix&&(Object.keys(ix.q||{}).length||Object.keys(ix.m||{}).length))}",
    "function figBuildIx(d){return Promise.resolve({q:{1:[1,1]},m:{}})}function figUserPut(n,rec){env.FIGS=env.FIGS.filter(function(x){return x.k!==n});env.FIGS.push({k:n,v:rec});return Promise.resolve()}function figRemember(){}function figRenderList(){}",
    block,
    "SB_TEST={fetch:fetchImpl,figAll:function(){return Promise.resolve(env.FIGS.slice())}};",
    "return {sbSignIn:sbSignIn,sbSyncNow:sbSyncNow,sbSess:sbSess,sbSignOut:sbSignOut,sbPlan:sbPlan,sbSuitePlan:sbSuitePlan,sbHash:sbHash,sbEmpty:sbEmpty,sbErrText:sbErrText,sbKeyName:sbKeyName,SB_ST:function(){return SB_ST},SB_URL:SB_URL,SB_KEY:SB_KEY};"
  ].join('\n');
  const navigator = {onLine: opts.offline ? false : true, userAgent: opts.ua || 'Desktop'};
  const api = new Function('localStorage', 'navigator', 'env', 'fetchImpl', 'TextEncoder', code)(localStorage, navigator, env, server ? server.fetch : null, TextEncoder);
  return {api, env, store};
}

test('app embeds only the public publishable key, never a secret key', function () {
  assert.match(html, /SB_KEY='sb_publishable_[A-Za-z0-9_-]+'/);
  assert.doesNotMatch(html, /sb_secret_|service_role/);
});

test('plan: first sync pushes local data, empty sections are skipped', function () {
  const {api} = makeDevice(null);
  const plan = api.sbPlan({papers: [{id: 'a'}], errbooks: {}, settings: {x: 1}}, [], {});
  assert.deepEqual(plan.push.sort(), ['papers', 'settings']);
  assert.deepEqual(plan.merge, []);
});

test('plan: cloud-only change replaces, both changed merges, unchanged is quiet', function () {
  const {api} = makeDevice(null);
  const h = api.sbHash;
  const local = {papers: [{id: 'a'}], redo: [{id: 1}], ans: {p: {1: 'A'}}};
  const base = {l: {papers: h(local.papers), redo: h(local.redo), ans: h(local.ans)}, c: {papers: h(local.papers), redo: 'old', ans: 'old'}};
  const rows = [{section: 'redo', data: [{id: 1}, {id: 2}], hash: h([{id: 1}, {id: 2}])}, {section: 'ans', data: {p: {2: 'B'}}, hash: h({p: {2: 'B'}})}];
  local.ans = {p: {1: 'A', 3: 'C'}};
  const plan = api.sbPlan(local, rows, base);
  assert.deepEqual(Object.keys(plan.replace), ['redo']);
  assert.deepEqual(plan.merge, ['ans']);
  assert.deepEqual(plan.push, []);
});

test('plan: identical content on both sides is adopted without traffic', function () {
  const {api} = makeDevice(null);
  const v = [{id: 'x'}];
  const plan = api.sbPlan({papers: v}, [{section: 'papers', data: v, hash: api.sbHash(v)}], {});
  assert.deepEqual(plan.push, []);
  assert.equal(plan.adopt.papers, api.sbHash(v));
});

test('suite plan: new local uploads, missing local downloads, stale side follows base', function () {
  const {api} = makeDevice(null);
  const plan = api.sbSuitePlan(
    [{kind: 'qb', name: '新卷', hash: 'h1', count: 10}, {kind: 'qb', name: '旧卷', hash: 'old', count: 10}],
    [{kind: 'qb', name: '旧卷', hash: 'new', count: 10, path: 'u/qb/x.json'}, {kind: 'fig', name: '四川26省考', hash: 'f', count: 30, path: 'u/fig/y.json'}],
    {'qb:旧卷': 'old'});
  assert.deepEqual(plan.up.map(x => x.name), ['新卷']);
  assert.deepEqual(plan.down.map(x => x.name).sort(), ['四川26省考', '旧卷'].sort());
});

test('suite plan: unknown base keeps the fuller copy', function () {
  const {api} = makeDevice(null);
  const p1 = api.sbSuitePlan([{kind: 'qb', name: 'A', hash: 'l', count: 24}], [{kind: 'qb', name: 'A', hash: 'r', count: 26}], {});
  assert.equal(p1.down.length, 1); assert.equal(p1.up.length, 0);
  const p2 = api.sbSuitePlan([{kind: 'qb', name: 'A', hash: 'l', count: 30}], [{kind: 'qb', name: 'A', hash: 'r', count: 26}], {});
  assert.equal(p2.up.length, 1);
});

test('storage keys are ASCII-only for Chinese suite names', function () {
  const {api} = makeDevice(null);
  const k = api.sbKeyName('四川26省考');
  assert.match(k, /^[0-9a-f]+$/);
  assert.notEqual(k, api.sbKeyName('四川25省考'));
});

test('error messages are per step and only say offline when offline', function () {
  const {api} = makeDevice(null);
  const failFetch = Object.assign(new TypeError('Failed to fetch'), {step: '读取云端记录'});
  assert.match(api.sbErrText(failFetch), /读取云端记录没有完成/);
  assert.doesNotMatch(api.sbErrText(failFetch), /网络暂不可用/);
  assert.match(api.sbErrText({status: 400, step: '登录', j: {error_code: 'invalid_credentials', msg: 'Invalid login credentials'}}), /邮箱或密码不对/);
  assert.match(api.sbErrText({status: 400, step: '登录', j: {error_code: 'email_not_confirmed'}}), /还没确认/);
  assert.match(api.sbErrText({status: 422, step: '注册', j: {error_code: 'user_already_exists'}}), /已经注册过/);
  assert.match(api.sbErrText({status: 403, step: '注册', j: {error_code: 'signup_disabled'}}), /关闭新注册/);
  assert.match(api.sbErrText({status: 400, step: '上传套卷「x」', j: {statusCode: '413', message: 'The object exceeded the maximum allowed size'}}), /体积超过/);
  assert.match(api.sbErrText({sbNoSess: true}), /还没有登录/);
  const off = makeDevice(null, {offline: true});
  assert.match(off.api.sbErrText(Object.assign(new TypeError('Failed to fetch'), {step: '读取云端记录'})), /网络暂不可用/);
});

test('end to end: PC uploads records and 四川26省考, phone signs in and receives both', async function () {
  const server = fakeServer();
  const suite = {name: '四川26省考', file: '四川26省考.txt', qs: {1: {s: '题干', o: ['a', 'b', 'c', 'd'], f: '', mi: -1}}, mats: [], count: 26, figs: 3, at: '2026/12/1'};
  const pc = makeDevice(server, {
    S: {papers: [{id: 'p1', name: '四川26省考', avg: 70}], redo: [{id: 'r1', at: '2026-12-01'}], errbooks: {yy: {'f.xlsx': {rows: [{q: 1}]}}}},
    QB: {'四川26省考': suite, '套题1': {name: '套题1', qs: {}, builtin: true, count: 1}},
    FIGS: [{k: '四川26省考', v: {d: {q: {1: 'data:image/png;base64,AA'}, m: {}}, ix: {q: {1: [10, 10]}, m: {}}, n: 1}}]
  });
  await assert.rejects(pc.api.sbSignIn('a@b.cn', 'wrong'));
  await pc.api.sbSignIn('a@b.cn', 'pw123456');
  const r1 = await pc.api.sbSyncNow({trigger: 'manual'});
  assert.equal(r1.ok, true, JSON.stringify(pc.api.SB_ST()));
  assert.ok(server.db.sync_records.some(r => r.section === 'papers'));
  assert.ok(server.db.sync_records.some(r => r.section === 'errbooks'));
  assert.deepEqual(server.db.suites.map(s => s.kind + ':' + s.name).sort(), ['fig:四川26省考', 'qb:四川26省考']);
  assert.ok(!server.db.suites.some(s => s.name === '套题1'), 'built-in public suites are not uploaded');
  assert.ok(Object.keys(server.objects).every(k => k.indexOf('u1/') === 0));

  const phone = makeDevice(server, {ua: 'iPhone'});
  await phone.api.sbSignIn('a@b.cn', 'pw123456');
  const r2 = await phone.api.sbSyncNow({trigger: 'signin'});
  assert.equal(r2.ok, true, JSON.stringify(phone.api.SB_ST()));
  assert.deepEqual(phone.env.S.papers, [{id: 'p1', name: '四川26省考', avg: 70}]);
  assert.deepEqual(phone.env.S.redo, [{id: 'r1', at: '2026-12-01'}]);
  assert.deepEqual(phone.env.QB['四川26省考'], suite);
  assert.equal(phone.env.FIGS.length, 1);

  // 再同步一次：两边都没变化，不应再上传或下载
  const before = server.calls.length;
  const r3 = await phone.api.sbSyncNow({trigger: 'manual'});
  assert.equal(r3.res.pushed + r3.res.up + r3.res.down + r3.res.pulled, 0);
  assert.ok(server.calls.slice(before).every(c => c.indexOf('GET') === 0));

  // 手机新增一条重做，电脑同时改了答案：各自推送，再拉取后两边一致
  phone.env.S.redo = phone.env.S.redo.concat([{id: 'r2', at: '2026-12-02'}]);
  pc.env.S.ans = {'四川26省考': {1: 'A'}};
  await phone.api.sbSyncNow({});
  await pc.api.sbSyncNow({});
  await phone.api.sbSyncNow({});
  assert.deepEqual(pc.env.S.redo.map(x => x.id).sort(), ['r1', 'r2']);
  assert.deepEqual(phone.env.S.ans, {'四川26省考': {1: 'A'}});

  // 同一类数据两边都改：合并而不是覆盖
  phone.env.S.redo = phone.env.S.redo.concat([{id: 'r3'}]);
  pc.env.S.redo = pc.env.S.redo.concat([{id: 'r4'}]);
  await phone.api.sbSyncNow({});
  await pc.api.sbSyncNow({});
  await phone.api.sbSyncNow({});
  assert.deepEqual(pc.env.S.redo.map(x => x.id).sort(), ['r1', 'r2', 'r3', 'r4']);
  assert.deepEqual(phone.env.S.redo.map(x => x.id).sort(), ['r1', 'r2', 'r3', 'r4']);
});

test('pull is deferred while a practice session is open', async function () {
  const server = fakeServer();
  const pc = makeDevice(server, {S: {papers: [{id: 'p1'}]}});
  await pc.api.sbSignIn('a@b.cn', 'pw123456'); await pc.api.sbSyncNow({});
  const phone = makeDevice(server);
  await phone.api.sbSignIn('a@b.cn', 'pw123456');
  phone.env.blocked = true;
  const r = await phone.api.sbSyncNow({});
  assert.equal(r.kind, 'deferred');
  assert.equal(phone.env.applied, 0);
  phone.env.blocked = false;
  await phone.api.sbSyncNow({});
  assert.deepEqual(phone.env.S.papers, [{id: 'p1'}]);
});

test('sign out clears the session but not local study data', async function () {
  const server = fakeServer();
  const d = makeDevice(server, {S: {papers: [{id: 'p1'}]}});
  await d.api.sbSignIn('a@b.cn', 'pw123456');
  assert.ok(d.api.sbSess());
  d.api.sbSignOut();
  assert.equal(d.api.sbSess(), null);
  assert.deepEqual(d.env.S.papers, [{id: 'p1'}]);
  const r = await d.api.sbSyncNow({});
  assert.equal(r.reason, 'no-session');
});
