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
    'return {CSMAP_LAYERS:CSMAP_LAYERS,CSMAP_ERAS:CSMAP_ERAS,csmapKindOf:csmapKindOf,normCsmap:normCsmap,csmapDefLayers:csmapDefLayers};';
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

function el(id, extra) {
  const o = {
    id,
    hidden: true,
    innerHTML: '',
    textContent: '',
    value: '',
    disabled: false,
    className: '',
    _hits: null,
    setAttribute(k) { if (k === 'hidden') this.hidden = true; },
    removeAttribute(k) { if (k === 'hidden') this.hidden = false; },
    addEventListener() {}
  };
  return Object.assign(o, extra || {});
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
    'function csmapInEra(){return true}' +
    'function csmapEraOf(y){return CSMAP_ERAS[0]}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){}function csmapEnter(){}' +
    'function csmapEnsureMap(){return Promise.resolve(CS_MAP)}' +
    'function csmapNow(){return "2026-12-04T00:00:00.000Z"}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_PICK=false,CS_FORM_LL=null,CS_MAP={flyTo:function(ll,z){hooks.flew={ll:ll,z:z}},setView:function(ll,z){hooks.view={ll:ll,z:z}},fitBounds:function(){},addLayer:function(){},removeLayer:function(){}},CS_TILES=[],csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panelSrc +
    ';return {boot:csmapPanelBoot,hooks:hooks,S:S};'
  )(pack, notes, hooks);
}

test('APP_VER 2026120413 under 1MB; changelog says 侧栏搜地点', () => {
  assert.equal(appVer.appVer, 2026120413);
  assert.match(html, /var APP_VER=2026120413;/);
  assert.match(html, /\{ver:2026120413,items:\['侧栏搜地点'\]/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('place search mounts in the 条目 sidebar, not as a map overlay', () => {
  assert.match(panelSrc, /function ensureGeoSearch/);
  assert.match(panelSrc, /var side=\$\('cs_list'\)/);
  assert.match(panelSrc, /side\.insertBefore\(box,q\)/);
  assert.match(panelSrc, /查找地点（只移动地图）/);
  assert.match(panelSrc, /id="cs_listQ"/);
  assert.match(panelSrc, /id="cs_geoQ"/);
  // must not append the search box to the map stage
  assert.doesNotMatch(panelSrc, /box\.id='cs_geoSearch'[\s\S]{0,400}stage\.appendChild\(box\)/);
  assert.match(css, /#cs_list \.cs-geo-search/);
  assert.doesNotMatch(css, /\.cs-geo-search\{[^}]*position:absolute/);
  // add-flow preview cards stay on the map
  assert.match(panelSrc, /function ensureGeoCard/);
  assert.match(panelSrc, /id='cs_geoCard'/);
  assert.match(css, /\.cs-geo-card\{position:absolute/);
});

test('result list and status have close, Escape, click-outside, and input-clear dismiss', () => {
  assert.match(panelSrc, /function hideGeoResults/);
  assert.match(panelSrc, /id="cs_geoClose"/);
  assert.match(panelSrc, /关闭地点结果|>关闭</);
  assert.match(panelSrc, /e\.key==='Escape'/);
  assert.match(panelSrc, /addEventListener\('input',onClear\)/);
  assert.match(panelSrc, /addEventListener\('search',onClear\)/);
  assert.match(panelSrc, /addEventListener\('mousedown',onOut,true\)/);
  assert.match(panelSrc, /geoSearchContains\(t\)/);
  // picking a result updates the message and does not auto-hide the list
  const i = panelSrc.indexOf("closest('[data-cs-geofly]')");
  assert.ok(i > 0);
  const chunk = panelSrc.slice(i, i + 500);
  assert.match(chunk, /setGeoSearchMsg/);
  assert.doesNotMatch(chunk, /hideGeoResults/);
});

test('runGeoSearch shows alternate hits in the sidebar; hideGeoResults dismisses them', async () => {
  const A = make();
  const s = A.normCsmap({year: -700, points: [], layers: A.csmapDefLayers()});
  const dom = {
    cs_geoQ: el('cs_geoQ', {value: '北京', hidden: false}),
    cs_geoGo: el('cs_geoGo', {hidden: false}),
    cs_geoMsg: el('cs_geoMsg'),
    cs_geoHits: el('cs_geoHits'),
    cs_geoClose: el('cs_geoClose')
  };
  const {boot} = loadPanel(A, s, {dom});
  boot.setGeoFetch(function (url) {
    if (url.indexOf('wbsearchentities') >= 0) {
      return jsonResp({search: [{id: 'Q956'}, {id: 'Q148'}]});
    }
    if (url.indexOf('wbgetentities') >= 0) {
      return jsonResp({
        entities: {
          Q956: {labels: {zh: {value: '北京市'}}, claims: {P625: [{mainsnak: {datavalue: {value: {latitude: 39.9, longitude: 116.4}}}}]}},
          Q148: {labels: {zh: {value: '中华人民共和国'}}, claims: {P625: [{mainsnak: {datavalue: {value: {latitude: 35.86, longitude: 104.16}}}}]}}
        }
      });
    }
    return jsonResp([]);
  });
  boot.clearGeoCache();
  const hits = await boot.runGeoSearch();
  assert.ok(hits.length >= 2);
  assert.equal(dom.cs_geoHits.hidden, false);
  assert.match(dom.cs_geoHits.innerHTML, /data-cs-geofly/);
  assert.match(dom.cs_geoHits.innerHTML, /北京市|中华人民共和国/);
  assert.equal(dom.cs_geoMsg.hidden, false);
  assert.equal(dom.cs_geoClose.hidden, false);
  assert.equal(boot.geoResultsOpen(), true);
  boot.hideGeoResults();
  assert.equal(dom.cs_geoHits.hidden, true);
  assert.equal(dom.cs_geoHits.innerHTML, '');
  assert.equal(dom.cs_geoMsg.hidden, true);
  assert.equal(dom.cs_geoClose.hidden, true);
  assert.equal(boot.geoResultsOpen(), false);
  // search box itself stays
  assert.equal(dom.cs_geoQ.value, '北京');
});
