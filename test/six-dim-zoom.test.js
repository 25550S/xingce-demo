const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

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

const api = new Function(
  extractVar('MODS') + extractVar('RADAR') + extractVar('ACC') + extractVar('PAL') +
  'function r1(x){return Math.round(x*10)/10}function esc(s){return String(s)}' +
  extractFn('th') +
  extractFn('modName') + extractFn('radarSVG') + extractFn('lineSVG') + extractFn('lineMulti') +
  extractFn('zClamp') + extractFn('zZoom') + extractFn('zPan') +
  'return {MODS:MODS,RADAR:RADAR,PAL:PAL,radarSVG:radarSVG,lineSVG:lineSVG,lineMulti:lineMulti,zClamp:zClamp,zZoom:zZoom,zPan:zPan};'
)();

test('政治理论 and 常识判断 have error books', function () {
  const eb = api.MODS.filter(function (m) { return m.eb; }).map(function (m) { return m.k; });
  assert.deepEqual(eb, ['zz', 'cs', 'yy', 'sl', 'lj', 'zl']);
});

test('radar has six dimensions including 常识判断, each with its own color', function () {
  assert.deepEqual(api.RADAR, ['zz', 'cs', 'sl', 'lj', 'zl', 'yy']);
  assert.ok(api.PAL.length >= api.RADAR.length);
  assert.equal(new Set(api.PAL.slice(0, 6)).size, 6);
  const svg = api.radarSVG(api.RADAR, [70, 60, null, 50, 80, 65]);
  const poly = svg.match(/id="radarPoly" points="([^"]+)"/)[1].trim().split(' ');
  assert.equal(poly.length, 6);
  assert.ok(svg.indexOf('常识判断') > 0);
  assert.equal((svg.match(/<circle/g) || []).length, 5);
  const h = +svg.match(/viewBox="0 0 \d+ (\d+)"/)[1];
  const ys = [...svg.matchAll(/<text x="[^"]+" y="([\d.]+)"/g)].map(function (m) { return +m[1]; });
  assert.ok(Math.max.apply(null, ys) <= h - 4, 'bottom label fits');
});

test('window clamp: full view is null, min span 3 papers, stays inside', function () {
  assert.equal(api.zClamp(10, 0, 9), null);
  assert.equal(api.zClamp(10, 0, 20), null);
  assert.equal(api.zClamp(3, 0, 1), null, 'nothing to zoom with 3 papers');
  assert.deepEqual(api.zClamp(10, -5, 4), {a: 0, b: 4});
  assert.deepEqual(api.zClamp(10, 8, 4), {a: 5, b: 9});
  assert.deepEqual(api.zClamp(10, 3, 0.5), {a: 3, b: 5});
});

test('zoom keeps the anchor, zoom out returns to full, pan clamps', function () {
  const w = api.zZoom(21, null, 0.5, 0.5);
  assert.deepEqual(w, {a: 5, b: 15});
  const left = api.zZoom(21, null, 0.5, 0);
  assert.equal(left.a, 0);
  assert.equal(api.zZoom(21, w, 4, 0.5), null);
  assert.deepEqual(api.zPan(21, w, 100), {a: 10, b: 20});
  assert.deepEqual(api.zPan(21, w, -100), {a: 0, b: 10});
  assert.equal(api.zPan(21, null, 3), null);
  let z = null;
  for (let i = 0; i < 20; i++) z = api.zZoom(21, z, 0.6, 0.5);
  assert.equal(z.b - z.a, 2);
});

test('zoomed chart shows every label in the window; full view keeps the old sparse labels', function () {
  const labels = Array.from({length: 30}, function (_, i) { return '套题' + (i + 1); });
  const vals = labels.map(function (_, i) { return 50 + (i % 7); });
  const count = function (svg) { return labels.filter(function (l) { return svg.indexOf('>' + l + '</text>') >= 0; }).length; };
  const full = api.lineSVG(vals, labels, {});
  assert.ok(count(full) < 30);
  assert.equal(full.indexOf('clipPath'), -1);
  const zoomed = api.lineSVG(vals, labels, {win: {a: 10, b: 17}, cid: 'trend'});
  assert.equal(count(zoomed), 8);
  assert.ok(zoomed.indexOf('>套题11</text>') > 0 && zoomed.indexOf('>套题18</text>') > 0);
  assert.ok(zoomed.indexOf('clip-path="url(#zctrend)"') > 0);
  const series = api.RADAR.map(function (k, i) { return {n: k, c: api.PAL[i], data: vals}; });
  const multi = api.lineMulti(series, labels, {min: 0, max: 100, win: {a: 0, b: 4}, cid: 'prog'});
  assert.equal(count(multi), 5);
  assert.equal((multi.match(/<path /g) || []).length, 6);
});
