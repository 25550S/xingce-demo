const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const htmlFile = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const html = htmlFile;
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
    'function uid(){return "id_"+Math.random().toString(36).slice(2)}' +
    'function parseWhen(s){var n=Date.parse(s||"");return isNaN(n)?0:n}' +
    extractVar('CSMAP_LAYERS') + extractVar('CSMAP_ERAS') +
    extractVar('CSMAP_Y0') +
    ['csmapNow', 'csmapEraOf', 'csmapClampY', 'csmapLayerSet', 'csmapDefLayers', 'csmapNormLayers',
      'csmapNormPoint', 'csmapNormLink', 'csmapMergeById', 'csmapPresets', 'normCsmap', 'csmapBoot',
      'mergeCsmap', 'csmapLivePoints', 'csmapLiveLinks', 'csmapLiveCount', 'csmapHasExtra',
      'csmapVisible', 'csmapLinksOf', 'csmapOther', 'csmapPinColor'].map(extractFn).join('') +
    'return {CSMAP_LAYERS:CSMAP_LAYERS,CSMAP_ERAS:CSMAP_ERAS,CSMAP_DEF_Y:CSMAP_DEF_Y,csmapEraOf:csmapEraOf,csmapClampY:csmapClampY,csmapPresets:csmapPresets,normCsmap:normCsmap,csmapBoot:csmapBoot,mergeCsmap:mergeCsmap,csmapLivePoints:csmapLivePoints,csmapLiveLinks:csmapLiveLinks,csmapLiveCount:csmapLiveCount,csmapHasExtra:csmapHasExtra,csmapVisible:csmapVisible,csmapLinksOf:csmapLinksOf,csmapOther:csmapOther,csmapPinColor:csmapPinColor,csmapNormPoint:csmapNormPoint,csmapDefLayers:csmapDefLayers};';
  return new Function(src)();
}

test('APP_VER is 2026120310 and matches app-ver.json', () => {
  assert.equal(appVer.appVer, 2026120310);
  assert.match(html, /var APP_VER=2026120310;/);
  assert.match(html, /\{ver:2026120310,items:\[/);
});

test('nav includes 常识 as csmap, between 申论素材 and 设置', () => {
  assert.match(html, /\{k:'csmap',n:'常识'\}/);
  const bar = [...html.match(/<nav id="nav">[\s\S]*?<\/nav>/)[0].matchAll(/data-t="(\w+)"/g)].map((m) => m[1]);
  const i = bar.indexOf('csmap');
  assert.ok(i > 0);
  assert.equal(bar[i - 1], 'sucai');
  assert.equal(bar[i + 1], 'settings');
  assert.ok(html.includes('id="t-csmap"'));
  assert.ok(html.includes('<h3>37. 常识地图</h3>'));
});

test('header CSS keeps 夜间 from covering nav; mid-width wraps nav to its own row', () => {
  assert.match(html, /nav\{display:flex;gap:4px;height:100%;flex:1 1 auto;min-width:0;overflow-x:auto/);
  assert.match(html, /@media\(max-width:1100px\)\{[\s\S]*?nav\{order:3;width:100%;flex:1 0 100%/);
  assert.match(html, /@media\(max-width:1100px\)\{[\s\S]*?\.thm-btn\{margin-left:auto;order:2/);
});

test('map library is on-demand Leaflet; basemap is OSM with Chinese labels, not watermarked Carto', () => {
  assert.match(html, /cdn\.jsdelivr\.net\/npm\/leaflet@1\.9\.4\/dist\/leaflet\.js/);
  assert.match(html, /tile\.openstreetmap\.org/);
  assert.match(html, /tile\.openstreetmap\.de/);
  assert.match(html, /openstreetmap\.org\/copyright/);
  assert.doesNotMatch(html, /World_Light_Gray_Base|World_Dark_Gray_Base/);
  assert.doesNotMatch(html, /cartocdn|basemaps\.carto|API KEY REQUIRED/i);
  assert.doesNotMatch(html, /leaflet-src\.js|L\.noConflict=|leaflet-src\.map/);
  assert.ok(!html.includes('DeanChensj') && !html.includes('jiangshan-map') && !html.includes('CHGIS'));
  assert.match(html, /leaflet-tile-pane\{filter:invert/);
});

test('preset Tang points are accurate, 碎叶 marks 李白 as 一说, and are editable user data', () => {
  const A = make();
  const p = A.csmapPresets();
  const by = {};
  p.points.forEach((x) => { by[x.id] = x; });
  assert.equal(p.points.length, 7);
  assert.ok(by.p_changan && by.p_changan.layers.includes('capital'));
  assert.ok(Math.abs(by.p_changan.lat - 34.266) < 0.05);
  assert.ok(Math.abs(by.p_changan.lng - 108.954) < 0.05);
  assert.match(by.p_suye.people, /一说/);
  assert.match(by.p_suye.intro, /不是定论|不要当成定论|一说/);
  assert.ok(by.p_suye.lat > 42 && by.p_suye.lng > 74);
  assert.equal(by.p_talas.y, 751);
  assert.ok(by.p_talas.layers.includes('battle'));
  assert.equal(p.links.length, 4);
  const boot = A.csmapBoot(null);
  assert.equal(boot.seeded, true);
  assert.equal(boot.year, 750);
  assert.equal(A.csmapLivePoints(boot).length, 7);
  // deleting a preset is sticky: merge keeps the tombstone, boot is not re-run
  const cleared = A.normCsmap({
    seeded: true,
    at: '2026-12-04T00:00:00.000Z',
    points: boot.points.map((x) => Object.assign({}, x, {del: true, upd: '2026-12-04T00:00:00.000Z'})),
    links: boot.links
  });
  const again = A.csmapBoot(cleared);
  assert.equal(A.csmapLivePoints(again).length, 0);
});

test('era filter, layers, and link lookup', () => {
  const A = make();
  assert.equal(A.csmapEraOf(750).n, '隋唐');
  assert.equal(A.csmapEraOf(751).k, 'suitang');
  assert.equal(A.csmapEraOf(2020).n, '当代');
  const s = A.csmapBoot(null);
  s.year = 750;
  s.eraOnly = true;
  s.layers = {capital: true, battle: true, river: false, silk: false};
  const vis = A.csmapVisible(s);
  const names = vis.map((x) => x.id).sort();
  // 扬州 has no layer so always visible; silk points hidden; 怛罗斯 battle visible
  assert.deepEqual(names, ['p_changan', 'p_luoyang', 'p_talas', 'p_yangzhou']);
  s.layers.silk = true;
  assert.ok(A.csmapVisible(s).some((x) => x.id === 'p_suye'));
  s.year = 100;
  s.layers = A.csmapDefLayers();
  assert.equal(A.csmapVisible(s).length, 0, 'Han window hides Tang presets');
  s.eraOnly = false;
  assert.ok(A.csmapVisible(s).length >= 7);
  const rel = A.csmapLinksOf('p_changan', s);
  assert.equal(rel.length, 2);
  assert.equal(A.csmapOther(rel[0], 'p_changan').length > 0, true);
});

test('merge by id keeps newer edits and extra local points for sync', () => {
  const A = make();
  const a = A.csmapBoot(null);
  const b = A.normCsmap(JSON.parse(JSON.stringify(a)));
  a.at = '2026-12-04T01:00:00.000Z';
  b.at = '2026-12-04T00:00:00.000Z';
  a.points = a.points.map((x) => x.id === 'p_changan' ? Object.assign({}, x, {intro: '本地改过', upd: '2026-12-04T01:00:00.000Z'}) : x);
  b.points = b.points.concat([A.csmapNormPoint({id: 'p_user', place: '用户点', y: 650, lat: 30, lng: 120, at: '2026-12-04T00:30:00.000Z', upd: '2026-12-04T00:30:00.000Z'})]);
  const m = A.mergeCsmap(a, b);
  const ch = m.points.filter((x) => x.id === 'p_changan')[0];
  const user = m.points.filter((x) => x.id === 'p_user')[0];
  assert.equal(ch.intro, '本地改过');
  assert.equal(user.place, '用户点');
  assert.equal(m.year, 750);
  assert.equal(A.csmapHasExtra({csmap: a}, {csmap: b}), true);
  assert.equal(A.csmapHasExtra({csmap: b}, {csmap: a}), true, 'cloud-only user point also counts as extra on the other side via localHasExtra of b vs a');
  assert.equal(A.csmapHasExtra({csmap: a}, {csmap: a}), false);
});

test('csmap rides backup, gist pack, saveAll, merge and Supabase section list', () => {
  assert.match(html, /csmap:S\.csmap,meta:\{lastBackup:/);
  assert.match(html, /csmap:S\.csmap\}/);
  assert.match(html, /csmap:rd\('csmap',\{\}\)/);
  assert.match(html, /csmap:mergeCsmap\(localPack&&localPack\.csmap,cloudPack&&cloudPack\.csmap\)/);
  assert.match(html, /S\.csmap=typeof csmapBoot==='function'\?csmapBoot\(load\('csmap',null\)\)/);
  assert.match(html, /\['settings','papers','errbooks','meta','ans','redo','marks','mast','qedit','day','ui','pet','mood','sucai','vocab','cards','zzrecite','csmap'\]/);
  assert.match(html, /var SB_SECS=\[[^\]]*'csmap'[^\]]*\]/);
  assert.match(html, /csmap:'常识地图'/);
  assert.match(html, /if\(typeof csmapHasExtra==='function'&&csmapHasExtra\(local,cloud\)\)return true/);
});

test('UI has add / era slider below the map / layer toggles, and form does not ask for lon/lat', () => {
  const tab = html.slice(html.indexOf('id="t-csmap"'), html.indexOf('id="t-settings"'));
  assert.ok(tab.includes('id="cs_add"') && tab.includes('添加'));
  assert.ok(tab.indexOf('id="cs_stage"') < tab.indexOf('id="cs_year"'), 'slider is below the map stage');
  assert.ok(tab.includes('id="cs_layers"') && tab.includes('都城') === false, 'layer labels are drawn in JS');
  assert.match(html, /都城/);
  assert.match(html, /丝绸之路/);
  assert.match(extractFn('csmapFormHtml'), /已在地图上选定位置/);
  assert.doesNotMatch(extractFn('csmapFormHtml'), /经度|纬度|longitude|latitude|lng" placeholder/i);
  assert.match(extractFn('csmapDel'), /confirm\(/);
  assert.match(html, /相关真题（选填）/);
});

test('add flow is self-contained in the single file and stays under OneDrive 1MB', () => {
  const bytes = fs.statSync(path.join(root, 'index.html')).size;
  assert.ok(bytes <= 1048576, 'index.html is ' + bytes + ' bytes, over the 1MB OneDrive cap');
  assert.match(html, /function csmapFormHtml/);
  assert.match(html, /function csmapCardHtml/);
  assert.match(html, /function csmapOpenForm/);
  assert.match(html, /csmapOpenForm\(CS_EDIT/);
  assert.match(html, /if\(CS_PICK\)\{var ll=/);
  assert.doesNotMatch(html, /csmapUiUrls|csmap-ui\.js/);
});
