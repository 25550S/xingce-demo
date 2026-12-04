const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));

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
    'function esc(s){return String(s==null?"":s)}' +
    extractVar('CSMAP_LAYERS') + extractVar('CSMAP_ERAS') + extractVar('CSMAP_Y0') +
    ['csmapNow','csmapEraOf','csmapClampY','csmapLayerSet','csmapKindOf','csmapDefLayers','csmapNormLayers',
      'csmapNormPoint','csmapNormLink','csmapMergeById','normCsmap','csmapLivePoints','csmapLiveLinks',
      'csmapLinksOf','csmapOther'].map((n) => extractFn(n)).join('') +
    'return {CSMAP_LAYERS,CSMAP_ERAS,normCsmap,csmapNormPoint,csmapNormLink,csmapLiveLinks,csmapLinksOf,csmapOther,csmapDefLayers};';
  return new Function(src)();
}

function loadPanel(A, state) {
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'csmap-era-notes.json'), 'utf8'));
  let saved = 0;
  const dom = {};
  return new Function('pack', 'notes', 'dom',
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
    'function csmapPoint(id){return csmapLivePoints().filter(function(p){return p.id===id})[0]}function csmapLinksOf(id,state){return csmapLiveLinks(state).filter(function(l){return l.a===id||l.b===id})}function csmapOther(link,id){return link.a===id?link.b:link.a}' +
    'function csmapSelect(){}function csmapDrawChrome(){}function csmapDrawCard(){dom._drewCard=1}function csmapRefreshMap(){dom._refreshed=1}' +
    'function csmapEnter(){}function csmapEnsureMap(){return Promise.resolve()}function yearRangeLab(){return ""}function kindName(){return ""}' +
    'function csmapNow(){return "2026-12-04T00:00:00.000Z"}' +
    'var CS_SEL=null,CS_EDIT=null,CS_LINK_ON=false,CS_FOCUS_LINK=null,CS_FOCUS_CHAIN=null,CS_MAP=null,CS_LAYER=null,CS_LINES=null,CS_TILES=[],csmapPanelBoot=null,CS_ERA_NOTES=notes,S={csmap:pack},CSMAP_Y0=-3000,CSMAP_Y1=2026,CSMAP_LAYERS=' + JSON.stringify(A.CSMAP_LAYERS) + ',CSMAP_ERAS=' + JSON.stringify(A.CSMAP_ERAS) + ';' +
    panelSrc +
    ';return {boot:csmapPanelBoot,S:S,dom:dom};'
  )(state, notes, dom);
}

test('APP_VER 2026120412 under 1MB', () => {
  assert.equal(appVer.appVer, 2026120412);
  assert.match(html, /var APP_VER=2026120412;/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('parseDirectedLines accepts plain > and <> and notes', () => {
  const A = make();
  const state = A.normCsmap({year: -650, points: [], links: []});
  const {boot} = loadPanel(A, state);
  const segs = boot.parseDirectedLines('齐桓公>管仲>齐国\n管仲<>齐桓公\n秦>长平  白起伐赵');
  assert.deepEqual(segs.map(s => [s.a, s.b, s.dir, s.note||'']), [
    ['齐桓公', '管仲', 'ab', ''],
    ['管仲', '齐国', 'ab', ''],
    ['管仲', '齐桓公', 'both', ''],
    ['秦', '长平', 'ab', '白起伐赵']
  ]);
  // -> and → still work
  const segs2 = boot.parseDirectedLines('a->b\na→c');
  assert.equal(segs2.length, 2);
  assert.equal(segs2[0].dir, 'ab');
});

test('编辑联系 save replaces links, updates notes, and persists', () => {
  const A = make();
  const points = [
    {id: 'huan', place: '齐桓公', people: '齐桓公', y: -685, lat: 36.8, lng: 118.3, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'linzi', place: '临淄', y: -685, lat: 36.8, lng: 118.3, kind: 'capital', layers: ['capital'], period: '春秋'},
    {id: 'guan', place: '管仲', people: '管仲', y: -685, lat: 36.7, lng: 118.2, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'song', place: '宋襄公', people: '宋襄公', y: -650, lat: 34.4, lng: 115.6, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'jin', place: '晋文公', people: '晋文公', y: -636, lat: 35.5, lng: 111.5, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'chu', place: '楚庄王', people: '楚庄王', y: -613, lat: 30.5, lng: 114.3, kind: 'person', layers: ['person'], period: '春秋'},
    // duplicate-ish loose match bait: another point whose place contains 齐
    {id: 'qi', place: '齐国', y: -685, lat: 36.5, lng: 117.0, kind: 'capital', layers: ['capital'], period: '春秋'}
  ].map(p => A.csmapNormPoint(p));
  const links = [
    A.csmapNormLink({id: 'l1', a: 'huan', b: 'linzi', note: '齐桓公都临淄', kind: 'seq', dir: 'ab'}),
    A.csmapNormLink({id: 'l2', a: 'huan', b: 'guan', note: '管仲辅佐齐桓公', kind: 'seq', dir: 'ab'}),
    A.csmapNormLink({id: 'l3', a: 'huan', b: 'song', note: '五霸说法一', kind: 'seq', dir: 'ab'}),
    A.csmapNormLink({id: 'l4', a: 'huan', b: 'jin', note: '五霸说法二', kind: 'seq', dir: 'ab'})
  ];
  const state = A.normCsmap({year: -650, eraOnly: true, yearMode: 'era', points, links, layers: A.csmapDefLayers()});
  const {boot, S, dom} = loadPanel(A, state);
  // Prefer anchor even if name could loosely match others
  const text = [
    '齐桓公>临淄  齐桓公都临淄',
    '齐桓公>管仲  管仲辅佐齐桓公',
    '齐桓公>楚庄王  改为楚庄王', // replace 宋襄公 with 楚庄王
    '齐桓公>晋文公  五霸说法二改'
    // 宋襄公 line removed → should soft-delete
  ].join('\n');
  boot.runDirectedContacts(text, {anchor: S.csmap.points.find(p => p.id === 'huan'), replace: true, replaceForId: 'huan'});
  assert.ok(dom._saved >= 1, 'csmapSave must run');
  assert.ok(dom._drewCard, 'card re-rendered');
  assert.ok(dom._refreshed, 'map refreshed');
  const live = S.csmap.links.filter(l => !l.del && (l.a === 'huan' || l.b === 'huan'));
  const others = live.map(l => (l.a === 'huan' ? l.b : l.a)).sort();
  assert.deepEqual(others, ['chu', 'guan', 'jin', 'linzi']);
  assert.ok(!live.some(l => l.a === 'song' || l.b === 'song'), '宋襄公 link removed');
  const chu = live.find(l => l.a === 'chu' || l.b === 'chu');
  assert.equal(chu.note, '改为楚庄王');
  const jin = live.find(l => l.a === 'jin' || l.b === 'jin');
  assert.equal(jin.note, '五霸说法二改');
  // soft-deleted row kept in array for sync
  assert.ok(S.csmap.links.some(l => l.id === 'l3' && l.del), 'removed link soft-deleted for sync');
});

test('showChoices uses cs_contactMsg so 编辑联系 ambiguity is not a silent no-op', () => {
  assert.match(panelSrc, /\$\('cs_contactMsg'\)\|\|\$\('cs_chainMsg'\)/);
  assert.match(panelSrc, /replaceForId/);
  assert.match(panelSrc, /anchor/);
});

test('map 添加 button has visible text color (not blank white pill)', () => {
  assert.match(css, /\.cs-map-actions \.btn\{[^}]*color:var\(--txt\)/);
  assert.match(panelSrc, /cs_add'\)\._csBound=1/);
});

test('编辑联系 save with duplicate names prefers already-linked point', () => {
  const A = make();
  const points = [
    {id: 'huan', place: '齐桓公', people: '齐桓公', y: -685, lat: 36.8, lng: 118.3, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'linzi_old', place: '临淄', y: -679, lat: 36.8, lng: 118.3, kind: 'capital', layers: ['capital'], period: '春秋'},
    {id: 'linzi', place: '临淄', y: -685, lat: 36.81, lng: 118.34, kind: 'capital', layers: ['capital'], period: '春秋'},
    {id: 'guan', place: '管仲', people: '管仲', y: -685, lat: 36.7, lng: 118.2, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'song', place: '宋襄公', people: '宋襄公', y: -650, lat: 34.4, lng: 115.6, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'chu', place: '楚庄王', people: '楚庄王', y: -613, lat: 30.5, lng: 114.3, kind: 'person', layers: ['person'], period: '春秋'}
  ].map(p => A.csmapNormPoint(p));
  const links = [
    A.csmapNormLink({id: 'l1', a: 'huan', b: 'linzi', note: '齐桓公都临淄', kind: 'seq', dir: 'ab'}),
    A.csmapNormLink({id: 'l2', a: 'huan', b: 'guan', note: '管仲辅佐', kind: 'seq', dir: 'ab'}),
    A.csmapNormLink({id: 'l3', a: 'huan', b: 'song', note: '旧', kind: 'seq', dir: 'ab'})
  ];
  const state = A.normCsmap({year: -650, points, links, layers: A.csmapDefLayers()});
  const {boot, S, dom} = loadPanel(A, state);
  // choices UI target must exist for fallback path
  dom.cs_contactMsg = {textContent: '', innerHTML: '', onclick: null};
  boot.runDirectedContacts(
    '齐桓公>临淄  齐桓公都临淄\n齐桓公>管仲  管仲辅佐\n齐桓公>楚庄王  新说明',
    {anchor: S.csmap.points.find(p => p.id === 'huan'), replace: true, replaceForId: 'huan'}
  );
  assert.ok(dom._saved >= 1, 'must save even when 临淄 is duplicated');
  const live = S.csmap.links.filter(l => !l.del && (l.a === 'huan' || l.b === 'huan'));
  const ids = live.map(l => (l.a === 'huan' ? l.b : l.a)).sort();
  assert.deepEqual(ids, ['chu', 'guan', 'linzi']);
  assert.ok(live.some(l => (l.a === 'linzi' || l.b === 'linzi')), 'keeps already-linked 临淄');
  assert.ok(!live.some(l => l.a === 'song' || l.b === 'song'), 'removed 宋襄公');
});


test('T-57 mid-line arrows, fan bends, pin padding', () => {
  assert.match(panelSrc, /csFancyArrowOnPath/);
  assert.match(panelSrc, /箭头放到线条的中间|t:0\.5|mid:1/);
  assert.match(panelSrc, /csLinkBendAuto/);
  assert.match(panelSrc, /csLinkPadPx/);
  assert.match(panelSrc, /stop short of pins|pad>0/);
  assert.match(css, /\.cs-arr\.mid/);
  // destination-end .88 placement removed from fancy path
  assert.doesNotMatch(panelSrc, /p1\.x\+\(p2\.x-p1\.x\)\*\.88/);
});


test('编辑联系 can save empty text and deletes all of that point\'s links', () => {
  const A = make();
  const points = [
    {id: 'huan', place: '齐桓公', people: '齐桓公', y: -685, lat: 36.8, lng: 118.3, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'guan', place: '管仲', people: '管仲', y: -685, lat: 36.7, lng: 118.2, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'linzi', place: '临淄', y: -685, lat: 36.8, lng: 118.3, kind: 'capital', layers: ['capital'], period: '春秋'},
    {id: 'song', place: '宋襄公', people: '宋襄公', y: -650, lat: 34.4, lng: 115.6, kind: 'person', layers: ['person'], period: '春秋'}
  ].map(p => A.csmapNormPoint(p));
  const links = [
    A.csmapNormLink({id: 'l1', a: 'huan', b: 'guan', note: '辅佐', kind: 'seq', dir: 'ab'}),
    A.csmapNormLink({id: 'l2', a: 'huan', b: 'linzi', note: '都城', kind: 'seq', dir: 'ab'}),
    A.csmapNormLink({id: 'l3', a: 'song', b: 'linzi', note: '无关联系', kind: 'seq', dir: 'ab'})
  ];
  const state = A.normCsmap({year: -650, points, links, layers: A.csmapDefLayers()});
  const {boot, S, dom} = loadPanel(A, state);
  const huan = S.csmap.points.find(p => p.id === 'huan');
  boot.runDirectedContacts('', {anchor: huan, replace: true, replaceForId: 'huan'});
  assert.notEqual(dom._toast, '请先填写联系');
  assert.equal(dom._toast, '已清空联系');
  assert.ok(dom._saved >= 1, 'empty replace must still save');
  const liveHuan = S.csmap.links.filter(l => !l.del && (l.a === 'huan' || l.b === 'huan'));
  assert.equal(liveHuan.length, 0, 'all of this point\'s links are gone');
  assert.ok(S.csmap.links.some(l => l.id === 'l1' && l.del), 'soft-delete for sync');
  assert.ok(S.csmap.links.some(l => l.id === 'l2' && l.del));
  const other = S.csmap.links.filter(l => !l.del && l.id === 'l3');
  assert.equal(other.length, 1, 'links of other points stay');
  // whitespace-only is also empty
  S.csmap.links.forEach(l => { if (l.id === 'l1' || l.id === 'l2') l.del = false; });
  boot.runDirectedContacts('  \n\n  ', {anchor: huan, replace: true, replaceForId: 'huan'});
  assert.equal(S.csmap.links.filter(l => !l.del && (l.a === 'huan' || l.b === 'huan')).length, 0);
});

test('adding with an empty 联系 field saves no links and does not error', () => {
  const A = make();
  const points = [
    {id: 'huan', place: '齐桓公', y: -685, lat: 36.8, lng: 118.3, kind: 'person', layers: ['person'], period: '春秋'},
    {id: 'guan', place: '管仲', y: -685, lat: 36.7, lng: 118.2, kind: 'person', layers: ['person'], period: '春秋'}
  ].map(p => A.csmapNormPoint(p));
  const links = [
    A.csmapNormLink({id: 'l1', a: 'huan', b: 'guan', note: '辅佐', kind: 'seq', dir: 'ab'})
  ];
  const state = A.normCsmap({year: -650, points, links, layers: A.csmapDefLayers()});
  const {boot, S, dom} = loadPanel(A, state);
  const saved = dom._saved || 0;
  boot.runDirectedContacts('', {});
  assert.notEqual(dom._toast, '请先填写联系');
  assert.equal(dom._saved || 0, saved, 'non-replace empty does not rewrite links');
  assert.equal(S.csmap.links.filter(l => !l.del).length, 1, 'existing links stay when not replacing');
  assert.match(panelSrc, /if\(replaceId\)\{finish\(\);return\}/);
  assert.doesNotMatch(panelSrc, /请先填写联系/);
});
