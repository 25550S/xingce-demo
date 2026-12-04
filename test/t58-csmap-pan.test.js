const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));

test('APP_VER 2026120404 under 1MB', () => {
  assert.equal(appVer.appVer, 2026120404);
  assert.match(html, /var APP_VER=2026120404;/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('markers are created draggable so pin-move handler exists', () => {
  assert.match(html, /L\.marker\(\[p\.lat,p\.lng\],\{[^}]*draggable:true/);
});

test('bindMove restores map.dragging on release even without dragend', () => {
  // Regression: long-press disabled map pan; mouseup only cleared timer when !armed
  assert.match(panelSrc, /function ensureMapPan\(/);
  assert.match(panelSrc, /function onRelease\(/);
  assert.match(panelSrc, /if\(armed&&!moving\)cancel\(\)/);
  assert.match(panelSrc, /mk\.on\('mouseup',onRelease\)/);
  assert.match(panelSrc, /mk\.on\('touchend',onRelease\)/);
  assert.match(panelSrc, /CS_MAP\.on\('mouseup'/);
  // old broken pattern must be gone
  assert.doesNotMatch(panelSrc, /mk\.on\('mouseup',function\(\)\{if\(!armed\)clearT\(\)\}\)/);
});

test('ensureMapPan re-enables Leaflet map dragging when disabled', () => {
  let enabled = false;
  const CS_MAP = {dragging: {enabled: () => enabled, enable: () => { enabled = true; }, disable: () => { enabled = false; }}};
  // eval ensureMapPan body with local CS_MAP
  const fn = new Function('CS_MAP', panelSrc.match(/function ensureMapPan\(\)\{[\s\S]*?\n\}/)[0] + '; ensureMapPan(); return CS_MAP.dragging.enabled();');
  CS_MAP.dragging.disable();
  assert.equal(fn(CS_MAP), true);
});

test('map action overlays do not block pan through empty areas', () => {
  assert.match(css, /\.cs-map-actions\{[^}]*pointer-events:\s*none/);
  assert.match(css, /\.cs-map-actions \.btn\{[^}]*pointer-events:\s*auto/);
});

test('point and cluster markers bubble mouse events so piles do not block pan', () => {
  // Leaflet Marker defaults bubblingMouseEvents:false, which stops mousedown and blocks map drag
  assert.match(html, /L\.marker\(\[p\.lat,p\.lng\],\{[^}]*bubblingMouseEvents:true/);
  assert.match(panelSrc, /L\.marker\(L\.latLng\(cx,cy\),\{[^}]*bubblingMouseEvents:true/);
});

test('cluster markers skip bindMove long-press (click opens spider only)', () => {
  assert.match(panelSrc, /classList\.contains\('cs-cluster'\)\)return/);
  assert.match(panelSrc, /function addClusterMarker\(/);
});

test('pin labels do not capture pointer events', () => {
  assert.match(css, /\.cs-lab\{[^}]*pointer-events:\s*none/);
});
