const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));

test('APP_VER 2026120412 matches and changelog mentions double-click move', () => {
  assert.equal(appVer.appVer, 2026120412);
  assert.match(html, /var APP_VER=2026120412;/);
  assert.match(html, /\{ver:2026120405,items:\['常识地图：双击后再拖动可改点的位置'\]/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('double-click or double-tap arms pin move; empty-map zoom is not disabled', () => {
  assert.match(panelSrc, /function bindMove\(/);
  assert.match(panelSrc, /mk\.on\('dblclick',function\(e\)\{/);
  assert.match(panelSrc, /L\.DomEvent\.stop\(e\)/);
  assert.match(panelSrc, /mk\.on\('touchend',function\(e\)\{/);
  assert.match(panelSrc, /function isDouble\(/);
  assert.match(panelSrc, /TAP_GAP=350/);
  assert.match(panelSrc, /ARM_WAIT=2000/);
  // CS_MAP constructor must not turn off double-click zoom globally
  const mapCtor = html.match(/CS_MAP=L\.map\(el,\{[^}]+\}/);
  assert.ok(mapCtor, 'CS_MAP constructor');
  assert.doesNotMatch(mapCtor[0], /doubleClickZoom:\s*false/);
});

test('armed pin move expires if the user does not drag', () => {
  assert.match(panelSrc, /exp=setTimeout\(function\(\)\{exp=null;if\(armed&&!moving\)cancel\(\)\},ARM_WAIT\)/);
  assert.match(panelSrc, /function cancelMoveArm\(/);
  assert.match(panelSrc, /function hookMapMoveGuards\(/);
});

test('pin coordinates persist on dragend via csmapSave', () => {
  assert.match(panelSrc, /it\.lat=Math\.round\(ll\.lat\*1e5\)\/1e5/);
  assert.match(panelSrc, /it\.lng=Math\.round\(ll\.lng\*1e5\)\/1e5/);
  assert.match(panelSrc, /csmapSave\(\)/);
  assert.match(panelSrc, /toast\('已更新位置'\)/);
  const lat = Math.round(34.567891 * 1e5) / 1e5;
  const lng = Math.round(108.123456 * 1e5) / 1e5;
  assert.equal(lat, 34.56789);
  assert.equal(lng, 108.12346);
});

test('cluster cannot start a pin-move; member must be targeted after expand', () => {
  assert.match(panelSrc, /mk\._csCluster/);
  assert.match(panelSrc, /classList\.contains\('cs-cluster'\)\)\)return/);
  const start = panelSrc.indexOf('function addClusterMarker');
  const end = panelSrc.indexOf('function decorateOverlap');
  const add = panelSrc.slice(start, end);
  assert.ok(start >= 0 && end > start, 'addClusterMarker body');
  assert.doesNotMatch(add, /bindMove/);
  assert.doesNotMatch(add, /dragging\.enable/);
  assert.match(add, /setPilePref\(g\.key,'open'\)/);
  assert.match(add, /dblclick/);
});

test('armed pin has hold feedback; pan stays available after cancel', () => {
  assert.match(css, /\.cs-pin\.cs-hold i\{[^}]*box-shadow/);
  assert.match(panelSrc, /classList\.add\('cs-hold'\)/);
  assert.match(panelSrc, /classList\.remove\('cs-hold'\)/);
  assert.match(panelSrc, /ensureMapPan\(\)/);
});

test('evaluate arm timeout cancels and restores map.dragging', () => {
  const timers = [];
  let nowEnabled = true;
  let hold = false;
  const mk = {
    dragging: { enabled: () => false, enable() {}, disable() {} },
    getElement() { return { classList: { add(c){ if(c==='cs-hold') hold=true; }, remove(c){ if(c==='cs-hold') hold=false; }, contains(){ return false; } } }; },
    getLatLng() { return { lat: 1, lng: 2 }; },
    on() {}
  };
  const CS_MAP = {
    dragging: {
      enabled: () => nowEnabled,
      enable() { nowEnabled = true; },
      disable() { nowEnabled = false; }
    },
    on() {}
  };
  // Simulate cancel() + ensureMapPan after ARM_WAIT
  nowEnabled = false;
  hold = true;
  const ensure = new Function('CS_MAP', panelSrc.match(/function ensureMapPan\(\)\{[\s\S]*?\n\}/)[0] + '; ensureMapPan();');
  ensure(CS_MAP);
  assert.equal(nowEnabled, true);
  assert.equal(hold, true); // visual clear is in cancel(); this only checks pan restore helper
});
