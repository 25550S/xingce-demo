const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));

function loadPileFns() {
  const start = panelSrc.indexOf('function normPiles(');
  const end = panelSrc.indexOf('function bindSpiderClick(');
  const store = {piles: {}};
  const ctx = {
    Math,
    csmapGet() { return store; },
    csmapSave() { store.saved = JSON.parse(JSON.stringify(store.piles)); },
    SPIDER_OPEN: null
  };
  vm.runInNewContext(
    panelSrc.slice(start, end) +
    '; this.normPiles=normPiles; this.pilePrefs=pilePrefs; this.setPilePref=setPilePref; this.isGeoPile=isGeoPile; this.pileIsOpen=pileIsOpen;',
    ctx
  );
  ctx.store = store;
  return ctx;
}

test('APP_VER 2026120408 under 1MB', () => {
  assert.equal(appVer.appVer, 2026120408);
  assert.match(html, /var APP_VER=2026120408;/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('geo piles still start fanned; nearby 商 sites (~8km) count as a geo pile', () => {
  const f = loadPileFns();
  const same = {key: 'a|b', pts: [{id:'a',lat:34.72,lng:112.01},{id:'b',lat:34.72,lng:112.01}]};
  assert.equal(f.isGeoPile(same.pts), true);
  assert.equal(f.pileIsOpen(same), true);
  // 亳 / 商汤 / 伊尹 are ~8km apart — used to miss the 2.8km cutoff
  const zhengzhou = [
    {id:'p_bo', lat:34.752, lng:113.671},
    {id:'p_tang', lat:34.802, lng:113.611},
    {id:'p_yiyin', lat:34.802, lng:113.731}
  ];
  assert.equal(f.isGeoPile(zhengzhou), true);
  // 亳 and 牧野 (~73km) must not be a geo-pile (national zoom still starts as a badge)
  const far = [
    {id:'p_bo', lat:34.752, lng:113.671},
    {id:'p_muye', lat:35.381, lng:113.905}
  ];
  assert.equal(f.isGeoPile(far), false);
  const g = {key:'p_bo|p_muye', pts:far};
  assert.equal(f.pileIsOpen(g), false);
});

test('zoom-cluster expand is sticky across map click and pan; hub stacks again', () => {
  const f = loadPileFns();
  const g = {key: 'p_bo|p_muye', pts: [
    {id:'p_bo', lat:34.752, lng:113.671},
    {id:'p_muye', lat:35.381, lng:113.905}
  ]};
  assert.equal(f.pileIsOpen(g), false);
  f.setPilePref(g.key, 'open');
  assert.equal(f.pileIsOpen(g), true);
  f.SPIDER_OPEN = null; // click / pan / zoom used to clear this
  assert.equal(f.pileIsOpen(g), true);
  f.setPilePref(g.key, 'stacked');
  assert.equal(f.pileIsOpen(g), false);
  assert.equal(f.store.saved[g.key], 'stacked');
});

test('source: click-away, close, zoom and drag no longer auto-restack; hub shown when fanned', () => {
  const spider = panelSrc.match(/function bindSpiderClick\(\)\{[\s\S]*?\n\}/)[0];
  assert.doesNotMatch(spider, /SPIDER_OPEN\s*=\s*null/);
  const close = panelSrc.match(/csmapClose=function\(\)\{[^}]+\}/)[0];
  assert.doesNotMatch(close, /SPIDER_OPEN/);
  const refresh = panelSrc.match(/csmapRefreshMap=function\(\)\{[\s\S]*?csmapRefreshMap\._panel=1/)[0];
  assert.doesNotMatch(refresh, /SPIDER_OPEN=null/);
  assert.doesNotMatch(panelSrc, /csmapSave\(\);\s*SPIDER_OPEN=null/);
  assert.match(panelSrc, /addPileHub\(g,center\)/);
  assert.doesNotMatch(panelSrc, /if\(geo\)addPileHub/);
  assert.match(panelSrc, /setPilePref\(g\.key,'open'\)/);
  assert.match(panelSrc, /setPilePref\(g\.key,'stacked'\)/);
});

test('0404 pan, 0405 pin move, 0406 hub and 0407 annotations remain', () => {
  assert.match(html, /bubblingMouseEvents:true/);
  assert.match(panelSrc, /function ensureMapPan\(/);
  assert.match(panelSrc, /ARM_WAIT=2000/);
  assert.match(panelSrc, /function addPileHub\(/);
  assert.match(panelSrc, /function addAnno\(/);
  assert.match(panelSrc, /function renderMarkedText\(/);
  assert.match(css, /\.cs-anno\{/);
});

test('map pane has older-Chromium height fallbacks (no inset-only, no min()-only)', () => {
  assert.match(css, /#cs_map\{[^}]*top:0;right:0;bottom:0;left:0/);
  assert.match(css, /#cs_map\{[^}]*width:100%;height:100%/);
  assert.match(css, /#t-csmap \.cs-stage\{height:72vh;max-height:760px;min-height:460px\}/);
  assert.match(css, /height:62vh;max-height:560px/);
  assert.match(css, /height:78vh;max-height:820px/);
  assert.match(panelSrc, /function ensureMapSize\(/);
  assert.match(panelSrc, /hookMapSize\(/);
});
