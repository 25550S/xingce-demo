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

function makeApi(opts) {
  opts = opts || {};
  const store = Object.assign({gh_token: 'ghp_x', gh_gist_id: 'abc'}, opts.store || {});
  const localStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  };
  const navigator = opts.navigator || {onLine: true};
  let fetchImpl = opts.fetch;
  const fetch = function (u, o) { return fetchImpl(u, o); };
  const code = [
    "var P='';var SYNC_TEST=null;",
    extractVar('GH_API'),
    extractVar('GH_FILE'),
    extractVar('GH_DESC'),
    extractVar('SYNC_JSON_MAX'),
    "var LS_TOK='gh_token',LS_GIST='gh_gist_id';",
    extractFn('lsGet'), extractFn('lsSet'),
    extractFn('getToken'), extractFn('getGistId'),
    extractFn('utf8Bytes'), extractFn('packJsonSize'),
    extractFn('ghHeaders'), extractFn('attachSyncErr'), extractFn('ghFetch'),
    extractFn('netOnline'), extractFn('syncErrText'), extractFn('isFetchFail'),
    extractFn('isCodeErr'), extractFn('isOfflineNow'), extractFn('classifyGhErr'),
    extractFn('gistFile'), extractFn('parsePackText'),
    extractFn('fetchGistRaw'), extractFn('readGistPack'),
    extractFn('searchGists'), extractFn('loadCloud'), extractFn('pushPack'),
    extractFn('syncFailNext'),
    "return {loadCloud:loadCloud,readGistPack:readGistPack,pushPack:pushPack,classifyGhErr:classifyGhErr,syncFailNext:syncFailNext,utf8Bytes:utf8Bytes,packJsonSize:packJsonSize,SYNC_JSON_MAX:SYNC_JSON_MAX,GH_FILE:GH_FILE,isFetchFail:isFetchFail,isCodeErr:isCodeErr,isOfflineNow:isOfflineNow};"
  ].join('\n');
  return new Function('localStorage', 'fetch', 'navigator', code)(localStorage, fetch, navigator);
}

function okJson(obj) {
  return {ok: true, status: 200, text: async function () { return JSON.stringify(obj); }};
}

function bigCjkPack() {
  const cjk = '行测常识判断题干材料选项解析';
  let qtext = '';
  while (qtext.length < 600000) qtext += cjk;
  return {
    app: '行测成长记', version: 3, appVer: 2026120302,
    updatedAt: '2026-12-03T12:00:00.000Z',
    papers: [], errbooks: {},
    qbank: {papers: {'四川26省考': {q: qtext}}, deleted: {}}
  };
}

test('app-ver.json matches APP_VER (>= 2026120304)', function () {
  const pageVer = (html.match(/var APP_VER=(\d+);/) || [])[1];
  assert.ok(Number(pageVer) >= 2026120304);
  assert.equal(verFile.appVer, Number(pageVer));
  assert.match(html, /修复同步读超大云端文件时被误报为断网的问题/);
});

test('utf8Bytes counts CJK by UTF-8 bytes, not JS characters', function () {
  const api = makeApi({fetch: function () { return Promise.reject(new Error('no')); }});
  const s = '行测常识判断题干材料选项解析'; // 14 chars, 42 bytes
  assert.equal(s.length, 14);
  assert.equal(api.utf8Bytes(s), 42);
  assert.equal(Buffer.byteLength(s, 'utf8'), 42);
  const pack = bigCjkPack();
  const raw = JSON.stringify(pack);
  assert.ok(raw.length < 950000, 'chars stay under the old 950000 char cap');
  assert.ok(api.utf8Bytes(raw) > 1000000, 'utf8 bytes exceed GitHub 1MB truncation');
  assert.equal(api.packJsonSize(pack), api.utf8Bytes(raw));
  assert.ok(api.packJsonSize(pack) > api.SYNC_JSON_MAX);
  assert.equal(api.SYNC_JSON_MAX, 800000);
});

test('pushPack rejects a pack that is under the old char cap but over the byte cap', async function () {
  const calls = [];
  const api = makeApi({
    fetch: function (u, o) { calls.push({u: u, o: o}); return Promise.resolve(okJson({id: 'abc'})); }
  });
  const pack = bigCjkPack();
  assert.ok(JSON.stringify(pack).length < 950000);
  await assert.rejects(function () { return api.pushPack(pack, {id: 'abc'}); }, function (e) {
    assert.equal(e.status, 413);
    assert.equal(e.step, 'PATCH');
    assert.equal(e.file, 'xingce-growth-sync.json');
    assert.ok(e.bytes > 1000000);
    const msg = api.classifyGhErr(e);
    assert.match(msg, /体积过大/);
    assert.match(msg, /KB/);
    assert.doesNotMatch(msg, /网络暂不可用/);
    return true;
  });
  assert.equal(calls.length, 0, 'must not PATCH an oversized pack');
});

test('readGistPack on truncated file fetches raw_url without Authorization or Content-Type', async function () {
  const pack = bigCjkPack();
  const content = JSON.stringify(pack);
  const bytes = Buffer.from(content);
  assert.ok(bytes.length > 1000000);
  const truncated = bytes.slice(0, 1000000).toString();
  const rawUrl = 'https://gist.githubusercontent.com/u/abc/raw/sha/xingce-growth-sync.json';
  const calls = [];
  const api = makeApi({
    navigator: {onLine: true},
    fetch: async function (u, o) {
      calls.push({u: u, headers: (o && o.headers) || {}});
      if (String(u).indexOf('api.github.com/gists/abc') >= 0) {
        return okJson({
          id: 'abc', updated_at: pack.updatedAt,
          files: {
            'xingce-growth-sync.json': {
              filename: 'xingce-growth-sync.json',
              truncated: true,
              content: truncated,
              raw_url: rawUrl
            }
          }
        });
      }
      if (String(u) === rawUrl) {
        const h = (o && o.headers) || {};
        if (h.Authorization || h.authorization || h['Content-Type'] || h['content-type']) {
          throw new TypeError('Failed to fetch');
        }
        return {ok: true, status: 200, text: async function () { return content; }};
      }
      throw new Error('unexpected ' + u);
    }
  });
  const r = await api.loadCloud();
  assert.ok(r.pack, 'pack parsed from raw file');
  assert.equal(r.pack.app, '行测成长记');
  assert.ok(r.pack.qbank && r.pack.qbank.papers['四川26省考']);
  const rawCall = calls.filter(function (c) { return c.u === rawUrl; })[0];
  assert.ok(rawCall, 'raw_url was fetched');
  assert.equal(rawCall.headers.Authorization, undefined);
  assert.equal(rawCall.headers['Content-Type'], undefined);
  assert.ok(calls.some(function (c) { return String(c.u).indexOf('api.github.com/gists/abc') >= 0 && c.headers.Authorization; }), 'API still uses the token');
});

test('if raw_url is still fetched with Authorization, preflight failure is not reported as offline', async function () {
  const pack = {app: '行测成长记', version: 3, updatedAt: '2026-12-03T12:00:00.000Z'};
  const rawUrl = 'https://gist.githubusercontent.com/u/abc/raw/sha/xingce-growth-sync.json';
  const api = makeApi({
    navigator: {onLine: true},
    fetch: async function (u, o) {
      if (String(u).indexOf('api.github.com/gists/abc') >= 0) {
        return okJson({
          id: 'abc', updated_at: pack.updatedAt,
          files: {
            'xingce-growth-sync.json': {
              filename: 'xingce-growth-sync.json', truncated: true, content: '{', raw_url: rawUrl
            }
          }
        });
      }
      if (String(u).indexOf('gist.githubusercontent.com') >= 0) {
        throw new TypeError('Failed to fetch');
      }
      throw new Error('unexpected ' + u);
    }
  });
  await assert.rejects(function () { return api.loadCloud(); }, function (e) {
    assert.equal(e && e.status, undefined);
    assert.equal(e.step, '读 raw 文件');
    assert.equal(e.file, 'xingce-growth-sync.json');
    const net = !(e && e.status);
    const msg = api.classifyGhErr(e, net);
    assert.doesNotMatch(msg, /网络暂不可用/);
    assert.match(msg, /读 raw 文件/);
    assert.match(msg, /xingce-growth-sync\.json/);
    assert.match(msg, /跨域/);
    return true;
  });
});

test('classifyGhErr only says 网络暂不可用 when navigator is offline', function () {
  const online = makeApi({navigator: {onLine: true}, fetch: function () { return Promise.reject(new Error('no')); }});
  const offline = makeApi({navigator: {onLine: false}, fetch: function () { return Promise.reject(new Error('no')); }});
  const fetchFail = new TypeError('Failed to fetch');
  fetchFail.step = '读主文件';
  fetchFail.file = 'xingce-growth-sync.json';
  assert.equal(online.isOfflineNow(), false);
  assert.equal(offline.isOfflineNow(), true);
  const onMsg = online.classifyGhErr(fetchFail, true);
  const offMsg = offline.classifyGhErr(fetchFail, true);
  assert.doesNotMatch(onMsg, /网络暂不可用/);
  assert.match(onMsg, /读主文件/);
  assert.match(onMsg, /xingce-growth-sync\.json/);
  assert.match(offMsg, /网络暂不可用/);
  const patchFail = new TypeError('Failed to fetch');
  patchFail.step = 'PATCH';
  patchFail.file = 'xingce-growth-sync.json';
  const patchMsg = online.classifyGhErr(patchFail, true);
  assert.doesNotMatch(patchMsg, /网络暂不可用/);
  assert.match(patchMsg, /PATCH/);
  assert.match(patchMsg, /xingce-growth-sync\.json/);
  assert.match(patchMsg, /数据包太大|中断/);
  const code = new TypeError('x is undefined');
  const codeMsg = online.classifyGhErr(code, true);
  assert.match(codeMsg, /程序出错/);
  assert.doesNotMatch(codeMsg, /网络暂不可用/);
  assert.match(online.syncFailNext(codeMsg), /立即同步/);
});

test('readGistPack still works for a small non-truncated main file', async function () {
  const pack = {app: '行测成长记', version: 3, updatedAt: '2026-12-03T08:00:00.000Z', papers: [], errbooks: {}};
  const api = makeApi({
    fetch: async function (u) {
      if (String(u).indexOf('api.github.com/gists/abc') >= 0) {
        return okJson({
          id: 'abc', updated_at: pack.updatedAt,
          files: {
            'xingce-growth-sync.json': {
              filename: 'xingce-growth-sync.json', truncated: false,
              content: JSON.stringify(pack)
            }
          }
        });
      }
      throw new Error('raw should not be fetched for small files: ' + u);
    }
  });
  const r = await api.loadCloud();
  assert.equal(r.pack.updatedAt, pack.updatedAt);
});
