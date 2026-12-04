const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const panelSrc = fs.readFileSync(path.join(root, 'csmap-panel.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'csmap.css'), 'utf8');
const appVer = JSON.parse(fs.readFileSync(path.join(root, 'app-ver.json'), 'utf8'));

function loadAnnoFns() {
  const start = panelSrc.indexOf('var ANNO_COLORS=');
  const end = panelSrc.indexOf('function hookAnnoUi(');
  assert.ok(start >= 0 && end > start, 'anno block missing');
  const store = {notes: {}, piles: {}, annos: [], at: '2026-12-04T00:00:00.000Z'};
  const ctx = {
    Math, Date, Object, String, Array, JSON,
    uid() { return 'a' + (ctx._n = (ctx._n || 0) + 1); },
    esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
    parseWhen(s) { const n = Date.parse(s || ''); return isNaN(n) ? 0 : n; },
    csmapNow() { return '2026-12-04T06:00:00.000Z'; },
    csmapGet() { return store; },
    csmapSave() { store.saved = JSON.parse(JSON.stringify(store.annos)); },
    linkify(s) { return ctx.esc(s); },
    normPiles(p) {
      const o = {};
      if (!p || typeof p !== 'object' || Array.isArray(p)) return o;
      Object.keys(p).forEach(k => { if (p[k] === 'stacked' || p[k] === 'open') o[k] = p[k]; });
      return o;
    }
  };
  vm.runInNewContext(
    panelSrc.slice(start, end) +
    '; this.ANNO_COLORS=ANNO_COLORS; this.normAnnos=normAnnos; this.mergeAnnos=mergeAnnos;' +
    'this.mergePilePrefs=mergePilePrefs; this.locatePhrase=locatePhrase; this.makeAnnoCtx=makeAnnoCtx;' +
    'this.annosForEl=annosForEl; this.renderMarkedText=renderMarkedText; this.addAnno=addAnno;' +
    'this.updateAnno=updateAnno; this.deleteAnno=deleteAnno; this.annoList=annoList;' +
    'this.colorOfAnno=colorOfAnno; this.annoFieldFromLab=annoFieldFromLab;',
    ctx
  );
  ctx.store = store;
  return ctx;
}

test('APP_VER 2026120410 under 1MB and changelog mentions annotations', () => {
  assert.equal(appVer.appVer, 2026120410);
  assert.match(html, /var APP_VER=2026120410;/);
  assert.match(html, /\{ver:2026120407,items:\['事件记和介绍可加注解'\]/);
  assert.ok(fs.statSync(path.join(root, 'index.html')).size <= 1048576);
});

test('add, recolor, edit and delete a note; click markup shows annotation', () => {
  const f = loadAnnoFns();
  const a = f.addAnno({kind: 'era', scope: 'qin', field: 'evt', phrase: '焚书坑儒', ctx: '思想上：书同文（小篆）、车同轨；焚书坑儒。军事上', color: 'rose', note: '思想统一的极端手段'});
  assert.ok(a && a.id);
  assert.equal(f.annoList().length, 1);
  assert.deepEqual(f.store.saved[0].note, '思想统一的极端手段');
  const htmlOut = f.renderMarkedText(
    '思想上：书同文（小篆）、车同轨；焚书坑儒。军事上：北击匈奴。',
    f.annosForEl('era', 'qin', 'evt', '思想上：书同文（小篆）、车同轨；焚书坑儒。军事上：北击匈奴。')
  );
  assert.match(htmlOut, /class="cs-anno"/);
  assert.match(htmlOut, new RegExp('data-cs-anno="' + a.id + '"'));
  assert.match(htmlOut, /style="color:#c45c6a"/);
  assert.match(htmlOut, /焚书坑儒/);
  assert.match(htmlOut, /title="查看注解"/);

  const up = f.updateAnno(a.id, {color: 'blue', note: '也常考与书同文一起出现'});
  assert.equal(up.color, 'blue');
  assert.equal(up.note, '也常考与书同文一起出现');
  const html2 = f.renderMarkedText(
    '思想上：书同文（小篆）、车同轨；焚书坑儒。军事上：北击匈奴。',
    f.annosForEl('era', 'qin', 'evt', '思想上：书同文（小篆）、车同轨；焚书坑儒。军事上：北击匈奴。')
  );
  assert.match(html2, /style="color:#3b5fc0"/);
  assert.equal(f.deleteAnno(a.id), true);
  assert.equal(f.annoList().length, 0);
  assert.equal(f.annoList(true).filter(x => x.id === a.id && x.del).length, 1);
  const html3 = f.renderMarkedText(
    '思想上：书同文（小篆）、车同轨；焚书坑儒。军事上：北击匈奴。',
    f.annosForEl('era', 'qin', 'evt', '思想上：书同文（小篆）、车同轨；焚书坑儒。军事上：北击匈奴。')
  );
  assert.doesNotMatch(html3, /cs-anno/);
});

test('preset overlay survives wording around the phrase and seed-style reload', () => {
  const f = loadAnnoFns();
  const text0 = '世袭代替禅让，家天下。夏朝是我国最早的奴隶制国家。';
  const a = f.addAnno({kind: 'point', scope: 'p_yangcheng', field: 'intro', phrase: '家天下', ctx: f.makeAnnoCtx(text0, text0.indexOf('家天下'), text0.indexOf('家天下') + 3), color: 'amber', note: '禹传启'});
  const changed = '禹传启，世袭代替禅让，家天下。夏是最早的奴隶制国家。';
  const pos = f.locatePhrase(changed, a.phrase, a.ctx, a.occ);
  assert.ok(pos >= 0);
  const marked = f.renderMarkedText(changed, f.annosForEl('point', 'p_yangcheng', 'intro', changed));
  assert.match(marked, /class="cs-anno"/);
  assert.match(marked, /家天下/);
  const gone = '禹传启，世袭代替禅让。夏朝建立。';
  assert.equal(f.locatePhrase(gone, a.phrase, a.ctx, a.occ), -1);
  const missed = f.renderMarkedText(gone, f.annosForEl('point', 'p_yangcheng', 'intro', gone));
  assert.doesNotMatch(missed, /cs-anno/);
  assert.equal(f.annoList().length, 1); // kept in store

  // persist/reload: normAnnos round-trip keeps user overlay
  const reloaded = f.normAnnos(JSON.parse(JSON.stringify(f.store.annos)), true);
  assert.equal(reloaded[0].phrase, '家天下');
  assert.equal(reloaded[0].note, '禹传启');
  assert.equal(reloaded[0].scope, 'p_yangcheng');
});

test('merge prefers newer annotation and keeps the other side', () => {
  const f = loadAnnoFns();
  const a = [{id: 'x1', kind: 'era', scope: 'qin', phrase: '焚书坑儒', color: 'rose', note: '旧', at: '2026-12-01T00:00:00.000Z'}];
  const b = [
    {id: 'x1', kind: 'era', scope: 'qin', phrase: '焚书坑儒', color: 'blue', note: '新', at: '2026-12-04T00:00:00.000Z'},
    {id: 'x2', kind: 'point', scope: 'p_xianyang', field: 'intro', phrase: '咸阳', color: 'teal', note: '秦都', at: '2026-12-02T00:00:00.000Z'}
  ];
  const m = f.mergeAnnos(a, b);
  const by = Object.fromEntries(m.map(x => [x.id, x]));
  assert.equal(by.x1.note, '新');
  assert.equal(by.x1.color, 'blue');
  assert.equal(by.x2.phrase, '咸阳');
});

test('annotations are not painted on the map; only 事件记 and card intros', () => {
  const decorate = panelSrc.match(/function decorateOverlap\([\s\S]*?\nfunction /)[0];
  assert.doesNotMatch(decorate, /anno|ANNO|renderMarkedText/);
  assert.doesNotMatch(panelSrc, /cs-anno.*cs-lab|cs-lab.*cs-anno/);
  const enhanceN = panelSrc.match(/function enhanceNote\(\)\{[\s\S]*?\nfunction enhanceCard/)[0];
  const enhanceC = panelSrc.match(/function enhanceCard\(box\)\{[\s\S]*?\n\n\nvar SPIDER_OPEN/)[0];
  assert.match(enhanceN, /paintAnnoRoot\(note,'era'/);
  assert.match(enhanceC, /renderMarkedText/);
  assert.match(panelSrc, /id="cs_annoMode"/);
  assert.match(panelSrc, /cs_cardAnno/);
  assert.match(panelSrc, /function hookAnnoUi\(/);
  assert.match(panelSrc, /function toggleAnnoMode\(/);
  assert.match(css, /\.cs-anno\{/);
  assert.match(css, /\.cs-anno-tip,/);
});

test('normCsmap and mergeCsmap wraps keep annos (and piles) for backup/sync', () => {
  assert.match(panelSrc, /r\.annos=normAnnos\(o&&o\.annos,true\)/);
  assert.match(panelSrc, /r\.annos=mergeAnnos\(a&&a\.annos,b&&b\.annos\)/);
  assert.match(panelSrc, /r\.piles=mergePilePrefs/);
  assert.match(html, /function doExport\(\)\{[^}]*csmap:S\.csmap/);
  assert.match(html, /function syncPack\(\)\{[^}]*csmap:S\.csmap/);
  assert.match(html, /S\.csmap=typeof csmapBoot==='function'\?csmapBoot\(d\.csmap\)/);
  // backup import goes through csmapBoot → normCsmap (wrapped)
  assert.match(html, /function csmapBoot\(o\)\{return csmapApplySeed\(normCsmap\(o\),csmapPresets\(\)\)\}/);
});

test('0404 pan, 0405 pin move and 0406 pile toggle remain', () => {
  assert.match(html, /bubblingMouseEvents:true/);
  assert.match(panelSrc, /function ensureMapPan\(/);
  assert.match(panelSrc, /ARM_WAIT=2000/);
  assert.match(panelSrc, /function addPileHub\(/);
  assert.match(panelSrc, /mk\._csHub\|\|mk\._csCluster/);
});

test('small color set and intro field mapping; long phrase rejected', () => {
  const f = loadAnnoFns();
  assert.equal(f.ANNO_COLORS.length, 5);
  assert.equal(f.annoFieldFromLab('是什么'), 'intro');
  assert.equal(f.annoFieldFromLab('经过'), 'intro');
  assert.equal(f.annoFieldFromLab('是什么 / 作用'), 'intro');
  assert.equal(f.annoFieldFromLab('口诀'), '');
  assert.equal(f.addAnno({kind: 'era', scope: 'qin', phrase: 'x'.repeat(200), note: 'no'}), null);
});
