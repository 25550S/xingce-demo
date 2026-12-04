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
    'function csmapNormLink(x){if(!x||!x.a||!x.b||x.a===x.b)return null;return{id:x.id||uid(),a:String(x.a),b:String(x.b),note:String(x.note||""),kind:x.kind==="seq"?"seq":"rel",at:x.at||"",upd:x.upd||"",del:!!x.del}}' +
    'function csmapInEra(p,era){if(!era)return true;var pe=null,i,e,period=String(p&&p.period||"").trim();if(period==="唐")period="隋唐";for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(e.n===period||e.short===period){pe=e;break}}if(pe)return pe.k===era.k;var y=+p.y;return y>=era.y0&&y<=era.y1}' +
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

test('APP_VER is 2026120409 and index.html stays under 1MB', () => {
  assert.equal(appVer.appVer, 2026120409);
  assert.match(html, /var APP_VER=2026120409;/);
  assert.match(html, /\{ver:2026120407,items:\[/);
  const bytes = fs.statSync(path.join(root, 'index.html')).size;
  assert.ok(bytes <= 1048576, 'index.html is ' + bytes + ' bytes');
});

test('csmapNormPoint keeps yEnd, rel and img, and 至今 normalizes to now', () => {
  const A = make();
  const a = A.csmapNormPoint({id: 't1', place: '甲', y: 999, yEnd: 1000, lat: 34, lng: 108, rel: '乙', img: 'https://example.com/x.jpg'});
  assert.equal(a.y, 999);
  assert.equal(a.yEnd, 1000);
  assert.equal(a.rel, '乙');
  assert.equal(a.img, 'https://example.com/x.jpg');
  const b = A.csmapNormPoint({id: 't2', place: '堰', y: -256, yEnd: '至今', lat: 31, lng: 103});
  assert.equal(b.yEnd, 'now');
  const c = A.csmapNormPoint({id: 't3', place: '渠', y: -214, untilNow: true, lat: 25, lng: 110});
  assert.equal(c.yEnd, 'now');
  const d = A.csmapNormPoint({id: 't4', place: '一战', y: -260, lat: 35, lng: 112});
  assert.equal(d.yEnd, undefined);
});

test('normCsmap keeps yearMode and baseMode, defaults to era and detail', () => {
  const A = make();
  const n = A.normCsmap({year: 1000, yearMode: 'year', baseMode: 'simple', points: []});
  assert.equal(n.yearMode, 'year');
  assert.equal(n.baseMode, 'simple');
  const d = A.normCsmap({});
  assert.equal(d.yearMode, 'era');
  const a = A.normCsmap({year: 1000, yearMode: 'all', points: []});
  assert.equal(a.yearMode, 'all');
  const mig = A.normCsmap({year: 1000, eraOnly: false, points: []});
  assert.equal(mig.yearMode, 'all', 'eraOnly:false without yearMode → 所有时期');
  assert.equal(d.baseMode, 'detail');
});

test('year filters: 仅当年, 前后5年, 整个时期, 所有时期, and old points with only a start year', () => {
  const A = make();
  const s = A.normCsmap({
    year: 1000,
    eraOnly: true,
    layers: A.csmapDefLayers(),
    points: [
      {id: 'a', place: 'A', y: 999, yEnd: 1000, lat: 34, lng: 108, kind: 'event', layers: ['event'], period: '宋'},
      {id: 'b', place: 'B', y: 1001, yEnd: 1002, lat: 34, lng: 109, kind: 'event', layers: ['event'], period: '宋'},
      {id: 'c', place: 'C', y: 1000, yEnd: 1002, lat: 34, lng: 110, kind: 'event', layers: ['event'], period: '宋'},
      {id: 'd', place: 'D', y: 1000, lat: 34, lng: 111, kind: 'event', layers: ['event'], period: '宋'},
      {id: 'e', place: 'E', y: 960, yEnd: 'now', lat: 34, lng: 112, kind: 'landmark', layers: ['landmark'], period: '宋'},
      {id: 't', place: '唐点', y: 750, yEnd: 800, lat: 34, lng: 108, kind: 'event', layers: ['event'], period: '唐'}
    ]
  });
  const boot = loadPanel(A, s);
  s.yearMode = 'year';
  s.year = 1000;
  const yearIds = boot.visibleByYear(s).map((p) => p.id).sort();
  assert.deepEqual(yearIds, ['a', 'c', 'd', 'e']);
  assert.ok(!yearIds.includes('b'), 'B 1001-1002 is out of 仅当年 1000');
  assert.ok(!yearIds.includes('t'), 'Tang point is out of year 1000');
  s.yearMode = 'around';
  const around = boot.visibleByYear(s).map((p) => p.id).sort();
  assert.deepEqual(around, ['a', 'b', 'c', 'd', 'e']);
  assert.ok(!around.includes('t'));
  s.yearMode = 'era';
  const era = boot.visibleByYear(s).map((p) => p.id).sort();
  assert.deepEqual(era, ['a', 'b', 'c', 'd', 'e'], '整个时期 uses dynasty, not the year window');
  assert.ok(!era.includes('t'), '整个时期 excludes other dynasties');
  s.yearMode = 'all';
  const all = boot.visibleByYear(s).map((p) => p.id).sort();
  assert.deepEqual(all, ['a', 'b', 'c', 'd', 'e', 't'], '所有时期 shows every dynasty');
  s.yearMode = 'era';
  s.eraOnly = false;
  assert.equal(boot.yearModeOf(s), 'all', 'old eraOnly:false migrates to 所有时期');
  assert.deepEqual(boot.visibleByYear(s).map((p) => p.id).sort(), ['a', 'b', 'c', 'd', 'e', 't']);
  const oldOnly = boot.yearSpan({y: 1000});
  assert.equal(oldOnly.y0, 1000);
  assert.equal(oldOnly.y1, 1000);
  assert.equal(boot.inYearWindow({y: 1000}, 1000, 1000), true);
  assert.equal(boot.inYearWindow({y: 1000}, 1001, 1005), false);
  assert.equal(boot.inYearWindow({y: 960, yEnd: 'now'}, 1000, 1000), true);
  assert.equal(boot.yearFull(-1800), '公元前 1800 年');
  assert.equal(boot.yearFull(750), '公元 750 年');
  assert.equal(boot.yearRangeLab({y: -256, yEnd: 'now'}), '前256～至今');
});

test('chain parse, name lookup, and 相关 sync when connecting or cancelling', () => {
  const A = make();
  const s = A.csmapBoot(null);
  const boot = loadPanel(A, s);
  assert.deepEqual(boot.parseChain('齐桓公-宋襄公-晋文公-楚庄王-秦穆公'), ['齐桓公', '宋襄公', '晋文公', '楚庄王', '秦穆公']);
  assert.deepEqual(boot.parseChain('齐桓公、宋襄公，晋文公'), ['齐桓公', '宋襄公', '晋文公']);
  const huan = boot.findByName('齐桓公', s.points);
  assert.equal(huan.all.length, 1);
  assert.equal(huan.all[0].place, '齐桓公');
  const changan = boot.findByName('长安', s.points);
  assert.ok(changan.all.length >= 2, 'ambiguous 长安 must not be silently resolved');
  const missing = boot.findByName('不存在的名字xyz', s.points);
  assert.equal(missing.all.length, 0);
  const a = s.points.filter((p) => p.place === '齐桓公')[0];
  const b = s.points.filter((p) => p.place === '宋襄公')[0];
  const c = s.points.filter((p) => p.place === '晋文公')[0];
  boot.syncRelForLink(a.id, b.id, true);
  boot.syncRelForLink(b.id, c.id, true);
  assert.ok(boot.relList(a).includes('宋襄公'));
  assert.ok(boot.relList(b).includes('齐桓公') && boot.relList(b).includes('晋文公'));
  assert.ok(boot.relList(c).includes('宋襄公'));
  boot.syncRelForLink(a.id, b.id, false);
  assert.ok(!boot.relList(a).includes('宋襄公'));
  assert.ok(!boot.relList(b).includes('齐桓公'));
  assert.ok(boot.relList(b).includes('晋文公'), 'unrelated 相关 stays');
  assert.match(panelSrc, /openChainForm/);
  assert.match(panelSrc, /找不到/);
  assert.match(panelSrc, /有多条记录，请选择/);
  assert.doesNotMatch(panelSrc, /undo-last|撤销上一步连接|去掉其中一条连线/);
});

test('sidebar search can query all eras; empty query stays in the current filter', () => {
  const A = make();
  const s = A.csmapBoot(null);
  s.year = -650;
  s.eraOnly = true;
  s.yearMode = 'era';
  const boot = loadPanel(A, s);
  const local = boot.listPoints(s, {person: true, event: true, landmark: true, battle: true, capital: true}, '');
  assert.ok(local.every((p) => A.csmapInEra(p, A.csmapEraOf(-650))));
  assert.ok(local.some((p) => p.place === '齐桓公'));
  assert.ok(!local.some((p) => p.place === '汉武帝'));
  const all = boot.listPoints(s, {person: true, event: false, landmark: false, battle: false, capital: false}, '汉武帝');
  assert.ok(all.some((p) => p.place === '汉武帝'));
  assert.match(panelSrc, /搜索全部条目/);
  assert.match(panelSrc, /goToPoint/);
});

test('seed merge fills missing yEnd but does not restore deleted ids or overwrite user fields', () => {
  const A = make();
  assert.equal(A.CSMAP_SEED, 4);
  const boot = A.csmapBoot(null);
  const dj = A.csmapLivePoints(boot).filter((p) => p.id === 'p_dujiangyan')[0];
  assert.equal(dj.yEnd, 'now');
  const huan = A.csmapLivePoints(boot).filter((p) => p.id === 'p_huan')[0];
  assert.equal(huan.yEnd, -643);
  const battle = A.csmapLivePoints(boot).filter((p) => p.id === 'p_changping')[0];
  assert.equal(battle.yEnd, undefined);
  const old = A.normCsmap({
    seeded: true,
    seedVer: 3,
    at: '2026-12-03T00:00:00.000Z',
    year: 750,
    points: A.csmapPresets().points.map((x) => x.id === 'p_talas'
      ? Object.assign({}, x, {del: true, upd: '2026-12-03T12:00:00.000Z'})
      : x.id === 'p_huan'
        ? Object.assign({}, x, {yEnd: -640, intro: '我改过', upd: '2026-12-03T12:00:00.000Z'})
        : x.id === 'p_dujiangyan'
          ? Object.assign({}, x, {upd: '2026-12-03T12:00:00.000Z', yEnd: undefined})
          : x)
  });
  const merged = A.csmapBoot(old);
  assert.equal(merged.seedVer, 4);
  assert.equal(merged.year, 750);
  assert.equal(A.csmapLivePoints(merged).some((x) => x.id === 'p_talas'), false);
  const h2 = merged.points.filter((x) => x.id === 'p_huan')[0];
  assert.equal(h2.yEnd, -640, 'do not overwrite a user-set end year');
  assert.equal(h2.intro, '我改过');
  const d2 = merged.points.filter((x) => x.id === 'p_dujiangyan')[0];
  assert.equal(d2.yEnd, 'now', 'fill yEnd when the user has not set one');
});

test('简图 uses China-GeoData + NE rivers (study schematic), 详图 keeps OSM Chinese tiles', () => {
  const simplePath = path.join(root, 'csmap-simple.json');
  assert.ok(fs.existsSync(simplePath));
  const pack = JSON.parse(fs.readFileSync(simplePath, 'utf8'));
  const lic = String(pack.license || '') + ' ' + JSON.stringify(pack.source || '');
  assert.match(lic, /China-GeoData|Supeset/i);
  assert.match(lic, /Natural Earth|public domain/i);
  assert.match(String(pack.note || ''), /学习用示意图|非标准地图/);
  assert.ok(!String(pack.note||'').includes('审图号'));
  assert.ok(!String(pack.license||'').includes('审图号'));
  assert.ok(!JSON.stringify(pack.source||'').includes('审图号'));
  assert.ok(pack.provinces && pack.provinces.features.length >= 30);
  const names = pack.provinces.features.map((f) => f.properties.n);
  ['新疆', '西藏', '广东', '陕西', '河南', '台湾', '香港', '澳门', '北京'].forEach((n) => {
    assert.ok(names.includes(n), 'missing province ' + n);
  });
  assert.ok(pack.nine && pack.nine.features && pack.nine.features.length >= 1);
  assert.ok(pack.rivers && pack.rivers.features && pack.rivers.features.length >= 5);
  assert.ok(pack.cities.length >= 20);
  assert.ok(pack.cities.some((c) => c.n === '西安' && c.lat > 34 && c.lng > 108));
  assert.match(panelSrc, /简图/);
  assert.match(panelSrc, /详图/);
  assert.match(panelSrc, /csmap-simple\.json/);
  assert.match(panelSrc, /ensureScsInset|cs-scs-inset/);
  assert.match(html, /tile\.openstreetmap\.org/);
  assert.doesNotMatch(html, /cartocdn|World_Light_Gray_Base|webapi\.amap|amap\.com|gaode\.com|jiangshan-map/);
  assert.ok(!html.includes('CHGIS'));
  assert.match(css, /\.cs-base-tog/);
  assert.match(css, /\.cs-prov/);
  assert.match(css, /cs-scs-inset/);
});

test('timeline, year pills, play, encyclopedia fallback, and drag-to-move are in the panel', () => {
  assert.match(css, /\.cs-year-modes button\.on/);
  assert.match(css, /\.cs-yearbig/);
  assert.match(css, /\.cs-evstrip/);
  assert.match(css, /\.cs-eras button\.on/);
  assert.match(panelSrc, /仅当年/);
  assert.match(panelSrc, /前后5年/);
  assert.match(panelSrc, /整个时期/);
  assert.match(panelSrc, /所有时期/);
  assert.match(panelSrc, /这一时期/);
  assert.match(panelSrc, /cs_yearBig/);
  assert.match(panelSrc, /收起/);
  assert.match(panelSrc, /逐年|cs_play|togglePlay/);
  assert.match(panelSrc, /zh\.wikipedia\.org/);
  assert.match(panelSrc, /wikidata\.org/);
  assert.match(panelSrc, /浏览器无法直接读取百度百科|无法直接读取百度百科/);
  assert.match(panelSrc, /中文维基百科/);
  assert.doesNotMatch(panelSrc, /corsproxy|cors-anywhere|allorigins/i);
  assert.match(panelSrc, /bindMove/);
  assert.match(panelSrc, /cs-hold/);
  assert.match(panelSrc, /dblclick/);
  assert.match(panelSrc, /ARM_WAIT/);
  assert.match(panelSrc, /已更新位置/);
  assert.doesNotMatch(panelSrc, /,480\)/);
  assert.doesNotMatch(panelSrc, /时代背景|年份对比|1× 标准|1x 标准/);
  assert.match(panelSrc, /开始年份/);
  assert.match(panelSrc, /结束年份/);
  assert.match(panelSrc, /至今（仍在）/);
  assert.match(html, /function csmapFormHtml/);
});

test('short encyclopedia intro is card-sized, not a verbatim article', () => {
  const A = make();
  const boot = loadPanel(A, A.csmapBoot(null));
  const long = '甲。'.repeat(80) + '这是很长的百科正文。'.repeat(20);
  const s = boot.shortIntro(long);
  assert.ok(s.length <= 200);
  assert.ok(s.length >= 8);
  assert.doesNotMatch(panelSrc, /baike\.baidu\.com/);
});
