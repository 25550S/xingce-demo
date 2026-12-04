const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));

test('APP_VER 2026120412 under 1MB', () => {
  assert.equal(appVer.appVer, 2026120412);
  assert.match(html, /var APP_VER=2026120412;/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('markers are created draggable so pin-move handler exists', () => {
  assert.match(html, /L\.marker\(\[p\.lat,p\.lng\],\{[^}]*draggable:true/);
});

test('ensureMapPan re-enables Leaflet map dragging when disabled', () => {
  let enabled = false;
  const CS_MAP = {dragging: {enabled: () => enabled, enable: () => { enabled = true; }, disable: () => { enabled = false; }}};
  const fn = new Function('CS_MAP', panelSrc.match(/function ensureMapPan\(\)\{[\s\S]*?\n\}/)[0] + '; ensureMapPan(); return CS_MAP.dragging.enabled();');
  CS_MAP.dragging.disable();
  assert.equal(fn(CS_MAP), true);
});

test('map action overlays do not block pan through empty areas', () => {
  assert.match(css, /\.cs-map-actions\{[^}]*pointer-events:\s*none/);
  assert.match(css, /\.cs-map-actions \.btn\{[^}]*pointer-events:\s*auto/);
});

test('point and cluster markers bubble mouse events so piles do not block pan', () => {
  assert.match(html, /L\.marker\(\[p\.lat,p\.lng\],\{[^}]*bubblingMouseEvents:true/);
  assert.match(panelSrc, /L\.marker\(L\.latLng\(cx,cy\),\{[^}]*bubblingMouseEvents:true/);
});

test('cluster markers skip bindMove; click / dblclick do not move a member', () => {
  assert.match(panelSrc, /mk\._csCluster\|\|\(mk\.getElement&&mk\.getElement\(\)&&mk\.getElement\(\)\.classList\.contains\('cs-cluster'\)\)\)return/);
  assert.match(panelSrc, /function addClusterMarker\(/);
  assert.match(panelSrc, /mk\.on\('dblclick',function\(e\)\{L\.DomEvent\.stop\(e\)\}\)/);
  assert.doesNotMatch(panelSrc, /addClusterMarker[\s\S]{0,900}mk\.dragging\.enable/);
});

test('pin labels do not capture pointer events', () => {
  assert.match(css, /\.cs-lab\{[^}]*pointer-events:\s*none/);
});

test('single drag is not armed by long-press (0404 pan must not regress)', () => {
  assert.doesNotMatch(panelSrc, /,480\)/);
  assert.doesNotMatch(panelSrc, /setTimeout\(function\(\)\{[\s\S]{0,200}dragging\.disable[\s\S]{0,200}\},480\)/);
  assert.match(panelSrc, /if\(!armed\)\{[\s\S]{0,80}mk\.dragging\.disable[\s\S]{0,80}ensureMapPan/);
});
