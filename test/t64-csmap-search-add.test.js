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

function loadPanel(A, pack) {
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'csmap-era-notes.json'), 'utf8'));
  return new Function('pack', 'notes',
    'function $(id){return null}' +
    'function esc(s){return String(s==null?"":s)}' +
    'function toast(m){}' +
    'function uid(){return "id_"+Math.random().toString(36).slice(2)}' +
    'function csmapGet(){return S.csmap}' +
    'function csmapSave(){}' +
    'function csmapClampY(y){y=+y;if(!isFinite(y))return -221;return Math.max(-3000,Math.min(2026,Math.round(y)))}' +
    'function csmapLivePoints(o){return ((o||S.csmap).points||[]).filter(function(p){return p&&!p.del})}' +
    'function csmapLiveLinks(o){return ((o||S.csmap).links||[]).filter(function(l){return l&&!l.del})}' +
    'function csmapKindOf(p){return (p&&p.kind)||((p&&p.layers&&p.layers[0])||"")}' +
    'function csmapDefLayers(){return{person:true,event:true,landmark:true,battle:true,capital:true}}' +
    'function csmapInEra(p,era){if(!era)return true;var pe=null,i,e,period=String(p&&p.period||"").trim();if(period==="唐")period="隋唐";for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(e.n===period||e.short===period){pe=e;break}}if(pe)return pe.k===era.k;var y=+p.y;return y>=era.y0&&y<=era.y1}' +
    'function csmapEraOf(y){y=+y;var i,e,best=CSMAP_ERAS[0];for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)return e;if(Math.abs((e.y0+e.y1)/2-y)<Math.abs((best.y0+best.y1)/2-y))best=e}return best}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){}function csmapEnter(){}' +
    'function csmapEnsureMap(){return Promise.resolve()}' +
    'function csmapNow(){return "2026-12-04T00:00:00.000Z"}' +
    'function csmapBlank(){return {id:uid(),place:"",kind:"capital",layers:["capital"],y:-770}}' +
    'function csmapBeginPick(it){S.picked=it}' +
    'function csmapOpenForm(it){S.form=it}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_MAP=null,CS_TILES=[],csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panelSrc +
    ';return Object.assign(csmapPanelBoot,{_S:S});'
  )(pack, notes);
}

const personOnly = {person: true, event: false, landmark: false, battle: false, capital: false};
const allKinds = {person: true, event: true, landmark: true, battle: true, capital: true};

test('APP_VER 2026120412 under 1MB and changelog mentions search add', () => {
  assert.equal(appVer.appVer, 2026120412);
  assert.match(html, /var APP_VER=2026120412;/);
  assert.match(html, /\{ver:2026120410,items:\['无同名仍可添加'\]/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('searching a 都城 name with only related 人物 still allows add; exact name is separate', () => {
  const A = make();
  const pack = A.csmapBoot(null);
  const boot = loadPanel(A, pack);
  const st = boot.searchAddState(pack, personOnly, '临淄');
  assert.ok(st.exact.some((p) => p.place === '临淄' && A.csmapKindOf(p) === 'capital'), 'exact name finds the capital even when 都城 is not selected');
  assert.ok(st.related.some((p) => p.place === '齐桓公' || p.place === '管仲'), 'related figures that mention 临淄 are listed as references');
  assert.equal(st.canAdd, true, 'related hits must not remove 添加');
  assert.equal(st.warn, true, 'existing exact name still warns');
  const box = boot.lookupBoxHtml('临淄', st.exact);
  assert.match(box, /仍要添加「临淄」/);
  assert.match(box, /id="cs_lookup"/);
  assert.match(box, /id="cs_lookupDirect"/);
  assert.match(box, /已有/);
  assert.match(boot.nameDupConfirm('临淄', st.exact), /仍要再添加一个/);
});

test('no exact-name point: related mentions (今地 / 联系 / 人物字段) do not block add, and do not warn', () => {
  const A = make();
  const pack = A.csmapBoot(null);
  const boot = loadPanel(A, pack);
  const zibo = boot.searchAddState(pack, allKinds, '淄博');
  assert.equal(zibo.exact.length, 0, 'no point is named 淄博');
  assert.ok(zibo.related.some((p) => p.place === '临淄' || p.place === '齐桓公'), '临淄 / 齐桓公 mention 淄博 as 今地');
  assert.equal(zibo.canAdd, true);
  assert.equal(zibo.warn, false);
  const box = boot.lookupBoxHtml('淄博', zibo.exact);
  assert.match(box, /查找并添加「淄博」/);
  assert.match(box, /直接添加/);
  assert.doesNotMatch(box, /仍要添加/);

  const wu = boot.searchAddState(pack, allKinds, '周武王');
  assert.equal(wu.exact.length, 0, '周武王 is only a people mention on 镐京, not a named point');
  assert.ok(wu.related.some((p) => p.place === '镐京'), '镐京 is related, not an exact-name stand-in');
  assert.equal(wu.canAdd, true);
  assert.equal(wu.warn, false);

  const added = boot.startAddNamed('周武王', true);
  assert.ok(added && added.place === '周武王');
});

test('exact same name still warns; saving another era is allowed after confirm; no silent abort', () => {
  const A = make();
  const pack = A.csmapBoot(null);
  const boot = loadPanel(A, pack);
  const st = boot.searchAddState(pack, allKinds, '临淄');
  assert.ok(st.exact.length >= 1);
  assert.equal(st.warn, true);
  assert.equal(st.canAdd, true);
  const msg = boot.nameDupConfirm('临淄', st.exact);
  assert.match(msg, /同名点「临淄」/);
  assert.match(msg, /另一个时代/);

  const calls = [];
  const fakeConfirm = (m) => { calls.push(m); return true; };
  const orig = global.confirm;
  // confirm in the panel IIFE uses the host confirm; startAddNamed without confirmed should call it if available.
  // loadPanel has no confirm unless we pass one — startAddNamed(name, true) skips it.
  const skipped = boot.startAddNamed('临淄', true);
  assert.equal(skipped.place, '临淄');

  assert.match(panelSrc, /这些条目提到了/);
  assert.match(panelSrc, /仍要添加/);
  assert.match(panelSrc, /searchAddState/);
  assert.doesNotMatch(panelSrc, /if\(!vis\.length\)\{[\s\S]*查找并添加「'\+esc\(q\)/);
  assert.match(css, /cs-list-ref/);
});

test('listPoints / findByName behavior is unchanged for existing searches', () => {
  const A = make();
  const pack = A.csmapBoot(null);
  pack.year = -650;
  pack.yearMode = 'era';
  const boot = loadPanel(A, pack);
  const local = boot.listPoints(pack, allKinds, '');
  assert.ok(local.some((p) => p.place === '齐桓公'));
  assert.ok(!local.some((p) => p.place === '汉武帝'));
  const all = boot.listPoints(pack, personOnly, '汉武帝');
  assert.ok(all.some((p) => p.place === '汉武帝'));
  const huan = boot.findByName('齐桓公', pack.points);
  assert.equal(huan.all.length, 1);
  assert.equal(huan.all[0].place, '齐桓公');
});
