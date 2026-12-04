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

test('APP_VER 2026120411 under 1MB and changelog still mentions pile toggle', () => {
  assert.equal(appVer.appVer, 2026120411);
  assert.match(html, /var APP_VER=2026120411;/);
  assert.match(html, /\{ver:2026120406,items:\['叠点默认散开，点中心可收起'\]/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('co-located points are a geo pile; distant cities are not', () => {
  const f = loadPileFns();
  const pile = [
    {id: 'a', lat: 34.72, lng: 112.01},
    {id: 'b', lat: 34.72, lng: 112.01},
    {id: 'c', lat: 34.721, lng: 112.011}
  ];
  assert.equal(f.isGeoPile(pile), true);
  const far = [
    {id: 'x', lat: 34.7, lng: 112.0},
    {id: 'y', lat: 39.9, lng: 116.4}
  ];
  assert.equal(f.isGeoPile(far), false);
  assert.equal(f.isGeoPile([{id: 'z', lat: 1, lng: 1}]), false);
});

test('geo piles start separated; click pref stacks and stays after click-away', () => {
  const f = loadPileFns();
  const g = {key: 'a|b|c', pts: [
    {id: 'a', lat: 34.72, lng: 112.01},
    {id: 'b', lat: 34.72, lng: 112.01},
    {id: 'c', lat: 34.72, lng: 112.01}
  ]};
  assert.equal(f.pileIsOpen(g), true);
  f.setPilePref(g.key, 'stacked');
  assert.equal(f.pileIsOpen(g), false);
  assert.deepEqual(f.store.saved, {[g.key]: 'stacked'});
  // click-away / leftover SPIDER_OPEN must not clear stacked pref
  f.SPIDER_OPEN = 'other';
  assert.equal(f.pileIsOpen(g), false);
  f.setPilePref(g.key, 'open');
  assert.equal(f.pileIsOpen(g), true);
});

test('zoom clusters start stacked; open pref survives and can be restacked', () => {
  const f = loadPileFns();
  const g = {key: 'beijing|linzi', pts: [
    {id: 'beijing', lat: 39.9, lng: 116.4},
    {id: 'linzi', lat: 36.8, lng: 118.3}
  ]};
  assert.equal(f.isGeoPile(g.pts), false);
  assert.equal(f.pileIsOpen(g), false);
  f.setPilePref(g.key, 'open');
  assert.equal(f.pileIsOpen(g), true);
  f.SPIDER_OPEN = null;
  assert.equal(f.pileIsOpen(g), true);
  f.setPilePref(g.key, 'stacked');
  assert.equal(f.pileIsOpen(g), false);
});

test('hub and badge toggle in source; click-away does not clear piles; pin click kept', () => {
  assert.match(panelSrc, /function addPileHub\(/);
  assert.match(panelSrc, /setPilePref\(g\.key,'stacked'\)/);
  assert.match(panelSrc, /setPilePref\(g\.key,'open'\)/);
  assert.match(panelSrc, /function addClusterMarker\(/);
  const spider = panelSrc.match(/function bindSpiderClick\(\)\{[\s\S]*?\n\}/)[0];
  assert.doesNotMatch(spider, /SPIDER_OPEN\s*=\s*null/);
  assert.doesNotMatch(spider, /setPilePref/);
  const close = panelSrc.match(/csmapClose=function\(\)\{[^}]+\}/)[0];
  assert.doesNotMatch(close, /piles|setPilePref/);
  assert.match(panelSrc, /csmapOnMarkerClick/);
  assert.match(css, /\.cs-pile-hub i\{/);
});

test('0404 pan and 0405 double-click move are still present', () => {
  assert.match(html, /bubblingMouseEvents:true/);
  assert.match(panelSrc, /bubblingMouseEvents:true/);
  assert.match(panelSrc, /function ensureMapPan\(/);
  assert.match(panelSrc, /mk\.on\('dblclick',function\(e\)\{/);
  assert.match(panelSrc, /ARM_WAIT=2000/);
  assert.doesNotMatch(panelSrc, /,480\)/);
  assert.match(panelSrc, /mk\._csHub\|\|mk\._csCluster/);
});
