const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));
const presetPack = JSON.parse(fs.readFileSync(path.join(root, 'csmap-presets.json'), 'utf8'));
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');

function extractFn(name, src) {
  src = src || html;
  const key = 'function ' + name + '(';
  const i = src.indexOf(key);
  if (i < 0) throw new Error('missing ' + name);
  let depth = 0, started = false;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') { depth++; started = true; }
    else if (src[j] === '}') { depth--; if (started && depth === 0) return src.slice(i, j + 1); }
  }
  throw new Error('unterminated ' + name);
}
function extractVar(name) {
  const m = html.match(new RegExp('var ' + name + '=[^;]*;'));
  if (!m) throw new Error('missing var ' + name);
  return m[0];
}

function make(pack) {
  const src =
    'function uid(){return "id_"+Math.random().toString(36).slice(2)}' +
    'function parseWhen(s){var n=Date.parse(s||"");return isNaN(n)?0:n}' +
    'function esc(s){return String(s==null?"":s)}' +
    extractVar('CSMAP_LAYERS') + extractVar('CSMAP_ERAS') +
    extractVar('CSMAP_Y0') +
    'var CS_PRESET_PACK=' + JSON.stringify(pack || presetPack) + ';' +
    'var CS_ADD_KIND="capital";' +
    ['csmapNow', 'csmapEraOf', 'csmapClampY', 'csmapLayerSet', 'csmapKindOf', 'csmapDefLayers', 'csmapNormLayers',
      'csmapNormPoint', 'csmapNormLink', 'csmapMergeById', 'csmapUnpack', 'csmapPresets', 'csmapSeedMerge',
      'csmapUpgradePoint', 'csmapApplySeed', 'normCsmap', 'csmapBoot',
      'mergeCsmap', 'csmapLivePoints', 'csmapLiveLinks', 'csmapLiveCount', 'csmapHasExtra',
      'csmapVisible', 'csmapLinksOf', 'csmapOther', 'csmapPinColor',
      'csmapKindFields', 'csmapFieldHtml', 'csmapCardFields', 'csmapFormHtml', 'csmapCardHtml',
      'csmapPeriodEra', 'csmapInEra', 'csmapTickHtml', 'csmapClose', 'csmapOnMarkerClick'].map((n) => extractFn(n)).join('') +
    'return {CSMAP_LAYERS:CSMAP_LAYERS,CSMAP_ERAS:CSMAP_ERAS,CSMAP_Y0:CSMAP_Y0,CSMAP_Y1:CSMAP_Y1,CSMAP_DEF_Y:CSMAP_DEF_Y,CSMAP_SEED:CSMAP_SEED,csmapEraOf:csmapEraOf,csmapClampY:csmapClampY,csmapKindOf:csmapKindOf,csmapPresets:csmapPresets,normCsmap:normCsmap,csmapBoot:csmapBoot,csmapApplySeed:csmapApplySeed,mergeCsmap:mergeCsmap,csmapLivePoints:csmapLivePoints,csmapLiveLinks:csmapLiveLinks,csmapLiveCount:csmapLiveCount,csmapHasExtra:csmapHasExtra,csmapVisible:csmapVisible,csmapPeriodEra:csmapPeriodEra,csmapInEra:csmapInEra,csmapTickHtml:csmapTickHtml,csmapOnMarkerClick:csmapOnMarkerClick,csmapLinksOf:csmapLinksOf,csmapOther:csmapOther,csmapPinColor:csmapPinColor,csmapNormPoint:csmapNormPoint,csmapUpgradePoint:csmapUpgradePoint,csmapDefLayers:csmapDefLayers,csmapKindFields:csmapKindFields,csmapFormHtml:csmapFormHtml,csmapCardHtml:csmapCardHtml,csmapLayerSet:csmapLayerSet};';
  return new Function(src)();
}

function jsonResp(obj, status) {
  status = status || 200;
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(obj)
  });
}

function wdEntity(id, label, lat, lng) {
  const ent = {labels: {zh: {value: label}}, claims: {}};
  if (lat != null) {
    ent.claims.P625 = [{mainsnak: {datavalue: {value: {latitude: lat, longitude: lng}}}}];
  }
  return {id, ...ent};
}

function loadPanel(A, pack, hooks) {
  hooks = hooks || {};
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'csmap-era-notes.json'), 'utf8'));
  return new Function('pack', 'notes', 'hooks',
    'function $(id){return hooks.dom&&hooks.dom[id]||null}' +
    'function esc(s){return String(s==null?"":s)}' +
    'function toast(m){hooks.toast=m}' +
    'function uid(){return "id_"+Math.random().toString(36).slice(2)}' +
    'function csmapGet(){return S.csmap}' +
    'function csmapSave(){hooks.saved=(hooks.saved||0)+1}' +
    'function csmapBlank(){return {id:"new1",place:"",kind:"capital",layers:["capital"],y:-770,lat:null,lng:null}}' +
    'function csmapBeginPick(it){hooks.picked=it||1}' +
    'function csmapOpenForm(it,ll){hooks.opened={it:it,ll:ll}}' +
    'function csmapClampY(y){y=+y;if(!isFinite(y))return -221;return Math.max(-3000,Math.min(2026,Math.round(y)))}' +
    'function csmapLivePoints(o){return ((o||S.csmap).points||[]).filter(function(p){return p&&!p.del})}' +
    'function csmapLiveLinks(o){return ((o||S.csmap).links||[]).filter(function(l){return l&&!l.del})}' +
    'function csmapKindOf(p){return (p&&p.kind)||((p&&p.layers&&p.layers[0])||"")}' +
    'function csmapDefLayers(){return{person:true,event:true,landmark:true,battle:true,capital:true}}' +
    'function csmapInEra(p,era){return true}' +
    'function csmapEraOf(y){y=+y;var i,e,best=CSMAP_ERAS[0];for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)return e;if(Math.abs((e.y0+e.y1)/2-y)<Math.abs((best.y0+best.y1)/2-y))best=e}return best}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){}function csmapEnter(){}' +
    'function csmapEnsureMap(){return Promise.resolve(CS_MAP)}' +
    'function csmapNow(){return "2026-12-04T00:00:00.000Z"}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_PICK=false,CS_FORM_LL=null,CS_MAP={flyTo:function(ll,z){hooks.flew={ll:ll,z:z}},setView:function(ll,z){hooks.view={ll:ll,z:z}},fitBounds:function(b){hooks.bounds=b},addLayer:function(){},removeLayer:function(){}},CS_TILES=[],csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panelSrc +
    ';return {boot:csmapPanelBoot,hooks:hooks,S:S};'
  )(pack, notes, hooks);
}

test('APP_VER is 2026120701 under 1MB; changelog mentions place search, empty 联系, and 相关可编辑', () => {
  assert.equal(appVer.appVer, 2026120701);
  assert.match(html, /var APP_VER=2026120701;/);
  assert.match(html, /\{ver:2026120412,items:\[/);
  assert.match(html, /可搜地点/);
  assert.match(html, /联系可清空|联系可全部清空/);
  assert.match(html, /相关可编辑/);
  const bytes = fs.statSync(path.join(root, 'index.html')).size;
  assert.ok(bytes <= 1048576, 'index.html is ' + bytes + ' bytes');
});

test('geocoder uses Wikidata and Nominatim only, never 高德 or 百度 maps', () => {
  assert.match(panelSrc, /nominatim\.openstreetmap\.org/);
  assert.match(panelSrc, /www\.wikidata\.org\/w\/api\.php/);
  assert.match(panelSrc, /claimCoord|P625/);
  assert.doesNotMatch(panelSrc, /高德|amap\.com|restapi\.amap/);
  assert.doesNotMatch(panelSrc, /百度地图|api\.map\.baidu|baidu\.com\/map/);
  assert.match(css, /cs-geo-search/);
  assert.match(panelSrc, /查找地点（只移动地图）/);
  assert.match(panelSrc, /beginGeoAdd\(it\)/);
  assert.match(panelSrc, /csmapBeginPick/);
  assert.match(panelSrc, /在地图上点选/);
});

test('geocodePlace prefers Wikidata coordinates and skips Nominatim when found', async () => {
  const A = make();
  const s = A.normCsmap({year: -700, points: [], layers: A.csmapDefLayers()});
  const {boot, hooks} = loadPanel(A, s, {});
  const urls = [];
  boot.setGeoFetch(function (url) {
    urls.push(url);
    if (url.indexOf('wbsearchentities') >= 0) return jsonResp({search: [{id: 'Q1206877'}]});
    if (url.indexOf('wbgetentities') >= 0) {
      return jsonResp({entities: {Q1206877: wdEntity('Q1206877', '临淄', 36.825, 118.315)}});
    }
    return jsonResp([]);
  });
  boot.clearGeoCache();
  const hits = await boot.geocodePlace('临淄');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].source, 'wikidata');
  assert.equal(hits[0].label, '临淄');
  assert.ok(Math.abs(hits[0].lat - 36.825) < 0.01);
  assert.ok(urls.some((u) => u.indexOf('wbsearchentities') >= 0));
  assert.ok(!urls.some((u) => u.indexOf('nominatim') >= 0), 'no Nominatim when Wikidata has coords');
  assert.equal(hooks.saved || 0, 0);
});

test('geocodePlace falls back to Nominatim when Wikidata has no coordinates', async () => {
  const A = make();
  const s = A.normCsmap({year: -700, points: [], layers: A.csmapDefLayers()});
  const {boot} = loadPanel(A, s, {});
  const urls = [];
  boot.setGeoFetch(function (url) {
    urls.push(url);
    if (url.indexOf('wbsearchentities') >= 0) return jsonResp({search: [{id: 'Q1'}]});
    if (url.indexOf('wbgetentities') >= 0) return jsonResp({entities: {Q1: wdEntity('Q1', '无坐标', null, null)}});
    if (url.indexOf('nominatim') >= 0) {
      return jsonResp([{lat: '36.25', lon: '117.1', name: '泰山', display_name: '泰山, 泰安市', boundingbox: ['36.1', '36.4', '116.9', '117.3']}]);
    }
    return jsonResp([]);
  });
  boot.clearGeoCache();
  const hits = await boot.geocodePlace('泰山');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].source, 'nominatim');
  assert.equal(hits[0].label, '泰山');
  assert.ok(urls.some((u) => u.indexOf('nominatim.openstreetmap.org') >= 0));
  assert.ok(hits[0].bbox && hits[0].bbox.length === 4);
});

test('Nominatim requests are spaced at least 1 second apart', async () => {
  const A = make();
  const s = A.normCsmap({year: -700, points: [], layers: A.csmapDefLayers()});
  const {boot} = loadPanel(A, s, {});
  let now = 50_000;
  boot.setGeoNow(() => now);
  let nom = 0;
  boot.setGeoFetch(function (url) {
    if (url.indexOf('wbsearchentities') >= 0) return jsonResp({search: []});
    if (url.indexOf('nominatim') >= 0) {
      nom += 1;
      return jsonResp([{lat: '0', lon: '0', name: 'x' + nom, display_name: 'x'}]);
    }
    return jsonResp([]);
  });
  boot.clearGeoCache();
  const t0 = Date.now();
  await boot.geocodePlace('甲地');
  const mid = Date.now();
  await boot.geocodePlace('乙地');
  const elapsed = Date.now() - mid;
  assert.equal(nom, 2);
  assert.ok(elapsed >= 1000, 'second Nominatim waited ' + elapsed + 'ms');
  assert.ok(Date.now() - t0 >= 1000);
});

test('beginGeoAdd geocodes a known name, flies, and does not auto-save a point', async () => {
  const A = make();
  const s = A.normCsmap({year: -700, points: [], layers: A.csmapDefLayers()});
  const {boot, hooks, S} = loadPanel(A, s, {});
  boot.setGeoFetch(function (url) {
    if (url.indexOf('wbsearchentities') >= 0) return jsonResp({search: [{id: 'Q1206877'}]});
    if (url.indexOf('wbgetentities') >= 0) {
      return jsonResp({entities: {Q1206877: wdEntity('Q1206877', '临淄', 36.825, 118.315)}});
    }
    return jsonResp([]);
  });
  boot.clearGeoCache();
  const it = {id: 'new1', place: '临淄', kind: 'capital', layers: ['capital'], y: -700, lat: null, lng: null};
  const hits = await boot.beginGeoAdd(it);
  assert.equal(hits.length, 1);
  assert.ok(hooks.flew || hooks.view || hooks.bounds, 'map moved');
  assert.equal(hooks.saved || 0, 0);
  assert.equal(S.csmap.points.length, 0);
  boot.acceptHit(it, hits[0]);
  assert.ok(hooks.opened && hooks.opened.ll);
  assert.equal(hooks.opened.ll.lat, hits[0].lat);
  assert.equal(hooks.saved || 0, 0, 'confirming location opens the form, does not save yet');
});

test('unknown or ancient-only name asks for 今地 or a map click; empty add also keeps click fallback', async () => {
  const A = make();
  const s = A.normCsmap({year: -700, points: [], layers: A.csmapDefLayers()});
  const {boot, hooks} = loadPanel(A, s, {});
  boot.setGeoFetch(function () { return jsonResp([]); });
  boot.clearGeoCache();
  const miss = boot.geoMissText('镐京');
  assert.match(miss, /今地/);
  assert.match(miss, /点选|地图/);
  const hits = await boot.beginGeoAdd({id: 'n', place: '镐京', kind: 'capital', layers: ['capital']});
  assert.equal(hits.length, 0);
  assert.match(String(hooks.toast || ''), /今地|点选/);
  hooks.toast = null;
  hooks.picked = null;
  await boot.beginGeoAdd({id: 'n2', place: '', kind: 'event', layers: ['event']});
  assert.ok(hooks.picked, 'no name → still offer click-on-map fallback when card cannot mount');
});
