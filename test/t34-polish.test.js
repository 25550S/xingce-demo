const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const verFile = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app-ver.json'), 'utf8'));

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

test('APP_VER matches app-ver.json and is at least 2026120121', function () {
  const m = html.match(/var APP_VER=(\d+);/);
  assert.ok(m);
  assert.equal(+m[1], verFile.appVer);
  assert.ok(verFile.appVer >= 2026120121);
});

test('settings are grouped into 外观 / 考试日期 / 同步 / 备份 / 导入导出', function () {
  assert.match(html, /id="set_appear"/);
  assert.match(html, /id="set_exam"/);
  assert.match(html, /id="set_sync"/);
  assert.match(html, /id="set_backup"/);
  assert.match(html, /id="set_io"/);
  assert.match(html, />外观</);
  assert.match(html, />考试日期</);
  assert.match(html, />同步</);
  assert.match(html, />备份</);
  assert.match(html, />导入导出</);
  assert.ok(html.indexOf('id="s_themeCard"') > 0);
  assert.ok(html.indexOf('id="examCfg"') > 0);
  assert.ok(html.indexOf('id="syncCard"') > 0);
  assert.ok(html.indexOf('id="s_export"') > 0);
  assert.ok(html.indexOf('id="s_import"') > 0);
  assert.ok(html.indexOf('id="s_importFile"') > 0);
  assert.ok(html.indexOf('id="s_clear"') > 0);
  assert.ok(html.indexOf('id="healthCard"') > 0);
  assert.ok(html.indexOf('id="s_health"') > 0);
  assert.equal((html.match(/id="examCfg"/g) || []).length, 1);
  assert.equal((html.match(/id="healthCard"/g) || []).length, 1);
  assert.ok(html.indexOf('id="s_sprintOn"') > 0);
  assert.ok(html.indexOf('id="examCfg"') < html.indexOf('id="set_sync"') || html.indexOf('id="set_exam"') < html.indexOf('id="examCfg"'));
});

test('phone nav is swipeable and 390px tap targets are enlarged', function () {
  assert.match(html, /nav\{[^}]*flex-wrap:nowrap/);
  assert.match(html, /nav\{[^}]*overflow-x:auto/);
  assert.equal((html.match(/nav\{flex-wrap:wrap/g) || []).length, 0);
  assert.match(html, /@media\(max-width:390px\)/);
  assert.match(html, /@media\(max-width:390px\)\{[^}]*min-height:44px/s);
  assert.match(html, /class="seek-q"/);
  assert.match(html, /id="e_q"/);
  assert.match(html, /id="zz_q"/);
  assert.match(html, /function renderPane\(/);
  assert.match(html, /function scheduleHomeCharts\(/);
  assert.match(html, /CUR_TAB='home'/);
});

test('sync failure shows a reason and a next step, not just a red mark', function () {
  assert.match(html, /function syncFailNext\(/);
  assert.match(html, /function syncFailHtml\(/);
  assert.match(html, /class="sync-fail"/);
  assert.match(html, /同步没有成功/);
  assert.match(html, /下一步：/);
});

const api = new Function(
  extractVar('APP_VER') +
  extractFn('exportFileName') +
  extractFn('backupStamp') +
  extractFn('backupFileName') +
  extractFn('backupPreview') +
  extractFn('classifyImportFiles') +
  extractFn('importResultSummary') +
  extractFn('errSearchHay') +
  extractFn('filterErrRows') +
  extractFn('syncFailNext') +
  extractFn('normFilters') +
  'return {APP_VER:APP_VER,backupFileName:backupFileName,backupPreview:backupPreview,classifyImportFiles:classifyImportFiles,importResultSummary:importResultSummary,errSearchHay:errSearchHay,filterErrRows:filterErrRows,syncFailNext:syncFailNext,normFilters:normFilters};'
)();

test('backup filename includes a timestamp and APP_VER', function () {
  const d = new Date(2026, 11, 1, 21, 35, 0);
  const name = api.backupFileName(d, 2026120112);
  assert.equal(name, '行测成长记备份_2026-12-01_2135_v2026120112.json');
  const now = api.backupFileName(new Date('2026-12-01T01:05:00'), api.APP_VER);
  assert.match(now, new RegExp('^行测成长记备份_\\d{4}-\\d{2}-\\d{2}_\\d{4}_v' + api.APP_VER + '\\.json$'));
  const fallback = api.backupFileName(new Date('not-a-date'), 1);
  assert.match(fallback, /^行测成长记备份_\d{4}-\d{2}-\d{2}_\d{4}_v1\.json$/);
  assert.match(html, /var name=backupFileName\(new Date\(\),APP_VER\)/);
  assert.match(html, /S\.meta\.lastBackup=today\(\)/);
});

test('restore preview payload counts papers, wrong items, vocab, cards and sucai', function () {
  const pack = {
    app: '行测成长记',
    appVer: 2026120112,
    exportedAt: '2026-12-01T13:35:00.000Z',
    papers: [{id: 1}, {id: 2}, {id: 3}],
    errbooks: {
      yy: { '中心理解.xlsx': {rows: [{}, {}, {}]}, '选词填空.xlsx': {rows: [{}, {}]} },
      lj: { '逻辑判断.xlsx': {rows: [{}]} }
    },
    redo: [{id: 'a'}, {id: 'b'}],
    vocab: {items: [{id: '1', word: '遏制'}, {id: '2', word: '旧', del: true}, {id: '3', word: '汲取'}]},
    cards: {items: [{id: 'c1', front: '问'}, {id: 'c2', front: '废', del: true}]},
    sucai: {items: [{id: 's1', title: '好句'}, {id: 's2', del: true}]}
  };
  const p = api.backupPreview(pack);
  assert.equal(p.papers, 3);
  assert.equal(p.books, 3);
  assert.equal(p.rows, 6);
  assert.equal(p.redo, 2);
  assert.equal(p.vocab, 2);
  assert.equal(p.cards, 1);
  assert.equal(p.sucai, 1);
  assert.equal(p.appVer, 2026120112);
  assert.equal(p.exportedAt, '2026-12-01T13:35:00.000Z');
  assert.match(html, /function openBackupPreview\(/);
  assert.match(html, /id="bakPreview"/);
  assert.match(html, /id="bakPrevOk"/);
  assert.match(html, /确认导入并覆盖/);
  assert.match(html, /导入会覆盖当前这台设备上的全部学习数据/);
  const empty = api.backupPreview({});
  assert.deepEqual(
    {papers: empty.papers, books: empty.books, rows: empty.rows, redo: empty.redo, vocab: empty.vocab, cards: empty.cards, sucai: empty.sucai},
    {papers: 0, books: 0, rows: 0, redo: 0, vocab: 0, cards: 0, sucai: 0}
  );
});

test('import result summary counts succeeded, skipped and failed books', function () {
  const picked = api.classifyImportFiles([
    {name: '中心理解.xlsx'},
    {name: '~$临时.xlsx'},
    {name: '说明.txt'},
    {name: '逻辑判断.xls'}
  ]);
  assert.deepEqual(picked.files.map(function (f) { return f.name; }), ['中心理解.xlsx', '逻辑判断.xls']);
  assert.equal(picked.skipped.length, 2);
  assert.equal(picked.skipped[0].reason, '临时文件');
  assert.equal(picked.skipped[1].reason, '不是 Excel');

  const sum = api.importResultSummary([
    {name: '中心理解.xlsx', status: 'ok', count: 63},
    {name: '说明.txt', status: 'skip', detail: '不是 Excel'},
    {name: '~$临时.xlsx', status: 'skip', detail: '临时文件'},
    {name: '损坏.xlsx', status: 'fail', detail: '没找到「错题记录」工作表'},
    {name: '坏表.xls', status: 'fail', detail: '读取失败 bad zip'}
  ]);
  assert.equal(sum.ok, 1);
  assert.equal(sum.skipped, 2);
  assert.equal(sum.failed, 2);
  assert.deepEqual(sum.failedNames, ['损坏.xlsx', '坏表.xls']);
  assert.match(sum.text, /导入完成：成功 1 本，跳过 2 本，失败 2 本。/);
  assert.match(sum.text, /失败文件：损坏\.xlsx（没找到「错题记录」工作表）、坏表\.xls（读取失败 bad zip）。/);
  assert.match(sum.text, /✓ 中心理解\.xlsx：63 道错题/);
  assert.match(sum.text, /○ 说明\.txt：已跳过（不是 Excel）/);
  assert.match(sum.text, /✕ 损坏\.xlsx：没找到「错题记录」工作表/);

  const onlySkip = api.importResultSummary([]);
  assert.equal(onlySkip.ok, 0);
  assert.equal(onlySkip.failed, 0);
  assert.match(onlySkip.text, /成功 0 本，跳过 0 本，失败 0 本。/);
});

test('syncFailNext points to a concrete next step', function () {
  assert.match(api.syncFailNext('网络暂不可用，数据已保存在本机，连网后会自动再同步。'), /检查网络/);
  assert.match(api.syncFailNext('同步钥匙无效或已过期，请检查是否复制完整（或重新生成）。'), /设置 → 同步/);
  assert.match(api.syncFailNext('权限不足，请确认生成钥匙时勾选了 gist 权限。'), /gist 权限/);
  assert.match(api.syncFailNext('当前页面不是最新版，已暂停上传。请刷新后再保存。'), /刷新页面/);
  assert.match(api.syncFailNext('同步失败（500），请稍后重试。'), /立即同步/);
});

test('error-book search matches 考点 / 错因 / 来源 / 题目', function () {
  const rows = [
    {kd: '转折文段', cause: '主题词判断错', src: '套题3', qt: '这段文字意在', note: '', word: '', idiom: ''},
    {kd: '因果文段', cause: '对象误用', src: '套题4', qt: '填入画横线部分最恰当的是', note: '', word: '遏制', idiom: ''}
  ];
  assert.equal(api.filterErrRows(rows, '转折').length, 1);
  assert.equal(api.filterErrRows(rows, '对象误用')[0].src, '套题4');
  assert.equal(api.filterErrRows(rows, '套题3').length, 1);
  assert.equal(api.filterErrRows(rows, '遏制').length, 1);
  assert.equal(api.filterErrRows(rows, '').length, 2);
  assert.equal(api.filterErrRows(rows, '没有这个').length, 0);
});

test('normFilters keeps last query and group per section', function () {
  const got = api.normFilters({
    errs: {q: '转折', filter: 'zx', grp: '中心理解', mod: 'yy', extra: 'drop'},
    vocab: {q: '遏制', filter: 'todo', grp: '成语'},
    sucai: {q: '民生', theme: '民生保障', kind: 'word'},
    recite: {q: '二十大', grp: '时政'}
  });
  assert.deepEqual(got.errs, {q: '转折', filter: 'zx', grp: '中心理解', mod: 'yy'});
  assert.deepEqual(got.vocab, {q: '遏制', filter: 'todo', grp: '成语'});
  assert.deepEqual(got.sucai, {q: '民生', theme: '民生保障', kind: 'word'});
  assert.deepEqual(got.recite, {q: '二十大', grp: '时政'});
  assert.deepEqual(api.normFilters(null).errs, {});
});

test('doExport payload still includes sucai / vocab / cards and now appVer', function () {
  assert.match(html, /function doExport\(\)\{var data=\{app:'行测成长记',version:3,appVer:APP_VER,exportedAt:new Date\(\)\.toISOString\(\)/);
  assert.match(html, /sucai:S\.sucai,vocab:S\.vocab,cards:S\.cards/);
  assert.match(html, /function backupFileName\(/);
  assert.match(html, /a\.download=name/);
  assert.match(html, /openBackupPreview\(d,\s*function\(pack\)\{importBackupData\(pack,false\)\}\)/);
  assert.match(html, /function importBackupData\(/);
});
