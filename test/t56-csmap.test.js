const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
const notes = JSON.parse(fs.readFileSync(path.join(root, 'csmap-era-notes.json'), 'utf8'));
const presetPack = JSON.parse(fs.readFileSync(path.join(root, 'csmap-presets.json'), 'utf8'));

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
    'return {CSMAP_LAYERS:CSMAP_LAYERS,CSMAP_ERAS:CSMAP_ERAS,csmapPinColor:csmapPinColor,csmapNormLink:csmapNormLink,csmapBoot:csmapBoot,csmapLivePoints:csmapLivePoints,csmapLiveLinks:csmapLiveLinks,csmapKindOf:csmapKindOf};';
  return new Function(src)();
}
function loadPanel(A, pack) {
  return new Function('pack', 'notes',
    'function $(id){return null}' +
    'function esc(s){return String(s==null?"":s)}' +
    'function toast(m){}' +
    'function uid(){return "id_"+Math.random().toString(36).slice(2)}' +
    'function csmapNow(){return "2026-12-04T00:00:00.000Z"}' +
    'function csmapGet(){return S.csmap}' +
    'function csmapSave(){}' +
    'function csmapPoint(id){return (S.csmap.points||[]).filter(function(p){return p&&p.id===id&&!p.del})[0]}' +
    'function csmapLivePoints(s){s=s||S.csmap;return (s.points||[]).filter(function(p){return p&&!p.del})}' +
    'function csmapLiveLinks(s){s=s||S.csmap;return (s.links||[]).filter(function(l){return l&&!l.del})}' +
    'function csmapLinksOf(id,s){return csmapLiveLinks(s).filter(function(l){return l.a===id||l.b===id})}' +
    'function csmapOther(l,id){return l.a===id?l.b:l.a}' +
    'function csmapKindOf(p){return p&&p.kind||""}' +
    'function csmapNormLink(x){if(!x||!x.a||!x.b||x.a===x.b)return null;var k=x.kind==="seq"||x.kind==="war"||x.kind==="rel"?x.kind:"rel";var d=x.dir==="ab"||x.dir==="ba"||x.dir==="both"?x.dir:(k==="seq"||k==="war"?"ab":"both");var it={id:String(x.id||uid()),a:String(x.a),b:String(x.b),note:String(x.note||"").trim(),kind:k,dir:d,at:x.at||"",upd:x.upd||x.at||""};if(x.del)it.del=true;return it}' +
    'function csmapEraOf(y){y=+y;for(var i=0;i<CSMAP_ERAS.length;i++){var e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)return e}return CSMAP_ERAS[0]}' +
    'function csmapInEra(p,era){if(!p||!era)return true;var y=+p.y;return y>=era.y0&&y<=era.y1}' +
    'function csmapClampY(y){return Math.max(-3000,Math.min(2026,Math.round(+y||0)))}' +
    'function csmapDrawChrome(){} function csmapRefreshMap(){} function csmapDrawCard(){} function csmapSelect(){} function csmapArrowDeg(){return 0}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_MAP=null,CS_TILES=[],CS_LINES=null,CS_FOCUS_LINK=null,CS_FOCUS_CHAIN=null,csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS||[]) + ';' +
    'var L={latLng:function(a,b){return{lat:a,lng:b}},polyline:function(){return{}},marker:function(){return{on:function(){}}},divIcon:function(o){return o},point:function(x,y){return{x:x,y:y}},layerGroup:function(){return{addLayer:function(){},clearLayers:function(){},addTo:function(){return this}}},geoJSON:function(){return{addTo:function(){return this}}},map:function(){return{fitBounds:function(){},setView:function(){},getZoom:function(){return 4},getContainer:function(){return{querySelector:function(){return null},classList:{add:function(){},remove:function(){}}},appendChild:function(){}},on:function(){},remove:function(){}}};' +
    panelSrc +
    ';return typeof csmapPanelBoot==="function"?csmapPanelBoot:window.csmapPanelBoot;'
  )(pack || A.csmapBoot(null), notes);
}

test('APP_VER 2026120409 under OneDrive 1MB cap; map chrome relocated', () => {
  assert.equal(appVer.appVer, 2026120409);
  assert.match(html, /var APP_VER=2026120409/);
  assert.ok(Buffer.byteLength(html, 'utf8') <= 1048576);
  assert.match(html, /回到中国/);
  assert.doesNotMatch(html, /按年代看知识点。预置可改可删/);
  assert.match(html, /cs_mapActions|cs-map-actions/);
  assert.match(html, /id="cs_add"/);
  assert.match(html, /id="cs_home"/);
  assert.match(panelSrc, /cs_count/);
  assert.match(panelSrc, /本期 .*个点|cs_count/);
  assert.match(css, /cs-map-actions/);
  assert.match(html, /cs-map-actions/);
});

test('type colors: 人物蓝 事件绿 标志建筑橙 战役红 都城紫', () => {
  const A = make();
  const by = Object.fromEntries(A.CSMAP_LAYERS.map((x) => [x.k, x.c]));
  assert.equal(by.person, '#2f6fed');
  assert.equal(by.event, '#2f9e5f');
  assert.equal(by.landmark, '#d97706');
  assert.equal(by.battle, '#b4433b');
  assert.equal(by.capital, '#7c3aed');
  assert.match(css, /#2f6fed|#2f9e5f|#d97706|#7c3aed/);
});

test('timeline strip: single year has no +1; multi expands; jump uses evid', () => {
  assert.match(panelSrc, /STRIP_OPEN/);
  assert.match(panelSrc, /data-cs-evid/);
  assert.match(panelSrc, /data-cs-evexp/);
  assert.match(panelSrc, /g\.pts\.length===1/);
  assert.match(panelSrc, /\+'\+g\.pts\.length/);
  assert.doesNotMatch(panelSrc, /title=title\+' \+1'/);
  assert.match(panelSrc, /goToPoint\(id\)/);
});

test('directed contacts parse a->d->c, <->, and war-ish battle ends', () => {
  const start = panelSrc.indexOf('function parseDirectedLines');
  const end = panelSrc.indexOf('function upsertDirectedLink');
  assert.ok(start > 0 && end > start);
  const parseChainSrc = panelSrc.slice(panelSrc.indexOf('function parseChain'), panelSrc.indexOf('function findByName'));
  const fn = new Function(parseChainSrc + panelSrc.slice(start, end) + '; return parseDirectedLines;')();
  const segs = fn('秦->长平\n赵→长平\n齐桓公↔管仲\na->d->c');
  assert.deepEqual(segs.map((s) => [s.a, s.b, s.dir]), [
    ['秦', '长平', 'ab'],
    ['赵', '长平', 'ab'],
    ['齐桓公', '管仲', 'both'],
    ['a', 'd', 'ab'],
    ['d', 'c', 'ab'],
  ]);
  assert.match(panelSrc, /mountContacts|cs_contactText|全部联系|focusLink/);
  assert.match(panelSrc, /csmapDrawLinkFancy/);
  const A = make();
  const link = A.csmapNormLink({a: '1', b: '2', kind: 'war', dir: 'ab'});
  assert.equal(link.kind, 'war');
  assert.equal(link.dir, 'ab');
});

test('事件记 titles carry time ranges; note jump helper present', () => {
  const z = (notes.zhanguo.ev || []).map((x) => x.h).join('|');
  assert.match(z, /商鞅变法（前356–前350年）/);
  assert.match(z, /长平之战（前260年）/);
  const c = (notes.chunqiu.ev || []).map((x) => x.h).join('|');
  assert.match(c, /平王东迁（前770年）/);
  assert.match(panelSrc, /cs-note-jump/);
  assert.match(css, /cs-note-jump/);
});

test('map framing is tightened; larger viewport; controls relocated', () => {
  assert.match(panelSrc, /fitBounds\(L\.latLngBounds\(\[\[17\.8,73\.2\],\[53\.7,135\.1\]\]\)/);
  assert.match(panelSrc, /padding:\[6,6\]/);
  assert.match(panelSrc, /padding:\[16,16\]|padding:\[18,18\]/);
  assert.match(css, /#cfe6f4|cs-simple-note|cs-scs-inset/);
  // keep header landmarks
  assert.match(html, /data-t="csmap">常识|常识地图/);
  assert.match(html, /回到中国/);
  assert.match(html, />添加</);
});

test('sidebar and 事件记 are collapsible to enlarge the map', () => {
  assert.match(panelSrc, /setListCollapsed|LIST_COLLAPSED/);
  assert.match(panelSrc, /setNoteCollapsed|NOTE_COLLAPSED/);
  assert.match(panelSrc, /cs_listCollapse|cs_noteCollapse/);
  assert.match(panelSrc, /cs_listExpand|cs_noteExpand/);
  assert.match(css, /cs-list-collapsed/);
  assert.match(css, /cs-note-collapsed/);
  assert.match(css, /78vh|70vh/);
});

test('T-56 yearMode all: 所有时期 pill and filter', () => {
  const panel = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(panel, /\['all','所有时期'\]/);
  assert.match(panel, /mode==='all'/);
  assert.ok(html.includes("m==='all'") || html.includes("yearMode==='all'"), 'normCsmap accepts all');
});
