const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const {spawn} = require('child_process');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));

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

function make() {
  const src =
    'var S={ui:null};var saved=[];var fail=false;function save(k){if(fail)throw new Error("quota");saved.push(k)}var toasts=[];function toast(t){toasts.push(t)}' +
    extractFn('parseWhen') + extractVar('OV_TOP') + extractVar('OV_GROUPS') + extractVar('NAV_TABS') +
    ['ovKnownTop', 'ovModDefault', 'ovDefaultLayout', 'normOv', 'ovSaveUi', 'normUi', 'mergeUi',
      'navKnown', 'navDefault', 'normNav', 'navLayout', 'navItems', 'navMove', 'navSetOn', 'navVisible', 'navFirst', 'navCommit', 'navReset'].map(extractFn).join('') +
    'return{S:S,saved:saved,toasts:toasts,setFail:function(v){fail=v},NAV_TABS:NAV_TABS,normNav:normNav,navLayout:navLayout,navItems:navItems,navMove:navMove,' +
    'navSetOn:navSetOn,navVisible:navVisible,navFirst:navFirst,navCommit:navCommit,navReset:navReset,navDefault:navDefault,normUi:normUi,mergeUi:mergeUi,ovSaveUi:ovSaveUi};';
  return new Function(src)();
}

test('nav defaults: every top tab in today\'s order, none hidden', () => {
  const A = make();
  const d = A.normNav(null);
  assert.deepEqual(d.order, ['home', 'papers', 'errs', 'redo', 'vocab', 'cards', 'zz', 'sucai', 'csmap', 'settings', 'help']);
  assert.deepEqual(d.off, {});
  assert.deepEqual(A.normNav('junk'), d);
  // the config covers exactly the buttons in the real top bar
  const bar = [...html.match(/<nav id="nav">[\s\S]*?<\/nav>/)[0].matchAll(/data-t="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(bar, d.order);
  assert.deepEqual(A.navItems(d).map((x) => x.n).slice(0, 4), ['总览', '套卷', '错题统计', '错题重做']);
});

test('nav hide and reorder are pure; 设置 can never be hidden', () => {
  const A = make();
  const d = A.normNav(null);
  assert.deepEqual(A.navSetOn(d, 'papers', false).off, {papers: 1});
  assert.deepEqual(A.navSetOn(A.navSetOn(d, 'papers', false), 'papers', true).off, {});
  assert.deepEqual(A.navSetOn(d, 'settings', false).off, {}, 'hiding 设置 is refused');
  assert.deepEqual(A.normNav({off: {settings: 1, help: 1}}).off, {help: 1}, 'a saved config cannot hide 设置');
  const all = {};
  A.NAV_TABS.forEach((t) => { all[t.k] = 1; });
  const worst = A.normNav({off: all});
  assert.deepEqual(A.navVisible(worst), ['settings']);
  assert.equal(A.navFirst(worst), 'settings');
  assert.equal(A.navFirst(d), 'home');
  assert.equal(A.navFirst(A.navSetOn(d, 'home', false)), 'papers');
  assert.deepEqual(A.navMove(d, 'vocab', -1).order.slice(3, 6), ['vocab', 'redo', 'cards']);
  assert.deepEqual(A.navMove(d, 'home', -1).order, d.order);
  assert.deepEqual(A.navMove(d, 'help', 1).order, d.order);
  assert.deepEqual(d.order.slice(0, 3), ['home', 'papers', 'errs'], 'input untouched');
  assert.ok(A.navItems(d).find((x) => x.k === 'settings').lock);
});

test('nav merge: unknown keys dropped, missing tabs appended, stable, JSON-safe', () => {
  const A = make();
  const n = A.normNav({order: ['help', 'bogus', 'home', 'help'], off: {papers: 1, nope: 1, redo: 0}});
  assert.deepEqual(n.order, ['help', 'home', 'papers', 'errs', 'redo', 'vocab', 'cards', 'zz', 'sucai', 'csmap', 'settings']);
  assert.deepEqual(n.off, {papers: 1});
  assert.deepEqual(A.normNav(n), n);
  assert.deepEqual(A.normNav(JSON.parse(JSON.stringify(n))), n);
});

test('nav sync: normUi keeps nav, newer ui wins as a whole, ui rides both sync paths', () => {
  const A = make();
  const nav = A.navSetOn(A.navMove(A.navDefault(), 'vocab', -1), 'cards', false);
  const u = A.normUi({at: '2026-12-03T10:00:00.000Z', nav: nav});
  assert.deepEqual(u.nav, nav);
  assert.deepEqual(A.normUi(null).nav, A.navDefault(), 'old data without nav gets defaults');
  const older = A.normUi({at: '2026-12-01T00:00:00.000Z', nav: A.navDefault()});
  assert.deepEqual(A.mergeUi(u, older).nav, nav);
  assert.deepEqual(A.mergeUi(older, u).nav, nav);
  assert.match(html, /function syncPack\(\)\{return\{[^]*?\bui:S\.ui\b/);
  assert.match(html, /if\(d\.ui\)S\.ui=normUi\(d\.ui\)/);
  assert.match(html, /ui:mergeUi\(newer\.ui,older\.ui\)/);
  assert.match(html, /var SB_SECS=\[[^\]]*'ui'[^\]]*\]/);
});

test('nav commit and reset save ui; a full browser store is reported, not silent', () => {
  const A = make();
  A.S.ui = A.normUi(null);
  assert.equal(A.navCommit(A.navMove(A.navLayout(), 'help', -1)), true);
  assert.deepEqual(A.S.ui.nav.order.slice(-2), ['help', 'settings']);
  assert.deepEqual(A.saved, ['ui']);
  assert.ok(Date.parse(A.S.ui.at) > Date.parse('2024-01-01'));
  A.navReset();
  assert.deepEqual(A.S.ui.nav, A.navDefault());
  A.setFail(true);
  assert.equal(A.navCommit(A.navSetOn(A.navLayout(), 'papers', false)), false);
  assert.equal(A.S.ui.nav.off.papers, 1, 'the change still applies for this session');
  assert.match(A.toasts[A.toasts.length - 1], /存储空间已满/);
});

test('settings page: one 布局 section with nav first, then the overview blocks; old name is gone', () => {
  const card = html.slice(html.indexOf('id="ovCfgCard"'), html.indexOf('id="set_exam"'));
  assert.ok(html.includes('id="set_layout">布局</h2>'));
  assert.ok(!html.includes('id="set_overview"'));
  const fn = extractFn('renderOvCfg');
  assert.ok(fn.indexOf('顶部导航') < fn.indexOf('顶部常驻') && fn.indexOf('顶部常驻') < fn.indexOf('下方内容'));
  assert.ok(fn.includes('id="navcfg_reset"') && fn.includes('id="ovcfg_reset"'));
  assert.ok(fn.includes("it.lock?'<span class=\"mut ovset-lock\">始终显示</span>'"));
  assert.ok(card.includes('<h2 style="margin:0 0 6px">布局</h2>'));
  const visible = html.replace(/<script[\s\S]*?<\/script>/g, '');
  assert.ok(!visible.includes('总览显示'), 'no 总览显示 label left in the page or help');
  assert.ok(visible.includes('<h3>36. 布局</h3>'));
  assert.match(html, /\{ver:2026120307,items:\[[^\]]*布局/);
});

test('version', () => {
  assert.ok(appVer.appVer >= 2026120307);
  assert.match(html, new RegExp('var APP_VER=' + appVer.appVer + ';'));
});

// ---------- real browser: real mouse clicks ----------
function serve() {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent((req.url || '/').split('?')[0]);
    if (rel === '/') rel = '/index.html';
    const fp = path.normalize(path.join(root, rel));
    if (!fp.startsWith(root)) { res.writeHead(403); res.end(); return; }
    fs.readFile(fp, (err, buf) => {
      if (err) { res.writeHead(404); res.end('missing'); return; }
      const ext = path.extname(fp);
      const type = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript' : ext === '.json' ? 'application/json' : 'application/octet-stream';
      res.writeHead(200, {'content-type': type, 'cache-control': 'no-store'});
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}
function waitPort(dir, child) {
  return new Promise((resolve, reject) => {
    const file = path.join(dir, 'DevToolsActivePort');
    const timer = setInterval(() => {
      if (fs.existsSync(file)) { clearInterval(timer); resolve(fs.readFileSync(file, 'utf8').split('\n')[0].trim()); }
    }, 50);
    child.on('exit', (code) => { clearInterval(timer); reject(new Error('chrome exited ' + code)); });
    setTimeout(() => { clearInterval(timer); reject(new Error('chrome port timeout')); }, 15000);
  });
}
async function cdpConnect(port) {
  const res = await fetch('http://127.0.0.1:' + port + '/json/list');
  const list = await res.json();
  const page = list.find((t) => t.type === 'page') || list[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve); ws.addEventListener('error', reject); });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else p.resolve(msg.result);
    }
  });
  function send(method, params) {
    const msgId = ++id;
    return new Promise((resolve, reject) => { pending.set(msgId, {resolve, reject}); ws.send(JSON.stringify({id: msgId, method, params: params || {}})); });
  }
  return {ws, send};
}

async function withPage(fn) {
  const server = await serve();
  const port = server.address().port;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-nav-'));
  const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--user-data-dir=' + dir, '--remote-debugging-port=0', 'about:blank'], {stdio: 'ignore'});
  let cdp;
  try {
    cdp = await cdpConnect(await waitPort(dir, chrome));
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 900, deviceScaleFactor: 1, mobile: false});
    const url = 'http://127.0.0.1:' + port + '/index.html';
    const ev = async (expression) => {
      const r = await cdp.send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails.text));
      return r.result.value;
    };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const load = async (reload) => {
      if (reload) {
        await ev('window.__oldDoc = true');
        await cdp.send('Page.reload', {ignoreCache: true});
      } else {
        await cdp.send('Page.navigate', {url});
      }
      for (let n = 0; n < 400; n++) {
        try {
          if (await ev('!window.__oldDoc && !!window.XG && !!document.getElementById("ovCfgCard") && !!window.XG._S().ui')) { await sleep(200); return; }
        } catch (e) { /* navigating */ }
        await sleep(50);
      }
      throw new Error('page did not become ready');
    };
    // a real mouse click at the centre of the element
    const click = async (sel) => {
      const rect = await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();var x=r.left+r.width/2,y=r.top+r.height/2;var t=document.elementFromPoint(x,y);return{x:x,y:y,ok:!!t&&(t===e||e.contains(t)),w:r.width,h:r.height}})()`);
      assert.ok(rect, 'missing ' + sel);
      assert.ok(rect.w > 0 && rect.h > 0, 'not visible ' + sel);
      assert.ok(rect.ok, 'something covers ' + sel);
      await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: rect.x, y: rect.y});
      await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1});
      await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1});
      await sleep(150);
    };
    await load(false);
    await fn({ev, click, load, sleep});
  } finally {
    try { if (cdp) cdp.ws.close(); } catch (e) { /* ignore */ }
    chrome.kill();
    server.close();
    try { fs.rmSync(dir, {recursive: true, force: true}); } catch (e) { /* ignore */ }
  }
}

const listNames = (n) => `[].map.call(document.querySelectorAll('#ovCfgBody .ovset-list')[${n}].querySelectorAll('.ovset-name'),function(e){return e.textContent}).join(',')`;
const barNames = `[].filter.call(document.querySelectorAll('#nav button'),function(b){return getComputedStyle(b).display!=='none'}).map(function(b){return b.textContent}).join(',')`;

test('real clicks: ↑ ↓ on 顶部常驻 move the row at once, persist in S.ui.ov and survive a refresh', async () => {
  await withPage(async ({ev, click, load}) => {
    await click('nav button[data-t="settings"]');
    assert.equal(await ev(listNames(1)), '当日任务,同步状态,四格摘要,今天该做什么,开始今日重做,考前冲刺');
    await click('[data-ovmv="stats"][data-d="-1"]');
    assert.equal(await ev(listNames(1)), '当日任务,四格摘要,同步状态,今天该做什么,开始今日重做,考前冲刺', 'row moved immediately');
    assert.deepEqual(await ev('JSON.parse(localStorage.getItem("xingce_rpg_ui")).ov.order'), ['day', 'stats', 'sync', 'todo', 'dogo', 'sprint']);
    await click('[data-ovmv="day"][data-d="1"]');
    assert.equal(await ev(listNames(1)), '四格摘要,当日任务,同步状态,今天该做什么,开始今日重做,考前冲刺');
    assert.equal(await ev('[].map.call(document.querySelectorAll("#ovDash > .ovi"),function(e){return e.id.replace("ovi_","")}).join(",")'), 'stats,day,sync,todo,dogo,sprint', 'overview order follows');
    await load(true);
    await click('nav button[data-t="settings"]');
    assert.equal(await ev(listNames(1)), '四格摘要,当日任务,同步状态,今天该做什么,开始今日重做,考前冲刺', 'order survives refresh');
    // the arrow at the end of the list is disabled, not a dead button
    assert.equal(await ev('document.querySelector(\'[data-ovmv="stats"][data-d="-1"]\').disabled'), true);
  });
});

test('real clicks: when the browser store is full the row still moves and a notice is shown', async () => {
  await withPage(async ({ev, click}) => {
    await click('nav button[data-t="settings"]');
    await ev(`(function(){var n=0,c='x'.repeat(100000);try{for(;;){localStorage.setItem('__f'+(n++),c)}}catch(e){}try{for(var i=0;i<400;i++)localStorage.setItem('__g'+i,'x'.repeat(1000))}catch(e){}try{for(var j=0;j<6000;j++)localStorage.setItem('__h'+j,'x')}catch(e){}return 1})()`);
    await click('[data-ovmv="stats"][data-d="-1"]');
    assert.equal(await ev(listNames(1)), '当日任务,四格摘要,同步状态,今天该做什么,开始今日重做,考前冲刺', 'row moved even though saving failed');
    assert.match(await ev('document.getElementById("toast").textContent'), /存储空间已满/);
  });
});

test('real clicks: hide and reorder top tabs, 设置 stays, refresh keeps it, 恢复默认 restores', async () => {
  await withPage(async ({ev, click, load}) => {
    await click('nav button[data-t="settings"]');
    assert.equal(await ev(barNames), '总览,套卷,错题统计,错题重做,积累,速记,政治理论,申论素材,常识,设置,使用说明');
    assert.equal(await ev('document.querySelector(\'[data-nvon="settings"]\')'), null, '设置 has no hide switch');
    assert.match(await ev(listNames(0)), /设置/);
    await click('[data-nvon="papers"][data-on="0"]');
    assert.equal(await ev(barNames), '总览,错题统计,错题重做,积累,速记,政治理论,申论素材,常识,设置,使用说明', 'hidden tab leaves the top bar');
    await click('[data-nvmv="vocab"][data-d="-1"]');
    await click('[data-nvmv="vocab"][data-d="-1"]');
    assert.equal(await ev(barNames), '总览,积累,错题统计,错题重做,速记,政治理论,申论素材,常识,设置,使用说明', 'reorder shows in the bar at once');
    assert.equal(await ev(listNames(0)), '总览,套卷,积累,错题统计,错题重做,速记,政治理论,申论素材,常识,设置,使用说明');
    await load(true);
    assert.equal(await ev(barNames), '总览,积累,错题统计,错题重做,速记,政治理论,申论素材,常识,设置,使用说明', 'survives refresh');
    await click('nav button[data-t="settings"]');
    await click('#navcfg_reset');
    assert.equal(await ev(barNames), '总览,套卷,错题统计,错题重做,积累,速记,政治理论,申论素材,常识,设置,使用说明');
    assert.equal(await ev('JSON.stringify(JSON.parse(localStorage.getItem("xingce_rpg_ui")).nav.off)'), '{}');
  });
});

test('hidden 总览: the app opens on the first visible tab, and hiding the open page switches away', async () => {
  await withPage(async ({ev, click, load}) => {
    await ev(`(function(){var S=XG._S();S.ui.nav={order:['home','papers','errs','redo','vocab','cards','zz','sucai','settings','help'],off:{home:1}};S.ui.at=new Date().toISOString();localStorage.setItem('xingce_rpg_ui',JSON.stringify(S.ui));return 1})()`);
    await load(true);
    assert.equal(await ev('document.querySelector("#nav button.on").dataset.t'), 'papers');
    assert.equal(await ev('document.getElementById("t-papers").classList.contains("on")&&!document.getElementById("t-home").classList.contains("on")'), true);
    assert.ok(!(await ev(barNames)).includes('总览'));
    // now hide the page that is open: the app moves to the first visible tab
    await click('nav button[data-t="errs"]');
    await ev(`(function(){var S=XG._S();S.ui.nav.off.errs=1;XG._applyNav();return 1})()`);
    assert.equal(await ev('document.querySelector("#nav button.on").dataset.t'), 'papers');
  });
});
