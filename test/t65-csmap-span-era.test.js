const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));
const presetPack = JSON.parse(fs.readFileSync(path.join(root, 'csmap-presets.json'), 'utf8'));
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');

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
    'function csmapPeriodEra(period){period=String(period||"").trim();if(!period)return null;if(period==="唐")period="隋唐";var i,e;for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(e.n===period||e.short===period)return e}return null}' +
    'function csmapInEra(p,era){if(!era)return true;var pe=csmapPeriodEra(p&&p.period);if(pe)return pe.k===era.k;var y=+p.y;return y>=era.y0&&y<=era.y1}' +
    'function csmapEraOf(y){y=+y;var i,e,best=CSMAP_ERAS[0];for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)return e;if(Math.abs((e.y0+e.y1)/2-y)<Math.abs((best.y0+best.y1)/2-y))best=e}return best}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){}function csmapEnter(){}' +
    'function csmapEnsureMap(){return Promise.resolve()}' +
    'function csmapNow(){return "2026-12-04T00:00:00.000Z"}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_MAP=null,CS_TILES=[],csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panelSrc +
    ';return csmapPanelBoot;'
  )(pack, notes);
}

function eraOf(A, k) {
  return A.CSMAP_ERAS.filter((e) => e.k === k)[0];
}
function mid(era) {
  return Math.round((era.y0 + era.y1) / 2);
}
function idsIn(boot, s) {
  return boot.visibleByYear(s).map((p) => p.id);
}
function hasId(boot, s, id) {
  return idsIn(boot, s).includes(id);
}

function taiFixture() {
  const A = make();
  const tai = A.csmapNormPoint({
    id: 'u_taishan',
    place: '泰山标志建筑',
    y: -700,
    yEnd: 'now',
    period: '春秋',
    kind: 'landmark',
    layers: ['landmark'],
    lat: 36.25,
    lng: 117.1
  });
  const onlyChunqiu = A.csmapNormPoint({
    id: 'u_only_cq',
    place: '春秋专点',
    y: -650,
    period: '春秋',
    kind: 'person',
    layers: ['person'],
    lat: 35.0,
    lng: 118.0
  });
  const s = A.normCsmap({
    year: -700,
    yearMode: 'era',
    layers: A.csmapDefLayers(),
    points: (presetPack.points || []).concat([tai, onlyChunqiu])
  });
  const boot = loadPanel(A, s);
  // wrapFns runs on IIFE + auto boot(); assert the override landed
  return {A, s, boot, tai, onlyChunqiu};
}

test('APP_VER is 2026120412 under 1MB and changelog mentions span visibility', () => {
  assert.equal(appVer.appVer, 2026120412);
  assert.match(html, /var APP_VER=2026120412;/);
  assert.match(html, /\{ver:2026120411,items:\['跨朝至今可见'\]/);
  const bytes = fs.statSync(path.join(root, 'index.html')).size;
  assert.ok(bytes <= 1048576, 'index.html is ' + bytes + ' bytes');
});

test('春秋→至今 landmark stays visible in later 整个时期 eras, not only the start era', () => {
  const {A, s, boot} = taiFixture();
  s.yearMode = 'era';
  const later = ['chunqiu', 'zhanguo', 'qin', 'han', 'suitang', 'song', 'qing', 'prc'];
  later.forEach((k) => {
    const era = eraOf(A, k);
    s.year = era.y0;
    assert.equal(boot.yearModeOf(s), 'era');
    assert.ok(hasId(boot, s, 'u_taishan'), 'visible at ' + era.n + ' start');
    s.year = mid(era);
    assert.ok(hasId(boot, s, 'u_taishan'), 'visible at mid ' + era.n);
    assert.ok(boot.inEra(s.points.filter((p) => p.id === 'u_taishan')[0], era), 'inEra ' + era.n);
  });
  // before the start era must stay hidden
  ['xizhou', 'shang', 'xia'].forEach((k) => {
    const era = eraOf(A, k);
    s.year = mid(era);
    assert.ok(!hasId(boot, s, 'u_taishan'), 'hidden in earlier ' + era.n);
  });
});

test('a same-era point without yEnd still only appears in that era; exact 至今 still warns nothing away', () => {
  const {A, s, boot} = taiFixture();
  s.yearMode = 'era';
  s.year = mid(eraOf(A, 'chunqiu'));
  assert.ok(hasId(boot, s, 'u_only_cq'));
  s.year = mid(eraOf(A, 'zhanguo'));
  assert.ok(!hasId(boot, s, 'u_only_cq'), 'no range → not in later era');
  s.year = mid(eraOf(A, 'han'));
  assert.ok(!hasId(boot, s, 'u_only_cq'));
  assert.ok(hasId(boot, s, 'u_taishan'));
});

test('yEnd 至今 / now / untilNow all span to later eras; panel overrides stub csmapInEra', () => {
  const {A, s, boot} = taiFixture();
  const han = eraOf(A, 'han');
  const cq = eraOf(A, 'chunqiu');
  const xz = eraOf(A, 'xizhou');
  const variants = [
    {id: 'v_now', y: -700, yEnd: 'now', period: '春秋'},
    {id: 'v_zh', y: -700, yEnd: '至今', period: '春秋'},
    {id: 'v_flag', y: -700, untilNow: true, period: '春秋'}
  ].map((x) => A.csmapNormPoint(Object.assign({place: '泰山标志建筑', kind: 'landmark', layers: ['landmark'], lat: 36.2, lng: 117.1}, x)));
  variants.forEach((p) => {
    assert.equal(p.yEnd, 'now');
    assert.equal(boot.inEra(p, han), true, p.id + ' in 汉');
    assert.equal(boot.inEra(p, cq), true, p.id + ' in 春秋');
    assert.equal(boot.inEra(p, xz), false, p.id + ' not in 西周');
  });
  // global override used by visibleByYear (loadPanel starts with the old period-only stub)
  const p = variants[0];
  assert.equal(boot.csmapInEra(p, han), true);
});

test('preset 都江堰 (战国→至今) appears in 汉 整个时期 but not in 春秋; 汉武帝 stays Han-only', () => {
  const {A, s, boot} = taiFixture();
  s.yearMode = 'era';
  s.year = mid(eraOf(A, 'han'));
  const ids = idsIn(boot, s);
  assert.ok(ids.includes('p_dujiangyan'), '都江堰 still standing in 汉');
  assert.ok(ids.includes('p_lingqu'), '灵渠 still standing in 汉');
  assert.ok(ids.includes('p_wudi'), '汉武帝 in 汉');
  s.year = mid(eraOf(A, 'chunqiu'));
  const cq = idsIn(boot, s);
  assert.ok(!cq.includes('p_dujiangyan'), '都江堰 not yet in 春秋');
  assert.ok(!cq.includes('p_wudi'));
  s.year = mid(eraOf(A, 'suitang'));
  assert.ok(idsIn(boot, s).includes('p_dujiangyan'));
});

test('仅当年 / 前后5年 / 交接 / 所有时期 are unchanged for a 春秋→至今 point', () => {
  const {A, s, boot} = taiFixture();
  s.yearMode = 'year';
  s.year = -200;
  assert.ok(hasId(boot, s, 'u_taishan'), '仅当年 inside the span');
  s.year = -1000;
  assert.ok(!hasId(boot, s, 'u_taishan'), '仅当年 before the span');
  s.yearMode = 'around';
  s.year = -200;
  assert.ok(hasId(boot, s, 'u_taishan'));
  s.year = -1000;
  assert.ok(!hasId(boot, s, 'u_taishan'));
  s.yearMode = 'all';
  s.year = -1000;
  assert.ok(hasId(boot, s, 'u_taishan'));
  s.yearMode = 'junction';
  s.year = -206; // 秦–汉交接
  assert.ok(hasId(boot, s, 'u_taishan'), '交接 after start still includes open-ended point');
  s.year = -1600; // 夏–商
  const j = boot.nearestJunction(s.year);
  const w = boot.junctionWindow(j);
  assert.ok(w.y1 < -700, '夏商 window is before 春秋 start');
  assert.ok(!hasId(boot, s, 'u_taishan'), 'early 交接 does not include a later open-ended point');
});

test('finite range that stays in one era does not leak; closed range overlapping the next era can appear there', () => {
  const {A, s, boot} = taiFixture();
  s.yearMode = 'era';
  s.year = mid(eraOf(A, 'zhanguo'));
  assert.ok(!hasId(boot, s, 'p_huan'), '齐桓公 closed 春秋 range stays out of 战国');
  // 勾践 yEnd -465 crosses the table cut at -476
  assert.ok(hasId(boot, s, 'p_goujian'), '勾践 end year overlaps early 战国');
  s.year = mid(eraOf(A, 'chunqiu'));
  assert.ok(hasId(boot, s, 'p_huan'));
  assert.ok(hasId(boot, s, 'p_goujian'));
});
