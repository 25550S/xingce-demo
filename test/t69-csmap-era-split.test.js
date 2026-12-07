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

function make() {
  const src =
    'function uid(){return "id_"+Math.random().toString(36).slice(2)}' +
    'function parseWhen(s){var n=Date.parse(s||"");return isNaN(n)?0:n}' +
    'function esc(s){return String(s==null?"":s)}' +
    extractVar('CSMAP_LAYERS') + extractVar('CSMAP_ERAS') +
    extractVar('CSMAP_Y0') +
    'var CS_PRESET_PACK=' + JSON.stringify(presetPack) + ';' +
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
    'function csmapPeriodEra(period){period=String(period||"").trim();if(!period)return null;if(period==="三皇")period="三皇五帝";if(period==="五代")period="五代十国";if(period==="近现代")period="近代";if(period==="汉"||period==="魏晋"||period==="魏晋南北朝"||period==="隋唐"||period==="宋")return null;var i,e;for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(e.n===period||e.short===period)return e}return null}' +
    'function csmapEraOf(y){y=+y;var i,e,best=CSMAP_ERAS[0];for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)return e;if(Math.abs((e.y0+e.y1)/2-y)<Math.abs((best.y0+best.y1)/2-y))best=e}return best}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){}function csmapEnter(){}' +
    'function csmapEnsureMap(){return Promise.resolve()}' +
    'function csmapNow(){return "2026-12-07T00:00:00.000Z"}' +
    'function normCsmap(o){o=o||{};var m=o.yearMode,e=o.eraOnly;var yearMode=(function(m,e){if(m===\'year\'||m===\'around\'||m===\'all\'||m===\'junction\')return m;if(m===\'era\')return e===false?\'all\':\'era\';return e===false?\'all\':\'era\'})(m,e);return {year:o.year||0,yearMode:yearMode,eraOnly:e,points:o.points||[],links:o.links||[],piles:o.piles,annos:o.annos,baseMode:o.baseMode};}' +
    'function mergeCsmap(a,b){a=normCsmap(a);b=normCsmap(b);return {yearMode:b.yearMode,year:b.year,points:b.points,links:b.links,piles:b.piles,annos:b.annos};}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_MAP=null,CS_TILES=[],csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panelSrc +
    ';return csmapPanelBoot;'
  )(pack, notes);
}

function eraOf(A, k) {
  return A.CSMAP_ERAS.filter((e) => e.k === k)[0];
}

test('APP_VER 2026120701 under 1MB; changelog 朝代细分; app-ver matches', () => {
  assert.equal(appVer.appVer, 2026120701);
  assert.match(html, /var APP_VER=2026120701;/);
  assert.match(html, /\{ver:2026120701,items:\['朝代细分'\]/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('era table splits 汉/魏晋/隋唐/宋 and shows full names the user asked for', () => {
  const A = make();
  const names = A.CSMAP_ERAS.map((e) => e.n);
  assert.deepEqual(names, [
    '三皇五帝', '夏', '商', '西周', '春秋', '战国', '秦',
    '西汉', '东汉', '三国', '西晋', '东晋', '南北朝', '隋', '唐',
    '五代十国', '北宋', '南宋', '元', '明', '清', '近代', '当代'
  ]);
  assert.equal(A.CSMAP_ERAS.length, 23);
  const by = {};
  A.CSMAP_ERAS.forEach((e) => { by[e.k] = e; });
  assert.equal(by.sanhuang.short, undefined, '三皇五帝 is not shortened');
  assert.equal(by.modern.n, '近代');
  assert.equal(by.wudai.n, '五代十国');
  assert.equal(by.xihan.y0, -206);
  assert.equal(by.xihan.y1, 24);
  assert.equal(by.donghan.y0, 25);
  assert.equal(by.donghan.y1, 220);
  assert.equal(by.sanguo.y0, 220);
  assert.equal(by.sanguo.y1, 280);
  assert.equal(by.xijin.y0, 266);
  assert.equal(by.beisong.y1, 1127);
  assert.equal(by.nansong.y0, 1127);
  assert.ok(!A.CSMAP_ERAS.some((e) => e.k === 'han' || e.k === 'weijin' || e.k === 'suitang' || e.k === 'song'));
  assert.ok(!names.includes('东周'), '东周 is a visual group, not its own era chip');
});

test('csmapEraOf keeps first-match on overlaps 266–280 / 581–589 / 1127 / 1271–1279', () => {
  const A = make();
  assert.equal(A.csmapEraOf(266).k, 'sanguo');
  assert.equal(A.csmapEraOf(280).k, 'sanguo');
  assert.equal(A.csmapEraOf(281).k, 'xijin');
  assert.equal(A.csmapEraOf(581).k, 'nanbeichao');
  assert.equal(A.csmapEraOf(589).k, 'nanbeichao');
  assert.equal(A.csmapEraOf(590).k, 'sui');
  assert.equal(A.csmapEraOf(1127).k, 'beisong');
  assert.equal(A.csmapEraOf(1128).k, 'nansong');
  assert.equal(A.csmapEraOf(1271).k, 'nansong');
  assert.equal(A.csmapEraOf(1279).k, 'nansong');
  assert.equal(A.csmapEraOf(1280).k, 'yuan');
  assert.equal(A.csmapEraOf(23).k, 'xihan');
  assert.equal(A.csmapEraOf(25).k, 'donghan');
});

test('aliases: 唐→唐, 汉/隋唐/宋/魏晋 by year, 五代/三皇/近现代 rename', () => {
  const A = make();
  assert.equal(A.csmapPeriodEra('唐').k, 'tang');
  assert.equal(A.csmapPeriodEra('五代十国').k, 'wudai');
  assert.equal(A.csmapPeriodEra('五代').k, 'wudai');
  assert.equal(A.csmapPeriodEra('三皇').k, 'sanhuang');
  assert.equal(A.csmapPeriodEra('近代').k, 'modern');
  assert.equal(A.csmapPeriodEra('近现代').k, 'modern');
  assert.equal(A.csmapPeriodEra('汉'), null);
  assert.equal(A.csmapPeriodEra('隋唐'), null);
  assert.equal(A.csmapPeriodEra('宋'), null);
  assert.equal(A.csmapPeriodEra('魏晋'), null);

  const boot = loadPanel(A, {year: -100, yearMode: 'era', points: [], links: []});
  const xihan = eraOf(A, 'xihan');
  const donghan = eraOf(A, 'donghan');
  const sui = eraOf(A, 'sui');
  const tang = eraOf(A, 'tang');
  const bei = eraOf(A, 'beisong');
  const nan = eraOf(A, 'nansong');
  const sanguo = eraOf(A, 'sanguo');
  const nb = eraOf(A, 'nanbeichao');

  assert.equal(boot.inEra({y: -100, period: '汉'}, xihan), true);
  assert.equal(boot.inEra({y: -100, period: '汉'}, donghan), false);
  assert.equal(boot.inEra({y: 100, period: '汉'}, donghan), true);
  assert.equal(boot.inEra({y: 100, period: '汉'}, xihan), false);
  assert.equal(boot.inEra({period: '汉'}, xihan), true, 'no year → both 汉');
  assert.equal(boot.inEra({period: '汉'}, donghan), true);

  assert.equal(boot.inEra({y: 600, period: '隋唐'}, sui), true);
  assert.equal(boot.inEra({y: 600, period: '隋唐'}, tang), false);
  assert.equal(boot.inEra({y: 700, period: '隋唐'}, tang), true);
  assert.equal(boot.inEra({y: 700, period: '唐'}, tang), true);
  assert.equal(boot.inEra({y: 700, period: '唐'}, sui), false);

  assert.equal(boot.inEra({y: 1000, period: '宋'}, bei), true);
  assert.equal(boot.inEra({y: 1000, period: '宋'}, nan), false);
  assert.equal(boot.inEra({y: 1200, period: '宋'}, nan), true);

  assert.equal(boot.inEra({y: 250, period: '魏晋'}, sanguo), true);
  assert.equal(boot.inEra({y: 500, period: '魏晋南北朝'}, nb), true);
  assert.equal(boot.inEra({y: 500, period: '魏晋'}, sanguo), false);
});

test('span-era still overlaps every dynasty; 交接 seams include new joints', () => {
  const A = make();
  const boot = loadPanel(A, {year: -700, yearMode: 'era', points: [], links: []});
  const p = {y: -700, yEnd: 'now', period: '春秋'};
  assert.equal(boot.inEra(p, eraOf(A, 'chunqiu')), true);
  assert.equal(boot.inEra(p, eraOf(A, 'xihan')), true);
  assert.equal(boot.inEra(p, eraOf(A, 'tang')), true);
  assert.equal(boot.inEra(p, eraOf(A, 'prc')), true);
  assert.equal(boot.inEra(p, eraOf(A, 'xizhou')), false);

  const keys = boot.eraJoints().map((j) => j.key);
  assert.equal(boot.eraJoints().length, 22);
  ['qin|xihan', 'xihan|donghan', 'donghan|sanguo', 'sanguo|xijin', 'xijin|dongjin',
    'dongjin|nanbeichao', 'nanbeichao|sui', 'sui|tang', 'beisong|nansong', 'nansong|yuan'].forEach((k) => {
    assert.ok(keys.includes(k), 'missing joint ' + k);
  });
  assert.equal(boot.nearestJunction(25).key, 'xihan|donghan');
  assert.equal(boot.nearestJunction(266).key, 'sanguo|xijin');
  assert.equal(boot.nearestJunction(618).key, 'sui|tang');
  assert.equal(boot.nearestJunction(1127).key, 'beisong|nansong');
});

test('era bar wraps; 东周 groups 春秋+战国; form lists new dynasty names', () => {
  assert.match(css, /\.cs-eras\{display:flex;flex-wrap:wrap/);
  assert.match(css, /\.cs-era-group/);
  assert.match(css, /\.cs-era-group-lab/);
  assert.doesNotMatch(css, /\.cs-eras\{display:flex;gap:0;overflow-x:auto/);
  assert.match(panelSrc, /cs-era-group-lab">东周/);
  assert.match(panelSrc, /e\.k==='chunqiu'/);
  assert.match(panelSrc, /e\.k==='zhanguo'/);
  assert.match(panelSrc, /data-cs-era="/);
  assert.match(panelSrc, /openDong&&e\.k==='zhanguo'/);

  const A = make();
  const form = A.csmapFormHtml({kind: 'capital', layers: ['capital'], place: '', period: '唐', y: 618, lat: 34, lng: 108, at: ''}, {lat: 34, lng: 108});
  assert.match(form, /<option value="西汉"/);
  assert.match(form, /<option value="东汉"/);
  assert.match(form, /<option value="三国"/);
  assert.match(form, /<option value="唐" selected/);
  assert.match(form, /<option value="五代十国"/);
  assert.match(form, /<option value="北宋"/);
  assert.match(form, /<option value="近代"/);
  assert.doesNotMatch(form, /<option value="汉"/);
  assert.doesNotMatch(form, /<option value="隋唐"/);
  assert.doesNotMatch(extractFn('csmapFormHtml'), /\.concat\(\['唐'\]\)/);
});

test('presets and era-notes follow the split table', () => {
  const periods = new Set(presetPack.points.map((p) => p.period));
  assert.ok(periods.has('西汉') && periods.has('东汉') && periods.has('唐'));
  assert.ok(!periods.has('汉'));
  assert.equal(presetPack.points.filter((p) => p.period === '西汉').length, 10);
  assert.equal(presetPack.points.filter((p) => p.period === '东汉').length, 2);

  const A = make();
  A.CSMAP_ERAS.forEach((e) => assert.ok(notes[e.k], 'notes for ' + e.k));
  assert.equal(notes.xihan.ev[notes.xihan.ev.length - 1].h, '王莽篡汉');
  assert.equal(notes.donghan.ev[0].h, '光武中兴');
  assert.match(notes.sanguo.ev[0].t, /三分魏蜀吴/);
  assert.equal(notes.modern.title, '近代');
  assert.equal(notes.wudai.title, '五代十国');
});
