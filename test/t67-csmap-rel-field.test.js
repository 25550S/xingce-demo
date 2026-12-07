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
      'csmapKindFields', 'csmapFieldHtml', 'csmapCardFields', 'csmapFormHtml', 'csmapCardHtml', 'csmapReadForm',
      'csmapPeriodEra', 'csmapInEra', 'csmapTickHtml', 'csmapClose', 'csmapOnMarkerClick'].map((n) => extractFn(n)).join('') +
    'return {CSMAP_LAYERS:CSMAP_LAYERS,CSMAP_ERAS:CSMAP_ERAS,CSMAP_Y0:CSMAP_Y0,CSMAP_Y1:CSMAP_Y1,CSMAP_DEF_Y:CSMAP_DEF_Y,CSMAP_SEED:CSMAP_SEED,csmapEraOf:csmapEraOf,csmapClampY:csmapClampY,csmapKindOf:csmapKindOf,csmapPresets:csmapPresets,normCsmap:normCsmap,csmapBoot:csmapBoot,csmapApplySeed:csmapApplySeed,mergeCsmap:mergeCsmap,csmapLivePoints:csmapLivePoints,csmapLiveLinks:csmapLiveLinks,csmapLiveCount:csmapLiveCount,csmapHasExtra:csmapHasExtra,csmapVisible:csmapVisible,csmapPeriodEra:csmapPeriodEra,csmapInEra:csmapInEra,csmapTickHtml:csmapTickHtml,csmapOnMarkerClick:csmapOnMarkerClick,csmapLinksOf:csmapLinksOf,csmapOther:csmapOther,csmapPinColor:csmapPinColor,csmapNormPoint:csmapNormPoint,csmapNormLink:csmapNormLink,csmapUpgradePoint:csmapUpgradePoint,csmapDefLayers:csmapDefLayers,csmapKindFields:csmapKindFields,csmapFormHtml:csmapFormHtml,csmapCardHtml:csmapCardHtml,csmapReadForm:csmapReadForm,csmapLayerSet:csmapLayerSet};';
  return new Function(src)();
}

function loadPanel(A, state, hooks) {
  hooks = hooks || {};
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'csmap-era-notes.json'), 'utf8'));
  const dom = hooks.dom || {};
  return new Function('pack', 'notes', 'dom', 'A',
    'function $(id){return dom[id]||null}' +
    'function esc(s){return String(s==null?"":s)}' +
    'function toast(m){dom._toast=m}' +
    'function uid(){return "id_"+Math.random().toString(36).slice(2)}' +
    'function csmapGet(){return S.csmap}' +
    'function csmapSave(){dom._saved=(dom._saved||0)+1;S.csmap.at=csmapNow()}' +
    'function csmapClampY(y){y=+y;if(!isFinite(y))return -221;return Math.max(-3000,Math.min(2026,Math.round(y)))}' +
    'function csmapLivePoints(o){return ((o||S.csmap).points||[]).filter(function(p){return p&&!p.del})}' +
    'function csmapLiveLinks(o){return ((o||S.csmap).links||[]).filter(function(l){return l&&!l.del})}' +
    'function csmapKindOf(p){return (p&&p.kind)||((p&&p.layers&&p.layers[0])||"")}' +
    'function csmapDefLayers(){return{person:true,event:true,landmark:true,battle:true,capital:true}}' +
    'function csmapNormLink(x){if(!x||!x.a||!x.b||x.a===x.b)return null;var d=x.dir==="ab"||x.dir==="ba"||x.dir==="both"?x.dir:"ab";return{id:x.id||uid(),a:String(x.a),b:String(x.b),note:String(x.note||""),kind:x.kind||"rel",dir:d,at:x.at||"",upd:x.upd||"",del:!!x.del}}' +
    'function csmapEraOf(y){y=+y;var i,e,best=CSMAP_ERAS[0];for(i=0;i<CSMAP_ERAS.length;i++){e=CSMAP_ERAS[i];if(y>=e.y0&&y<=e.y1)return e;if(Math.abs((e.y0+e.y1)/2-y)<Math.abs((best.y0+best.y1)/2-y))best=e}return best}' +
    'function csmapInEra(){return true}' +
    'function csmapVisible(s){return csmapLivePoints(s)}' +
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}' +
    'function csmapLinksOf(id,state){return csmapLiveLinks(state).filter(function(l){return l.a===id||l.b===id})}' +
    'function csmapOther(link,id){return link.a===id?link.b:link.a}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){dom._drewCard=1}function csmapRefreshMap(){dom._refreshed=1}' +
    'function csmapEnter(){}function csmapEnsureMap(){return Promise.resolve()}function yearRangeLab(){return ""}function kindName(){return ""}' +
    'function csmapNow(){return "2026-12-04T00:00:00.000Z"}' +
    'var csmapFormHtml=A.csmapFormHtml;' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_FOCUS_LINK=null,CS_FOCUS_CHAIN=null,CS_MAP=null,CS_LAYER=null,CS_LINES=null,CS_TILES=[],csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    extractFn('csmapReadForm') + ';' +
    extractFn('csmapCardFields') + ';' +
    extractFn('csmapCardHtml') + ';' +
    panelSrc +
    ';return {boot:csmapPanelBoot,S:S,dom:dom,csmapFormHtml:csmapFormHtml,csmapCardHtml:csmapCardHtml,csmapReadForm:csmapReadForm};'
  )(state, notes, dom, A);
}

const KINDS = ['person', 'event', 'landmark', 'battle', 'capital'];

test('APP_VER 2026120701 changelog includes 相关可编辑; HTML under 1MB', () => {
  assert.equal(appVer.appVer, 2026120701);
  assert.match(html, /var APP_VER=2026120701;/);
  assert.match(html, /相关可编辑/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('edit form shows a visible 相关 field for every kind, prefilled, never hidden', () => {
  assert.match(panelSrc, /相关<input id="cs_f_rel"/);
  assert.doesNotMatch(panelSrc, /if\(it\.rel\)repl\+='<input type="hidden" id="cs_f_rel"/);
  const A = make();
  const state = A.normCsmap({year: -650, points: [], links: [], layers: A.csmapDefLayers()});
  const {csmapFormHtml} = loadPanel(A, state);
  KINDS.forEach(function (kind) {
    const it = {
      id: 'n1', kind: kind, layers: [kind], place: '示例', people: '', intro: '', exam: '', memo: '', q: '某卷题1',
      period: '春秋', y: -650, lat: 36.8, lng: 118.3, rel: '管仲、临淄'
    };
    const h = csmapFormHtml(it, {lat: 36.8, lng: 118.3});
    assert.match(h, /<label[^>]*>相关<input id="cs_f_rel"/, kind + ' has visible 相关');
    assert.match(h, /id="cs_f_rel" value="管仲、临淄"/, kind + ' prefills rel');
    assert.doesNotMatch(h, /<input type="hidden" id="cs_f_rel"/, kind + ' rel is not hidden');
    assert.match(h, /id="cs_f_q"/, kind + ' keeps 相关真题');
    const empty = csmapFormHtml(Object.assign({}, it, {rel: undefined}), {lat: 36.8, lng: 118.3});
    assert.match(empty, /<label[^>]*>相关<input id="cs_f_rel" value=""/, kind + ' still shows empty 相关');
  });
});

test('csmapReadForm keeps handwritten 相关 and can clear it; 相关真题 stays separate', () => {
  const A = make();
  const state = A.normCsmap({year: -650, points: [], links: [], layers: A.csmapDefLayers()});
  const dom = {
    cs_f_place: {value: '齐桓公'},
    cs_f_rel: {value: '管仲，临淄，我补的人名'},
    cs_f_q: {value: '某卷题1'},
    cs_f_year: {value: '-685'},
    cs_f_period: {value: '春秋'}
  };
  const {csmapReadForm} = loadPanel(A, state, {dom: dom});
  const it = csmapReadForm({id: 'huan', kind: 'person', layers: ['person']});
  assert.equal(it.rel, '管仲、临淄、我补的人名');
  assert.equal(it.q, '某卷题1');
  dom.cs_f_rel.value = '  ';
  const cleared = csmapReadForm({id: 'huan', kind: 'person', layers: ['person'], rel: '旧'});
  assert.equal(cleared.rel, undefined);
  assert.equal(cleared.q, '某卷题1');
});

test('card shows 相关 (not hidden 相关点) and matching names stay linkifiable', () => {
  assert.match(panelSrc, /function swapRelBlock/);
  assert.doesNotMatch(panelSrc, /rel\.style\.display='none'/);
  assert.match(panelSrc, /if\(\/口诀\|相关真题\|常考问法\/\.test\(lab\)\)continue/);
  const A = make();
  const points = [
    {id: 'huan', place: '齐桓公', y: -685, lat: 36.8, lng: 118.3, kind: 'person', layers: ['person'], period: '春秋', rel: '管仲、临淄、我补的人名', q: '某卷题1'},
    {id: 'guan', place: '管仲', y: -685, lat: 36.7, lng: 118.2, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'linzi', place: '临淄', y: -685, lat: 36.8, lng: 118.3, kind: 'capital', layers: ['capital'], period: '春秋'}
  ].map(p => A.csmapNormPoint(p));
  const links = [A.csmapNormLink({id: 'l1', a: 'huan', b: 'guan', note: '辅佐', kind: 'seq', dir: 'ab'})];
  const state = A.normCsmap({year: -650, points, links, layers: A.csmapDefLayers()});
  const {csmapCardHtml, boot, S} = loadPanel(A, state);
  KINDS.forEach(function (kind) {
    const p = Object.assign({}, points[0], {kind: kind, layers: [kind]});
    const h = csmapCardHtml(p);
    assert.match(h, /<div class="cs-k">相关<\/div><div class="cs-v">管仲、临淄、我补的人名<\/div>/, kind + ' card shows 相关');
    assert.doesNotMatch(h, /相关点/, kind + ' does not keep 相关点 label');
    assert.doesNotMatch(h, /display:\s*none/, kind + ' 相关 is not hidden');
    assert.match(h, /相关真题/, kind + ' still has 相关真题 when q is set');
  });
  const linked = boot.linkify('管仲、临淄、我补的人名', null, 'huan');
  assert.match(linked, /data-cs-go="guan"[^>]*>管仲</);
  assert.match(linked, /data-cs-go="linzi"[^>]*>临淄</);
  assert.match(linked, /我补的人名/);
  assert.doesNotMatch(linked, /data-cs-go="[^"]+">我补的人名</);
  const qHtml = boot.linkify ? boot.linkify : null;
  // 相关真题 is skipped by enhanceCard; source still has the skip, and q is a separate .cs-v
  const card = csmapCardHtml(S.csmap.points.find(p => p.id === 'huan'));
  assert.match(card, /<div class="cs-k">相关真题<\/div><div class="cs-v">某卷题1<\/div>/);
});

test('creating 联系 auto-adds names without wiping handwritten 相关; deleting a link drops only that auto name', () => {
  const A = make();
  const points = [
    {id: 'huan', place: '齐桓公', y: -685, lat: 36.8, lng: 118.3, kind: 'person', layers: ['person'], period: '春秋', rel: '我补的人名'},
    {id: 'guan', place: '管仲', y: -685, lat: 36.7, lng: 118.2, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'linzi', place: '临淄', y: -685, lat: 36.8, lng: 118.3, kind: 'capital', layers: ['capital'], period: '春秋'},
    {id: 'song', place: '宋襄公', y: -650, lat: 34.4, lng: 115.6, kind: 'person', layers: ['person'], period: '春秋'}
  ].map(p => A.csmapNormPoint(p));
  const state = A.normCsmap({year: -650, points, links: [], layers: A.csmapDefLayers()});
  const {boot, S} = loadPanel(A, state);
  const huan = () => S.csmap.points.find(p => p.id === 'huan');
  assert.equal(huan().rel, '我补的人名');
  boot.upsertDirectedLink('huan', 'guan', 'ab', '辅佐');
  boot.upsertDirectedLink('huan', 'linzi', 'ab', '都城');
  assert.deepEqual(boot.relList(huan()), ['我补的人名', '管仲', '临淄']);
  boot.syncRelForLink('huan', 'guan', false);
  assert.deepEqual(boot.relList(huan()), ['我补的人名', '临淄']);
  assert.ok(!boot.relList(huan()).includes('管仲'));
  // empty replace of remaining 联系 also drops only auto names
  const linzi = S.csmap.points.find(p => p.id === 'linzi');
  // linzi got 齐桓公 auto-added; give it a handwritten name too
  boot.addRelName(linzi, '我写的今地');
  boot.runDirectedContacts('', {anchor: huan(), replace: true, replaceForId: 'huan'});
  assert.deepEqual(boot.relList(huan()), ['我补的人名']);
  assert.ok(boot.relList(linzi).includes('我写的今地'));
  assert.ok(!boot.relList(linzi).includes('齐桓公'));
});
