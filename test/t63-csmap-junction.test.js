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
const notes = JSON.parse(fs.readFileSync(path.join(root, 'csmap-era-notes.json'), 'utf8'));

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
  return new Function('pack', 'notes',
    'function $(id){return null}' +
    'function esc(s){return String(s==null?"":s)}' +
    'function toast(m){}' +
    'function uid(){return "id_"+Math.random().toString(36).slice(2)}' +
    'function csmapGet(){return S.csmap}' +
    'function csmapSave(){S.saved=JSON.parse(JSON.stringify(S.csmap))}' +
    'function csmapClampY(y){y=+y;if(!isFinite(y))return -221;return Math.max(-3000,Math.min(2026,Math.round(y)))}' +
    'function csmapLivePoints(o){return ((o||S.csmap).points||[]).filter(function(p){return p&&!p.del})}' +
    'function csmapLiveLinks(o){return ((o||S.csmap).links||[]).filter(function(l){return l&&!l.del})}' +
    'function csmapKindOf(p){return (p&&p.kind)||((p&&p.layers&&p.layers[0])||"")}' +
    'function csmapDefLayers(){return{person:true,event:true,landmark:true,battle:true,capital:true}}' +
    'function csmapNormLink(x){if(!x||!x.a||!x.b||x.a===x.b)return null;return{id:x.id||uid(),a:String(x.a),b:String(x.b),note:String(x.note||""),kind:x.kind==="seq"?"seq":"rel",at:x.at||"",upd:x.upd||"",del:!!x.del}}' +
    'function csmapInEra(p,era){if(!era)return true;var pe=null,i,e,period=String(p&&p.period||"").trim();for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(e.n===period||e.short===period){pe=e;break}}if(pe)return pe.k===era.k;var y=+p.y;return y>=era.y0&&y<=era.y1}' +
    'function csmapEraOf(y){y=+y;var i,e,best=CSMAP_ERAS[0];for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)return e;if(Math.abs((e.y0+e.y1)/2-y)<Math.abs((best.y0+best.y1)/2-y))best=e}return best}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){}function csmapEnter(){}' +
    'function csmapEnsureMap(){return Promise.resolve()}' +
    'function csmapNow(){return "2026-12-04T00:00:00.000Z"}' +
    'function normCsmap(o){o=o||{};var m=o.yearMode,e=o.eraOnly;var yearMode=(function(m,e){if(m===\'year\'||m===\'around\'||m===\'all\')return m;if(m===\'era\')return e===false?\'all\':\'era\';return e===false?\'all\':\'era\'})(m,e);return {year:o.year||0,yearMode:yearMode,eraOnly:e,points:o.points||[],links:o.links||[],piles:o.piles,annos:o.annos,baseMode:o.baseMode};}' +
    'function mergeCsmap(a,b){a=normCsmap(a);b=normCsmap(b);return {yearMode:b.yearMode,year:b.year,points:b.points,links:b.links,piles:b.piles,annos:b.annos};}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_MAP=null,CS_TILES=[],csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panelSrc +
    ';return csmapPanelBoot;'
  )(pack, notes);
}

function idsOf(pts) {
  return pts.map((p) => p.id).sort();
}
function hasPlace(pts, name) {
  return pts.some((p) => p.place === name);
}

function fixture(extraPts, extraLinks) {
  const A = make();
  const pack = {
    year: -1046,
    yearMode: 'junction',
    points: (presetPack.points || []).concat(extraPts || []),
    links: (presetPack.links || []).concat(extraLinks || [])
  };
  const boot = loadPanel(A, pack);
  return {A, boot, pack};
}

test('APP_VER 2026120701 under 1MB and changelog mentions 交接', () => {
  assert.equal(appVer.appVer, 2026120701);
  assert.match(html, /var APP_VER=2026120701;/);
  assert.match(html, /\{ver:2026120409,items:\['交接可看两朝边界'\]/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('year-filter row has 交接 beside the other four pills; phone pills do not overflow', () => {
  assert.match(panelSrc, /\['junction','交接'\]/);
  assert.match(panelSrc, /\['year','仅当年'\],\['around','前后5年'\],\['era','整个时期'\],\['junction','交接'\],\['all','所有时期'\]/);
  assert.match(css, /cs-year-modes \.cs-year-count\{flex:1 0 100%/);
  assert.match(css, /cs-year-modes button\{padding:5px 8px/);
});

test('nearest boundary: late 商 / 前1046 is 商–西周; early 商 is 夏–商; mid-汉 prefers 西汉–东汉', () => {
  const {boot} = fixture();
  const shangZhou = boot.nearestJunction(-1046);
  assert.equal(shangZhou.a.k, 'shang');
  assert.equal(shangZhou.b.k, 'xizhou');
  assert.equal(shangZhou.y, -1046);
  assert.equal(boot.junctionLab(shangZhou, false), '商与西周交接');
  assert.equal(boot.nearestJunction(-1100).key, 'shang|xizhou');
  assert.equal(boot.nearestJunction(-1550).key, 'xia|shang');
  assert.equal(boot.nearestJunction(-1600).key, 'xia|shang');
  assert.equal(boot.nearestJunction(50).key, 'xihan|donghan', 'mid-西汉/东汉 nearer 西汉–东汉');
  assert.equal(boot.nearestJunction(7).key, 'xihan|donghan', 'near 25 prefers 西汉–东汉 joint');
  assert.equal(boot.nearestJunction(-100).key, 'qin|xihan');
  assert.equal(boot.nearestJunction(1949).key, 'modern|prc');
  assert.equal(boot.eraJoints().length, 22);
  const keys = boot.eraJoints().map((j) => j.key);
  assert.ok(keys.includes('sanhuang|xia') && keys.includes('qing|modern') && keys.includes('nansong|yuan'));
  assert.ok(keys.includes('donghan|sanguo') && keys.includes('nanbeichao|sui') && keys.includes('beisong|nansong'));
});

test('商–周 交接 includes 牧野 / 武王 / 商纣王 and excludes far-away same-dynasty points', () => {
  const extra = [
    {id: 'p_wuwang', place: '周武王', kind: 'person', y: -1110, period: '西周', lat: 34.2, lng: 108.9},
    {id: 'p_zhouxin', place: '商纣王', kind: 'person', y: -1115, period: '商', lat: 36.1, lng: 114.3},
    {id: 'p_youwang', place: '周幽王', kind: 'person', y: -771, period: '西周', lat: 34.2, lng: 108.9}
  ];
  const {boot, pack} = fixture(extra, [
    {id: 'l_muye_wuwang', a: 'p_muye', b: 'p_wuwang', kind: 'rel'}
  ]);
  pack.year = -1046;
  pack.yearMode = 'junction';
  const pts = boot.visibleByYear(pack);
  assert.ok(hasPlace(pts, '牧野'), '牧野之战 is in the 商周 window');
  assert.ok(hasPlace(pts, '镐京'), '镐京 is early 西周 in the window');
  assert.ok(hasPlace(pts, '周武王'), '武王 just outside ±40 is kept via 联系');
  assert.ok(hasPlace(pts, '商纣王'), '商纣王 just outside ±40 is kept via 牧野 people mention');
  assert.ok(!hasPlace(pts, '殷墟'), '殷墟 / 盘庚迁殷 is far from the 商周 joint');
  assert.ok(!hasPlace(pts, '周幽王'), 'late 西周 is not dumped into 牧野交接');
  assert.ok(!pts.some((p) => p.place === '亳' || p.place === '商汤' || (p.place || '').includes('鸣条')), 'early 商 / 夏商 points stay out');

  const w = boot.junctionWindow(boot.nearestJunction(-1046));
  assert.equal(w.y0, -1086);
  assert.equal(w.y1, -1006);

  const shangNote = boot.junctionNoteFilter({k: 'shang', n: '商'}, boot.nearestJunction(-1046), ['牧野', '周武王', '商纣王']);
  const zhouNote = boot.junctionNoteFilter({k: 'xizhou', n: '西周'}, boot.nearestJunction(-1046), ['牧野', '镐京']);
  const shangEv = shangNote.ev.map((x) => x.h).join('、');
  const zhouEv = zhouNote.ev.map((x) => x.h).join('、');
  assert.match(shangEv, /牧野之战/);
  assert.doesNotMatch(shangEv, /盘庚|武丁盛世|都亳与迁殷|甲骨文|伊尹/);
  assert.match(zhouEv, /定都与制度|周公东征/);
  assert.doesNotMatch(zhouEv, /烽火戏诸侯|国人暴动|共和行政|宣王中兴/);
  assert.ok(shangNote.tl.some((t) => /牧野/.test(t)));
  assert.ok(!shangNote.tl.includes('盘庚迁殷'));
  assert.ok(zhouNote.tl.includes('周朝建立'));
  assert.ok(!zhouNote.tl.includes('烽火戏诸侯'));

  const htmlNote = boot.junctionNoteHtml(boot.nearestJunction(-1046), pack);
  assert.match(htmlNote, /商与西周交接（前1086年～前1006年）/);
  assert.match(htmlNote, /牧野之战/);
  assert.doesNotMatch(htmlNote, /盘庚迁殷|烽火戏诸侯/);
});

test('整个时期 and 所有时期 stay unchanged; 交接 does not dump whole dynasties', () => {
  const {boot, pack} = fixture();
  pack.year = -1046;
  pack.yearMode = 'era';
  // 前1046 is the first year of 西周, so 整个时期 is 西周 only
  const eraPlaces = boot.visibleByYear(pack).map((p) => p.place);
  assert.ok(eraPlaces.includes('镐京'), '整个时期 at 前1046 is 西周 and includes 镐京');
  assert.ok(!eraPlaces.includes('牧野'), '整个时期 does not pull in 商-side 牧野');
  assert.ok(!eraPlaces.includes('殷墟'));

  pack.yearMode = 'all';
  const allPlaces = boot.visibleByYear(pack).map((p) => p.place);
  assert.ok(allPlaces.includes('牧野') && allPlaces.includes('殷墟') && allPlaces.includes('镐京'), '所有时期 still shows every dynasty');

  pack.year = -1300;
  pack.yearMode = 'era';
  const shangEra = boot.visibleByYear(pack).map((p) => p.place);
  assert.ok(shangEra.includes('殷墟') && shangEra.includes('牧野'), '整个时期 in 商 still has the whole dynasty');
  assert.ok(!shangEra.includes('镐京'));
});

test('yearMode junction persists through setYearMode and wrapped normCsmap; old saves stay as they are', () => {
  const {boot, pack} = fixture();
  assert.equal(boot.yearModeOf({yearMode: 'junction'}), 'junction');
  assert.equal(boot.yearModeOf({yearMode: 'handover'}), 'junction');
  assert.equal(boot.yearModeOf({}), 'era', 'old save without yearMode stays 整个时期');
  assert.equal(boot.yearModeOf({yearMode: 'year'}), 'year');
  assert.equal(boot.yearModeOf({yearMode: 'all'}), 'all');
  assert.equal(boot.yearModeOf({eraOnly: false}), 'all');

  pack.yearMode = 'era';
  boot.setYearMode('junction');
  assert.equal(pack.yearMode, 'junction');
  assert.equal(boot.yearModeOf(pack), 'junction');

  // HTML normCsmap (unwrapped) would drop the unknown mode
  const raw = make().normCsmap({year: -1046, yearMode: 'junction', points: []});
  assert.equal(raw.yearMode, 'era', 'html normCsmap still does not know junction');

  boot.wrapFns();
  const kept = boot.normCsmap({year: -1046, yearMode: 'junction', points: [], piles: {}, annos: []});
  assert.equal(kept.yearMode, 'junction');
  const alias = boot.normCsmap({year: -1046, yearMode: 'handover', points: []});
  assert.equal(alias.yearMode, 'junction');
  const oldYear = boot.normCsmap({year: 1000, yearMode: 'year', points: []});
  assert.equal(oldYear.yearMode, 'year');
});
