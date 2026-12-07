const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const htmlFile = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const html = htmlFile;
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));
const presetPack = JSON.parse(fs.readFileSync(path.join(root, 'csmap-presets.json'), 'utf8'));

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
      'csmapPeriodEra', 'csmapInEra', 'csmapTickHtml', 'csmapClose', 'csmapOnMarkerClick'].map(extractFn).join('') +
    'return {CSMAP_LAYERS:CSMAP_LAYERS,CSMAP_ERAS:CSMAP_ERAS,CSMAP_Y0:CSMAP_Y0,CSMAP_Y1:CSMAP_Y1,CSMAP_DEF_Y:CSMAP_DEF_Y,CSMAP_SEED:CSMAP_SEED,csmapEraOf:csmapEraOf,csmapClampY:csmapClampY,csmapKindOf:csmapKindOf,csmapPresets:csmapPresets,normCsmap:normCsmap,csmapBoot:csmapBoot,csmapApplySeed:csmapApplySeed,mergeCsmap:mergeCsmap,csmapLivePoints:csmapLivePoints,csmapLiveLinks:csmapLiveLinks,csmapLiveCount:csmapLiveCount,csmapHasExtra:csmapHasExtra,csmapVisible:csmapVisible,csmapPeriodEra:csmapPeriodEra,csmapInEra:csmapInEra,csmapTickHtml:csmapTickHtml,csmapOnMarkerClick:csmapOnMarkerClick,csmapLinksOf:csmapLinksOf,csmapOther:csmapOther,csmapPinColor:csmapPinColor,csmapNormPoint:csmapNormPoint,csmapDefLayers:csmapDefLayers,csmapKindFields:csmapKindFields,csmapFormHtml:csmapFormHtml,csmapCardHtml:csmapCardHtml,csmapLayerSet:csmapLayerSet};';
  return new Function(src)();
}

test('APP_VER is 2026120701 and matches app-ver.json', () => {
  assert.equal(appVer.appVer, 2026120701);
  assert.match(html, /var APP_VER=2026120701;/);
  assert.match(html, /\{ver:2026120407,items:\[/);
  assert.match(html, /\{ver:2026120315,items:\[/);
  assert.match(html, /\{ver:2026120314,items:\[/);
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

test('layers are 人物、事件、标志建筑、战役、都城; old 江河/丝绸之路 keys are gone', () => {
  const A = make();
  assert.deepEqual(A.CSMAP_LAYERS.map((x) => x.k), ['person', 'event', 'landmark', 'battle', 'capital']);
  assert.deepEqual(A.CSMAP_LAYERS.map((x) => x.n), ['人物', '事件', '标志建筑', '战役', '都城']);
  assert.doesNotMatch(extractVar('CSMAP_LAYERS'), /江河|丝绸之路|river|silk/);
  assert.deepEqual(A.csmapDefLayers(), {person: true, event: true, landmark: true, battle: true, capital: true});
  assert.deepEqual(A.csmapLayerSet(['silk', 'capital', 'river']), ['event', 'capital', 'landmark']);
});

test('timeline starts at 三皇五帝 and can reach 禹', () => {
  const A = make();
  assert.equal(A.CSMAP_ERAS[0].n, '三皇五帝');
  assert.ok(A.CSMAP_Y0 <= -2100);
  assert.equal(A.csmapEraOf(-2100).n, '三皇五帝');
  assert.equal(A.csmapEraOf(-2070).n, '夏');
  assert.equal(A.csmapEraOf(-1046).n, '西周');
  assert.equal(A.csmapEraOf(-500).n, '春秋');
  assert.equal(A.csmapEraOf(-260).n, '战国');
  assert.equal(A.csmapEraOf(-221).n, '秦');
  assert.equal(A.csmapEraOf(-200).n, '西汉');
  assert.equal(A.csmapEraOf(100).n, '东汉');
  assert.equal(A.csmapEraOf(250).n, '三国');
  assert.equal(A.csmapEraOf(300).n, '西晋');
  assert.equal(A.csmapEraOf(350).n, '东晋');
  assert.equal(A.csmapEraOf(500).n, '南北朝');
  assert.equal(A.csmapEraOf(600).n, '隋');
  assert.equal(A.csmapEraOf(750).n, '唐');
  assert.equal(A.csmapEraOf(1000).n, '北宋');
  assert.equal(A.csmapEraOf(1200).n, '南宋');
  assert.equal(A.csmapEraOf(2020).n, '当代');
  assert.match(html, /min="-3000"/);
});

test('preset pack covers 夏商周秦汉, keeps Tang, and marks 碎叶 李白 as 一说', () => {
  const A = make();
  const p = A.csmapPresets();
  const by = {};
  p.points.forEach((x) => { by[x.id] = x; });
  assert.ok(p.points.length >= 40);
  assert.ok(p.links.length >= 20);
  assert.equal(by.p_yu.kind, 'person');
  assert.equal(by.p_yu.place, '禹');
  assert.equal(by.p_yangcheng.kind, 'capital');
  assert.ok(by.p_mingtiao.sides.includes('商汤'));
  assert.ok(by.p_changping.result);
  assert.equal(by.p_guan.kind, 'person');
  assert.match(by.p_guan.role, /齐桓公/);
  assert.equal(by.p_dujiangyan.kind, 'landmark');
  assert.equal(by.p_hao.kind, 'capital');
  assert.ok(by.p_changan && by.p_changan.layers.includes('capital'));
  assert.ok(Math.abs(by.p_changan.lat - 34.266) < 0.05);
  assert.ok(Math.abs(by.p_changan.lng - 108.954) < 0.05);
  assert.match(by.p_suye.people, /一说/);
  assert.match(by.p_suye.intro, /不是定论|不要当成定论|一说/);
  assert.ok(by.p_suye.lat > 42 && by.p_suye.lng > 74);
  assert.equal(by.p_talas.y, 751);
  assert.ok(by.p_talas.layers.includes('battle'));
  const periods = new Set(p.points.map((x) => x.period));
  ['三皇五帝', '夏', '商', '西周', '春秋', '战国', '秦', '西汉', '东汉', '唐'].forEach((n) => {
    assert.ok(periods.has(n), 'missing period ' + n);
  });
  const boot = A.csmapBoot(null);
  assert.equal(boot.seeded, true);
  assert.equal(boot.seedVer, 4);
  assert.equal(boot.year, -221);
  assert.equal(A.csmapLivePoints(boot).length, p.points.length);
  const cleared = A.normCsmap({
    seeded: true,
    seedVer: 2,
    at: '2026-12-04T00:00:00.000Z',
    points: boot.points.map((x) => Object.assign({}, x, {del: true, upd: '2026-12-04T00:00:00.000Z'})),
    links: boot.links
  });
  const again = A.csmapBoot(cleared);
  assert.equal(A.csmapLivePoints(again).length, 0);
});

test('seed merge adds history points without restoring deleted Tang pins', () => {
  const A = make();
  const tang = A.csmapPresets().points.filter((x) => x.period === '唐');
  const old = A.normCsmap({
    seeded: true,
    seedVer: 1,
    at: '2026-12-03T00:00:00.000Z',
    year: 750,
    points: tang.map((x) => x.id === 'p_talas'
      ? Object.assign({}, x, {del: true, upd: '2026-12-03T12:00:00.000Z'})
      : x)
  });
  const merged = A.csmapBoot(old);
  assert.equal(merged.seedVer, 4);
  assert.equal(merged.year, 750, 'do not reset an existing user year');
  assert.ok(A.csmapLivePoints(merged).some((x) => x.id === 'p_changping'));
  assert.ok(A.csmapLivePoints(merged).some((x) => x.id === 'p_changan'));
  assert.equal(A.csmapLivePoints(merged).some((x) => x.id === 'p_talas'), false);
  const gz = merged.points.filter((x) => x.id === 'p_guangzhou')[0];
  assert.ok(gz.layers.includes('event'));
  assert.ok(!gz.layers.includes('silk'));
});

test('era filter, layers, and link lookup', () => {
  const A = make();
  const s = A.csmapBoot(null);
  s.year = 750;
  s.eraOnly = true;
  s.layers = {capital: true, battle: true, person: true, event: false, landmark: false};
  const names = A.csmapVisible(s).map((x) => x.id).sort();
  assert.ok(names.includes('p_changan') && names.includes('p_luoyang') && names.includes('p_talas') && names.includes('p_suye'));
  assert.ok(!names.includes('p_dunhuang'), '敦煌 is landmark, hidden');
  assert.ok(!names.includes('p_yangzhou') && !names.includes('p_guangzhou'), 'event layer off');
  s.layers.event = true;
  s.layers.landmark = true;
  assert.ok(A.csmapVisible(s).some((x) => x.id === 'p_suye'));
  assert.ok(A.csmapVisible(s).some((x) => x.id === 'p_yangzhou'));
  s.year = -1310;
  s.eraOnly = true;
  s.layers = A.csmapDefLayers();
  const shangAll = A.csmapVisible(s).map((x) => x.id);
  assert.ok(shangAll.includes('p_bo') && shangAll.includes('p_yinxu') && shangAll.includes('p_muye'));
  s.layers.person = false;
  s.layers.capital = false;
  s.layers.landmark = false;
  const battleOnly = A.csmapVisible(s).map((x) => x.id);
  assert.deepEqual(battleOnly.sort(), ['p_muye']);
  s.layers.battle = false;
  s.layers.person = true;
  const personOnly = A.csmapVisible(s).map((x) => x.id);
  assert.ok(personOnly.includes('p_tang') && personOnly.includes('p_yiyin') && personOnly.includes('p_fuhao'));
  assert.ok(!personOnly.includes('p_bo') && !personOnly.includes('p_yinxu') && !personOnly.includes('p_muye'));
  s.layers = A.csmapDefLayers();
  Object.keys(s.layers).forEach((k) => { s.layers[k] = false; });
  assert.equal(A.csmapVisible(s).length, 0, 'all layers off hides every tagged point');
  s.year = 100;
  s.layers = A.csmapDefLayers();
  const han = A.csmapVisible(s);
  assert.ok(han.some((x) => x.id === 'p_changan_han' || x.id === 'p_luoyang_han'));
  assert.ok(!han.some((x) => x.period === '唐'), 'Han window hides Tang presets');
  s.eraOnly = false;
  assert.ok(A.csmapVisible(s).length >= 40);
  const rel = A.csmapLinksOf('p_changan', s);
  assert.ok(rel.length >= 2);
  assert.equal(A.csmapOther(rel[0], 'p_changan').length > 0, true);
  s.eraOnly = true;
  s.layers = A.csmapDefLayers();
  s.year = -1310;
  assert.equal(A.csmapEraOf(s.year).n, '商');
  const shang = A.csmapVisible(s).map((x) => x.id);
  assert.ok(shang.includes('p_bo') && shang.includes('p_yinxu') && shang.includes('p_muye'));
  assert.ok(!shang.includes('p_mingtiao'), '鸣条 is 夏, not mixed into 商');
  s.year = -1700;
  const xia = A.csmapVisible(s).map((x) => x.id);
  assert.ok(xia.includes('p_mingtiao') && xia.includes('p_yangcheng'));
  assert.ok(!xia.includes('p_bo') && !xia.includes('p_yinxu'));
  s.year = -900;
  const xz = A.csmapVisible(s).map((x) => x.id);
  assert.ok(xz.includes('p_hao'));
  assert.ok(!xz.includes('p_muye'), '牧野 stays in 商 even if year sits on 西周 boundary');
});

test('timeline ticks sit on the year scale and follow the current era', () => {
  const A = make();
  const y0 = A.CSMAP_Y0, y1 = A.CSMAP_Y1, span = y1 - y0;
  const htmlTicks = A.csmapTickHtml({year: -1310});
  const shang = A.CSMAP_ERAS.filter((e) => e.k === 'shang')[0];
  const xia = A.CSMAP_ERAS.filter((e) => e.k === 'xia')[0];
  const wantShang = ((shang.y0 - y0) / span * 100).toFixed(2);
  const wantXia = ((xia.y0 - y0) / span * 100).toFixed(2);
  assert.match(htmlTicks, new RegExp('left:' + wantShang + '%'));
  assert.match(htmlTicks, new RegExp('left:' + wantXia + '%'));
  assert.ok(Math.abs(+wantShang - +wantXia) > 5, '夏 and 商 are not equally spaced');
  assert.match(htmlTicks, /class="[^"]*on[^"]*"[^>]*>商/);
  assert.match(htmlTicks, /data-y="-1600"/);
  assert.match(htmlTicks, /data-y="-1046"/);
  const atQin = A.csmapTickHtml({year: -221});
  assert.match(atQin, /class="[^"]*on[^"]*"[^>]*>秦</);
  assert.doesNotMatch(atQin, /class="[^"]*on[^"]*"[^>]*>西汉</);
  assert.doesNotMatch(atQin, /class="[^"]*on[^"]*"[^>]*>东汉</);
  const atHan = A.csmapTickHtml({year: 100});
  assert.match(atHan, /class="[^"]*on[^"]*"[^>]*>东汉</);
  assert.doesNotMatch(atHan, /class="[^"]*on[^"]*"[^>]*>秦</);
  const atXiHan = A.csmapTickHtml({year: -100});
  assert.match(atXiHan, /class="[^"]*on[^"]*"[^>]*>西汉</);
});

test('detail card can be closed from the button, a blank map click, or the same point again', () => {
  assert.match(extractFn('csmapDrawCard'), /csmapClose/);
  assert.match(extractFn('csmapDrawCard'), /csmapGuardLayer/);
  assert.match(extractFn('csmapOnMarkerClick'), /CS_SEL===id&&!CS_LINK_ON/);
  assert.match(extractFn('csmapClose'), /csmapSelect\(null\)/);
  assert.match(html, /if\(CS_SEL\|\|CS_EDIT\|\|CS_LINK_ON\)csmapClose\(\)/);
  assert.match(extractFn('csmapCardHtml'), /cs-card-hd/);
  assert.match(extractFn('csmapCardHtml'), /cs-card-bd/);
  assert.match(extractFn('csmapFormHtml'), /cs-card-hd/);
  assert.match(html, /z-index:20/);
  assert.match(html, /#cs_cardClose,#cs_formCancel\{min-width:44px/);
});

test('merge by id keeps newer edits and extra local points for sync', () => {
  const A = make();
  const a = A.csmapBoot(null);
  const b = A.normCsmap(JSON.parse(JSON.stringify(a)));
  a.at = '2026-12-05T12:00:00.000Z';
  b.at = '2026-12-01T00:00:00.000Z';
  a.points = a.points.map((x) => x.id === 'p_changan' ? Object.assign({}, x, {intro: '本地改过', upd: '2099-12-05T12:00:00.000Z'}) : x);
  b.points = b.points.concat([A.csmapNormPoint({id: 'p_user', place: '用户点', y: 650, lat: 30, lng: 120, at: '2026-12-01T00:30:00.000Z', upd: '2026-12-01T00:30:00.000Z'})]);
  const m = A.mergeCsmap(a, b);
  const ch = m.points.filter((x) => x.id === 'p_changan')[0];
  const user = m.points.filter((x) => x.id === 'p_user')[0];
  assert.equal(ch.intro, '本地改过');
  assert.equal(user.place, '用户点');
  assert.equal(m.year, -221);
  assert.equal(A.csmapHasExtra({csmap: a}, {csmap: b}), true);
  assert.equal(A.csmapHasExtra({csmap: b}, {csmap: a}), true, 'cloud-only user point also counts as extra on the other side via localHasExtra of b vs a');
  assert.equal(A.csmapHasExtra({csmap: a}, {csmap: a}), false);
});

test('add / edit form fields change with type', () => {
  const A = make();
  const person = A.csmapFormHtml({kind: 'person', layers: ['person'], place: '', people: '', intro: '', exam: '', memo: '', q: '', period: '春秋', y: -679, lat: 36.8, lng: 118.3, at: ''}, {lat: 36.8, lng: 118.3});
  assert.match(person, /已在地图上选定位置/);
  assert.match(person, />姓名</);
  assert.match(person, />身份</);
  assert.match(person, />相关事件</);
  assert.doesNotMatch(person, /交战双方/);
  const battle = A.csmapFormHtml({kind: 'battle', layers: ['battle'], place: '', people: '', intro: '', exam: '', memo: '', q: '', period: '战国', y: -260, lat: 35, lng: 112, at: ''}, {lat: 35, lng: 112});
  assert.match(battle, />战役名</);
  assert.match(battle, />交战双方</);
  assert.match(battle, />结果</);
  assert.match(battle, />主将</);
  const capital = A.csmapFormHtml({kind: 'capital', layers: ['capital'], place: '', people: '', intro: '', exam: '', memo: '', q: '', period: '西周', y: -1046, lat: 34, lng: 108, at: ''}, {lat: 34, lng: 108});
  assert.match(capital, />都城名</);
  assert.match(capital, />今地</);
  const eventF = A.csmapFormHtml({kind: 'event', layers: ['event'], place: '', y: -770, period: '春秋', lat: 34, lng: 112, at: ''}, {lat: 34, lng: 112});
  assert.match(eventF, />事件名</);
  const land = A.csmapFormHtml({kind: 'landmark', layers: ['landmark'], place: '', y: -256, period: '战国', lat: 31, lng: 103, at: ''}, {lat: 31, lng: 103});
  assert.match(land, />是什么 \/ 作用</);
  const fields = A.csmapKindFields('person').map((f) => f[0]);
  assert.ok(fields.includes('place') && fields.includes('role') && fields.includes('ev'));
  assert.doesNotMatch(extractFn('csmapFormHtml'), /经度|纬度|longitude|latitude|lng" placeholder/i);
  assert.match(extractFn('csmapDel'), /confirm\(/);
  assert.match(html, /相关真题（选填）/);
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

test('UI has add / era slider below the map / layer toggles, name labels and arrows', () => {
  const tab = html.slice(html.indexOf('id="t-csmap"'), html.indexOf('id="t-settings"'));
  assert.ok(tab.includes('id="cs_add"') && tab.includes('添加'));
  assert.ok(tab.indexOf('id="cs_stage"') < tab.indexOf('id="cs_year"'), 'slider is below the map stage');
  assert.ok(tab.includes('id="cs_layers"') && tab.includes('都城') === false, 'layer labels are drawn in JS');
  assert.match(html, /都城/);
  assert.match(html, /标志建筑/);
  assert.match(extractFn('csmapIcon'), /cs-lab/);
  assert.match(extractFn('csmapRefreshMap'), /csmapAddLinkLine|csmapAddArrow/);
  assert.match(html, /function csmapAddArrow/);
  assert.match(extractFn('csmapDrawChrome'), /aria-pressed/);
  assert.match(extractFn('csmapDrawChrome'), /cs-layers-lab/);
  assert.match(extractFn('csmapBindUi'), /data-cs-layer/);
  assert.match(extractFn('csmapBindUi'), /s\.layers\[k\]=!s\.layers\[k\]/);
  assert.match(extractFn('csmapRefreshMap'), /!ids\[oid\]/);
  const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
  assert.match(css, /html\[data-theme="dark"\] \.cs-layers button\.on/);
  assert.match(css, /\.cs-layers button\.on\{background:var\(--acc\)/);
});

test('each era has an event chronicle drawn from the study notes', () => {
  const notesPath = path.join(root, 'csmap-era-notes.json');
  assert.ok(fs.existsSync(notesPath));
  const notes = JSON.parse(fs.readFileSync(notesPath, 'utf8'));
  const A = make();
  A.CSMAP_ERAS.forEach((e) => {
    assert.ok(notes[e.k], 'missing notes for ' + e.k);
  });
  assert.ok(notes.xia.tl.includes('商汤灭夏（鸣条之战）'));
  assert.ok(notes.shang.tl.includes('盘庚迁殷') && notes.shang.tl.includes('武丁中兴'));
  assert.ok(notes.shang.ev.some((x) => /伊尹/.test(x.h + x.t)));
  assert.ok(notes.shang.ev.some((x) => /司母戊鼎/.test(x.t)));
  assert.ok(!notes.shang.tl.join().includes('鸣条'), '鸣条 stays in 夏');
  assert.ok(notes.qin.tl.includes('大泽乡起义') && notes.xihan.tl.includes('王莽篡汉') && notes.donghan.tl.includes('光武中兴'));
  assert.ok(notes.tang.todo && notes.qing.todo && notes.sanguo.todo);
  assert.match(html, /id="cs_eraNote"/);
  assert.match(html, /function csmapWarmEraNotes/);
  assert.match(html, /csmap-era-notes\.json/);
  assert.match(extractFn('csmapDrawChrome'), /csmapEraNoteHtml/);
  const src =
    'function esc(s){return String(s==null?"":s)}' +
    'var CSMAP_Y1=2026,CS_ERA_NOTES=' + JSON.stringify(notes) + ';' +
    extractFn('csmapEraYearSpan') + extractFn('csmapEraTlHtml') + extractFn('csmapEraNoteHtml') +
    'return {html:function(era){return csmapEraNoteHtml(era)}};';
  const R = new Function(src)();
  const shang = R.html(A.CSMAP_ERAS.filter((e) => e.k === 'shang')[0]);
  assert.match(shang, /商（约公元前1600年～公元前1046年）/);
  assert.match(shang, /商朝事件记/);
  assert.match(shang, /盘庚迁殷/);
  assert.doesNotMatch(shang, /鸣条/);
  const xia = R.html(A.CSMAP_ERAS.filter((e) => e.k === 'xia')[0]);
  assert.match(xia, /夏朝事件记/);
  assert.match(xia, /鸣条之战/);
  const tang = R.html(A.CSMAP_ERAS.filter((e) => e.k === 'tang')[0]);
  assert.match(tang, /待补/);
  const xihan = R.html(A.CSMAP_ERAS.filter((e) => e.k === 'xihan')[0]);
  assert.match(xihan, /王莽篡汉/);
  assert.doesNotMatch(xihan, /光武中兴/);
  const donghan = R.html(A.CSMAP_ERAS.filter((e) => e.k === 'donghan')[0]);
  assert.match(donghan, /光武中兴/);
  assert.doesNotMatch(donghan, /王莽篡汉/);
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
  assert.match(html, /csmap-presets\.json/);
  assert.match(html, /function csmapWarmPresets/);
  assert.ok(fs.existsSync(path.join(root, 'csmap-presets.json')));
});

test('0313 ships a companion panel for the period list, era zoom, and jump links', () => {
  const panelPath = path.join(root, 'csmap-panel.js');
  assert.ok(fs.existsSync(panelPath));
  const panel = fs.readFileSync(panelPath, 'utf8');
  assert.match(html, /function csmapLoadPanel/);
  assert.match(html, /csmap-panel\.js/);
  assert.match(extractFn('csmapEnter'), /csmapLoadPanel\(\)/);
  assert.match(html, /所属朝代/);
  assert.match(extractFn('csmapFormHtml'), /cs_f_period/);
  assert.match(extractFn('csmapBlank'), /period:era\?era\.n:''/);
  const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
  assert.match(css, /\.cs-list\{/);
  assert.match(css, /\.cs-golink/);
  assert.match(css, /#t-csmap\.cs-list-open \.cs-list/);
  assert.match(css, /#cs_listTog\{display:inline-flex\}/);
  assert.match(html, /{ver:2026120313,/);
  assert.doesNotMatch(html, /真题对接错题本/);
  assert.doesNotMatch(panel, /startSession|matchErr|data-cs-q|打开错题/);
});

test('panel linkifies other place names and lists user points in the era chronicle', () => {
  const A = make();
  const pack = A.csmapBoot(null);
  const panel = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
  const boot = new Function('pack',
    'function $(id){return null}' +
    'function esc(s){return String(s==null?"":s)}' +
    'function csmapGet(){return S.csmap}' +
    'function csmapLivePoints(o){return ((o||S.csmap).points||[]).filter(function(p){return p&&!p.del})}' +
    'function csmapKindOf(p){return (p&&p.kind)||((p&&p.layers&&p.layers[0])||"")}' +
    'function csmapInEra(p,era){if(!era)return true;var pe=null,i,e,period=String(p&&p.period||"").trim();for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(e.n===period||e.short===period){pe=e;break}}if(pe)return pe.k===era.k;var y=+p.y;return y>=era.y0&&y<=era.y1}' +
    'function csmapEraOf(y){y=+y;var i,e,best=CSMAP_ERAS[0];for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)best=e}return best}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){}function csmapEnter(){}' +
    'function csmapEnsureMap(){return Promise.resolve()}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_MAP=null,csmapPanelBoot=null,S={csmap:pack},CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panel +
    ';return csmapPanelBoot;'
  )(pack);
  assert.equal(typeof boot, 'function');
  assert.equal(typeof boot.linkify, 'function');
  const yin = pack.points.filter((p) => p.place === '殷墟')[0];
  const ming = pack.points.filter((p) => p.place === '鸣条')[0];
  const bo = pack.points.filter((p) => p.place === '亳')[0];
  const idx = {map: {'殷墟': yin, '鸣条': ming, '亳': bo}, names: ['殷墟', '鸣条', '亳']};
  const htmlNote = boot.linkify('盘庚迁殷墟，商汤都亳，又提到鸣条之战', idx);
  assert.match(htmlNote, /data-cs-go="[^"]+"[^>]*>殷墟</);
  assert.match(htmlNote, /data-cs-go="[^"]+"[^>]*>亳</);
  assert.match(htmlNote, /data-cs-go="[^"]+"[^>]*>鸣条</);
  const self = boot.linkify('殷墟出土甲骨文', idx, yin.id);
  assert.doesNotMatch(self, /data-cs-go/);
  assert.match(self, /殷墟出土甲骨文/);
  const shang = A.CSMAP_ERAS.filter((e) => e.k === 'shang')[0];
  assert.equal(boot.userPoints(shang, pack).length, 0);
  pack.points.push({id: 'u_demo', place: '毫邑纪事', period: '商', y: -1500, layers: ['event'], kind: 'event', lat: 34.7, lng: 113.6, del: false});
  const mine = boot.userPoints(shang, pack);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].place, '毫邑纪事');
  const xia = A.CSMAP_ERAS.filter((e) => e.k === 'xia')[0];
  assert.equal(boot.userPoints(xia, pack).length, 0);
});

test('layer filter uses kind only, so capitals and people no longer appear together', () => {
  const A = make();
  const s = A.csmapBoot(null);
  s.eraOnly = false;
  s.layers = A.csmapDefLayers();
  Object.keys(s.layers).forEach((k) => { s.layers[k] = (k === 'person'); });
  const person = A.csmapVisible(s);
  const names = person.map((p) => p.place);
  assert.ok(names.includes('管仲') && names.includes('齐桓公'));
  assert.ok(!names.includes('临淄') && !names.includes('亳') && !names.includes('殷墟'));
  assert.ok(person.every((p) => A.csmapKindOf(p) === 'person'));
  Object.keys(s.layers).forEach((k) => { s.layers[k] = (k === 'capital'); });
  const caps = A.csmapVisible(s);
  const cn = caps.map((p) => p.place);
  assert.ok(cn.includes('临淄') && cn.includes('亳'));
  assert.ok(!cn.includes('管仲') && !cn.includes('齐桓公'));
  assert.ok(caps.every((p) => A.csmapKindOf(p) === 'capital'));
  s.points.push({id: 'stale_cap', place: '临淄旧数据', period: '春秋', y: -679, kind: 'capital', layers: ['capital', 'person'], lat: 36.8, lng: 118.3});
  s.layers = {person: true, capital: false, event: false, landmark: false, battle: false};
  assert.ok(!A.csmapVisible(s).some((p) => p.id === 'stale_cap'), 'stale multi-tag capital stays hidden on 人物');
  s.layers.person = false;
  s.layers.capital = true;
  assert.ok(A.csmapVisible(s).some((p) => p.id === 'stale_cap'), 'stale multi-tag capital still shows on 都城 by kind');
});

test('春秋五霸 are independent person points with both traditional lists chained', () => {
  const A = make();
  const s = A.csmapBoot(null);
  const by = Object.fromEntries(s.points.map((p) => [p.id, p]));
  ['p_huan', 'p_xiang', 'p_wen', 'p_mu', 'p_zhuang', 'p_helu', 'p_goujian'].forEach((id) => {
    assert.ok(by[id] && by[id].kind === 'person' && A.csmapKindOf(by[id]) === 'person', id);
  });
  function has(a, b) {
    return s.links.some((l) => !l.del && l.a === a && l.b === b && l.kind === 'seq');
  }
  assert.ok(has('p_huan', 'p_xiang') && has('p_xiang', 'p_wen') && has('p_wen', 'p_mu') && has('p_mu', 'p_zhuang'), '说法一 time order');
  assert.ok(has('p_huan', 'p_wen') && has('p_wen', 'p_zhuang') && has('p_zhuang', 'p_helu') && has('p_helu', 'p_goujian'), '说法二');
  const ofHuan = A.csmapLinksOf('p_huan', s).filter((l) => !l.del && l.kind === 'seq');
  const next = ofHuan.map((l) => A.csmapOther(l, 'p_huan')).sort();
  assert.deepEqual(next, ['p_wen', 'p_xiang']);
  assert.ok(s.links.some((l) => l.a === 'p_xinzheng' && l.b === 'p_handan'), '秦灭六国 starts 韩→赵');
  const pack = JSON.parse(fs.readFileSync(path.join(root, 'csmap-presets.json'), 'utf8'));
  pack.points.forEach((pt) => {
    assert.deepEqual(pt.layers, [pt.kind], pt.place);
  });
});


function loadPanel(A, pack) {
  const panel = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'csmap-era-notes.json'), 'utf8'));
  return new Function('pack', 'notes',
    'function $(id){return null}' +
    'function esc(s){return String(s==null?"":s)}' +
    'function csmapGet(){return S.csmap}' +
    'function csmapLivePoints(o){return ((o||S.csmap).points||[]).filter(function(p){return p&&!p.del})}' +
    'function csmapKindOf(p){return (p&&p.kind)||((p&&p.layers&&p.layers[0])||"")}' +
    'function csmapInEra(p,era){if(!era)return true;var pe=null,i,e,period=String(p&&p.period||"").trim();for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(e.n===period||e.short===period){pe=e;break}}if(pe)return pe.k===era.k;var y=+p.y;return y>=era.y0&&y<=era.y1}' +
    'function csmapEraOf(y){y=+y;var i,e,best=CSMAP_ERAS[0];for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)best=e}return best}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){}function csmapEnter(){}' +
    'function csmapEnsureMap(){return Promise.resolve()}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_MAP=null,csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panel +
    ';return csmapPanelBoot;'
  )(pack, notes);
}

test('sidebar list defaults to one type and can multi-select', () => {
  const A = make();
  const s = A.csmapBoot(null);
  s.year = -650;
  s.eraOnly = true;
  const boot = loadPanel(A, s);
  const def = boot.defListKinds();
  assert.equal(def.person, true);
  assert.equal(def.event, false);
  assert.equal(def.capital, false);
  const people = boot.listPoints(s, def);
  assert.ok(people.length >= 6);
  assert.ok(people.every((p) => A.csmapKindOf(p) === 'person'));
  assert.ok(people.some((p) => p.place === '齐桓公'));
  assert.ok(!people.some((p) => p.place === '临淄'), 'capitals stay out of the 人物 list');
  const evChunqiu = boot.listPoints(s, {event: true});
  assert.equal(evChunqiu.length, 0);
  s.year = 750;
  const evTang = boot.listPoints(s, {event: true});
  assert.ok(evTang.length >= 1);
  assert.ok(evTang.every((p) => A.csmapKindOf(p) === 'event'));
  assert.ok(evTang.some((p) => p.place === '扬州' || p.place === '广州'));
  const mix = boot.listPoints(s, {person: true, event: true});
  assert.ok(mix.every((p) => p.kind === 'person' || p.kind === 'event'));
  assert.ok(mix.some((p) => p.kind === 'event') && mix.some((p) => p.kind === 'person') || mix.length >= 1);
  const panel = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
  assert.match(panel, /cs_listKinds/);
  assert.match(css, /\.cs-list-kinds/);
  assert.match(panel, /请选择要查看的类型，可多选/);
});

test('nearby or identical points cluster then spider apart', () => {
  const A = make();
  const s = A.csmapBoot(null);
  const boot = loadPanel(A, s);
  const same = [{id: 'a', lat: 36.8, lng: 118.3}, {id: 'b', lat: 36.8, lng: 118.3}, {id: 'c', lat: 40, lng: 116}];
  const g = boot.clusterByPx(same, function (p) { return {x: p.lng * 10, y: p.lat * 10}; }, 28);
  const sizes = g.map((x) => x.pts.length).sort();
  assert.deepEqual(sizes, [1, 2]);
  const off = boot.spiderOffsets(3, false);
  assert.equal(off.length, 3);
  const keys = off.map((o) => o.x.toFixed(2) + ',' + o.y.toFixed(2));
  assert.equal(new Set(keys).size, 3);
  const d01 = Math.hypot(off[0].x - off[1].x, off[0].y - off[1].y);
  const d12 = Math.hypot(off[1].x - off[2].x, off[1].y - off[2].y);
  assert.ok(d01 > 30 && d12 > 30, 'spider arms stay clickably apart');
  const two = boot.spiderOffsets(2, true);
  assert.ok(Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y) >= 52);
  const panel = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
  assert.match(panel, /decorateOverlap/);
  assert.match(panel, /cs-cluster/);
  assert.match(css, /\.cs-pin\.cs-cluster/);
  assert.match(css, /\.cs-lab\.l/);
});

test('era chronicle edits persist on csmap state and leave presets intact', () => {
  const A = make();
  const notesPath = path.join(root, 'csmap-era-notes.json');
  const before = fs.readFileSync(notesPath, 'utf8');
  const s = A.csmapBoot(null);
  s.notes = {xia: {at: '2026-12-04T02:50:00.000Z', title: '夏朝（我改过）', tlName: '夏朝事件记', tl: ['禹传启'], ev: [{h: '家天下', t: '我写的概述'}], todo: false}};
  const n = A.normCsmap(s);
  assert.equal(n.notes.xia.title, '夏朝（我改过）');
  const cloud = A.normCsmap({seeded: true, at: '2026-12-04T02:40:00.000Z', notes: {qin: {at: '2026-12-04T02:40:00.000Z', title: '秦', ev: [{h: '统一', t: '云端'}]}}});
  const m = A.mergeCsmap(n, cloud);
  assert.equal(m.notes.xia.title, '夏朝（我改过）');
  assert.equal(m.notes.qin.title, '秦');
  const olderXia = A.normCsmap({at: '2026-12-04T03:00:00.000Z', notes: {xia: {at: '2026-12-04T03:00:00.000Z', title: '更新的夏', ev: []}}});
  const m2 = A.mergeCsmap(n, olderXia);
  assert.equal(m2.notes.xia.title, '更新的夏');
  assert.equal(A.csmapHasExtra({csmap: n}, {csmap: cloud}), true);
  assert.equal(A.csmapHasExtra({csmap: n}, {csmap: n}), false);
  const boot = loadPanel(A, n);
  const xia = A.CSMAP_ERAS.filter((e) => e.k === 'xia')[0];
  const eff = boot.effectiveNote(xia);
  assert.equal(eff.title, '夏朝（我改过）');
  assert.equal(eff.ev[0].t, '我写的概述');
  assert.match(eff.tl.join(), /禹传启/);
  const pre = boot.presetNote(xia);
  assert.ok(pre.tl.includes('商汤灭夏（鸣条之战）'));
  assert.notEqual(pre.title, eff.title);
  const after = fs.readFileSync(notesPath, 'utf8');
  assert.equal(after, before, 'preset file must stay untouched');
  assert.match(before, /商汤灭夏（鸣条之战）/);
  const reset = A.normCsmap({at: '2026-12-04T04:00:00.000Z', notes: {xia: {del: true, at: '2026-12-04T04:00:00.000Z'}}});
  const m3 = A.mergeCsmap(n, reset);
  assert.equal(m3.notes.xia.del, true);
  n.notes.xia.del = true;
  const boot2 = loadPanel(A, n);
  const eff2 = boot2.effectiveNote(xia);
  assert.ok(eff2.tl.includes('商汤灭夏（鸣条之战）'), 'restore falls back to preset');
  const panel = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
  assert.match(panel, /cs_noteEdit/);
  assert.match(panel, /cs_noteSave/);
  assert.match(panel, /恢复预置/);
  assert.match(html, /notes:o\.notes&&typeof o\.notes/);
});
