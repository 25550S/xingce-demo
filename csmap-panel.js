/* 常识地图侧栏与跳转。由 csmapLoadPanel 在主脚本作用域里 eval，勿加 var csmapPanelBoot。 */
csmapPanelBoot=(function(){
try{if(typeof CS_FOCUS_LINK==="undefined")CS_FOCUS_LINK=null}catch(e){}
try{if(typeof CS_FOCUS_CHAIN==="undefined")CS_FOCUS_CHAIN=null}catch(e){}
function yearLab(y){y=+y;if(!isFinite(y))return '';return y<0?('前'+Math.abs(y)):String(y)}
function kindName(p){var k=csmapKindOf(p),x;for(x=0;x<CSMAP_LAYERS.length;x++)if(CSMAP_LAYERS[x].k===k)return CSMAP_LAYERS[x].n;return ''}
function invalidate(){ensureMapSize();try{if(CS_MAP)CS_MAP.invalidateSize()}catch(e){}ensureMapPan()}
function isMobile(){try{return !!(window.matchMedia&&window.matchMedia('(max-width:720px)').matches)}catch(e){return false}}

function ensureDom(){
  if($('cs_list'))return;
  var stage=$('cs_stage');if(!stage||!stage.parentNode)return;
  var wrap=document.createElement('div');
  wrap.id='cs_body';wrap.className='cs-body';
  stage.parentNode.insertBefore(wrap,stage);
  wrap.appendChild(stage);
  var side=document.createElement('aside');
  side.id='cs_list';side.className='cs-list card';side.setAttribute('aria-label','条目');
  side.innerHTML='<div class="cs-list-hd"><div class="cs-list-hd-main"><b>本时期</b><span class="mut" id="cs_count"></span></div><div class="cs-list-hd-acts"><button type="button" class="btn sec sm" id="cs_listCollapse" aria-label="收起条目">收起</button><button type="button" class="btn sec sm" id="cs_listClose" aria-label="关闭条目">关闭</button></div></div>'+
    '<div class="cs-list-kinds" id="cs_listKinds" role="group" aria-label="条目类型"></div>'+
    '<input id="cs_listQ" type="search" placeholder="搜索全部条目" aria-label="搜索全部条目" autocomplete="off">'+
    '<div class="cs-list-bd" id="cs_listBd"></div>';
  wrap.appendChild(side);
  var mask=document.createElement('div');
  mask.id='cs_listMask';mask.className='cs-list-mask';mask.setAttribute('hidden','');
  mask.onclick=function(){toggleList(false)};
  wrap.appendChild(mask);
  var head=document.querySelector('#t-csmap .cs-head .row');
  if(head&&!$('cs_listTog')){
    var b=document.createElement('button');
    b.type='button';b.className='btn sec sm';b.id='cs_listTog';b.textContent='条目';
    b.setAttribute('aria-controls','cs_list');
    head.insertBefore(b,head.firstChild);
  }
  if($('cs_listTog'))$('cs_listTog').onclick=function(){toggleList()};
  if($('cs_listClose'))$('cs_listClose').onclick=function(){toggleList(false)};
  if($('cs_listCollapse'))$('cs_listCollapse').onclick=function(){
    if(isMobile()){toggleList(false);return}
    setListCollapsed(true);
  };

  if($('cs_listQ'))$('cs_listQ').addEventListener('input',function(){drawList()});
  var kinds=$('cs_listKinds');
  if(kinds&&!kinds._csK){
    kinds._csK=1;
    kinds.addEventListener('click',function(e){
      var b=e.target.closest('[data-cs-list-kind]');if(!b)return;
      setListKind(b.getAttribute('data-cs-list-kind'));
    });
  }
  ensureGeoSearch();
}


function ensureMapChrome(){
  if(typeof document==='undefined'){applyCollapseChrome();return}
  var stage=$('cs_stage'),map=$('cs_map');
  if(stage&&!$('cs_mapActions')){
    var box=document.createElement('div');
    box.id='cs_mapActions';box.className='cs-map-actions';
    box.innerHTML='<button type="button" class="btn sec sm" id="cs_home">回到中国</button><button type="button" class="btn sm" id="cs_add">添加</button>';
    stage.appendChild(box);
  }
  // if leftover head exists (cached old html), hide it but migrate controls once
  var head=document.querySelector('#t-csmap .cs-head');
  if(head){
    var home=$('cs_home'),add=$('cs_add'),count=$('cs_count');
    if(home&&$('cs_mapActions')&&!home.closest('#cs_mapActions'))$('cs_mapActions').appendChild(home);
    if(add&&$('cs_mapActions')&&!add.closest('#cs_mapActions'))$('cs_mapActions').appendChild(add);
    if(count){
      var listHd=$('cs_list')&&$('cs_list').querySelector('.cs-list-hd-main');
      if(listHd&&!listHd.contains(count))listHd.appendChild(count);
    }
    head.style.display='none';
  }
  if($('cs_home')&&!$('cs_home')._csBound){
    $('cs_home')._csBound=1;
    $('cs_home').onclick=function(){if(typeof csmapChinaView==='function')csmapChinaView()};
  }
  if($('cs_add')&&!$('cs_add')._csBound){
    $('cs_add')._csBound=1;
    $('cs_add').onclick=function(){
      CS_LINK_ON=false;
      beginGeoAdd(typeof csmapBlank==='function'?csmapBlank():null);
    };
  }
  var stage=$('cs_stage');
  if(stage&&!$('cs_listExpand')){
    var ex=document.createElement('button');
    ex.type='button';ex.id='cs_listExpand';ex.className='btn sec sm cs-list-expand';ex.textContent='条目';
    ex.setAttribute('aria-label','展开条目');ex.setAttribute('hidden','');
    ex.onclick=function(){setListCollapsed(false);if(isMobile())toggleList(true);invalidate()};
    stage.appendChild(ex);
  }
  if(!$('cs_noteExpand')){
    var wrap=$('t-csmap');
    if(wrap){
      var ne=document.createElement('button');
      ne.type='button';ne.id='cs_noteExpand';ne.className='btn sec sm cs-note-expand';ne.textContent='事件记';
      ne.setAttribute('aria-label','展开事件记');ne.setAttribute('hidden','');
      ne.onclick=function(){setNoteCollapsed(false)};
      // place after era strip / before note
      var note=$('cs_eraNote');
      if(note&&note.parentNode)note.parentNode.insertBefore(ne,note);
      else wrap.appendChild(ne);
    }
  }
  ensureGeoSearch();
  applyCollapseChrome();
  layoutDesk();
}

/* ---------- 工作台布局：左上两个下拉 + 右侧条目/事件记页签 ---------- */
var BASE_LAB={detail:'标准',topo:'地形',sat:'卫星',sat1:'卫星1',simple:'简图'};
function syncBaseLab(){
  var el=$('cs_dropBaseLab');
  if(!el)return;
  var m=(typeof csmapGet==='function'?csmapGet().baseMode:'detail')||'detail';
  el.textContent='底图 · '+(BASE_LAB[m]||'标准');
}
function syncLayerLab(){
  var el=$('cs_dropLayerLab');
  if(!el)return;
  var total=(typeof CSMAP_LAYERS!=='undefined'?CSMAP_LAYERS.length:0),on=0;
  try{
    var lay=csmapGet().layers||{};
    (typeof CSMAP_LAYERS!=='undefined'?CSMAP_LAYERS:[]).forEach(function(x){if(lay[x.k]!==false)on++});
  }catch(e){}
  el.textContent='图层 · '+(on>=total?'全部':(on+' 类'));
}
/* 0901：高度重算防自激。地图内部（瓦片、标记、底部控制台）的 DOM 变化不触发重算；
   只在 stage 上方的布局（如「本版更新」提示消失）或窗口尺寸变化时重算，且合并到下一帧执行一次。 */
var FIT_BUSY=false,FIT_QUEUED=false,FIT_SIG='';
function fitStage(){
  var stage=$('cs_stage');
  if(!stage||typeof window==='undefined')return;
  if(FIT_BUSY)return;
  FIT_BUSY=true;
  try{
    var r=stage.getBoundingClientRect();
    var top=r.top+(window.pageYOffset||0);
    var avail=(window.innerHeight||800)-top-12;
    var hpx=Math.round(Math.max(460,avail));
    var sig=hpx+'|'+(window.innerWidth||0);
    if(sig===FIT_SIG&&stage.style.height===hpx+'px')return;
    FIT_SIG=sig;
    if(stage.style.height!==hpx+'px')stage.style.height=hpx+'px';
    var listEl=$('cs_list');
    if(listEl&&listEl.style.maxHeight!==hpx+'px')listEl.style.maxHeight=hpx+'px';
    try{invalidate()}catch(e){}
  }finally{FIT_BUSY=false}
}
function fitStageSoon(){
  if(FIT_QUEUED)return;
  FIT_QUEUED=true;
  var run=function(){FIT_QUEUED=false;try{fitStage()}catch(e){}};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(run);else setTimeout(run,16);
}
function fitMutationOutside(records){
  var stage=$('cs_stage'),list=$('cs_list');
  for(var i=0;i<records.length;i++){
    var t=records[i].target;
    if(t&&t.nodeType===3)t=t.parentNode;
    if(!t)continue;
    if(stage&&(t===stage||stage.contains(t)))continue;
    if(list&&(t===list||list.contains(t)))continue;
    return true;
  }
  return false;
}
function layoutDesk(){
  if(typeof document==='undefined')return;
  var tab=$('t-csmap');
  if(!tab)return;
  var tabs=$('cs_sideTabs'),list=$('cs_list');
  /* 铺满：常识页宽屏 + 地图高度按视口自适应 */
  try{
    if(tab.classList.contains('on'))document.body.classList.add('cs-wide');else document.body.classList.remove('cs-wide');
  }catch(e){}
  fitStage();
  if(!window._csFit){
    window._csFit=1;
    window.addEventListener('resize',function(){fitStageSoon()});
  }
  if(!window._csFitLate){
    window._csFitLate=1;
    /* 只安排一次的几次补算（原先每次 layoutDesk 都会再排 4 个定时器 + 重启 8 秒轮询） */
    [500,1600,3200,5000].forEach(function(ms){setTimeout(function(){fitStageSoon()},ms)});
    var iv=setInterval(function(){fitStageSoon()},600);
    setTimeout(function(){clearInterval(iv)},8000);
  }
  if(!window._csFitObs&&typeof MutationObserver!=='undefined'){
    window._csFitObs=1;
    try{
      var fitHost=document.querySelector('main')||document.body;
      var fitMo=new MutationObserver(function(records){
        if(FIT_BUSY)return;
        if(!fitMutationOutside(records))return;
        fitStageSoon();
      });
      fitMo.observe(fitHost,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});
    }catch(e){}
  }
  if(tabs&&list){
    if(!list.contains(tabs))list.insertBefore(tabs,list.firstChild);
    tabs.hidden=false;
    var noteEl=$('cs_eraNote');
    if(noteEl&&!list.contains(noteEl)){list.appendChild(noteEl);noteEl.classList.add('cs-note-inlist')}
    if(!tabs._csB){
      tabs._csB=1;
      tabs.addEventListener('click',function(e){
        var b=e.target&&e.target.closest?e.target.closest('[data-cs-side]'):null;
        if(!b)return;
        var m=b.getAttribute('data-cs-side');
        tab.classList.toggle('cs-side-note',m==='note');
        Array.prototype.forEach.call(tabs.querySelectorAll('[data-cs-side]'),function(x){x.classList.toggle('on',x===b)});
        try{invalidate()}catch(err){}
      });
    }
  }
  var base=$('cs_baseTog'),bmenu=$('cs_dropBaseMenu');
  /* 页签模式：废弃「收起事件记」那套（会改地图高度、位置乱跳），只用页签切换 */
  if(tabs){
    try{tab.classList.remove('cs-note-collapsed')}catch(e){}
    var nc=$('cs_noteCollapse'),nE=$('cs_noteExpand');
    if(nc)nc.style.display='none';
    if(nE)nE.setAttribute('hidden','');
  }
  var layers=$('cs_layers'),lmenu=$('cs_dropLayerMenu');
  if(base&&bmenu&&!bmenu.contains(base))bmenu.appendChild(base);
  if(layers&&lmenu&&!lmenu.contains(layers))lmenu.appendChild(layers);
  var bb=$('cs_dropBaseBtn'),lb=$('cs_dropLayerBtn');
  function toggle(id,btn,other){
    var d=$(id);
    if(!d)return;
    d.classList.toggle('on');
    var o=$(other);
    if(o)o.classList.remove('on');
    if(btn)btn.setAttribute('aria-expanded',d.classList.contains('on')?'true':'false');
  }
  if(bb&&!bb._csB){bb._csB=1;bb.onclick=function(e){e.stopPropagation();toggle('cs_dropBase',bb,'cs_dropLayer')}}
  if(lb&&!lb._csB){lb._csB=1;lb.onclick=function(e){e.stopPropagation();toggle('cs_dropLayer',lb,'cs_dropBase')}}
  if(!document._csDropOff){
    document._csDropOff=1;
    document.addEventListener('click',function(e){
      var inDrop=false,path=null,i,n;
      try{path=e.composedPath?e.composedPath():null}catch(err){path=null}
      if(path&&path.length){
        for(i=0;i<path.length;i++){
          n=path[i];
          if(n&&n.classList&&n.classList.contains('cs-drop')){inDrop=true;break}
        }
      }else if(e.target&&e.target.closest&&e.target.closest('.cs-drop'))inDrop=true;
      if(inDrop)return;
      var a=$('cs_dropBase'),b=$('cs_dropLayer');
      if(a)a.classList.remove('on');
      if(b)b.classList.remove('on');
    });
  }
  /* 控制台排序：朝代 → 年份 → 滑条 → 刻度 → 模式 → 盛世 → 事件带 */
  var eraBox2=$('t-csmap')&&$('t-csmap').querySelector('.cs-era');
  if(eraBox2){
    var order=['cs_eraBar','cs_eras','cs_yearrow','cs_year','cs_eraTicks','cs_yearModes','cs_prosperity','cs_evstrip'];
    var last=null;
    for(var oi=0;oi<order.length;oi++){
      var el=$(order[oi]);
      if(!el||el.parentNode!==eraBox2)continue;
      if(last)eraBox2.insertBefore(el,last.nextSibling);
      else eraBox2.insertBefore(el,eraBox2.firstChild);
      last=el;
    }
  }
  var expBtn=$('cs_listExpand'),acts=$('cs_mapActions');
  if(expBtn&&acts&&!acts.contains(expBtn))acts.insertBefore(expBtn,acts.firstChild);
  /* 控制台总收起 */
  var deckTog=$('cs_deckTog');
  if(!deckTog){
    var eraBox3=tab.querySelector('.cs-era');
    if(eraBox3){
      deckTog=document.createElement('button');
      deckTog.type='button';deckTog.id='cs_deckTog';deckTog.className='cs-deck-tog';
      deckTog.onclick=function(){
        var off=tab.classList.toggle('cs-deck-off');
        try{localStorage.setItem('xingce_rpg_cs_deck',off?'1':'0')}catch(e){}
        syncDeckTog();
        try{invalidate()}catch(e){}
      };
      eraBox3.appendChild(deckTog);
    }
  }
  function syncDeckTog(){
    var b=$('cs_deckTog');if(!b)return;
    var off=tab.classList.contains('cs-deck-off');
    if(off){
      b.textContent='▲';
      b.setAttribute('aria-label','展开控制台');
      b.setAttribute('title','展开控制台');
    }else{
      b.textContent='收起控制台';
      b.setAttribute('aria-label','收起控制台');
      b.removeAttribute('title');
    }
    b.setAttribute('aria-expanded',off?'false':'true');
  }
  if(deckTog){
    var savedDeck=null;try{savedDeck=localStorage.getItem('xingce_rpg_cs_deck')}catch(e){}
    if(savedDeck==='1')tab.classList.add('cs-deck-off');else tab.classList.remove('cs-deck-off');
    syncDeckTog();
  }
  var modesEl=$('cs_yearModes'),prosEl=$('cs_prosperity');
  if(modesEl&&prosEl&&prosEl.parentNode!==modesEl){
    var mseg=modesEl.querySelector('.cs-match');
    modesEl.insertBefore(prosEl,mseg||null);
    prosEl.classList.add('cs-prosp-inline');
  }
  var bt=$('cs_baseTog');
  if(bt&&!bt._csBaseBind){
    bt._csBaseBind=1;
    bt.addEventListener('click',function(e){
      var b=e.target&&e.target.closest?e.target.closest('[data-cs-base]'):null;
      if(!b)return;
      e.stopPropagation();
      setBaseMode(b.getAttribute('data-cs-base'));
    });
  }  if(typeof csmapDrawLayers==='function'&&!csmapDrawLayers._lab){    var dl=csmapDrawLayers;
    csmapDrawLayers=function(){var r=dl.apply(this,arguments);syncLayerLab();return r};
    csmapDrawLayers._lab=1;
  }
  syncBaseLab();
  syncLayerLab();
}


function collapseDefaults(){
  if(LIST_COLLAPSED==null)LIST_COLLAPSED=false; // desktop starts expanded; phone uses sheet via 条目
  if(NOTE_COLLAPSED==null)NOTE_COLLAPSED=!!isMobile(); // phone: 事件记 starts collapsed so map is larger
}
function applyCollapseChrome(){
  var tab=$('t-csmap');if(!tab)return;
  collapseDefaults();
  tab.classList.toggle('cs-list-collapsed',!!LIST_COLLAPSED && !isMobile());
  tab.classList.toggle('cs-note-collapsed',!!NOTE_COLLAPSED && !$('cs_sideTabs'));
  var listBtn=$('cs_listCollapse');
  if(listBtn)listBtn.textContent='收起';
  var noteBtn=$('cs_noteCollapse');
  if(noteBtn){
    var era=typeof csmapEraOf==='function'?csmapEraOf(csmapGet().year):null;
    noteBtn.textContent=NOTE_COLLAPSED?('展开事件记'+(era?' · '+(era.short||era.n):'')):'收起';
    noteBtn.style.display=NOTE_COLLAPSED?'none':'';
  }
  var exp=$('cs_listExpand');
  if(exp){if(isMobile()||LIST_COLLAPSED)exp.removeAttribute('hidden');else exp.setAttribute('hidden','')} /* 0905 手机常显小「条目」按钮 */
  var noteExp=$('cs_noteExpand');
  if(noteExp){
    var era2=typeof csmapEraOf==='function'?csmapEraOf(csmapGet().year):null;
    noteExp.textContent='展开事件记'+(era2?' · '+(era2.short||era2.n):'');
    if(NOTE_COLLAPSED)noteExp.removeAttribute('hidden');else noteExp.setAttribute('hidden','');
  }
  setTimeout(invalidate,60);
}
function setListCollapsed(on){
  LIST_COLLAPSED=!!on;
  if(!isMobile()){
    var tab=$('t-csmap');
    if(tab&&LIST_COLLAPSED)tab.classList.remove('cs-list-open');
  }
  applyCollapseChrome();
}
function setNoteCollapsed(on){
  NOTE_COLLAPSED=!!on;
  applyCollapseChrome();
}

function toggleList(on){
  var tab=$('t-csmap'),mask=$('cs_listMask');
  if(!tab)return;
  if(on==null)on=!tab.classList.contains('cs-list-open');
  tab.classList.toggle('cs-list-open',!!on);
  if(mask){if(on&&isMobile())mask.removeAttribute('hidden');else mask.setAttribute('hidden','')}
  setTimeout(invalidate,60);
}

/* T-55..T-60 helpers (inside csmapPanelBoot IIFE) */
function yearSpan(p){
  var y0=+((p&&p.y!=null)?p.y:NaN),y1;
  if(!isFinite(y0))y0=0;
  if(p&&(p.yEnd==='now'||p.yEnd==='至今'||p.untilNow))return{y0:y0,y1:Infinity,open:1};
  if(p&&p.yEnd!=null&&p.yEnd!==''){
    y1=+p.yEnd;
    if(isFinite(y1))return{y0:Math.min(y0,y1),y1:Math.max(y0,y1),open:0};
  }
  return{y0:y0,y1:y0,open:0};
}
function inYearWindow(p,a,b){var s=yearSpan(p);return s.y0<=b&&s.y1>=a}
function eraByK(k){var eras=typeof CSMAP_ERAS!=='undefined'?CSMAP_ERAS:[],i;for(i=0;i<eras.length;i++)if(eras[i].k===k)return eras[i];return null}
function periodErasOf(period,y){
  period=String(period||'').trim();
  if(!period)return null;
  var eras=typeof CSMAP_ERAS!=='undefined'?CSMAP_ERAS:[],i,e,hit,out,yy;
  if(period==='三皇')period='三皇五帝';
  if(period==='五代')period='五代十国';
  if(period==='近现代')period='近代';
  if(period==='汉'||period==='唐'||period==='魏晋'||period==='魏晋南北朝'||period==='隋唐'||period==='宋'){
    if(period==='汉')out=['xihan','donghan'];
    else if(period==='唐')out=['tang_qian','tang_zhong','tang_hou'];
    else if(period==='宋')out=['beisong','nansong'];
    else if(period==='隋唐')out=['sui','tang_qian','tang_zhong','tang_hou'];
    else out=['sanguo','xijin','dongjin','nanbeichao'];
    out=out.map(eraByK).filter(Boolean);
    if(y!=null&&y!==''){
      yy=+y;
      if(isFinite(yy)){
        hit=out.filter(function(e){return yy>=e.y0&&yy<=e.y1});
        if(hit.length)return hit;
      }
    }
    return out;
  }
  for(i=0;i<eras.length;i++){e=eras[i];if(e.n===period||e.short===period)return [e]}
  return null;
}
function periodEraOf(period){
  if(typeof csmapPeriodEra==='function'){
    var pe=csmapPeriodEra(period);
    if(pe)return pe;
    // fall through for coarse tags the HTML stub returns null for
  }
  var list=periodErasOf(period);
  return list&&list.length===1?list[0]:null;
}
function eraMatchMode(){try{return (typeof csmapGet==='function'&&csmapGet().eraMatch==='era')?'era':'time'}catch(e){return 'time'}}
function inEra(p,era){
  if(!era)return true;
  /* 按朝代：只认点自己填的朝代（没填朝代的点退回按时间，免得直接消失） */
  if(eraMatchMode()==='era'){
    var l0=periodErasOf(p&&p.period,p&&p.y);
    if(l0&&l0.length)return l0.some(function(x){return x.k===era.k});
  }
  var s=yearSpan(p),list=periodErasOf(p&&p.period,p&&p.y),pe,y0,minY0,i;
  if(s.open||s.y0!==s.y1){
    y0=s.y0;
    /* 只有「至今」这种开放区间才把起年拉到朝代起点；
       有明确起止年的点按自己的年份算，否则 719–756 的唐人会因为「唐起于 618」
       被算进隋（隋也在 618 结束）。 */
    if(s.open){
      if(list&&list.length){
        minY0=list[0].y0;
        for(i=1;i<list.length;i++)if(list[i].y0<minY0)minY0=list[i].y0;
        if(minY0<y0)y0=minY0;
      }else{
        pe=periodEraOf(p&&p.period);
        if(pe&&pe.y0<y0)y0=pe.y0;
      }
    }
    return y0<=era.y1&&s.y1>era.y0;   /* 结束年 = 朝代起始年时不算这个朝代（半开） */
  }
  if(list&&list.length){
    for(i=0;i<list.length;i++)if(list[i].k===era.k)return true;
    return false;
  }
  pe=periodEraOf(p&&p.period);
  if(pe)return pe.k===era.k;
  return s.y0>=era.y0&&s.y0<=era.y1;
}
function yearModeOf(s){s=s||(typeof csmapGet==='function'?csmapGet():{});if(s.yearMode==='handover')return'junction';if(s.yearMode==='year'||s.yearMode==='around'||s.yearMode==='all'||s.yearMode==='junction')return s.yearMode;if(s.yearMode==='era')return s.eraOnly===false?'all':'era';return s.eraOnly===false?'all':'era'}
var JUNCTION_PAD=40,JUNCTION_LINK_PAD=80;
function eraShort(e){return (e&&(e.short||e.n))||''}
/* 唐拆成前/中/后后，事件记仍沿用原来「唐」那份内容 */
var ERA_NOTE_ALIAS={tang_qian:'tang',tang_zhong:'tang',tang_hou:'tang'};
function eraNoteKeys(k){return ERA_NOTE_ALIAS[k]?[k,ERA_NOTE_ALIAS[k]]:[k]}
/* ---------- 盛世 / 中兴 时间段 ---------- */
var PROSPERITY=null,PROSPERITY_P=null;
function csmapWarmProsperity(){
  if(PROSPERITY)return Promise.resolve(PROSPERITY);
  if(PROSPERITY_P)return PROSPERITY_P;
  if(typeof CS_INLINE_PROSPERITY!=='undefined'&&CS_INLINE_PROSPERITY){
    PROSPERITY=(CS_INLINE_PROSPERITY&&CS_INLINE_PROSPERITY.items)||[];
    PROSPERITY_P=Promise.resolve(PROSPERITY);
    try{onChrome()}catch(e){}
    return PROSPERITY_P;
  }
  function first(list,i){
    i=i||0;
    if(i>=list.length)return Promise.reject(new Error('盛世数据暂时无法加载'));
    return fetch(list[i],{cache:'no-store'}).then(function(r){if(!r||!r.ok)throw new Error('bad');return r.json()}).catch(function(){return first(list,i+1)});
  }
  PROSPERITY_P=first(csmapAssetUrls('csmap-prosperity.json')).then(function(pack){
    PROSPERITY=(pack&&pack.items)||[];
    try{onChrome()}catch(e){}
    return PROSPERITY;
  }).catch(function(e){PROSPERITY_P=null;throw e});
  return PROSPERITY_P;
}
function eraProsperity(era){
  if(!era||!PROSPERITY)return[];
  return PROSPERITY.filter(function(x){return x.era===era.k});
}
function yearTxt(y){y=+y;return y<0?'前'+Math.abs(y):String(y)}
function eraRangeTxt(e){if(!e)return'';function y(v){v=+v;return v<0?'前'+Math.abs(v):String(v)}return y(e.y0)+'–'+y(e.y1)}
/* 朝代交界年份重叠（如 618 同时属于隋和唐前、266 属于三国和西晋），
   csmapEraOf 取第一个匹配；所以点朝代时要挑一个「能落回本朝代」的年份，
   否则点了唐前会高亮成隋。 */
function eraPickYear(e){
  if(!e)return 0;
  var i,r;
  for(i=e.y0;i<=e.y1;i++){r=csmapEraOf(i);if(r&&r.k===e.k)return i}
  return Math.round((e.y0+e.y1)/2);
}
/* 朝代栏默认收起，调朝代时再展开（偏好存在本机） */
var ERA_BAR_KEY='xingce_rpg_cs_erabar';
function eraBarOpen(){try{return localStorage.getItem(ERA_BAR_KEY)==='1'}catch(e){return false}}
function setEraBar(on){
  try{localStorage.setItem(ERA_BAR_KEY,on?'1':'0')}catch(e){}
  var e=$('cs_eras'),t=$('cs_eraTog');
  if(e)e.hidden=!on;
  if(t){t.textContent=on?'收起':'展开朝代';t.setAttribute('aria-expanded',on?'true':'false')}
}
function eraJoints(){
  var eras=typeof CSMAP_ERAS!=='undefined'?CSMAP_ERAS:[],out=[],i,a,b;
  for(i=0;i<eras.length-1;i++){
    a=eras[i];b=eras[i+1];
    out.push({a:a,b:b,y:+b.y0,key:a.k+'|'+b.k,label:eraShort(a)+'与'+eraShort(b)+'交接'});
  }
  return out;
}
function nearerJoint(j,year,cur){
  var d=Math.abs(j.y-year),c=Math.abs(cur.y-year);
  if(d<c)return true;
  if(d>c)return false;
  if((j.y>=year)!==(cur.y>=year))return j.y>=year;
  return j.y>cur.y;
}
function nearestJunction(year){
  year=+year;if(!isFinite(year))year=0;
  var js=eraJoints(),best=js[0],i;
  if(!best)return null;
  for(i=1;i<js.length;i++)if(nearerJoint(js[i],year,best))best=js[i];
  return best;
}
function junctionWindow(j){
  if(!j)return null;
  return {y0:j.y-JUNCTION_PAD,y1:j.y+JUNCTION_PAD,linkY0:j.y-JUNCTION_LINK_PAD,linkY1:j.y+JUNCTION_LINK_PAD,j:j};
}
function yearMark(y){y=+y;return (y<0?'前':'')+Math.abs(y)}
function junctionLab(j,withYears){
  if(!j)return '交接';
  if(!withYears)return j.label;
  var w=junctionWindow(j);
  return j.label+'（'+yearMark(w.y0)+'年～'+yearMark(w.y1)+'年）';
}
function nameTokens(p){
  var out=[],i,a,k,src;
  if(p&&p.place&&String(p.place).trim())out.push(String(p.place).trim());
  src=String((p&&p.people)||'')+'、'+String((p&&p.rel)||'');
  a=src.split(/[、,，;；/／]+/);
  for(i=0;i<a.length;i++){k=a[i].trim();if(k)out.push(k)}
  return out;
}
function namesRelate(a,b){
  if(!a||!b)return false;
  if(a===b)return true;
  if(a.length<2||b.length<2)return false;
  return a.indexOf(b)>=0||b.indexOf(a)>=0;
}
function linkNeighbors(id,state){
  var out=[],seen={},i,l,o,links;
  if(!id)return out;
  seen[id]=1;
  links=typeof csmapLiveLinks==='function'?csmapLiveLinks(state):((state&&state.links)||[]);
  for(i=0;i<links.length;i++){
    l=links[i];if(!l||l.del)continue;
    o=l.a===id?l.b:(l.b===id?l.a:null);
    if(o&&!seen[o]){seen[o]=1;out.push(o)}
  }
  return out;
}
function pointById(id,pts,state){
  var i,p;
  if(!id)return null;
  if(typeof csmapPoint==='function'){p=csmapPoint(id);if(p)return p}
  pts=pts||(state&&state.points)||[];
  for(i=0;i<pts.length;i++)if(pts[i]&&pts[i].id===id)return pts[i];
  return null;
}
function junctionPoints(state,pts){
  state=state||(typeof csmapGet==='function'?csmapGet():{});
  var j=nearestJunction(state.year),w=junctionWindow(j),i,k,u,p,core=[],ids={},extra=[],hop,toks=[],names;
  pts=pts||(typeof csmapLivePoints==='function'?csmapLivePoints(state):(state.points||[]));
  if(!w)return [];
  for(i=0;i<pts.length;i++){
    p=pts[i];if(!p||p.del)continue;
    if(inYearWindow(p,w.y0,w.y1)){core.push(p);ids[p.id]=1}
  }
  for(i=0;i<core.length;i++){
    names=nameTokens(core[i]);
    for(k=0;k<names.length;k++)toks.push(names[k]);
  }
  function maybeAdd(p){
    if(!p||p.del||ids[p.id])return;
    if(!inYearWindow(p,w.linkY0,w.linkY1))return;
    ids[p.id]=1;extra.push(p);
  }
  for(i=0;i<core.length;i++){
    hop=linkNeighbors(core[i].id,state);
    for(k=0;k<hop.length;k++)maybeAdd(pointById(hop[k],pts,state));
  }
  for(i=0;i<pts.length;i++){
    p=pts[i];if(!p||p.del||ids[p.id])continue;
    names=nameTokens(p);
    for(k=0;k<toks.length;k++){
      for(u=0;u<names.length;u++)if(namesRelate(toks[k],names[u])){maybeAdd(p);k=toks.length;break}
    }
  }
  return core.concat(extra);
}
function parseNoteYears(text){
  var t=String(text||'').replace(/[—–−－～~至到]/g,'-'),re=/(公元前|前|公元)\s*(\d+)\s*年?/g,parts=[],m,i,spans=[],y,y2,gap,after,used={};
  while((m=re.exec(t)))parts.push({i:m.index,len:m[0].length,ad:m[1]==='公元',n:+m[2]});
  if(!parts.length)return null;
  function toY(p){return p.ad?p.n:-p.n}
  for(i=0;i<parts.length;i++){
    if(used[i])continue;
    y=toY(parts[i]);
    if(i+1<parts.length){
      gap=t.slice(parts[i].i+parts[i].len,parts[i+1].i);
      if(/^\s*-+\s*$/.test(gap)){
        used[i]=used[i+1]=1;
        y2=toY(parts[i+1]);
        spans.push({y0:Math.min(y,y2),y1:Math.max(y,y2)});
        continue;
      }
    }
    after=t.slice(parts[i].i+parts[i].len,parts[i].i+parts[i].len+6);
    if(/起/.test(after)){used[i]=1;spans.push({y0:y,y1:y+JUNCTION_PAD,fromStart:1});continue}
    used[i]=1;spans.push({y0:y,y1:y});
  }
  if(!spans.length)return null;
  y=spans[0].y0;y2=spans[0].y1;
  for(i=1;i<spans.length;i++){if(spans[i].y0<y)y=spans[i].y0;if(spans[i].y1>y2)y2=spans[i].y1}
  return {y0:y,y1:y2,spans:spans};
}
function yearsOverlapWindow(parsed,a,b){return !!(parsed&&parsed.y0<=b&&parsed.y1>=a)}
function bareTitle(text){return String(text||'').replace(/（[^）]*）/g,'').replace(/\([^)]*\)/g,'').trim()}
function titleMatches(text,names){
  var b=bareTitle(text),i,n;
  if(!b||b.length<2)return false;
  for(i=0;i<(names||[]).length;i++){
    n=bareTitle(names[i]);if(!n||n.length<2)continue;
    if(b===n||b.indexOf(n)>=0||n.indexOf(b)>=0)return true;
  }
  return false;
}
function junctionNoteFilter(era,j,extraNames){
  var n=typeof effectiveNote==='function'?effectiveNote(era):{ },w=junctionWindow(j),out={title:(n&&n.title)||(era&&era.n)||'',tlName:(n&&n.tlName)||((era&&era.n)||'')+'事件记',tl:[],ev:[]},tls,evs,i,x,py,names,tlAll=[],last=null,first=null,t;
  if(!w||!era)return out;
  tls=typeof tlsOf==='function'?tlsOf(n):[{tl:(n&&n.tl)||[]}];
  evs=typeof evsOf==='function'?evsOf(n):(n&&n.ev)||[];
  names=(extraNames||[]).slice();
  for(i=0;i<evs.length;i++){
    x=evs[i];
    py=parseNoteYears(x.h||'')||parseNoteYears(x.t||'');
    if(yearsOverlapWindow(py,w.y0,w.y1)||titleMatches(x.h,names)){
      out.ev.push(x);
      if(x.h)names.push(bareTitle(x.h));
    }
  }
  for(i=0;i<tls.length;i++)(tls[i].tl||[]).forEach(function(row){tlAll.push(row)});
  if(j&&era.k===j.a.k&&tlAll.length)last=tlAll[tlAll.length-1];
  if(j&&era.k===j.b.k&&tlAll.length)first=tlAll[0];
  for(i=0;i<tlAll.length;i++){
    t=tlAll[i];
    py=parseNoteYears(t);
    if(yearsOverlapWindow(py,w.y0,w.y1)||titleMatches(t,names)||t===last||t===first){
      if(out.tl.indexOf(t)<0)out.tl.push(t);
    }
  }
  return out;
}
function junctionTlHtml(name,tl){
  if(typeof csmapEraTlHtml==='function')return csmapEraTlHtml(name,tl);
  if(!tl||!tl.length)return '';
  return '<div class="cs-note-k">'+esc(name||'')+'</div><div class="cs-tl">'+tl.map(function(x,i){return (i?'<i></i>':'')+'<span>'+esc(x)+'</span>'}).join('')+'</div>';
}
function junctionNoteHtml(j,state){
  if(!j)return '';
  var pts=junctionPoints(state),names=[],i,left,right,h,sec;
  for(i=0;i<pts.length;i++)names=names.concat(nameTokens(pts[i]));
  left=junctionNoteFilter(j.a,j,names);
  right=junctionNoteFilter(j.b,j,names);
  function block(era,part){
    var s='<div class="cs-junc-era" data-cs-era-k="'+esc(era.k)+'">';
    if(part.tl&&part.tl.length)s+=junctionTlHtml(part.tlName||(era.n+'事件记'),part.tl);
    if(part.ev&&part.ev.length){
      s+='<div class="cs-note-k">'+esc(eraShort(era))+' · 重要事件</div><div class="cs-note-ev">';
      part.ev.forEach(function(x){s+='<div class="cs-note-item"><b>'+esc(x.h||'')+'</b><p>'+esc(x.t||'')+'</p></div>'});
      s+='</div>';
    }
    return s+'</div>';
  }
  h='<h3>'+esc(junctionLab(j,true))+'</h3>'+block(j.a,left)+block(j.b,right);
  if(!left.tl.length&&!left.ev.length&&!right.tl.length&&!right.ev.length)h+='<p class="mut">这一交接窗口内还没有事件记条目。</p>';
  return h;
}
function visibleByYear(state,pts){
  state=state||csmapGet();
  var mode=yearModeOf(state),year=+state.year,era=typeof csmapEraOf==='function'?csmapEraOf(year):null;
  pts=pts||csmapLivePoints(state);
  if(mode==='junction')return junctionPoints(state,pts);
  return pts.filter(function(p){
    if(mode==='year')return inYearWindow(p,year,year);
    if(mode==='around')return inYearWindow(p,year-5,year+5);
    if(mode==='all')return true;
    return inEra(p,era);
  });
}
function yearFull(y){y=+y;if(!isFinite(y))return'';return y<0?('公元前 '+Math.abs(y)+' 年'):('公元 '+y+' 年')}
function yearRangeLab(p){
  var s=yearSpan(p);
  function lab(y){return y<0?('前'+Math.abs(y)):String(y)}
  if(s.open)return lab(s.y0)+'～至今';
  if(s.y0===s.y1)return lab(s.y0);
  return lab(s.y0)+'～'+lab(s.y1);
}
function parseChain(text){
  return String(text||'').split(/[-—–−→＞>~～,，、;；|/／]+/).map(function(s){return s.trim()}).filter(Boolean);
}
function findByName(name,pts){
  pts=pts||csmapLivePoints();
  name=String(name||'').trim();
  if(!name)return{exact:[],loose:[],all:[]};
  var place=[],people=[],loose=[],i,p,pl,pe;
  for(i=0;i<pts.length;i++){
    p=pts[i];if(!p||p.del)continue;
    pl=String(p.place||'').trim();pe=String(p.people||'').trim();
    if(pl===name)place.push(p);
    else if(pe===name)people.push(p);
    else if((pl&&pl.indexOf(name)>=0)||(pe&&pe.indexOf(name)>=0))loose.push(p);
  }
  var exact=place.length?place:people;
  return{exact:exact,loose:loose,all:exact.length?exact:loose};
}
function stripTaggedBlock(h,start,open){
  var i=h.indexOf(start);if(i<0)return h;
  var mid=h.indexOf(open,i),end,k,d,a,b;
  if(mid<0)return h.slice(0,i)+h.slice(i+start.length);
  mid=h.indexOf('>',mid)+1;d=1;k=mid;end=h.length;
  while(k<h.length&&d>0){
    a=h.indexOf('<div',k);b=h.indexOf('</div>',k);
    if(b<0)break;
    if(a>=0&&a<b){d++;k=a+4}
    else{d--;k=b+6;if(d===0)end=k}
  }
  return h.slice(0,i)+h.slice(end);
}
function swapRelBlock(h,p){
  if(!h)return h;
  h=stripTaggedBlock(h,'<div class="cs-k">相关点</div>','<div class="cs-rel">');
  h=stripTaggedBlock(h,'<div class="cs-k">相关</div>','<div class="cs-v">');
  if(p&&p.rel){
    var blk='<div class="cs-k">相关</div><div class="cs-v">'+esc(p.rel)+'</div>';
    var row='<div class="row"><button type="button" class="btn sm" id="cs_cardEdit">';
    if(h.indexOf(row)>=0)h=h.replace(row,blk+row);else h+=blk;
  }
  return h;
}
function relList(p){return String((p&&p.rel)||'').split(/[、,，;；]+/).map(function(s){return s.trim()}).filter(Boolean)}
function setRel(p,arr){
  var seen={},out=[],i,n;
  for(i=0;i<arr.length;i++){n=arr[i];if(n&&!seen[n]){seen[n]=1;out.push(n)}}
  if(out.length)p.rel=out.join('、');else delete p.rel;
}
function addRelName(p,name){var a=relList(p);if(name&&a.indexOf(name)<0)a.push(name);setRel(p,a)}
function delRelName(p,name){setRel(p,relList(p).filter(function(n){return n!==name}))}
function syncRelForLink(a,b,on){
  var pa=csmapPoint(a),pb=csmapPoint(b);
  if(!pa||!pb)return;
  var na=pa.place||'',nb=pb.place||'';
  if(!na||!nb)return;
  if(on){addRelName(pa,nb);addRelName(pb,na)}
  else{delRelName(pa,nb);delRelName(pb,na)}
  if(typeof csmapNow==='function'){pa.upd=csmapNow();pb.upd=csmapNow()}
}
function goToPoint(id){
  var p=id?csmapPoint(id):null;
  if(!p||p.del)return;
  var s=csmapGet();
  if(p.y!=null&&+s.year!==+p.y){
    s.year=csmapClampY(p.y);s.at=csmapNow();
    if(typeof csmapSave==='function')csmapSave(true);
    if(typeof csmapDrawChrome==='function')csmapDrawChrome();
  }
  CS_LINK_ON=false;
  csmapSelect(id);
}

function setYearMode(mode){
  var s=csmapGet();
  if(mode==='handover')mode='junction';
  if(mode!=='year'&&mode!=='around'&&mode!=='era'&&mode!=='all'&&mode!=='junction')mode='era';
  s.yearMode=mode;
  s.eraOnly=mode!=='all';
  s.at=csmapNow();
  csmapSave(true);
  if(typeof csmapDrawChrome==='function')csmapDrawChrome();
  if(typeof csmapRefreshMap==='function')csmapRefreshMap();
  drawList();
}
function setBaseMode(mode){
  var s=csmapGet();
  s.baseMode=(mode==='simple'||mode==='topo'||mode==='sat'||mode==='sat1')?mode:'detail';
  s.at=csmapNow();
  csmapSave(true);
  if(CS_MAP)applyBasemap(CS_MAP);
  drawBaseTog();
  syncBaseLab();
}

var SIMPLE_PACK=null,SIMPLE_P=null,CS_SIMPLE_LY=null,CS_CITY_LY=null,STRIP_OFF=false,STRIP_OPEN=null,STRIP_SCROLL=0,PLAY_T=null,HOLD={},LIST_COLLAPSED=null,NOTE_COLLAPSED=null;

function loadSimple(){
  if(SIMPLE_PACK)return Promise.resolve(SIMPLE_PACK);
  if(SIMPLE_P)return SIMPLE_P;
  if(typeof CS_INLINE_SIMPLE!=='undefined'&&CS_INLINE_SIMPLE){
    SIMPLE_PACK=CS_INLINE_SIMPLE;
    SIMPLE_P=Promise.resolve(SIMPLE_PACK);
    return SIMPLE_P;
  }
  function first(list,i){
    i=i||0;
    if(i>=list.length)return Promise.reject(new Error('简图数据暂时无法加载'));
    return fetch(list[i],{cache:'no-store'}).then(function(r){if(!r||!r.ok)throw new Error('bad');return r.json()}).catch(function(){return first(list,i+1)});
  }
  SIMPLE_P=first(csmapAssetUrls('csmap-simple.json')).then(function(pack){SIMPLE_PACK=pack;return pack}).catch(function(e){SIMPLE_P=null;throw e});
  return SIMPLE_P;
}
function clearSimpleLayers(map){
  [CS_SIMPLE_LY,CS_CITY_LY].forEach(function(ly){
    if(!ly)return;
    try{if(map)map.removeLayer(ly)}catch(e){}
  });
  CS_SIMPLE_LY=null;CS_CITY_LY=null;
  if(map&&map.getContainer){
    map.getContainer().classList.remove('cs-simple');
    var n=map.getContainer().querySelector('.cs-simple-note');if(n)n.remove();
    var box=map.getContainer().querySelector('.cs-scs-inset');
    if(box){try{if(box._csMap)box._csMap.remove()}catch(e){}box.remove()}
  }
}
function addSimpleLayers(map,pack){
  if(!map||typeof L==='undefined'||!pack)return;
  clearSimpleLayers(map);
  map.getContainer().classList.add('cs-simple');
  var dark=typeof isDarkTheme==='function'&&isDarkTheme();
  var g=L.layerGroup();
  function styleProv(f){
    var fill=(f.properties&&f.properties.fill)||(dark?'#2a2c28':'#f6f4ec');
    return{className:'cs-prov',color:dark?'#7a7e72':'#6b6f63',weight:1,fillColor:fill,fillOpacity:dark?0.72:.92};
  }
  if(pack.provinces)g.addLayer(L.geoJSON(pack.provinces,{interactive:false,style:styleProv}));
  if(pack.scs)g.addLayer(L.geoJSON(pack.scs,{interactive:false,style:function(){return{className:'cs-prov',color:dark?'#7a7e72':'#6b6f63',weight:.8,fillColor:'#F5E9A8',fillOpacity:dark?0.55:.85}}}));
  if(pack.lakes)g.addLayer(L.geoJSON(pack.lakes,{interactive:false,style:function(){return{className:'cs-lake',color:'#6aa9c9',weight:.6,fillColor:'#b7d9ec',fillOpacity:dark?0.45:.75}}}));
  if(pack.rivers)g.addLayer(L.geoJSON(pack.rivers,{interactive:false,style:function(f){var sr=(f.properties&&+f.properties.sr)||6;return{className:'cs-river',color:dark?'#6eb0d4':'#4fa8d8',weight:sr<=2?2.2:(sr<=4?1.5:1),opacity:.9,lineCap:'round'}}}));
  if(pack.nine)g.addLayer(L.geoJSON(pack.nine,{interactive:false,style:function(){return{className:'cs-nine',color:dark?'#d0a060':'#c47a16',weight:2,opacity:.95,dashArray:'4 6'}}}));
  CS_SIMPLE_LY=g;g.addTo(map);
  CS_CITY_LY=L.layerGroup();CS_CITY_LY.addTo(map);
  syncSimpleLabs(map,pack);
  if(!map._csSimpleZoom){map._csSimpleZoom=1;map.on('zoomend',function(){if(csmapGet().baseMode==='simple')syncSimpleLabs(map,SIMPLE_PACK||pack)})}
  ensureSimpleNote(map,pack);
  ensureScsInset(map,pack);
}
function syncSimpleLabs(map,pack){
  if(!map||!CS_CITY_LY||!pack)return;
  CS_CITY_LY.clearLayers();
  var z=map.getZoom();
  (pack.labels||[]).forEach(function(c){
    if((c.z||0)>z)return;
    CS_CITY_LY.addLayer(L.marker([c.lat,c.lng],{interactive:false,keyboard:false,icon:L.divIcon({className:'cs-prov-lab',html:'<span>'+esc(c.n)+'</span>',iconSize:[0,0],iconAnchor:[0,0]})}));
  });
  (pack.cities||[]).forEach(function(c){
    if((c.z||0)>z)return;
    var cls=c.k==='star'?'cs-city-lab star':(c.k==='cap'?'cs-city-lab cap':'cs-city-lab');
    var html=c.k==='star'?('<span class="star">★</span><span>'+esc(c.n)+'</span>'):('<span>'+esc(c.n)+'</span>');
    CS_CITY_LY.addLayer(L.marker([c.lat,c.lng],{interactive:false,keyboard:false,icon:L.divIcon({className:cls,html:html,iconSize:[0,0],iconAnchor:[0,0]})}));
  });
}
function ensureSimpleNote(map,pack){
  var el=map.getContainer();if(!el)return;
  var n=el.querySelector('.cs-simple-note');
  if(!n){n=document.createElement('div');n.className='cs-simple-note';el.appendChild(n)}
  n.textContent=(pack&&pack.note)||'学习用示意图 · 非标准地图';
}
function ensureScsInset(map,pack){
  var el=map.getContainer();if(!el||!pack)return;
  var box=el.querySelector('.cs-scs-inset');
  if(!box){
    box=document.createElement('div');box.className='cs-scs-inset';box.setAttribute('aria-label','南海诸岛');
    box.innerHTML='<div class="cs-scs-map" id="cs_scsMap"></div><div class="cs-scs-cap">南海诸岛</div>';
    el.appendChild(box);
  }
  if(box._csReady||typeof L==='undefined')return;
  try{
    var m=L.map(box.querySelector('.cs-scs-map'),{center:[12.5,115],zoom:4,zoomControl:false,attributionControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,touchZoom:false});
    if(pack.scs)L.geoJSON(pack.scs,{interactive:false,style:function(){return{color:'#6b6f63',weight:.8,fillColor:'#F5E9A8',fillOpacity:.9}}}).addTo(m);
    if(pack.nine)L.geoJSON(pack.nine,{interactive:false,style:function(){return{color:'#c47a16',weight:1.6,dashArray:'3 4'}}}).addTo(m);
    if(pack.provinces){
      L.geoJSON(pack.provinces,{interactive:false,filter:function(f){return f.properties&&(f.properties.n==='海南'||f.properties.full==='海南省'||f.properties.n==='广东')},style:function(f){return{color:'#6b6f63',weight:.7,fillColor:(f.properties&&f.properties.fill)||'#F5E9A8',fillOpacity:.9}}}).addTo(m);
    }
    try{m.fitBounds([[3,105],[23,122]],{padding:[4,4]})}catch(e){}
    box._csReady=1;box._csMap=m;
  }catch(e){}
}

function applyBasemap(map){
  map=map||CS_MAP;
  if(!map||typeof L==='undefined')return;
  var simple=yearModeOf&&csmapGet&&csmapGet().baseMode==='simple';
  // always clear previous simple overlay first
  clearSimpleLayers(map);
  if(!simple){
    if(typeof BASE0==='function')BASE0(map);
    else if(CS_BASE_APPLY)CS_BASE_APPLY(map);
    return;
  }
  (CS_TILES||[]).forEach(function(ly){try{map.removeLayer(ly)}catch(e){}});
  CS_TILES=[];
  map.getContainer().classList.add('cs-simple');
  CS_BASE_DARK=typeof isDarkTheme==='function'&&isDarkTheme();
  loadSimple().then(function(pack){
    if(csmapGet().baseMode!=='simple')return;
    addSimpleLayers(map,pack);
  }).catch(function(){toast('简图边界暂时无法加载，已保持空白底图')});
}

function enhanceChrome(){
  var tab=$('t-csmap'),eraBox=tab&&tab.querySelector('.cs-era');
  if(!eraBox)return;
  var s=csmapGet(),era=csmapEraOf(s.year),mode=yearModeOf(s),visN=csmapVisible(s).length;
  if(!$('cs_eras')){
    var eras=document.createElement('div');
    eras.id='cs_eras';eras.className='cs-eras';eras.setAttribute('role','tablist');eras.setAttribute('aria-label','朝代');
    eraBox.insertBefore(eras,eraBox.firstChild);
  }
  if(!$('cs_eraBar')){
    var ebar=document.createElement('div');
    ebar.id='cs_eraBar';ebar.className='cs-era-bar';
    eraBox.insertBefore(ebar,$('cs_eras'));
    ebar.addEventListener('click',function(e){
      var t=e.target&&e.target.closest?e.target.closest('#cs_eraTog'):null;
      if(!t)return;
      setEraBar(!eraBarOpen());
    });
  }
  if(!$('cs_yearrow')){
    var row=document.createElement('div');
    row.id='cs_yearrow';row.className='cs-yearrow';
    row.innerHTML='<div class="cs-yearbig" id="cs_yearBig"></div>'+
      '<button type="button" class="btn sec sm" id="cs_stripTog">收起</button>'+
      '<button type="button" class="btn sec sm" id="cs_play" aria-label="逐年播放">播放</button>';
    var lab=$('cs_eraLab');
    var hook=(lab&&lab.parentNode&&lab.parentNode.parentNode===eraBox)?lab.parentNode:(eraBox.querySelector('.row')||$('cs_year'));
    eraBox.insertBefore(row,hook||null);
    if(lab)lab.style.display='none';
    if($('cs_stripTog'))$('cs_stripTog').onclick=function(){
      var box=$('cs_evstrip');
      if(box&&!STRIP_OFF){STRIP_SCROLL=box.scrollLeft||STRIP_SCROLL||0;box._csScrollLock=1}
      STRIP_OFF=!STRIP_OFF;enhanceChrome()
    };
    if($('cs_play'))$('cs_play').onclick=function(){togglePlay()};
  }
  if(!$('cs_yearModes')){
    var modes=document.createElement('div');
    modes.id='cs_yearModes';modes.className='cs-year-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label','展示范围');
    var only=$('cs_eraOnly');
    if(only){only.style.display='none';only.parentNode.insertBefore(modes,only)}
    else eraBox.insertBefore(modes,$('cs_year')||null);
    modes.addEventListener('click',function(e){
      var mb=e.target.closest('[data-cs-match]');
      if(mb){
        stopPlay();
        var stm=csmapGet();stm.eraMatch=mb.getAttribute('data-cs-match');stm.at=csmapNow();csmapSave(true);
        csmapDrawChrome();csmapRefreshMap();
        return;
      }
      var b=e.target.closest('[data-cs-ym]');if(!b)return;
      stopPlay();
      setYearMode(b.getAttribute('data-cs-ym'));
    });
  }
  if(!$('cs_evstrip')){
    var strip=document.createElement('div');
    strip.id='cs_evstrip';strip.className='cs-evstrip';strip.setAttribute('aria-label','事件带');
    eraBox.insertBefore(strip,$('cs_year')||null);
  }
  if(!$('cs_baseTog')){
    var tools=$('t-csmap')&&$('t-csmap').querySelector('.cs-tools');
    if(tools){
      var tog=document.createElement('div');
      tog.id='cs_baseTog';tog.className='cs-base-tog';tog.setAttribute('role','group');tog.setAttribute('aria-label','底图显示');
      tools.insertBefore(tog,tools.firstChild);
      tog.addEventListener('click',function(e){
        var b=e.target.closest('[data-cs-base]');if(!b)return;
        setBaseMode(b.getAttribute('data-cs-base'));
      });
    }
  }
  var eras=$('cs_eras');
  if(eras){
    if(!eras._csBuilt){
      eras._csBuilt=1;
      eras.innerHTML=(function(){
        var html='',i,e,openDong=false;
        for(i=0;i<CSMAP_ERAS.length;i++){
          e=CSMAP_ERAS[i];
          if(e.k==='chunqiu'){html+='<span class="cs-era-group" title="东周（春秋、战国）"><span class="cs-era-group-lab">东周</span>';openDong=true}
          html+='<button type="button" role="tab" data-cs-era="'+e.k+'" aria-selected="false"><b>'+esc(e.short||e.n)+'</b><i>'+esc(eraRangeTxt(e))+'</i></button>';
          if(openDong&&e.k==='zhanguo'){html+='</span>';openDong=false}
        }
        return html;
      })();
      eras.addEventListener('click',function(e){
        var b=e.target.closest?e.target.closest('[data-cs-era]'):null;if(!b)return;
        var er=null,i;
        for(i=0;i<CSMAP_ERAS.length;i++)if(CSMAP_ERAS[i].k===b.getAttribute('data-cs-era'))er=CSMAP_ERAS[i];
        if(!er)return;
        stopPlay();
        var s=csmapGet();
        s.year=csmapClampY(eraPickYear(er));
        s.at=csmapNow();
        csmapSave(true);
        FIT_ERA=null;
        csmapDrawChrome();
        csmapRefreshMap();
      });
    }
    // 只更新选中态，不重建按钮（重建会导致按下/抬起之间节点被替换，click 丢失）
    var ebs=eras.querySelectorAll('[data-cs-era]');
    for(var ei=0;ei<ebs.length;ei++){
      var eon=!!(era&&ebs[ei].getAttribute('data-cs-era')===era.k);
      if(ebs[ei].classList.contains('on')!==eon)ebs[ei].classList.toggle('on',eon);
      ebs[ei].setAttribute('aria-selected',eon?'true':'false');
    }
    var ebar2=$('cs_eraBar');
    if(ebar2){
      var open=eraBarOpen();
      ebar2.innerHTML='<span class="cs-era-now"><b>'+esc(era?eraShort(era):'')+'</b><i>'+esc(era?eraRangeTxt(era):'')+'</i></span>'+
        '<button type="button" class="cs-era-tog" id="cs_eraTog" aria-expanded="'+(open?'true':'false')+'" aria-controls="cs_eras">'+(open?'收起':'展开朝代')+'</button>';
      setEraBar(open);
    }
  }
  if($('cs_yearBig'))$('cs_yearBig').textContent=yearFull(s.year);
  if($('cs_stripTog'))$('cs_stripTog').textContent=STRIP_OFF?'展开事件':'收起';
  if($('cs_play')){
    $('cs_play').textContent=PLAY_T?'暂停':'播放';
    $('cs_play').classList.toggle('on',!!PLAY_T);
  }
  var modes=$('cs_yearModes');
  if(modes){
    var em=eraMatchMode();
    modes.innerHTML='<span class="cs-year-count">'+(mode==='all'?'全部时期':(mode==='junction'?junctionLab(nearestJunction(s.year),false):'这一时期'))+' <b>'+visN+'</b>件</span>'+
      [['year','仅当年'],['around','前后5年'],['era','整个时期'],['junction','交接'],['all','所有时期']].map(function(x){
        return'<button type="button" data-cs-ym="'+x[0]+'" class="'+(mode===x[0]?'on':'')+'">'+x[1]+'</button>';
      }).join('')+
      '<span class="cs-match" role="group" aria-label="按时间还是按朝代"><button type="button" data-cs-match="time" class="'+(em==='time'?'on':'')+'">按时间</button><button type="button" data-cs-match="era" class="'+(em==='era'?'on':'')+'">按朝代</button></span>';
  }
  /* 盛世 / 中兴 徽章 */
  if(!PROSPERITY)csmapWarmProsperity().catch(function(){});
  if(!$('cs_prosperity')){
    var pr=document.createElement('div');
    pr.id='cs_prosperity';pr.className='cs-prosp';
    eraBox.insertBefore(pr,$('cs_evstrip')||$('cs_year')||null);
    pr.addEventListener('click',function(e){
      var b=e.target&&e.target.closest?e.target.closest('[data-cs-prosp]'):null;
      if(!b)return;
      stopPlay();
      var st=csmapGet();st.year=csmapClampY(+b.getAttribute('data-cs-prosp'));st.at=csmapNow();csmapSave(true);
      csmapDrawChrome();csmapRefreshMap();
    });
  }
  var prBox=$('cs_prosperity');
  if(prBox){
    var plist=eraProsperity(era);
    prBox.innerHTML=plist.length?('<span class="cs-prosp-lab">盛世</span>'+plist.map(function(x){
      return'<button type="button" class="cs-prosp-chip k-'+x.kind+'" data-cs-prosp="'+x.y0+'" title="'+esc(x.name)+' '+yearTxt(x.y0)+'–'+yearTxt(x.y1)+'">'+esc(x.name)+' '+yearTxt(x.y0)+'–'+yearTxt(x.y1)+'</button>';
    }).join('')):'';
    prBox.hidden=!plist.length;
  }
  drawBaseTog();
  drawStrip();
  eraBox.classList.toggle('cs-strip-off',!!STRIP_OFF);
  layoutDesk();
}
function drawBaseTog(){
  var box=$('cs_baseTog');if(!box)return;
  var mode=csmapGet().baseMode||'detail';
  if(mode!=='simple'&&mode!=='topo'&&mode!=='sat'&&mode!=='sat1')mode='detail';
  box.innerHTML=[['detail','标准'],['topo','地形'],['sat','卫星'],['sat1','卫星1'],['simple','简图']].map(function(x){
    return'<button type="button" data-cs-base="'+x[0]+'" class="'+(mode===x[0]?'on':'')+'">'+x[1]+'</button>';
  }).join('');
}
function drawStrip(){
  var box=$('cs_evstrip');if(!box)return;
  if(!box._csScrollSave){
    box._csScrollSave=1;
    box.addEventListener('scroll',function(){if(!box._csScrollLock)STRIP_SCROLL=box.scrollLeft||0},{passive:true});
  }
  if(STRIP_OFF){
    if(!box._csScrollLock)STRIP_SCROLL=box.scrollLeft||STRIP_SCROLL||0;
    box._csScrollLock=1;
    box.setAttribute('hidden','');box.innerHTML='';
    return
  }
  box.removeAttribute('hidden');
  var keepScroll=STRIP_SCROLL||0;
  if(!box._csScrollLock && (box.scrollLeft||0)>0)keepScroll=box.scrollLeft;
  var s=csmapGet(),mode=yearModeOf(s),era=csmapEraOf(s.year),year=+s.year;
  var pts=visibleByYear(s).slice();
  pts.sort(function(a,b){return yearSpan(a).y0-yearSpan(b).y0||String(a.id).localeCompare(String(b.id))});
  if(!pts.length){box.innerHTML='<p class="mut" style="margin:10px 8px;font-size:12px">这一筛选下没有条目。</p>';box.scrollLeft=0;STRIP_SCROLL=0;return}
  var y0,y1;
  if(mode==='era'&&era){y0=era.y0;y1=Math.min(era.y1,CSMAP_Y1)}
  else if(mode==='all'){y0=CSMAP_Y0;y1=CSMAP_Y1}
  else if(mode==='junction'){var jw=junctionWindow(nearestJunction(year));if(jw){y0=jw.linkY0;y1=jw.linkY1}else{y0=year-40;y1=year+40}}
  else{y0=year-40;y1=year+40}
  if(y1<=y0)y1=y0+1;
  var span=y1-y0;
  var bags={},order=[],i,p,ys,py,key,g,carry=[];
  var pinYear=(mode==='year'||mode==='around');  /* 只有窄窗口才把跨年的点钉到当前年 */
  for(i=0;i<pts.length;i++){
    p=pts[i];ys=yearSpan(p);py=ys.y0;
    if(pinYear&&ys.y0<=year&&year<=ys.y1)py=year;
    if(py>=y0-1&&py<=y1+1){
      key=String(py);
      if(!bags[key]){bags[key]={y:py,pts:[],open:STRIP_OPEN===key};order.push(key)}
      bags[key].pts.push(p);
    }else if(ys.y0<y0&&ys.y1>=y0){
      carry.push(p);   /* 本朝之前就有、本朝还在的点（泰山、都江堰这类） */
    }
  }
  order.sort(function(a,b){return bags[a].y-bags[b].y});
  /* 挨得太近的事件合并成一个「+N」徽章：留出约 5% 的时间宽度，
     否则不同年份的标签会横着叠在一起（618/619/620 那种）。 */
  var gapMin=Math.max(1,Math.round(span*0.05)),groups=[];
  order.forEach(function(k){
    var b=bags[k],last=groups[groups.length-1];
    if(last&&b.y-last.y1<gapMin){last.pts=last.pts.concat(b.pts);last.y1=b.y;last.open=last.open||b.open}
    else groups.push({y:b.y,y1:b.y,pts:b.pts.slice(),open:b.open,key:k});
  });
  var carryOpen=STRIP_OPEN==='carry';
  var carryHtml=carry.length?(carryOpen?
    '<div class="cs-evbag open" style="left:1%"><button type="button" class="cs-evit'+(carry.some(function(x){var s2=yearSpan(x);return s2.y0<=year&&year<=s2.y1})?' on':'')+'" data-cs-evexp="carry"><b>延续至今 +'+carry.length+'</b><span>本朝仍在</span></button><div class="cs-evexp">'+carry.map(function(x){
      return'<button type="button" data-cs-evid="'+esc(x.id)+'" data-cs-evy="'+(x.y!=null?x.y:year)+'">'+esc(x.place||'未命名')+' <em style="font-style:normal;color:#6b7078">'+((x.y<0?'前':'')+Math.abs(x.y))+'起</em></button>';
    }).join('')+'</div></div>':
    '<button type="button" class="cs-evit" data-cs-evexp="carry" style="left:1%"><b>延续至今 +'+carry.length+'</b><span>本朝仍在</span></button>'):'';
  var bandsHtml=(PROSPERITY||[]).filter(function(x){return x.y1>=y0&&x.y0<=y1}).map(function(x){
    var a=Math.max(x.y0,y0),b=Math.min(x.y1,y1);
    return'<div class="cs-evband k-'+x.kind+'" style="left:'+(((a-y0)/span)*100).toFixed(2)+'%;width:'+Math.max(0.8,((b-a)/span)*100).toFixed(2)+'%"></div>';
  }).join('');
  var width=Math.max(100, (groups.length+(carry.length?1:0))*88);
  box.innerHTML='<div class="cs-evline" style="width:'+width+'%">'+carryHtml+bandsHtml+groups.map(function(g){
    var pct=((g.y-y0)/span*100);pct=Math.max(carry.length?7:2,Math.min(98,pct));
    var on=g.pts.some(function(x){var s2=yearSpan(x);return s2.y0<=year&&year<=s2.y1});
    var sub=(g.y<0?'前':'')+Math.abs(g.y)+(g.y1!==g.y?('–'+(g.y1<0?'前':'')+Math.abs(g.y1)):'');
    if(g.pts.length===1){
      return'<button type="button" class="cs-evit'+(on?' on':'')+'" data-cs-evid="'+esc(g.pts[0].id)+'" data-cs-evy="'+g.y+'" style="left:'+pct.toFixed(2)+'%"><b>'+esc(g.pts[0].place||'未命名')+'</b><span>'+esc(sub)+'</span></button>';
    }
    if(g.open){
      return'<div class="cs-evbag open" style="left:'+pct.toFixed(2)+'%"><button type="button" class="cs-evit'+(on?' on':'')+'" data-cs-evexp="'+esc(g.key)+'" data-cs-evy="'+g.y+'"><b>'+esc(g.pts[0].place||'未命名')+' +'+g.pts.length+'</b><span>'+esc(sub+' · '+g.pts.length+'件')+'</span></button><div class="cs-evexp">'+g.pts.map(function(x){
        return'<button type="button" data-cs-evid="'+esc(x.id)+'" data-cs-evy="'+(x.y!=null?x.y:g.y)+'">'+esc(x.place||'未命名')+'</button>';
      }).join('')+'</div></div>';
    }
    return'<button type="button" class="cs-evit'+(on?' on':'')+'" data-cs-evexp="'+esc(g.key)+'" data-cs-evy="'+g.y+'" style="left:'+pct.toFixed(2)+'%"><b>'+esc(g.pts[0].place||'未命名')+' +'+g.pts.length+'</b><span>'+esc(sub+' · '+g.pts.length+'件')+'</span></button>';
  }).join('')+'</div>';
  function restoreStripScroll(){box.scrollLeft=keepScroll;STRIP_SCROLL=keepScroll;box._csScrollLock=0}
  restoreStripScroll();
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(restoreStripScroll);
  setTimeout(restoreStripScroll,0);
  setTimeout(restoreStripScroll,50);
  if(!box._csS){
    box._csS=1;
    box.addEventListener('click',function(e){
      var idBtn=e.target.closest('[data-cs-evid]');
      var exp=e.target.closest('[data-cs-evexp]');
      stopPlay();
      if(idBtn||exp){
        STRIP_SCROLL=box.scrollLeft||STRIP_SCROLL||0;
        box._csScrollLock=1;
      }
      if(idBtn){
        var id=idBtn.getAttribute('data-cs-evid');
        var yy=+idBtn.getAttribute('data-cs-evy');
        var st=csmapGet();
        if(isFinite(yy)){st.year=csmapClampY(yy);st.at=csmapNow();csmapSave(true)}
        goToPoint(id);
        box._csScrollLock=0;
        return;
      }
      if(exp){
        var k=exp.getAttribute('data-cs-evexp');
        STRIP_OPEN=(STRIP_OPEN===k)?null:k;
        var st=csmapGet();
        var evy=exp.getAttribute('data-cs-evy');
        if(evy!=null&&evy!==''&&isFinite(+evy)){st.year=csmapClampY(+evy);st.at=csmapNow();csmapSave(true)}
        csmapDrawChrome();
        csmapRefreshMap();
        box._csScrollLock=0;
        return;
      }
    });
  }
}

function stopPlay(){
  if(PLAY_T){clearInterval(PLAY_T);PLAY_T=null}
  if($('cs_play')){$('cs_play').textContent='播放';$('cs_play').classList.remove('on')}
}
function togglePlay(){
  if(PLAY_T){stopPlay();return}
  var s=csmapGet();
  s.yearMode='year';
  s.at=csmapNow();
  csmapSave(true);
  csmapDrawChrome();
  csmapRefreshMap();
  PLAY_T=setInterval(function(){
    var s=csmapGet(),era=csmapEraOf(s.year),end=era?Math.min(era.y1,CSMAP_Y1):CSMAP_Y1;
    if(s.year>=end){
      stopPlay();
      toast(era?('已到'+era.n+'末年'):'已到时间轴尽头');
      return;
    }
    s.year=csmapClampY(s.year+1);
    s.at=csmapNow();
    csmapSave(true);
    csmapDrawChrome();
    csmapRefreshMap();
  },800);
}

function csLinkPadPx(focus,war){return focus?(war?18:16):(war?15:13)}
function csLinkBendAuto(a,b,idx,n){
  // Fan curves so multiple links from one hub do not stack as straight bars
  if(n<=1)return (idx%2?1:-1)*10;
  var span=Math.min(46,14+n*6),step=span/Math.max(1,n-1);
  var signed=(idx-(n-1)/2);
  if(Math.abs(signed)<0.01)signed=idx%2?0.55:-0.55;
  return signed*step;
}
function csmapDrawLinkFancy(l,sel,opts){
  var a=csmapPoint(l.a),b=csmapPoint(l.b);if(!a||!b||a.del||b.del||!CS_LINES||!CS_MAP)return;
  opts=opts||{};
  var focus=!!opts.focus,war=(l.kind==='war')||csmapKindOf(a)==='battle'||csmapKindOf(b)==='battle';
  var dir=l.dir||(l.kind==='seq'||l.kind==='war'?'ab':'both');
  var bend=opts.bend!=null?+opts.bend:0;
  var dark=typeof isDarkTheme==='function'&&isDarkTheme();
  var color=war?(dark?'#f08a84':'#b4433b'):(l.kind==='seq'?(dark?'#9db0f0':'#3d5a9e'):(dark?'#b8bec8':'#5a6472'));
  if(focus)color=war?(dark?'#ffb4ae':'#8f2a24'):(dark?'#c2cdf8':'#2f3e8f');
  else if(!war&&l.kind!=='seq')color=dark?'#9aa3b0':'#6a7380';
  var pad=csLinkPadPx(focus,war);
  var path=csLinkCurvePts(a,b,bend,pad);
  var halo=dark?'rgba(12,14,18,.55)':'rgba(255,255,255,.88)';
  // thinner / calmer when not focused
  var w=focus?(war?3.6:3.1):(war?2.6:2.0);
  var op=focus?0.96:(war?0.82:0.72);
  CS_LINES.addLayer(L.polyline(path,{color:halo,weight:w+2.4,opacity:focus?0.9:.7,lineCap:'round',lineJoin:'round',interactive:false}));
  CS_LINES.addLayer(L.polyline(path,{color:color,weight:w,opacity:op,lineCap:'round',lineJoin:'round',interactive:false,className:focus?'cs-link-focus':''}));
  var o={war:war,big:!!focus,mid:1};
  // Mid-line arrows so direction is obvious (user: 箭头放到线条的中间)
  if(dir==='both'){
    csFancyArrowOnPath(path,color,{war:o.war,big:o.big,mid:1,t:0.38,flip:0});
    csFancyArrowOnPath(path,color,{war:o.war,big:o.big,mid:1,t:0.62,flip:1});
  }else if(dir==='ba'){
    csFancyArrowOnPath(path,color,{war:o.war,big:o.big,mid:1,t:0.5,flip:1});
  }else{
    csFancyArrowOnPath(path,color,{war:o.war,big:o.big,mid:1,t:0.5,flip:0});
  }
}
function csLinkCurvePts(a,b,bend,pad){
  if(!CS_MAP)return[[a.lat,a.lng],[b.lat,b.lng]];
  pad=+pad||0;
  var p1=CS_MAP.latLngToLayerPoint(L.latLng(a.lat,a.lng)),p2=CS_MAP.latLngToLayerPoint(L.latLng(b.lat,b.lng));
  var dx=p2.x-p1.x,dy=p2.y-p1.y,len=Math.sqrt(dx*dx+dy*dy)||1;
  // stop short of pins/labels
  if(pad>0&&len>pad*2+8){
    p1=L.point(p1.x+(dx/len)*pad,p1.y+(dy/len)*pad);
    p2=L.point(p2.x-(dx/len)*pad,p2.y-(dy/len)*pad);
    dx=p2.x-p1.x;dy=p2.y-p1.y;len=Math.sqrt(dx*dx+dy*dy)||1;
  }
  if(!bend){
    return[CS_MAP.layerPointToLatLng(p1),CS_MAP.layerPointToLatLng(p2)].map(function(ll){return[ll.lat,ll.lng]});
  }
  var mx=(p1.x+p2.x)/2,my=(p1.y+p2.y)/2;
  var c=L.point(mx+(-dy/len)*bend,my+(dx/len)*bend),out=[],i,t,x,y,ll;
  for(i=0;i<=16;i++){t=i/16;x=(1-t)*(1-t)*p1.x+2*(1-t)*t*c.x+t*t*p2.x;y=(1-t)*(1-t)*p1.y+2*(1-t)*t*c.y+t*t*p2.y;ll=CS_MAP.layerPointToLatLng(L.point(x,y));out.push([ll.lat,ll.lng])}
  return out;
}
function csFancyArrowOnPath(path,color,opts){
  if(!CS_MAP||!CS_LINES||!path||path.length<2)return;opts=opts||{};
  var t=opts.t!=null?+opts.t:0.5;if(t<0.08)t=0.08;if(t>0.92)t=0.92;
  var pts=path.map(function(ll){return CS_MAP.latLngToLayerPoint(L.latLng(ll[0],ll[1]))});
  // arc-length sample for mid placement on curves
  var seg=[],total=0,i,d;
  for(i=0;i<pts.length-1;i++){d=pts[i].distanceTo(pts[i+1]);seg.push(d);total+=d}
  if(total<1)return;
  var target=total*t,acc=0,u=0,p=pts[0],n1=pts[0],n2=pts[1]||pts[0],deg,ll,cls,qa,qb;
  for(i=0;i<seg.length;i++){
    if(acc+seg[i]>=target||i===seg.length-1){
      u=seg[i]?((target-acc)/seg[i]):0;if(u<0)u=0;if(u>1)u=1;
      qa=pts[i];qb=pts[i+1]||pts[i];
      p=L.point(qa.x+(qb.x-qa.x)*u,qa.y+(qb.y-qa.y)*u);
      n1=qa;n2=qb;
      break;
    }
    acc+=seg[i];
  }
  if(opts.flip){var tmp=n1;n1=n2;n2=tmp}
  deg=Math.atan2(n2.y-n1.y,n2.x-n1.x)*180/Math.PI;
  ll=CS_MAP.layerPointToLatLng(p);
  cls='cs-arr mid'+(opts.war?' war':'')+(opts.big?' big':'');
  CS_LINES.addLayer(L.marker(ll,{icon:L.divIcon({className:cls,html:'<i style="border-left-color:'+color+';transform:rotate('+deg+'deg)"></i>',iconSize:[0,0],iconAnchor:[0,0]}),interactive:false,keyboard:false,zIndexOffset:200}));
}
function csFancyArrow(a,b,color,opts){
  // legacy helper: mid-point on straight chord
  if(!CS_MAP||!CS_LINES)return;opts=opts||{};
  var path=csLinkCurvePts(a,b,0,csLinkPadPx(!!opts.big,!!opts.war));
  csFancyArrowOnPath(path,color,{war:!!opts.war,big:!!opts.big,mid:1,t:0.5,flip:0});
}
try{window.csmapDrawLinkFancy=csmapDrawLinkFancy;window.csLinkBendAuto=csLinkBendAuto}catch(e){}

function parseDirectedLines(text){
  var lines=String(text||'').split(/\n+/),out=[],i,line,parts,j,note,sp;
  for(i=0;i<lines.length;i++){
    line=String(lines[i]||'').trim();if(!line)continue;
    note='';
    sp=line.match(/^(.*?)(?:\s{2,}|\t+|\s+[：:]\s*)(.+)$/);
    if(sp){line=sp[1].trim();note=sp[2].trim()}
    // bidirectional first (<> and <->), then plain > as arrow (a>d>c)
    line=line.replace(/<->|<>|↔|⇄|⟷/g,'⇔').replace(/->|→|⇒|＞|›/g,'→').replace(/>/g,'→').replace(/<-|←|≦|‹/g,'←');
    if(line.indexOf('⇔')>=0){
      parts=line.split(/⇔+/).map(function(s){return s.trim()}).filter(Boolean);
      for(j=0;j<parts.length-1;j++)out.push({a:parts[j],b:parts[j+1],dir:'both',war:0,note:j===parts.length-2?note:''});
      continue;
    }
    if(line.indexOf('→')>=0){
      parts=line.split(/→+/).map(function(s){return s.trim()}).filter(Boolean);
      for(j=0;j<parts.length-1;j++)out.push({a:parts[j],b:parts[j+1],dir:'ab',war:0,note:j===parts.length-2?note:''});
      continue;
    }
    if(line.indexOf('←')>=0){
      parts=line.split(/←+/).map(function(s){return s.trim()}).filter(Boolean);
      for(j=0;j<parts.length-1;j++)out.push({a:parts[j+1],b:parts[j],dir:'ab',war:0,note:j===parts.length-2?note:''});
      continue;
    }
    parts=parseChain(line);
    for(j=0;j<parts.length-1;j++)out.push({a:parts[j],b:parts[j+1],dir:'ab',war:0,note:j===parts.length-2?note:''});
  }
  return out;
}
function upsertDirectedLink(aId,bId,dir,note,kind){
  var s=csmapGet(),exist=csmapLiveLinks(s).filter(function(l){return(l.a===aId&&l.b===bId)||(l.a===bId&&l.b===aId)})[0];
  var aa=aId,bb=bId,dd=dir||'ab';
  if(exist&&exist.a===bId&&exist.b===aId&&dd==='ab'){aa=bId;bb=aId;dd='ba'}
  if(dd==='both'){aa=aId;bb=bId}
  var war=kind==='war';
  if(!war){
    var pa=csmapPoint(aId),pb=csmapPoint(bId);
    if((pa&&csmapKindOf(pa)==='battle')||(pb&&csmapKindOf(pb)==='battle'))war=true;
  }
  var noteIn=note==null?'':String(note);
  var noteOut=noteIn!==''?noteIn:((exist&&exist.note)||'');
  var it=csmapNormLink({id:exist?exist.id:uid(),a:aa,b:bb,note:noteOut,kind:war?'war':(dd==='both'?'rel':'seq'),dir:dd==='both'?'both':'ab',at:(exist&&exist.at)||csmapNow(),upd:csmapNow(),del:false});
  if(!it)return null;
  if(exist&&exist.del)it.del=false;
  var i,found=false;for(i=0;i<s.links.length;i++)if(s.links[i].id===it.id){s.links[i]=it;found=true;break}
  if(!found)s.links.push(it);
  syncRelForLink(it.a,it.b,true);
  return it;
}
function runDirectedContacts(text,opts){
  opts=opts||{};
  var segs=parseDirectedLines(text),msg=$('cs_contactMsg')||$('cs_chainMsg');
  var anchor=opts.anchor||(CS_SEL?csmapPoint(CS_SEL):null);
  var replaceId=opts.replaceForId||(opts.replace&&anchor?anchor.id:null);
  var kept={};
  function resolveName(name,done){
    name=String(name||'').trim();
    if(anchor&&(anchor.place===name||anchor.people===name)){done(anchor);return}
    var found=findByName(name),all=found.all.slice(),exact=(found.exact||[]).slice();
    if(anchor&&all.length>1){
      var hit=all.filter(function(p){return p.id===anchor.id})[0];
      if(hit){done(hit);return}
    }
    // Prefer points already linked to this card — so 编辑联系 can re-save without picking duplicates
    if(replaceId&&all.length>1){
      var linkedIds={},lk=typeof csmapLinksOf==='function'?csmapLinksOf(replaceId):[];
      lk.forEach(function(l){linkedIds[l.a===replaceId?l.b:l.a]=1});
      var linked=all.filter(function(p){return linkedIds[p.id]});
      if(linked.length===1){done(linked[0]);return}
      if(linked.length>1){all=linked;exact=exact.filter(function(p){return linkedIds[p.id]})}
    }
    if(CS_FOCUS_LINK&&all.length>1){
      var fl=(typeof csmapLiveLinks==='function'?csmapLiveLinks():[]).filter(function(l){return l.id===CS_FOCUS_LINK})[0];
      if(fl){
        var oid=replaceId?(fl.a===replaceId?fl.b:fl.a):(fl.a===((anchor&&anchor.id)||'')?fl.b:fl.a);
        var foc=all.filter(function(p){return p.id===oid})[0];
        if(foc){done(foc);return}
      }
    }
    if(anchor&&all.length>1&&typeof csmapEraOf==='function'&&typeof csmapInEra==='function'){
      var era=csmapEraOf(anchor.y),same=all.filter(function(p){return csmapInEra(p,era)});
      if(same.length===1){done(same[0]);return}
      if(same.length>1){all=same;exact=exact.filter(function(p){return csmapInEra(p,era)})}
    }
    if(!all.length){if(msg)msg.textContent='找不到「'+name+'」，请改名或先添加这个点。';toast('找不到「'+name+'」');return}
    if(all.length===1){done(all[0]);return}
    if(exact.length===1){done(exact[0]);return}
    // Last resort for edit-save: stable pick so changes still persist (user can re-edit)
    if(opts.replace&&exact.length>1){done(exact[0]);return}
    if(opts.replace&&all.length>1){done(all[0]);return}
    showChoices(name,all,function(p){if(msg)msg.innerHTML='';done(p)});
  }
  function finish(){
    if(replaceId){
      var s=csmapGet(),i,l;
      for(i=0;i<s.links.length;i++){
        l=s.links[i];if(!l||l.del)continue;
        if((l.a===replaceId||l.b===replaceId)&&!kept[l.id]){
          l.del=true;l.upd=csmapNow();
          try{syncRelForLink(l.a,l.b,false)}catch(e){}
        }
      }
    }
    csmapSave();CS_FOCUS_LINK=null;CS_FOCUS_CHAIN=null;csmapDrawCard();csmapRefreshMap();
    toast(segs.length?('已更新联系 '+segs.length+' 段'):(replaceId?'已清空联系':'已保存'));
  }
  if(!segs.length){
    if(replaceId){finish();return}
    if(msg)msg.textContent='';
    return;
  }
  function step(idx){
    if(idx>=segs.length){finish();return}
    var seg=segs[idx];
    resolveName(seg.a,function(pa){
      resolveName(seg.b,function(pb){
        if(pa.id===pb.id){if(msg)msg.textContent='「'+seg.a+'」与「'+seg.b+'」是同一个点';return}
        var it=upsertDirectedLink(pa.id,pb.id,seg.dir,seg.note||'',seg.war?'war':'');
        if(it)kept[it.id]=1;
        step(idx+1);
      });
    });
  }
  step(0);
}
function focusLink(id,chainIds){
  CS_FOCUS_LINK=id||null;
  CS_FOCUS_CHAIN=chainIds||null;
  csmapDrawCard();
  csmapRefreshMap();
}
function clearLinkFocus(){CS_FOCUS_LINK=null;CS_FOCUS_CHAIN=null;csmapDrawCard();csmapRefreshMap()}
function contactSuggest(q){
  q=String(q||'').trim();if(!q)return[];
  var pts=csmapLivePoints(),out=[],i,p,n;
  for(i=0;i<pts.length;i++){
    p=pts[i];if(!p||p.del)continue;n=p.place||'';
    if(n&&n.indexOf(q)>=0)out.push(n);
    if(out.length>=8)break;
  }
  return out;
}
function mountContacts(box,p){
  if(!box||!p||CS_EDIT)return;
  var host=box.querySelector('.cs-contacts');
  if(host)host.remove();
  var links=csmapLinksOf(p.id);
  var wrap=document.createElement('div');
  wrap.className='cs-contacts';
  var rows=links.map(function(l){
    var o=csmapPoint(csmapOther(l,p.id));if(!o||o.del)return'';
    var dir=l.dir||(l.kind==='seq'||l.kind==='war'?'ab':'both');
    var arrow=(dir==='both')?'↔':(l.a===p.id?'→':'←');
    var on=CS_FOCUS_LINK===l.id?' on':'';
    return'<button type="button" class="cs-contact-it'+on+'" data-cs-focus-link="'+esc(l.id)+'"><b>'+esc(arrow+' '+(o.place||'未命名'))+'</b>'+(l.note?'<span class="mut">'+esc(l.note)+'</span>':'')+(l.kind==='war'?'<span class="tag">战</span>':'')+'</button>';
  }).join('');
  wrap.innerHTML='<div class="cs-k">联系</div>'+
    '<div class="cs-contact-list">'+(rows||'<p class="mut" style="margin:0">暂无联系。可在下方按方向添加。</p>')+'</div>'+
    '<div class="row" style="gap:6px;margin:6px 0 4px">'+
      '<button type="button" class="btn sec sm" id="cs_allLinks">全部联系</button>'+
      '<button type="button" class="btn sec sm" id="cs_editContacts">编辑联系</button>'+
    '</div>'+
    '<div id="cs_contactEdit" hidden>'+
      '<textarea id="cs_contactText" placeholder="一行一段，可用 > 或 →：&#10;秦>长平&#10;齐桓公>管仲>齐国&#10;管仲<>齐桓公&#10;齐桓公→宋襄公  说明"></textarea>'+
      '<div id="cs_contactSuggest" class="cs-suggest"></div>'+
      '<div id="cs_contactMsg" class="mut" style="margin-top:6px"></div>'+
      '<div class="row" style="margin-top:8px"><button type="button" class="btn sm" id="cs_contactSave">保存联系</button></div>'+
    '</div>';
  var bd=box.querySelector('.cs-card-bd')||box;
  var act=bd.querySelector('#cs_cardEdit');
  if(act&&act.parentNode)act.parentNode.parentNode.insertBefore(wrap, act.parentNode);
  else bd.appendChild(wrap);
  if($('cs_allLinks'))$('cs_allLinks').onclick=function(){clearLinkFocus()};
  if($('cs_editContacts'))$('cs_editContacts').onclick=function(){
    var ed=$('cs_contactEdit');if(!ed)return;ed.hidden=!ed.hidden;
    if(!ed.hidden&&$('cs_contactText')){
      var seed=links.map(function(l){
        var o=csmapPoint(csmapOther(l,p.id));if(!o)return'';
        var dir=l.dir||(l.kind==='seq'||l.kind==='war'?'ab':'both');
        var line;
        if(dir==='both')line=(p.place||'')+'↔'+(o.place||'');
        else if(l.a===p.id)line=(p.place||'')+'→'+(o.place||'');
        else line=(o.place||'')+'→'+(p.place||'');
        if(l.note)line+='  '+l.note;
        return line;
      }).filter(Boolean).join('\n');
      $('cs_contactText').value=seed;
      $('cs_contactText').focus();
    }
  };
  if($('cs_contactSave'))$('cs_contactSave').onclick=function(){
    runDirectedContacts(($('cs_contactText')||{}).value||'',{anchor:p,replace:true,replaceForId:p.id});
  };
  [].forEach.call(wrap.querySelectorAll('[data-cs-focus-link]'),function(b){
    b.onclick=function(e){if(e){e.preventDefault();e.stopPropagation()}focusLink(b.getAttribute('data-cs-focus-link'))};
  });
  var ta=$('cs_contactText'),sug=$('cs_contactSuggest');
  if(ta&&sug){
    ta.addEventListener('input',function(){
      var v=ta.value,lines=v.split(/\n/),last=lines[lines.length-1]||'';
      var tok=last.split(/[→←↔⇔><\-—,，]/).pop()||'';tok=tok.trim();
      var hits=contactSuggest(tok);
      sug.innerHTML=hits.map(function(n){return'<button type="button" data-cs-sug="'+esc(n)+'">'+esc(n)+'</button>'}).join('');
    });
    sug.addEventListener('click',function(e){
      var b=e.target.closest('[data-cs-sug]');if(!b||!ta)return;
      var name=b.getAttribute('data-cs-sug'),v=ta.value;
      var lines=v.split(/\n/),last=lines[lines.length-1]||'';
      var parts=last.split(/([→←↔⇔><\-—])/);
      if(parts.length<=1)lines[lines.length-1]=name;
      else{parts[parts.length-1]=name;lines[lines.length-1]=parts.join('')}
      ta.value=lines.join('\n');sug.innerHTML='';ta.focus();
    });
  }
}

function openChainForm(seed){
  var box=$('cs_card');if(!box)return;
  CS_LINK_ON=false;
  var start=seed||((CS_SEL&&csmapPoint(CS_SEL)&&csmapPoint(CS_SEL).place)||'');
  box.style.display='flex';
  box.innerHTML='<div class="cs-card-hd row" style="justify-content:space-between;align-items:flex-start"><h3 style="margin:0">按顺序连接</h3><button type="button" class="btn sec sm" id="cs_formCancel">取消</button></div>'+
    '<div class="cs-card-bd"><p class="mut">按顺序输入多个名称，用短横线或 > 分隔，例如：齐桓公>宋襄公>晋文公。会按相邻顺序连上，并写入彼此的「相关」。</p>'+
    '<div class="cs-chain"><textarea id="cs_chainNames" placeholder="齐桓公>宋襄公>晋文公>楚庄王>秦穆公">'+esc(start?start+'-':'')+'</textarea></div>'+
    '<div id="cs_chainMsg" class="mut" style="margin-top:8px"></div>'+
    '<div class="row" style="margin-top:12px"><button type="button" class="btn" id="cs_chainGo">连接</button></div></div>';
  if(typeof csmapGuardLayer==='function')csmapGuardLayer(box);
  if($('cs_formCancel'))$('cs_formCancel').onclick=function(){CS_EDIT=null;csmapDrawCard()};
  if($('cs_chainGo'))$('cs_chainGo').onclick=function(){runChain($('cs_chainNames')?$('cs_chainNames').value:'')};
  var ta=$('cs_chainNames');if(ta){ta.focus();ta.selectionStart=ta.value.length}
}
function showChoices(name,cands,onPick){
  var box=$('cs_contactMsg')||$('cs_chainMsg');if(!box)return;
  box.innerHTML='「'+esc(name)+'」有多条记录，请选择：<div class="cs-choice">'+cands.map(function(p,i){
    return'<button type="button" data-cs-pick="'+i+'"><b>'+esc(p.place||'未命名')+'</b><div class="mut">'+esc((p.period||'')+(p.y!=null?' · '+yearRangeLab(p):'')+(csmapKindOf(p)?' · '+kindName(p):''))+'</div></button>';
  }).join('')+'</div>';
  box.onclick=function(e){
    var b=e.target.closest('[data-cs-pick]');if(!b)return;
    var p=cands[+b.getAttribute('data-cs-pick')];
    if(p)onPick(p);
  };
}
function runChain(text,resolved){
  var names=parseChain(text),msg=$('cs_chainMsg');
  if(names.length<2){if(msg)msg.textContent='请至少输入两个名称。';toast('请至少输入两个名称');return}
  resolved=resolved?resolved.slice():[];
  function step(){
    if(resolved.length>=names.length){commitChain(resolved,names);return}
    var i=resolved.length,name=names[i],found=findByName(name),all=found.all;
    if(!all.length){
      if(msg)msg.textContent='找不到「'+name+'」，请改名或先在地图上添加这个点。其他名称尚未连接。';
      toast('找不到「'+name+'」');
      return;
    }
    if(all.length===1){resolved.push(all[0]);step();return}
    showChoices(name,all,function(p){resolved.push(p);if(msg)msg.innerHTML='';step()});
  }
  step();
}
function commitChain(pts){
  var i,a,b,n=0,ids=[];
  for(i=0;i<pts.length;i++)ids.push(pts[i].id);
  for(i=0;i<pts.length-1;i++){
    a=pts[i];b=pts[i+1];
    if(!a||!b||a.id===b.id){toast('「'+(a&&a.place||'')+'」与「'+(b&&b.place||'')+'」无法连接');return}
    addSeqLink(a.id,b.id,'');
    n++;
  }
  csmapSave();
  CS_LINK_ON=false;
  CS_SEL=pts[0].id;
  csmapDrawCard();
  csmapRefreshMap();
  fitChain(pts);
  toast('已按顺序连接 '+n+' 段');
}
function addSeqLink(a,b,note){
  var s=csmapGet(),exist=csmapLiveLinks(s).filter(function(l){return(l.a===a&&l.b===b)||(l.a===b&&l.b===a)})[0];
  var it=csmapNormLink({id:exist?exist.id:uid(),a:a,b:b,note:note||(exist&&exist.note)||'',kind:'seq',at:(exist&&exist.at)||csmapNow(),upd:csmapNow(),del:false});
  if(!it)return;
  var i,found=false;
  for(i=0;i<s.links.length;i++)if(s.links[i].id===it.id){s.links[i]=it;found=true;break}
  if(!found)s.links.push(it);
  syncRelForLink(a,b,true);
}
function fitChain(pts){
  if(!CS_MAP||typeof L==='undefined'||!pts||!pts.length)return;
  var ll=pts.filter(function(p){return isFinite(+p.lat)&&isFinite(+p.lng)}).map(function(p){return[p.lat,p.lng]});
  if(!ll.length)return;
  try{
    if(ll.length===1)CS_MAP.setView(ll[0],8,{animate:true});
    else CS_MAP.fitBounds(L.latLngBounds(ll),{padding:[18,18],maxZoom:9,animate:true});
  }catch(e){}
}

function ensureMapPan(){
  try{if(CS_MAP&&CS_MAP.dragging&&!CS_MAP.dragging.enabled())CS_MAP.dragging.enable()}catch(e){}
}
var MOVE_ARM=null,ARM_WAIT=2000,TAP_GAP=350,TAP_PX=24;
function cancelMoveArm(){
  if(MOVE_ARM&&typeof MOVE_ARM.cancel==='function')MOVE_ARM.cancel();
  MOVE_ARM=null;
  ensureMapPan();
}
function hookMapMoveGuards(){
  if(!CS_MAP||CS_MAP._csMoveGuard)return;
  CS_MAP._csMoveGuard=1;
  function outside(e){
    if(!MOVE_ARM||MOVE_ARM.moving)return;
    var ev=e&&e.originalEvent,t=ev&&(ev.target||(ev.touches&&ev.touches[0]&&ev.touches[0].target)),n=MOVE_ARM.el&&MOVE_ARM.el();
    if(n&&t&&(n===t||(n.contains&&n.contains(t))))return;
    cancelMoveArm();
  }
  CS_MAP.on('mousedown',outside);
  CS_MAP.on('touchstart',outside,{passive:true});
  CS_MAP.on('dragstart',function(){if(MOVE_ARM&&!MOVE_ARM.moving)cancelMoveArm();else ensureMapPan()});
  CS_MAP.on('mouseup',function(){if(!MOVE_ARM||!MOVE_ARM.moving)ensureMapPan()});
}
function bindMove(mk,p){
  if(!mk||!p||mk._csMove||!CS_MAP)return;
  if(mk._csCluster||(mk.getElement&&mk.getElement()&&mk.getElement().classList.contains('cs-cluster')))return;
  mk._csMove=1;
  hookMapMoveGuards();
  var armed=false,moving=false,exp=null,lastT=0,lastP=null,lastTouch=0;
  try{if(mk.dragging&&mk.dragging.enabled())mk.dragging.disable()}catch(e){}
  function el(){return mk.getElement&&mk.getElement()}
  function clearExp(){if(exp){clearTimeout(exp);exp=null}}
  function cancel(){
    if(MOVE_ARM&&MOVE_ARM.mk===mk)MOVE_ARM=null;
    clearExp();
    var was=armed||moving;
    armed=false;moving=false;
    try{if(mk.dragging)mk.dragging.disable()}catch(e){}
    ensureMapPan();
    var n=el();if(n)n.classList.remove('cs-hold');
    return was;
  }
  function arm(){
    if(CS_PICK||CS_LINK_ON)return;
    if(MOVE_ARM&&MOVE_ARM.mk!==mk)cancelMoveArm();
    clearExp();
    armed=true;moving=false;
    HOLD.ignoreClick=p.id;
    try{
      if(CS_MAP.dragging)CS_MAP.dragging.disable();
      if(mk.dragging)mk.dragging.enable();
      var n=el();if(n)n.classList.add('cs-hold');
      toast('可以拖到新位置后松开');
    }catch(e){ensureMapPan()}
    MOVE_ARM={mk:mk,cancel:cancel,moving:false,el:el};
    exp=setTimeout(function(){exp=null;if(armed&&!moving)cancel()},ARM_WAIT);
  }
  function isDouble(now,pt){
    var ok=!!(lastT&&now-lastT>0&&now-lastT<TAP_GAP);
    if(ok&&lastP&&pt)ok=Math.abs(pt.x-lastP.x)<TAP_PX&&Math.abs(pt.y-lastP.y)<TAP_PX;
    lastT=now;if(pt)lastP=pt;
    return ok;
  }
  mk.on('mousedown',function(e){
    if(e.originalEvent&&e.originalEvent.button)return;
    if(Date.now()-lastTouch<500)return;
    if(armed)return;
    var oe=e.originalEvent,pt=oe?{x:oe.clientX,y:oe.clientY}:null;
    if(isDouble(Date.now(),pt)){HOLD.ignoreClick=p.id;arm()}
  });
  mk.on('dblclick',function(e){
    if(e&&e.originalEvent)L.DomEvent.stop(e);
    HOLD.ignoreClick=p.id;
    if(!armed)arm();
  });
  mk.on('touchend',function(e){
    lastTouch=Date.now();
    if(armed)return;
    var oe=e&&e.originalEvent,t=oe&&oe.changedTouches&&oe.changedTouches[0];
    var pt=t?{x:t.clientX,y:t.clientY}:null;
    if(isDouble(Date.now(),pt)){HOLD.ignoreClick=p.id;arm()}
  },{passive:true});
  mk.on('dragstart',function(){
    if(!armed){
      try{if(mk.dragging)mk.dragging.disable()}catch(e){}
      ensureMapPan();
      return;
    }
    moving=true;if(MOVE_ARM&&MOVE_ARM.mk===mk)MOVE_ARM.moving=true;
    clearExp();
    try{if(CS_MAP.dragging)CS_MAP.dragging.disable()}catch(e){}
  });
  mk.on('dragend',function(){
    var ll=mk.getLatLng();
    cancel();
    HOLD.ignoreClick=p.id;
    if(!ll||!isFinite(ll.lat)||!isFinite(ll.lng))return;
    var it=csmapPoint(p.id);if(!it||it.del)return;
    it.lat=Math.round(ll.lat*1e5)/1e5;
    it.lng=Math.round(ll.lng*1e5)/1e5;
    it.upd=csmapNow();
    csmapSave();
    csmapRefreshMap();
    ensureMapPan();
    toast('已更新位置');
    setTimeout(function(){if(HOLD.ignoreClick===p.id)HOLD.ignoreClick=null},400);
  });
  mk.on('click',function(e){
    if(HOLD.ignoreClick===p.id){
      if(e&&e.originalEvent)L.DomEvent.stop(e);
    }
  });
}

function shortIntro(text){
  text=String(text||'').replace(/\s+/g,' ').trim();
  if(!text)return'';
  var parts=text.replace(/([。！？!?])/g,'$1\n').split(/\n+/).filter(Boolean),out='',i;
  for(i=0;i<parts.length;i++){
    if(out&&(out+parts[i]).length>180)break;
    out+=parts[i];
    if(out.length>=120)break;
  }
  out=out||text.slice(0,160);
  if(out.length>180)out=out.slice(0,180)+'…';
  return out;
}
function wikiYear(v){
  if(v==null)return null;
  if(typeof v==='number'&&isFinite(v))return Math.round(v);
  var s=String(v),m=s.match(/^([+-]?\d+)/);
  if(!m)return null;
  var y=+m[1];
  return isFinite(y)?y:null;
}
function parseWikiTime(val){
  if(!val)return null;
  if(typeof val==='object'&&val.time)val=val.time;
  var s=String(val),m=s.match(/^([+-])(\d{1,16})/);
  if(!m)return wikiYear(s);
  var y=parseInt(m[2],10);
  if(!isFinite(y))return null;
  return m[1]==='-'?-y:y;
}
function claimYear(ent,pid){
  try{
    var c=ent.claims&&ent.claims[pid];
    if(!c||!c[0]||!c[0].mainsnak||!c[0].mainsnak.datavalue)return null;
    return parseWikiTime(c[0].mainsnak.datavalue.value);
  }catch(e){return null}
}
function claimCoord(ent){
  try{
    var c=ent.claims&&ent.claims.P625;
    var v=c&&c[0]&&c[0].mainsnak&&c[0].mainsnak.datavalue&&c[0].mainsnak.datavalue.value;
    if(v&&isFinite(+v.latitude)&&isFinite(+v.longitude))return{lat:+v.latitude,lng:+v.longitude};
  }catch(e){}
  return null;
}
function lookupWiki(q){
  q=String(q||'').trim();
  if(!q)return Promise.reject(new Error('请输入名称'));
  var search='https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(q)+'&srlimit=5&utf8=1&variant=zh-cn&converttitles=1&format=json&origin=*';
  return fetch(search).then(function(r){if(!r.ok)throw new Error('百科查询失败');return r.json()}).then(function(d){
    var hits=(d.query&&d.query.search)||[];
    if(!hits.length)throw new Error('没有找到「'+q+'」');
    var title=hits[0].title;
    var info='https://zh.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages|coordinates|pageprops&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=400&variant=zh-cn&converttitles=1&titles='+encodeURIComponent(title)+'&format=json&origin=*';
    return fetch(info).then(function(r){if(!r.ok)throw new Error('条目读取失败');return r.json()}).then(function(info){
      var pages=info.query&&info.query.pages||{},k,page=null;
      for(k in pages)if(pages[k]&&pages[k].pageid)page=pages[k];
      if(!page)throw new Error('条目读取失败');
      var data={source:'zhwiki',title:page.title,name:page.title,intro:shortIntro(page.extract||''),img:'',lat:null,lng:null,y:null,yEnd:null,qid:page.pageprops&&page.pageprops.wikibase_item||''};
      if(page.thumbnail&&page.thumbnail.source)data.img=page.thumbnail.source;
      if(page.coordinates&&page.coordinates[0]){data.lat=+page.coordinates[0].lat;data.lng=+page.coordinates[0].lon}
      if(!data.qid)return data;
      return fetch('https://www.wikidata.org/w/api.php?action=wbgetentities&ids='+encodeURIComponent(data.qid)+'&props=claims|labels&languages=zh-cn|zh-hans|zh&format=json&origin=*').then(function(r){return r.ok?r.json():null}).then(function(wd){
        var ent=wd&&wd.entities&&wd.entities[data.qid];
        if(!ent)return data;
        var birth=claimYear(ent,'P569'),death=claimYear(ent,'P570'),inc=claimYear(ent,'P571'),end=claimYear(ent,'P576')||claimYear(ent,'P582'),start=claimYear(ent,'P580');
        if(birth!=null)data.y=birth;
        else if(inc!=null)data.y=inc;
        else if(start!=null)data.y=start;
        if(death!=null)data.yEnd=death;
        else if(end!=null)data.yEnd=end;
        if(data.lat==null){var c=claimCoord(ent);if(c){data.lat=c.lat;data.lng=c.lng}}
        return data;
      }).catch(function(){return data});
    });
  });
}
function fillFormFromLookup(data){
  var it=typeof csmapBlank==='function'?csmapBlank():{place:'',layers:['capital'],kind:'capital'};
  it.place=data.name||data.title||it.place;
  if(data.intro)it.intro=data.intro;
  if(data.y!=null)it.y=csmapClampY(data.y);
  if(data.yEnd!=null)it.yEnd=data.yEnd;
  if(data.img)it.img=data.img;
  if(data.lat!=null&&data.lng!=null){it.lat=data.lat;it.lng=data.lng;CS_FORM_LL={lat:data.lat,lng:data.lng}}
  var era=csmapEraOf(it.y);if(era)it.period=era.n;
  CS_EDIT=it;
  if(it.lat==null){
    toast('已填入名称和介绍，请在地图上选定位置，并核对年代');
    csmapBeginPick(it);
    return it;
  }
  if(typeof csmapOpenForm==='function')csmapOpenForm(it,CS_FORM_LL);
  toast('已填入，请核对后保存。资料来自中文维基百科 / 维基数据。');
  return it;
}

function geoNow(){return typeof GEO_NOW==='function'?GEO_NOW():Date.now()}
function geoFetch(url,opts){return (typeof GEO_FETCH==='function'?GEO_FETCH:fetch)(url,opts)}
var GEO_CACHE={},GEO_NOM_AT=0,GEO_NOM_CHAIN=Promise.resolve(),GEO_MK=null,GEO_HITS=null,GEO_IT=null,GEO_FETCH=null,GEO_NOW=null;
function geoCacheKey(q){return String(q||'').trim().toLowerCase()}
function clearGeoCache(){GEO_CACHE={}}
function setGeoFetch(fn){GEO_FETCH=fn}
function setGeoNow(fn){GEO_NOW=fn}
function nominatimWait(){
  GEO_NOM_CHAIN=GEO_NOM_CHAIN.catch(function(){}).then(function(){
    var wait=Math.max(0,1100-(geoNow()-GEO_NOM_AT));
    return new Promise(function(res){setTimeout(res,wait)});
  }).then(function(){GEO_NOM_AT=geoNow()});
  return GEO_NOM_CHAIN;
}
function hitOk(h){return h&&isFinite(+h.lat)&&isFinite(+h.lng)}
function wikidataSearch(q){
  q=String(q||'').trim();
  if(!q)return Promise.resolve([]);
  var url='https://www.wikidata.org/w/api.php?action=wbsearchentities&search='+encodeURIComponent(q)+'&language=zh-cn&uselang=zh-cn&limit=5&format=json&origin=*';
  return geoFetch(url).then(function(r){if(!r||!r.ok)throw new Error('维基数据查询失败');return r.json()}).then(function(d){
    var ids=((d&&d.search)||[]).map(function(x){return x&&x.id}).filter(Boolean);
    if(!ids.length)return [];
    var info='https://www.wikidata.org/w/api.php?action=wbgetentities&ids='+encodeURIComponent(ids.join('|'))+'&props=claims|labels|descriptions&languages=zh-cn|zh-hans|zh&format=json&origin=*';
    return geoFetch(info).then(function(r){return r&&r.ok?r.json():null}).then(function(wd){
      return ids.map(function(id){
        var ent=wd&&wd.entities&&wd.entities[id],c,lab,desc;
        if(!ent)return null;
        c=typeof claimCoord==='function'?claimCoord(ent):null;
        if(!c)return null;
        lab=(ent.labels&&((ent.labels['zh-cn']||ent.labels['zh-hans']||ent.labels.zh)||{}).value)||q;
        desc=(ent.descriptions&&((ent.descriptions['zh-cn']||ent.descriptions['zh-hans']||ent.descriptions.zh)||{}).value)||'';
        return {lat:c.lat,lng:c.lng,label:lab,display:desc?lab+'（'+desc+'）':lab,source:'wikidata',qid:id};
      }).filter(hitOk);
    });
  });
}
function nominatimSearch(q){
  q=String(q||'').trim();
  if(!q)return Promise.resolve([]);
  var url='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=0&accept-language=zh-CN,zh&q='+encodeURIComponent(q);
  return nominatimWait().then(function(){
    return geoFetch(url,{headers:{'Accept':'application/json'}});
  }).then(function(r){
    if(!r)throw new Error('地点查询失败');
    if(r.status===429)throw new Error('地点服务繁忙，请稍后再试');
    if(!r.ok)throw new Error('地点查询失败');
    return r.json();
  }).then(function(rows){
    return (rows||[]).map(function(x){
      var lat=+x.lat,lng=+x.lon,bb=x.boundingbox,bbox=null;
      if(!isFinite(lat)||!isFinite(lng))return null;
      if(bb&&bb.length>=4)bbox=[+bb[0],+bb[1],+bb[2],+bb[3]];
      return {lat:lat,lng:lng,label:x.name||x.display_name||q,display:x.display_name||x.name||q,source:'nominatim',bbox:bbox};
    }).filter(hitOk);
  });
}
function geocodePlace(q){
  q=String(q||'').trim();
  if(!q)return Promise.resolve([]);
  var key=geoCacheKey(q);
  if(GEO_CACHE[key])return Promise.resolve(GEO_CACHE[key].slice());
  return wikidataSearch(q).catch(function(){return []}).then(function(wd){
    if(wd&&wd.length){GEO_CACHE[key]=wd;return wd.slice()}
    return nominatimSearch(q).then(function(nm){
      GEO_CACHE[key]=nm||[];
      return (nm||[]).slice();
    });
  });
}
function flyToHit(hit){
  if(!hitOk(hit)||typeof CS_MAP==='undefined'||!CS_MAP)return false;
  var z=11;
  try{
    if(hit.bbox&&hit.bbox.length===4&&typeof CS_MAP.fitBounds==='function'){
      CS_MAP.fitBounds([[hit.bbox[0],hit.bbox[2]],[hit.bbox[1],hit.bbox[3]]],{maxZoom:13,padding:[36,36]});
      return true;
    }
    if(typeof CS_MAP.flyTo==='function')CS_MAP.flyTo([+hit.lat,+hit.lng],z,{duration:0.55});
    else if(typeof CS_MAP.setView==='function')CS_MAP.setView([+hit.lat,+hit.lng],z);
    else return false;
    return true;
  }catch(e){
    try{if(typeof CS_MAP.setView==='function'){CS_MAP.setView([+hit.lat,+hit.lng],z);return true}}catch(e2){}
    return false;
  }
}
function clearGeoPreview(){
  if(GEO_MK&&typeof CS_MAP!=='undefined'&&CS_MAP&&typeof CS_MAP.removeLayer==='function'){
    try{CS_MAP.removeLayer(GEO_MK)}catch(e){}
  }
  GEO_MK=null;
}
function showPreviewMarker(hit){
  clearGeoPreview();
  if(!hitOk(hit)||typeof L==='undefined'||typeof CS_MAP==='undefined'||!CS_MAP||!L.marker)return;
  try{
    var icon=L.divIcon({className:'cs-pin cs-geo-preview',html:'<i></i><span class="cs-lab">'+esc(hit.label||'定位')+'</span>',iconSize:[0,0],iconAnchor:[0,0]});
    GEO_MK=L.marker([+hit.lat,+hit.lng],{icon:icon,keyboard:false,interactive:false,zIndexOffset:800});
    if(typeof GEO_MK.addTo==='function')GEO_MK.addTo(CS_MAP);
    else if(CS_MAP.addLayer)CS_MAP.addLayer(GEO_MK);
  }catch(e){GEO_MK=null}
}
function hideGeoCard(){
  var el=$('cs_geoCard');
  if(el)el.setAttribute('hidden','');
  GEO_HITS=null;
}
function geoMissText(name){
  name=String(name||'').trim();
  if(name)return '找不到「'+name+'」的地图位置。古地名可能搜不到，请试一下今地或现代地名（如泰山、临淄），或在地图上点选。';
  return '请输入今地或地名进行定位，或直接在地图上点选。';
}
function bindGeoPickFallback(it){
  if(typeof csmapBeginPick==='function')csmapBeginPick(it||(typeof csmapBlank==='function'?csmapBlank():null));
}
function acceptHit(it,hit){
  if(!hitOk(hit))return;
  var row=it||(typeof csmapBlank==='function'?csmapBlank():{});
  row.lat=+hit.lat;row.lng=+hit.lng;
  if(!row.nowloc&&hit.label)row.nowloc=hit.label;
  CS_EDIT=row;
  CS_FORM_LL={lat:+hit.lat,lng:+hit.lng};
  CS_PICK=false;
  if($('cs_pickBar'))$('cs_pickBar').classList.remove('on');
  hideGeoCard();
  clearGeoPreview();
  flyToHit(hit);
  if(typeof csmapOpenForm==='function')csmapOpenForm(row,CS_FORM_LL);
  else if(typeof toast==='function')toast('已定位，请核对后保存');
}
function offerPreview(it,hits){
  hits=(hits||[]).filter(hitOk);
  if(!hits.length)return showPlaceCard(it,geoMissText(it&&it.place));
  GEO_IT=it;GEO_HITS=hits;
  var hit=hits[0];
  flyToHit(hit);
  showPreviewMarker(hit);
  CS_PICK=true;
  if($('cs_pickBar'))$('cs_pickBar').classList.add('on');
  var el=ensureGeoCard();
  if(!el)return;
  el.removeAttribute('hidden');
  el.innerHTML='<p style="margin:0 0 6px">定位到「'+esc(hit.display||hit.label)+'」。确认用这个位置，或再在地图上点选。</p>'+
    (hits.length>1?('<div class="cs-geo-hits">'+hits.map(function(h,i){return '<button type="button" class="btn sec sm" data-cs-geohit="'+i+'">'+esc(h.display||h.label)+'</button>'}).join('')+'</div>'):'')+
    '<div class="row cs-geo-acts">'+
    '<button type="button" class="btn sm" id="cs_geoUse">用这个位置</button>'+
    '<button type="button" class="btn sec sm" id="cs_geoPickMap">在地图上点选</button>'+
    '<button type="button" class="btn sec sm" id="cs_geoOther">换个地名</button>'+
    '</div>';
  if($('cs_geoUse'))$('cs_geoUse').onclick=function(){acceptHit(it,hit)};
  if($('cs_geoPickMap'))$('cs_geoPickMap').onclick=function(){hideGeoCard();bindGeoPickFallback(it)};
  if($('cs_geoOther'))$('cs_geoOther').onclick=function(){showPlaceCard(it,'请输入今地或现代地名，或在地图上点选。')};
  [].forEach.call(el.querySelectorAll('[data-cs-geohit]'),function(b){
    b.onclick=function(){
      var h=GEO_HITS[+b.getAttribute('data-cs-geohit')];
      if(!h)return;
      hit=h;flyToHit(h);showPreviewMarker(h);
      var p=el.querySelector('p');if(p)p.textContent='定位到「'+(h.display||h.label)+'」。确认用这个位置，或再在地图上点选。';
      if($('cs_geoUse'))$('cs_geoUse').onclick=function(){acceptHit(it,h)};
    };
  });
}
function showPlaceCard(it,msg){
  GEO_IT=it||GEO_IT;
  var el=ensureGeoCard();
  if(!el){
    if(typeof toast==='function')toast(msg||geoMissText(it&&it.place));
    bindGeoPickFallback(it);
    return;
  }
  el.removeAttribute('hidden');
  el.innerHTML='<p class="mut" style="margin:0 0 6px">'+esc(msg||geoMissText(it&&it.place))+'</p>'+
    '<label class="cs-geo-lab">地点<input id="cs_geoPlace" type="search" placeholder="今地或地名，如泰山、临淄" autocomplete="off"></label>'+
    '<div class="row cs-geo-acts">'+
    '<button type="button" class="btn sm" id="cs_geoPlaceGo">定位</button>'+
    '<button type="button" class="btn sec sm" id="cs_geoPickMap">在地图上点选</button>'+
    '<button type="button" class="btn sec sm" id="cs_geoCardCancel">取消</button>'+
    '</div>'+
    '<div id="cs_geoPlaceMsg" class="mut" style="margin-top:6px"></div>';
  var go=function(){
    var q=$('cs_geoPlace')?String($('cs_geoPlace').value||'').trim():'';
    var box=$('cs_geoPlaceMsg');
    if(!q){if(box)box.textContent='请先填写地点。';return}
    if(box)box.textContent='正在查找位置…';
    if($('cs_geoPlaceGo'))$('cs_geoPlaceGo').disabled=true;
    geocodePlace(q).then(function(hits){
      if($('cs_geoPlaceGo'))$('cs_geoPlaceGo').disabled=false;
      if(hits&&hits.length){offerPreview(it,hits);return}
      if(box)box.textContent=geoMissText(q);
    }).catch(function(e){
      if($('cs_geoPlaceGo'))$('cs_geoPlaceGo').disabled=false;
      if(box)box.textContent=(e&&e.message)||geoMissText(q);
    });
  };
  if($('cs_geoPlaceGo'))$('cs_geoPlaceGo').onclick=go;
  if($('cs_geoPlace'))$('cs_geoPlace').addEventListener('keydown',function(e){if(e&&e.key==='Enter'){e.preventDefault();go()}});
  if($('cs_geoPickMap'))$('cs_geoPickMap').onclick=function(){hideGeoCard();bindGeoPickFallback(it)};
  if($('cs_geoCardCancel'))$('cs_geoCardCancel').onclick=function(){hideGeoCard();clearGeoPreview();CS_PICK=false;if($('cs_pickBar'))$('cs_pickBar').classList.remove('on')};
}
function ensureGeoCard(){
  if(typeof document==='undefined')return null;
  var el=$('cs_geoCard');
  if(el)return el;
  var stage=$('cs_stage');
  if(!stage)return null;
  el=document.createElement('div');
  el.id='cs_geoCard';el.className='cs-geo-card';el.setAttribute('hidden','');
  stage.appendChild(el);
  return el;
}
function setGeoSearchMsg(t){
  var m=$('cs_geoMsg');
  if(!m)return;
  if(t){m.textContent=t;m.removeAttribute('hidden')}
  else{m.textContent='';m.setAttribute('hidden','')}
  syncGeoClose();
}
function geoResultsOpen(){
  var list=$('cs_geoHits'),msg=$('cs_geoMsg');
  return!!((list&&!list.hidden&&list.innerHTML)||(msg&&!msg.hidden&&String(msg.textContent||'').trim()));
}
function syncGeoClose(){
  var close=$('cs_geoClose');
  if(!close)return;
  if(geoResultsOpen())close.removeAttribute('hidden');
  else close.setAttribute('hidden','');
}
function hideGeoResults(){
  var list=$('cs_geoHits');
  if(list){list.innerHTML='';list.setAttribute('hidden','');list._hits=null}
  var m=$('cs_geoMsg');
  if(m){m.textContent='';m.setAttribute('hidden','')}
  syncGeoClose();
}
function geoSearchContains(t){
  var box=$('cs_geoSearch');
  if(!box||!t)return false;
  try{return t===box||(box.contains&&box.contains(t))}catch(e){return false}
}
function runGeoSearch(){
  var q=$('cs_geoQ')?String($('cs_geoQ').value||'').trim():'';
  if(!q){setGeoSearchMsg('请输入要查找的地点。');return}
  setGeoSearchMsg('正在查找…');
  if($('cs_geoGo'))$('cs_geoGo').disabled=true;
  function done(){if($('cs_geoGo'))$('cs_geoGo').disabled=false}
  var ready=typeof csmapEnsureMap==='function'?csmapEnsureMap():Promise.resolve();
  return Promise.resolve(ready).catch(function(){}).then(function(){return geocodePlace(q)}).then(function(hits){
    done();
    if(!hits||!hits.length){clearGeoPreview();setGeoSearchMsg(geoMissText(q));return hits}
    flyToHit(hits[0]);
    showPreviewMarker(hits[0]);
    setGeoSearchMsg(hits.length>1?('已定位到「'+(hits[0].label||q)+'」，还可选其他结果。'):('已定位到「'+(hits[0].label||q)+'」。这只会移动地图，不会添加知识点。'));
    var list=$('cs_geoHits');
    if(list){
      if(hits.length>1){
        list.innerHTML=hits.map(function(h,i){return '<button type="button" class="btn sec sm" data-cs-geofly="'+i+'">'+esc(h.display||h.label)+'</button>'}).join('');
        list.removeAttribute('hidden');
        list._hits=hits;
      }else{list.innerHTML='';list.setAttribute('hidden','')}
    }
    syncGeoClose();
    return hits;
  }).catch(function(e){
    done();
    setGeoSearchMsg((e&&e.message)||geoMissText(q));
    return [];
  });
}
function bindGeoSearchDismiss(box){
  if(!box||box._csDismiss)return;
  box._csDismiss=1;
  var q=$('cs_geoQ'),close=$('cs_geoClose'),list=$('cs_geoHits');
  if(close)close.onclick=function(e){if(e){e.preventDefault();e.stopPropagation()}hideGeoResults()};
  function onClear(){
    var el=$('cs_geoQ');
    if(!el||String(el.value||'').trim())return;
    hideGeoResults();
  }
  if(q){
    q.addEventListener('input',onClear);
    q.addEventListener('search',onClear);
  }
  if(typeof document!=='undefined'&&!document._csGeoDismiss){
    document._csGeoDismiss=1;
    document.addEventListener('keydown',function(e){if(e&&e.key==='Escape')hideGeoResults()});
    function onOut(e){
      var t=e&&(e.target||(e.touches&&e.touches[0]&&e.touches[0].target));
      if(geoSearchContains(t))return;
      hideGeoResults();
    }
    document.addEventListener('mousedown',onOut,true);
    document.addEventListener('touchstart',onOut,{capture:true,passive:true});
  }
  if(list&&!list._csB){
    list._csB=1;
    list.addEventListener('click',function(e){
      var b=e.target.closest('[data-cs-geofly]');if(!b)return;
      var hits=list._hits||[],h=hits[+b.getAttribute('data-cs-geofly')];
      if(!h)return;
      flyToHit(h);showPreviewMarker(h);
      setGeoSearchMsg('已定位到「'+(h.label||'')+'」。这只会移动地图，不会添加知识点。');
    });
  }
}
function ensureGeoSearch(){
  if(typeof document==='undefined')return;
  var side=$('cs_list');
  if(!side)return;
  var box=$('cs_geoSearch');
  if(box&&box.parentNode!==side){
    try{box.parentNode.removeChild(box)}catch(e){}
    box=null;
  }
  if(!box){
    box=document.createElement('div');
    box.id='cs_geoSearch';box.className='cs-geo-search';
    box.innerHTML='<div class="cs-geo-side-lab" id="cs_geoLab">查找地点（只移动地图）</div>'+
      '<div class="cs-geo-side-row">'+
      '<input id="cs_geoQ" type="search" placeholder="如：临淄、泰山" aria-label="查找地点（只移动地图）" autocomplete="off">'+
      '<button type="button" class="btn sec sm" id="cs_geoGo">定位</button>'+
      '</div>'+
      '<div class="cs-geo-side-status">'+
      '<div id="cs_geoMsg" class="mut" hidden></div>'+
      '<button type="button" class="btn sec sm" id="cs_geoClose" hidden aria-label="关闭地点结果">关闭</button>'+
      '</div>'+
      '<div id="cs_geoHits" class="cs-geo-hits" hidden></div>';
  }
  var q=$('cs_listQ');
  if(q&&q.parentNode===side){
    if(box.parentNode!==side||box.nextSibling!==q)side.insertBefore(box,q);
  }else if(box.parentNode!==side){
    var bd=$('cs_listBd');
    if(bd&&bd.parentNode===side)side.insertBefore(box,bd);
    else side.appendChild(box);
  }
  if($('cs_geoGo')&&!$('cs_geoGo')._csBound){
    $('cs_geoGo')._csBound=1;
    $('cs_geoGo').onclick=function(){runGeoSearch()};
  }
  if($('cs_geoQ')&&!$('cs_geoQ')._csBound){
    $('cs_geoQ')._csBound=1;
    $('cs_geoQ').addEventListener('keydown',function(e){if(e&&e.key==='Enter'){e.preventDefault();runGeoSearch()}});
  }
  bindGeoSearchDismiss(box);
}
function beginGeoAdd(it){
  it=it||(typeof csmapBlank==='function'?csmapBlank():{place:''});
  CS_EDIT=it;
  hideGeoCard();
  var name=String(it.place||'').trim();
  if(!name){showPlaceCard(it,'输入今地或地名进行定位，或直接在地图上点选。');return Promise.resolve([])}
  if(typeof toast==='function')toast('正在查找「'+name+'」的位置…');
  var ready=typeof csmapEnsureMap==='function'?csmapEnsureMap():Promise.resolve();
  return Promise.resolve(ready).catch(function(){}).then(function(){return geocodePlace(name)}).then(function(hits){
    if(hits&&hits.length){offerPreview(it,hits);return hits}
    showPlaceCard(it,geoMissText(name));
    return [];
  }).catch(function(e){
    showPlaceCard(it,(e&&e.message)?(String(e.message)+'。请试一下今地或现代地名，或在地图上点选。'):geoMissText(name));
    return [];
  });
}


var BASE0=null,CS_BASE_APPLY=null;

function wrapFns(){
  if(csmapDrawChrome._panel)return;
  var dc=csmapDrawChrome,card=csmapDrawCard,sel=csmapSelect,enter=csmapEnter;
  var rf=typeof csmapRefreshMap==='function'?csmapRefreshMap:null;
  var cl=typeof csmapClose==='function'?csmapClose:null;
  var nh=typeof csmapEraNoteHtml==='function'?csmapEraNoteHtml:null;
  csmapDrawChrome=function(){dc.apply(this,arguments);onChrome()};
  csmapDrawChrome._panel=1;
  if(typeof normCsmap==='function'&&!normCsmap._t60){
    var n0=normCsmap;
    normCsmap=function(o){var r=n0.apply(this,arguments);r.piles=normPiles(o&&o.piles);r.annos=normAnnos(o&&o.annos,true);r.eraMatch=(o&&o.eraMatch==='era')?'era':'time';if(o&&(o.yearMode==='junction'||o.yearMode==='handover'))r.yearMode='junction';return r};
    normCsmap._t60=1;
    try{boot.normCsmap=normCsmap}catch(e){}
  }
  if(typeof mergeCsmap==='function'&&!mergeCsmap._t61){
    var m0=mergeCsmap;
    mergeCsmap=function(a,b){
      var r=m0.apply(this,arguments);
      r.annos=mergeAnnos(a&&a.annos,b&&b.annos);
      r.piles=mergePilePrefs(a&&a.piles,b&&b.piles,a,b);
      r.eraMatch=((parseWhen(a&&a.at)>=parseWhen(b&&b.at))?(a&&a.eraMatch):(b&&b.eraMatch))==='era'?'era':'time';
      return r;
    };
    mergeCsmap._t61=1;
  }
  csmapDrawCard=function(){card.apply(this,arguments);onCard()};
  csmapSelect=function(){var r=sel.apply(this,arguments);onSelect();return r};
  if(enter&&!enter._panel){
    csmapEnter=function(){var r=enter.apply(this,arguments);setTimeout(function(){ensureDom();onChrome();invalidate()},0);return r};
    csmapEnter._panel=1;
  }
  if(rf&&!rf._panel){
    csmapRefreshMap=function(){
      var z=CS_MAP&&typeof CS_MAP.getZoom==='function'?CS_MAP.getZoom():null;
      if(z!=null)LAST_Z=z;
      rf.apply(this,arguments);
      decorateOverlap();
      bindMoves();
      ensureMapSize();
    };
    csmapRefreshMap._panel=1;
  }
  if(cl&&!cl._panel){
    csmapClose=function(){hideGeoCard();clearGeoPreview();return cl.apply(this,arguments)};
    csmapClose._panel=1;
  }
  if(nh&&!nh._panel){
    csmapEraNoteHtml=function(era){
      if(!era)return nh(era);
      var bak=typeof CS_ERA_NOTES==='undefined'?null:CS_ERA_NOTES,mix={},o={};
      o[era.k]=effectiveNote(era);
      try{
        if(bak&&typeof bak==='object'){for(var k in bak)mix[k]=bak[k]}
        mix[era.k]=o[era.k];
        CS_ERA_NOTES=mix;
        return nh(era);
      }finally{CS_ERA_NOTES=bak}
    };
    csmapEraNoteHtml._panel=1;
  }

  if(typeof csmapInEra!=='function'||!csmapInEra._t65){
    csmapInEra=inEra;
    csmapInEra._t65=1;
  }
  if(typeof csmapOpenForm==='function'&&!csmapOpenForm._t66){
    var of=csmapOpenForm;
    csmapOpenForm=function(){hideGeoCard();clearGeoPreview();return of.apply(this,arguments)};
    csmapOpenForm._t66=1;
  }
  if(typeof csmapVisible==='function'&&!csmapVisible._t55){
    csmapVisible=function(state){
      state=state||csmapGet();
      var layers=state.layers||csmapDefLayers();
      return visibleByYear(state,csmapLivePoints(state)).filter(function(p){
        var k=csmapKindOf(p);
        return!k||!!layers[k];
      });
    };
    csmapVisible._t55=1;
  }
  if(typeof csmapBasemap==='function'&&!csmapBasemap._t55){
    BASE0=csmapBasemap;CS_BASE_APPLY=csmapBasemap;
    csmapBasemap=function(map){applyBasemap(map||CS_MAP)};
    csmapBasemap._t55=1;
  }
  if(typeof csmapAddLink==='function'&&!csmapAddLink._t55){
    var addL=csmapAddLink;
    csmapAddLink=function(a,b,note){
      var r=addL.apply(this,arguments);
      try{syncRelForLink(a,b,true);if(typeof csmapSave==='function')csmapSave(true)}catch(e){}
      return r;
    };
    csmapAddLink._t55=1;
  }
  if(typeof csmapFormHtml==='function'&&!csmapFormHtml._t55){
    var fh=csmapFormHtml;
    csmapFormHtml=function(it,ll){
      it=it||(typeof csmapBlank==='function'?csmapBlank():{});
      var h=fh.apply(this,arguments);
      var end=it.yEnd==='now'||it.yEnd==='至今'||it.untilNow?'':(it.yEnd==null?'':it.yEnd);
      var until=it.yEnd==='now'||it.yEnd==='至今'||it.untilNow;
      var yearBlock='<label>年份（可改）<input id="cs_f_year" type="number" value="'+esc(it.y)+'"></label>';
      var repl='<label>开始年份<input id="cs_f_year" type="number" value="'+esc(it.y)+'"></label>'+
        '<label>结束年份<input id="cs_f_yEnd" type="number" value="'+esc(end)+'" placeholder="可空；至今请勾选" '+(until?'disabled':'')+'></label>'+
        '<label class="cs-until" style="grid-column:1/-1"><input type="checkbox" id="cs_f_untilNow"'+(until?' checked':'')+'>至今（仍在）</label>';
      if(it.img)repl+='<input type="hidden" id="cs_f_img" value="'+esc(it.img)+'">';
      repl+='<label style="grid-column:1/-1">相关<input id="cs_f_rel" value="'+esc(it.rel||'')+'" placeholder="人物、地点或事件，用、分隔"></label>';
      if(h.indexOf(yearBlock)>=0)h=h.replace(yearBlock,repl);
      return h;
    };
    csmapFormHtml._t55=1;
  }
  if(typeof csmapReadForm==='function'&&!csmapReadForm._t55){
    var rf0=csmapReadForm;
    csmapReadForm=function(it){
      it=rf0.apply(this,arguments);
      var un=$('cs_f_untilNow'),en=$('cs_f_yEnd');
      if(un&&un.checked)it.yEnd='now';
      else if(en){var v=String(en.value||'').trim();it.yEnd=v===''?undefined:(v==='至今'||v==='now'?'now':v)}
      if($('cs_f_img'))it.img=$('cs_f_img').value;
      if($('cs_f_rel')){
        var rv=String($('cs_f_rel').value||'').trim();
        if(rv){it.rel=rv;setRel(it,relList(it))}else delete it.rel;
      }
      return it;
    };
    csmapReadForm._t55=1;
  }
  if(typeof csmapSavePoint==='function'&&!csmapSavePoint._t55){
    var sp=csmapSavePoint;
    csmapSavePoint=function(row){
      row=row||{};
      var un=$('cs_f_untilNow'),en=$('cs_f_yEnd');
      if(un&&un.checked)row.yEnd='now';
      else if(en){var v=String(en.value||'').trim();if(v)row.yEnd=v==='至今'||v==='now'?'now':v;else if(row.yEnd==null&&CS_EDIT&&CS_EDIT.yEnd&&!(un&&!un.checked))row.yEnd=CS_EDIT.yEnd}
      if($('cs_f_img'))row.img=$('cs_f_img').value;
      else if(row.img==null&&CS_EDIT&&CS_EDIT.img)row.img=CS_EDIT.img;
      if($('cs_f_rel')){
        var rv=String($('cs_f_rel').value||'').trim();
        if(rv){row.rel=rv;setRel(row,relList(row))}else delete row.rel;
      }else if(row.rel==null&&CS_EDIT&&CS_EDIT.rel)row.rel=CS_EDIT.rel;
      var nm=normPlaceName(row.place),dups=nm?exactPlacePoints(null,nm).filter(function(p){return p.id!==row.id}):[];
      if(dups.length&&CS_NAME_OK!==nm&&CS_NAME_OK!==String(row.place||'').trim()){
        if(typeof confirm==='function'&&!confirm(nameDupConfirm(String(row.place||'').trim(),dups)))return;
        CS_NAME_OK=nm;
      }
      var saved=sp.call(this,row);
      CS_NAME_OK=null;
      return saved;
    };
    csmapSavePoint._t55=1;
  }
  if(typeof csmapBindForm==='function'&&!csmapBindForm._t55){
    var bf=csmapBindForm;
    csmapBindForm=function(){
      var r=bf.apply(this,arguments);
      var un=$('cs_f_untilNow'),en=$('cs_f_yEnd');
      if(un)un.onchange=function(){if(en){en.disabled=!!un.checked;if(un.checked)en.value=''}};
      return r;
    };
    csmapBindForm._t55=1;
  }
  if(typeof csmapCardHtml==='function'&&!csmapCardHtml._t55){
    var ch=csmapCardHtml;
    csmapCardHtml=function(p){
      var h=ch.apply(this,arguments);
      if(!p||!h)return h;
      var oldYear=(p.period||'')+(p.y!=null?' · '+(p.y<0?'前'+Math.abs(p.y):p.y)+' 年':'');
      var neu=(p.period||'')+(p.y!=null?' · '+yearRangeLab(p)+' 年':'');
      if(oldYear&&neu&&h.indexOf(oldYear)>=0)h=h.replace(oldYear,neu);
      if(p.img){
        var img='<img class="cs-card-img" alt="" src="'+esc(p.img)+'">';
        h=h.replace('<div class="cs-card-bd">','<div class="cs-card-bd">'+img);
      }
      h=swapRelBlock(h,p);
      return h;
    };
    csmapCardHtml._t55=1;
  }
  if(typeof csmapDrawCard==='function'&&!csmapDrawCard._t55c){
    var dc0=csmapDrawCard;
    // already wrapped as _panel; add after by chaining current
    csmapDrawCard=function(){
      var r=dc0.apply(this,arguments);
      var link=$('cs_cardLink');
      if(link&&!CS_EDIT){
        link.textContent=CS_LINK_ON?'点另一个点完成连接':'添加连接';
        link.onclick=function(){openChainForm()};
      }
      return r;
    };
    csmapDrawCard._t55c=1;
  }
  if(typeof csmapDrawCard==='function'&&!csmapDrawCard._t56c){
    var dc1=csmapDrawCard;
    csmapDrawCard=function(){
      var r=dc1.apply(this,arguments);
      var box=$('cs_card');
      if(box&&CS_SEL&&!CS_EDIT){
        var p=csmapPoint(CS_SEL);
        if(p)mountContacts(box,p);
      }
      return r;
    };
    csmapDrawCard._t56c=1;
  }
  if(typeof csmapRefreshMap==='function'&&!csmapRefreshMap._t56){
    var rm0=csmapRefreshMap;
    csmapRefreshMap=function(){
      if(CS_FOCUS_LINK||CS_FOCUS_CHAIN){
        var lo0=csmapLinksOf;
        csmapLinksOf=function(id,state){
          var all=lo0(id,state);
          return all.filter(function(l){return l.id===CS_FOCUS_LINK||(CS_FOCUS_CHAIN&&CS_FOCUS_CHAIN.indexOf(l.id)>=0)});
        };
        try{rm0.apply(this,arguments)}finally{csmapLinksOf=lo0}
        if(CS_SEL&&CS_LINES){
          var links=lo0(CS_SEL).filter(function(l){return l.id===CS_FOCUS_LINK||(CS_FOCUS_CHAIN&&CS_FOCUS_CHAIN.indexOf(l.id)>=0)});
          try{CS_LINES.clearLayers()}catch(e){}
          links.forEach(function(l,i){csmapDrawLinkFancy(l,csmapPoint(CS_SEL),{focus:true,bend:csLinkBendAuto(csmapPoint(l.a),csmapPoint(l.b),i,links.length)})});
        }
        return;
      }
      return rm0.apply(this,arguments);
    };
    csmapRefreshMap._t56=1;
  }
  if(typeof csmapAddLinkLine==='function'&&!csmapAddLinkLine._t57bend){
    var addLine0=csmapAddLinkLine;
    csmapAddLinkLine=function(l,sel,opts){
      opts=opts||{};
      if(opts.bend==null&&sel&&typeof csmapLinksOf==='function'){
        var all=csmapLinksOf(sel.id||sel),idx=0,n=all.length,i;
        for(i=0;i<n;i++){if(all[i]&&l&&all[i].id===l.id){idx=i;break}}
        opts.bend=csLinkBendAuto(csmapPoint(l.a),csmapPoint(l.b),idx,n);
        opts.focus=!!(CS_FOCUS_LINK&&CS_FOCUS_LINK===l.id)||!!(sel&&CS_SEL&&(sel.id||sel)===CS_SEL);
      }
      return addLine0.call(this,l,sel,opts);
    };
    csmapAddLinkLine._t57bend=1;
  }
  if(typeof csmapDrawChrome==='function'&&!csmapDrawChrome._t56colors){
    var dch=csmapDrawChrome;
    csmapDrawChrome=function(){
      var r=dch.apply(this,arguments);
      colorizeKindChips();
      return r;
    };
    csmapDrawChrome._t56colors=1;
  }

  if(typeof csmapChinaView==='function'&&!csmapChinaView._t56){
    csmapChinaView=function(){
      if(!CS_MAP||typeof L==='undefined')return;
      try{CS_MAP.fitBounds(L.latLngBounds([[17.8,73.2],[53.7,135.1]]),{padding:[6,6],maxZoom:5,animate:true})}catch(e){CS_MAP.setView([36.2,103.8],4.5)}
    };
    csmapChinaView._t56=1;
  }
  if(typeof csmapCardPad==='function'&&!csmapCardPad._t56){
    var cp0=csmapCardPad;
    csmapCardPad=function(){
      var pad=cp0.apply(this,arguments)||{tl:[24,24],br:[24,24]};
      // tighter margins around selected point
      pad.tl=[Math.min(pad.tl[0],14),Math.min(pad.tl[1],14)];
      pad.br=[Math.min(pad.br[0],Math.max(14,(pad.br[0]||14)-10)),Math.min(pad.br[1],Math.max(14,(pad.br[1]||14)-10))];
      return pad;
    };
    csmapCardPad._t56=1;
  }
  if(typeof csmapEnsureMap==='function'&&!csmapEnsureMap._t56){
    var em0=csmapEnsureMap;
    csmapEnsureMap=function(){
      return Promise.resolve(em0.apply(this,arguments)).then(function(m){
        if(m&&!m._csTight){
          m._csTight=1;
          try{m.options.zoomSnap=0.25;m.options.zoomDelta=0.5}catch(e){}
          // initial tighter China frame once
          try{m.fitBounds(L.latLngBounds([[17.8,73.2],[53.7,135.1]]),{padding:[6,6],maxZoom:5,animate:false})}catch(e){}
        }
        return m;
      });
    };
    csmapEnsureMap._t56=1;
  }
  if(typeof csmapOnMarkerClick==='function'&&!csmapOnMarkerClick._t55){
    var om=csmapOnMarkerClick;
    csmapOnMarkerClick=function(id){
      if(HOLD&&HOLD.ignoreClick===id){HOLD.ignoreClick=null;return}
      return om.apply(this,arguments);
    };
    csmapOnMarkerClick._t55=1;
  }
  try{if(window.XG&&XG._csmap){XG._csmap.select=csmapSelect;XG._csmap.enter=csmapEnter}}catch(e){}
}


var FIT_ERA=null,FIT_T=0;
function fitVisibleKey(key,force){
  if(!CS_MAP||typeof L==='undefined')return;
  var s=csmapGet();
  if(!force&&key===FIT_ERA)return;
  FIT_ERA=key;
  var pts=(typeof csmapVisible==='function'?csmapVisible(s):[]).filter(function(p){return isFinite(+p.lat)&&isFinite(+p.lng)});
  if(!pts.length)return;
  clearTimeout(FIT_T);
  FIT_T=setTimeout(function(){
    try{
      if(pts.length===1)CS_MAP.setView([pts[0].lat,pts[0].lng],7,{animate:true});
      else CS_MAP.fitBounds(L.latLngBounds(pts.map(function(p){return [p.lat,p.lng]})),{padding:[16,16],maxZoom:8,animate:true});
    }catch(e){}
  },160);
}
function fitEra(force){
  if(!CS_MAP||typeof L==='undefined')return;
  var s=csmapGet(),era=s.eraOnly===false?null:csmapEraOf(s.year),key=era?era.k:'all';
  if(!era){FIT_ERA=key;return}
  fitVisibleKey(key,force);
}
function fitJunction(force){
  if(!CS_MAP||typeof L==='undefined')return;
  var s=csmapGet(),j=nearestJunction(s.year),key=j?'junc|'+j.key:'junc';
  if(!j){FIT_ERA=key;return}
  fitVisibleKey(key,force);
}

function pointIndex(){
  var map={},names=[],pts=csmapLivePoints(),i,p,n,cur;
  for(i=0;i<pts.length;i++){
    p=pts[i];n=p&&p.place?String(p.place).trim():'';
    if(!n)continue;
    cur=map[n];
    if(!cur){map[n]=p;names.push(n);continue}
    var era=csmapEraOf(csmapGet().year);
    if(era&&csmapInEra(p,era)&&!csmapInEra(cur,era))map[n]=p;
    else if(Math.abs((p.y||0)-(csmapGet().year||0))<Math.abs((cur.y||0)-(csmapGet().year||0)))map[n]=p;
  }
  names.sort(function(a,b){return b.length-a.length||a.localeCompare(b,'zh')});
  return {map:map,names:names};
}

function linkify(text,idx,skipId){
  text=String(text||'');if(!text)return '';
  idx=idx||pointIndex();
  var hits=[],used=[],i,j,n,ok,p;
  for(i=0;i<idx.names.length;i++){
    n=idx.names[i];if(!n)continue;
    p=idx.map[n];if(skipId&&p&&p.id===skipId)continue;
    j=0;
    while((j=text.indexOf(n,j))>=0){
      ok=true;
      for(var u=0;u<used.length;u++){if(!(j+n.length<=used[u][0]||j>=used[u][1])){ok=false;break}}
      if(ok){hits.push({i:j,n:n,id:p.id});used.push([j,j+n.length])}
      j+=n.length;
    }
  }
  hits.sort(function(a,b){return a.i-b.i});
  var out='',cur=0;
  for(i=0;i<hits.length;i++){
    out+=esc(text.slice(cur,hits[i].i));
    out+='<button type="button" class="cs-golink" data-cs-go="'+esc(hits[i].id)+'">'+esc(hits[i].n)+'</button>';
    cur=hits[i].i+hits[i].n.length;
  }
  return out+esc(text.slice(cur));
}

function bindGo(root){
  if(!root)return;
  [].forEach.call(root.querySelectorAll('[data-cs-go]'),function(b){
    if(b._csP)return;b._csP=1;
    b.addEventListener('click',function(e){if(e){e.preventDefault();e.stopPropagation()}CS_LINK_ON=false;goToPoint(b.getAttribute('data-cs-go'));if(isMobile())toggleList(false)});
  });
}

function walkLinkify(el,idx,skipId){
  if(!el)return;
  var n=el.firstChild,next,t,html,span;
  while(n){
    next=n.nextSibling;
    if(n.nodeType===1){
      if(n.matches&&n.matches('button,a,input,textarea,select,.cs-golink,.cs-user-notes')){n=next;continue}
      walkLinkify(n,idx,skipId);
    }else if(n.nodeType===3){
      t=n.nodeValue;html=linkify(t,idx,skipId);
      if(html!==esc(t)){span=document.createElement('span');span.innerHTML=html;n.parentNode.replaceChild(span,n)}
    }
    n=next;
  }
}

function userPoints(era,s){
  if(!era)return [];
  return csmapLivePoints(s).filter(function(p){return p&&!p.preset&&csmapInEra(p,era)});
}

function mountUserNotes(note,era,s){
  var old=$('cs_userNotes');if(old)old.remove();
  if(!note||!era)return;
  var rows=userPoints(era,s);if(!rows.length)return;
  var box=document.createElement('div');
  box.id='cs_userNotes';box.className='cs-user-notes';
  box.innerHTML='<div class="cs-note-k">我添加的</div>'+rows.map(function(p){
    var kn=kindName(p);
    return '<div class="cs-user-it"><button type="button" class="cs-golink" data-cs-go="'+esc(p.id)+'">'+esc(p.place||'未命名')+'</button>'+
      '<span class="mut">'+(kn?(' · '+kn):'')+(p.y!=null?(' · '+yearLab(p.y)+' 年'):'')+'</span></div>';
  }).join('');
  note.appendChild(box);
  bindGo(box);
}

function mountJunctionUserNotes(note,j,s){
  var old=$('cs_userNotes');if(old)old.remove();
  if(!note||!j)return;
  var rows=junctionPoints(s).filter(function(p){return p&&!p.preset});
  if(!rows.length)return;
  var box=document.createElement('div');
  box.id='cs_userNotes';box.className='cs-user-notes';
  box.innerHTML='<div class="cs-note-k">我添加的</div>'+rows.map(function(p){
    var kn=kindName(p);
    return '<div class="cs-user-it"><button type="button" class="cs-golink" data-cs-go="'+esc(p.id)+'">'+esc(p.place||'未命名')+'</button>'+
      '<span class="mut">'+(kn?(' · '+kn):'')+(p.y!=null?(' · '+yearLab(p.y)+' 年'):'')+'</span></div>';
  }).join('');
  note.appendChild(box);
  bindGo(box);
}
function enhanceNote(){
  var note=$('cs_eraNote');if(!note)return;
  var s=csmapGet(),era=csmapEraOf(s.year),mode=yearModeOf(s),j,bar,body,secs;
  if(NOTE_EDIT&&era&&NOTE_EDIT===era.k){mountNoteEditor(era);return}
  NOTE_EDIT=null;
  if(mode==='junction'){
    j=nearestJunction(s.year);
    note.innerHTML='';
    bar=document.createElement('div');
    bar.className='cs-note-bar';
    bar.innerHTML=noteBarHtml(era);
    note.appendChild(bar);
    if(era)bindNoteBar(bar,era);
    body=document.createElement('div');
    body.className='cs-junc-note';
    body.innerHTML=junctionNoteHtml(j,s);
    note.appendChild(body);
    walkLinkify(note,pointIndex());
    [].forEach.call(note.querySelectorAll('.cs-note-item > b'),function(b){
      if(b._csJump)return;b._csJump=1;
      b.classList.add('cs-note-jump');
      b.setAttribute('role','button');
      b.tabIndex=0;
      b.addEventListener('click',function(){
        var title=String(b.textContent||'').replace(/（[^）]*）/g,'').replace(/\([^)]*\)/g,'').trim();
        var found=findByName(title);
        if(found.all.length===1){goToPoint(found.all[0].id);return}
        if(found.all.length>1){
          var hit=found.all.filter(function(p){return inYearWindow(p,j?j.y-JUNCTION_LINK_PAD:0,j?j.y+JUNCTION_LINK_PAD:0)})[0]||found.all[0];
          goToPoint(hit.id);return;
        }
        toast('地图上还没有「'+title+'」这个点');
      });
    });
    secs=note.querySelectorAll('.cs-junc-era[data-cs-era-k]');
    [].forEach.call(secs,function(sec){paintAnnoRoot(sec,'era',sec.getAttribute('data-cs-era-k'))});
    mountJunctionUserNotes(note,j,s);
    bindGo(note);
    bindAnnoClicks(note);
    syncAnnoModeBtns();
    applyCollapseChrome();
    return;
  }
  if(!note.querySelector('.cs-note-bar')&&era){
    var bar=document.createElement('div');
    bar.className='cs-note-bar';
    bar.innerHTML=noteBarHtml(era);
    note.insertBefore(bar,note.firstChild);
    bindNoteBar(bar,era);
  }
  walkLinkify(note,pointIndex());
  [].forEach.call(note.querySelectorAll('.cs-note-item > b'),function(b){
    if(b._csJump)return;b._csJump=1;
    b.classList.add('cs-note-jump');
    b.setAttribute('role','button');
    b.tabIndex=0;
    b.addEventListener('click',function(){
      var title=String(b.textContent||'').replace(/（[^）]*）/g,'').replace(/\([^)]*\)/g,'').trim();
      var found=findByName(title);
      if(found.all.length===1){goToPoint(found.all[0].id);return}
      if(found.all.length>1){
        var era2=csmapEraOf(csmapGet().year),hit=found.all.filter(function(p){return era2&&csmapInEra(p,era2)})[0]||found.all[0];
        goToPoint(hit.id);return;
      }
      toast('地图上还没有「'+title+'」这个点');
    });
  });
  if(era)paintAnnoRoot(note,'era',era.k);
  mountUserNotes(note,era,s);
  bindGo(note);
  bindAnnoClicks(note);
  syncAnnoModeBtns();
  applyCollapseChrome();
}


function enhanceCard(box){
  if(!box||CS_EDIT||!CS_SEL)return;
  var p=csmapPoint(CS_SEL);if(!p)return;
  var idx=pointIndex(),ks=box.querySelectorAll('.cs-k'),i,lab,v;
  for(i=0;i<ks.length;i++){
    lab=ks[i].textContent||'';v=ks[i].nextElementSibling;
    if(!v||!v.classList||!v.classList.contains('cs-v'))continue;
    if(/口诀|相关真题|常考问法/.test(lab))continue;
    var fk=annoFieldFromLab(lab);
    v.innerHTML=fk?renderMarkedText(v.textContent,annosForEl('point',p.id,fk,v.textContent),idx,p.id):linkify(v.textContent,idx,p.id);
  }
  ensureCardAnnoBtn(box);
  bindGo(box);
  bindAnnoClicks(box);
  syncAnnoModeBtns();
}


var SPIDER_OPEN=null,LAST_Z=null,NOTE_EDIT=null,LAB_T=0;
function clusterByPx(vis,getPx,th){
  vis=vis||[];th=th==null?28:+th;
  var n=vis.length,parent=[],px=[],i,j,dx,dy,bags={},g=[],k,pts;
  function find(i){return parent[i]===i?i:(parent[i]=find(parent[i]))}
  for(i=0;i<n;i++)parent[i]=i;
  for(i=0;i<n;i++)px[i]=getPx(vis[i])||{x:0,y:0};
  for(i=0;i<n;i++)for(j=i+1;j<n;j++){dx=px[i].x-px[j].x;dy=px[i].y-px[j].y;if(dx*dx+dy*dy<=th*th){var a=find(i),b=find(j);if(a!==b)parent[a]=b}}
  for(i=0;i<n;i++){k=find(i);(bags[k]=bags[k]||[]).push(vis[i])}
  for(k in bags){
    pts=bags[k].slice().sort(function(a,b){return String(a.id||'').localeCompare(String(b.id||''))});
    g.push({key:pts.map(function(p){return p.id}).sort().join('|'),pts:pts});
  }
  return g;
}
function spiderOffsets(n,mobile){
  n=+n||0;if(n<=0)return[];
  var minSep=mobile?52:40,r,start,out=[],i,a;
  r=n===1?0:(n===2?minSep/2:minSep/(2*Math.sin(Math.PI/n)));
  r=Math.max(r,mobile?56:44);
  start=n===2?0:-Math.PI/2;
  for(i=0;i<n;i++){a=start+(2*Math.PI*i)/n;out.push({x:Math.cos(a)*r,y:Math.sin(a)*r,a:a})}
  return out;
}
function matchMarker(mk,vis){
  if(!mk||!mk.getLatLng)return null;
  var ll=mk.getLatLng(),title=(mk.options&&mk.options.title)||'',hits=[],i,p;
  for(i=0;i<vis.length;i++){
    p=vis[i];
    if(Math.abs(+p.lat-ll.lat)<1e-8&&Math.abs(+p.lng-ll.lng)<1e-8)hits.push(p);
  }
  if(hits.length===1)return hits[0];
  for(i=0;i<hits.length;i++)if((hits[i].place||'知识点')===title)return hits[i];
  return hits[0]||null;
}
function labSideFromAng(a){
  var c=Math.cos(a),s=Math.sin(a);
  if(c<-0.3)return 'l';
  if(s<-0.5)return 't';
  if(s>0.5)return 'b';
  return '';
}
function setLabSide(mk,side){
  var el=mk&&mk.getElement&&mk.getElement();if(!el)return;
  var lab=el.querySelector('.cs-lab');if(!lab)return;
  lab.classList.remove('l','t','b');
  if(side)lab.classList.add(side);
}
function boxesOverlap(a,b){return!(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom)}
function deconflictLabs(){
  if(!CS_LAYER)return;
  var labs=[];
  CS_LAYER.eachLayer(function(mk){
    var el=mk.getElement&&mk.getElement();if(!el)return;
    var lab=el.querySelector('.cs-lab');if(!lab)return;
    labs.push({mk:mk,el:el,lab:lab,dot:el.querySelector('i')});
  });
  function boxOf(n){return n?n.getBoundingClientRect():null}
  var sides=['l','b','t'],i,j,s,hit,still,bi;
  for(i=0;i<labs.length;i++){
    still=true;
    for(s=-1;s<sides.length&&still;s++){
      if(s>=0){labs[i].lab.classList.remove('l','t','b');if(sides[s])labs[i].lab.classList.add(sides[s])}
      bi=boxOf(labs[i].lab);hit=false;
      for(j=0;j<labs.length;j++){
        if(j===i)continue;
        if(boxesOverlap(bi,boxOf(labs[j].lab))){hit=true;break}
        if(labs[j].dot&&boxesOverlap(bi,boxOf(labs[j].dot))){hit=true;break}
      }
      still=hit;
    }
    labs[i].lab.style.visibility=(still&&!(labs[i].el.classList.contains('on')))?'hidden':'';
  }
}
function normPiles(p){
  var o={},k,v;
  if(!p||typeof p!=='object'||Array.isArray(p))return o;
  for(k in p){v=p[k];if(v==='open'||v==='stacked')o[k]=v}
  return o;
}
function pilePrefs(){
  try{return normPiles(csmapGet()&&csmapGet().piles)}catch(e){return {}}
}
function setPilePref(key,mode){
  if(!key||(mode!=='open'&&mode!=='stacked'))return;
  var st;
  try{st=csmapGet()}catch(e){st=null}
  if(!st)return;
  st.piles=normPiles(st.piles);
  st.piles[key]=mode;
  if(typeof csmapSave==='function')csmapSave(true);
}
function isGeoPile(pts){
  if(!pts||pts.length<2)return false;
  var i,s=0,c=0,d,e,k,lim2=0.09*0.09;
  for(i=0;i<pts.length;i++){s+=+pts[i].lat;c+=+pts[i].lng}
  s/=pts.length;c/=pts.length;
  k=Math.cos(s*Math.PI/180);
  for(i=0;i<pts.length;i++){d=+pts[i].lat-s;e=(+pts[i].lng-c)*k;if(d*d+e*e>lim2)return false}
  return true;
}
function pileIsOpen(g){
  if(!g||!g.pts||g.pts.length<2)return false;
  var pref=pilePrefs()[g.key];
  if(isGeoPile(g.pts))return pref!=='stacked';
  return pref==='open';
}
function bindSpiderClick(){
  if(!CS_MAP||CS_MAP._csSpClick)return;
  CS_MAP._csSpClick=1;
  // 0408: pan / tap / close must not restack any cluster. Only the hub or badge toggles.
}
function addClusterMarker(g){
  var pts=g.pts,i,cx=0,cy=0,kinds={},nk=0,col='#2f3e8f',title,icon,mk,geo=isGeoPile(pts);
  for(i=0;i<pts.length;i++){cx+=+pts[i].lat;cy+=+pts[i].lng;if(pts[i].kind)kinds[pts[i].kind]=1}
  for(i in kinds)nk++;
  if(nk===1&&typeof csmapPinColor==='function')col=csmapPinColor(pts[0]);
  cx/=pts.length;cy/=pts.length;
  title=(pts[0].place||'点')+' 等'+pts.length+'个';
  icon=L.divIcon({className:'cs-pin cs-cluster',html:'<i style="background:'+col+'"><b>'+pts.length+'</b></i><span class="cs-lab">'+esc(title)+'</span>',iconSize:[0,0],iconAnchor:[0,0]});
  mk=L.marker(L.latLng(cx,cy),{icon:icon,keyboard:true,bubblingMouseEvents:true,title:title});
  mk._csCluster=g.key;
  mk.on('click',function(e){
    L.DomEvent.stop(e);
    if(CS_PICK){var ll=e&&e.latlng?e.latlng:L.latLng(cx,cy);CS_FORM_LL={lat:ll.lat,lng:ll.lng};CS_PICK=false;if($('cs_pickBar'))$('cs_pickBar').classList.remove('on');if(typeof csmapOpenForm==='function')csmapOpenForm(CS_EDIT||csmapBlank(),CS_FORM_LL);return}
    setPilePref(g.key,'open');
    csmapRefreshMap();
  });
  mk.on('dblclick',function(e){L.DomEvent.stop(e)});
  CS_LAYER.addLayer(mk);
}
function addPileHub(g,center){
  var n=g.pts.length,icon,mk;
  icon=L.divIcon({className:'cs-pin cs-pile-hub',html:'<i><b>'+n+'</b></i>',iconSize:[0,0],iconAnchor:[0,0]});
  mk=L.marker(center,{icon:icon,keyboard:true,bubblingMouseEvents:true,zIndexOffset:300,title:'收起这组叠点'});
  mk._csHub=1;mk._csCluster=g.key;
  mk.on('click',function(e){
    L.DomEvent.stop(e);
    if(CS_PICK){var ll=e&&e.latlng?e.latlng:center;CS_FORM_LL={lat:ll.lat,lng:ll.lng};CS_PICK=false;if($('cs_pickBar'))$('cs_pickBar').classList.remove('on');if(typeof csmapOpenForm==='function')csmapOpenForm(CS_EDIT||csmapBlank(),CS_FORM_LL);return}
    setPilePref(g.key,'stacked');
    csmapRefreshMap();
  });
  mk.on('dblclick',function(e){L.DomEvent.stop(e)});
  CS_LAYER.addLayer(mk);
}
function decorateOverlap(){
  if(!CS_MAP||!CS_LAYER||typeof L==='undefined')return;
  bindSpiderClick();
  var vis=csmapVisible().filter(function(p){return isFinite(+p.lat)&&isFinite(+p.lng)});
  var byMk=[],used={};
  CS_LAYER.eachLayer(function(mk){
    if(!mk.getLatLng||mk._csCluster||mk._csHub)return;
    var p=matchMarker(mk,vis);if(!p||used[p.id])return;
    used[p.id]=1;mk._csId=p.id;byMk.push({mk:mk,p:p});
  });
  var th=isMobile()?36:28;
  var groups=clusterByPx(byMk.map(function(x){return x.p}),function(p){return CS_MAP.latLngToLayerPoint(L.latLng(+p.lat,+p.lng))},th);
  var mkOf={};
  byMk.forEach(function(x){mkOf[x.p.id]=x.mk});
  var sel=CS_SEL&&csmapPoint(CS_SEL);
  groups.forEach(function(g){
    var i,mk,off,cpx,center,ll,geo,open;
    if(g.pts.length<2)return;
    geo=isGeoPile(g.pts);
    open=pileIsOpen(g);
    if(!open&&sel&&g.pts.some(function(p){return p.id===sel.id})){
      open=true;
      if(pilePrefs()[g.key]!=='open')setPilePref(g.key,'open');
    }
    if(open){
      center=L.latLng(g.pts.reduce(function(s,p){return s+ +p.lat},0)/g.pts.length,g.pts.reduce(function(s,p){return s+ +p.lng},0)/g.pts.length);
      cpx=CS_MAP.latLngToLayerPoint(center);
      off=spiderOffsets(g.pts.length,isMobile());
      for(i=0;i<g.pts.length;i++){
        mk=mkOf[g.pts[i].id];if(!mk)continue;
        ll=CS_MAP.layerPointToLatLng(L.point(cpx.x+off[i].x,cpx.y+off[i].y));
        mk.setLatLng(ll);
        if(CS_LINES)L.polyline([center,ll],{color:'#2f3e8f',weight:1.5,opacity:.4,interactive:false}).addTo(CS_LINES);
        setLabSide(mk,labSideFromAng(off[i].a));
        if(sel&&g.pts[i].id===sel.id&&mk.setZIndexOffset)mk.setZIndexOffset(1000);
      }
      addPileHub(g,center);
    }else{
      for(i=0;i<g.pts.length;i++){mk=mkOf[g.pts[i].id];if(mk)CS_LAYER.removeLayer(mk)}
      addClusterMarker(g);
    }
  });
  clearTimeout(LAB_T);
  LAB_T=setTimeout(deconflictLabs,0);
}

function presetNote(era){
  var k=era&&era.k;
  if(!k)return {};
  var keys=eraNoteKeys(k);
  for(var i=0;i<keys.length;i++){
    var n=typeof CS_ERA_NOTES!=='undefined'&&CS_ERA_NOTES&&CS_ERA_NOTES[keys[i]];
    if(n)return n;
  }
  return {};
}
function userNote(era){
  var s=era&&csmapGet()&&csmapGet().notes;
  if(!s)return null;
  var keys=eraNoteKeys(era.k);
  for(var i=0;i<keys.length;i++){
    var n=s[keys[i]];
    if(n&&typeof n==='object'&&!n.del)return n;
  }
  return null;
}
function effectiveNote(era){
  var pre=presetNote(era),over=userNote(era),o={},k;
  for(k in pre)o[k]=pre[k];
  if(over)for(k in over)if(k!=='at'&&k!=='del')o[k]=over[k];
  return o;
}
function noteBarHtml(era){
  var u=userNote(era);
  return '<button type="button" class="btn sec sm" id="cs_noteCollapse" aria-label="收起事件记">收起</button><button type="button" class="btn sec sm" id="cs_noteEdit">编辑</button><button type="button" class="btn sec sm" id="cs_annoMode" aria-label="给文字着色加注解">注解</button>'+(u?'<span class="mut">已按你的修改显示</span><button type="button" class="btn sec sm" id="cs_noteReset">恢复预置</button>':'');
}
function bindNoteBar(root,era){
  var ed=root.querySelector('#cs_noteEdit'),rs=root.querySelector('#cs_noteReset'),col=root.querySelector('#cs_noteCollapse'),am=root.querySelector('#cs_annoMode');
  if(col)col.onclick=function(){setNoteCollapsed(true)};
  if(ed)ed.onclick=function(){NOTE_EDIT=era.k;mountNoteEditor(era)};
  if(am)am.onclick=function(){toggleAnnoMode()};
  if(rs)rs.onclick=function(){
    if(!confirm('恢复这一朝的预置事件记？你改过的内容将不再显示，预置原文还在。'))return;
    var s=csmapGet();s.notes=s.notes||{};s.notes[era.k]={del:true,at:typeof csmapNow==='function'?csmapNow():new Date().toISOString()};s.at=s.notes[era.k].at;if(typeof csmapSave==='function')csmapSave(true);NOTE_EDIT=null;if(typeof csmapDrawChrome==='function')csmapDrawChrome();
  };
}
function tlsOf(n){
  if(n&&n.tls&&n.tls.length)return n.tls.map(function(b){return{n:b.n||'',tl:(b.tl||[]).slice()}});
  if(n&&n.tl&&n.tl.length)return[{n:n.tlName||'',tl:(n.tl||[]).slice()}];
  return[{n:'',tl:[]}];
}
function evsOf(n){return(n&&n.ev||[]).map(function(x){return typeof x==='string'?{h:'',t:String(x)}:{h:x.h||'',t:x.t||''}})}
function tlBoxHtml(b){
  return '<div class="cs-n-tlbox"><label>时间线名称<input class="cs-n-tln" value="'+esc(b.n||'')+'"></label><label>时间线（每行一项）<textarea class="cs-n-tl">'+esc((b.tl||[]).join('\n'))+'</textarea></label></div>';
}
function evBoxHtml(x){
  return '<div class="cs-n-ev"><label>标题<input class="cs-n-eh" value="'+esc(x.h||'')+'"></label><label>概述<textarea class="cs-n-et">'+esc(x.t||'')+'</textarea></label><div class="row"><button type="button" class="btn sec sm cs-n-evdel">删除这条</button></div></div>';
}
function readNoteForm(era){
  var title=$('cs_n_title')?String($('cs_n_title').value||'').trim():'';
  var boxes=document.querySelectorAll('#cs_n_tls .cs-n-tlbox'),tls=[],i,name,lines,evs=[],rows;
  for(i=0;i<boxes.length;i++){
    name=String((boxes[i].querySelector('.cs-n-tln')||{}).value||'').trim();
    lines=String((boxes[i].querySelector('.cs-n-tl')||{}).value||'').split(/\n/).map(function(s){return s.trim()}).filter(Boolean);
    if(name||lines.length)tls.push({n:name,tl:lines});
  }
  rows=document.querySelectorAll('#cs_n_evs .cs-n-ev');
  for(i=0;i<rows.length;i++)evs.push({h:String((rows[i].querySelector('.cs-n-eh')||{}).value||'').trim(),t:String((rows[i].querySelector('.cs-n-et')||{}).value||'').trim()});
  evs=evs.filter(function(x){return x.h||x.t});
  var out={at:typeof csmapNow==='function'?csmapNow():new Date().toISOString(),title:title};
  if(tls.length>1)out.tls=tls;
  else{out.tlName=(tls[0]&&tls[0].n)||((era.n||'')+'事件记');out.tl=(tls[0]&&tls[0].tl)||[]}
  out.ev=evs;
  out.todo=!(out.tl&&out.tl.length)&&!(out.tls&&out.tls.length)&&!evs.length;
  return out;
}
function saveNote(era){
  var s=csmapGet(),out=readNoteForm(era);
  s.notes=s.notes||{};s.notes[era.k]=out;s.at=out.at;
  if(typeof csmapSave==='function')csmapSave(true);
  NOTE_EDIT=null;
  if(typeof csmapDrawChrome==='function')csmapDrawChrome();
}
function mountNoteEditor(era){
  var note=$('cs_eraNote');if(!note||!era)return;
  NOTE_EDIT=era.k;
  var n=effectiveNote(era),tls=tlsOf(n),evs=evsOf(n);
  if(!evs.length)evs=[{h:'',t:''}];
  note.innerHTML='<div class="cs-note-bar"><button type="button" class="btn sm" id="cs_noteSave">保存</button><button type="button" class="btn sec sm" id="cs_noteCancel">取消</button><span class="mut">改的是你的副本，预置原文不会被覆盖。</span></div><div class="cs-note-edit">'+
    '<label>标题<input id="cs_n_title" value="'+esc(n.title||(era.n||''))+'"></label>'+
    '<div id="cs_n_tls">'+tls.map(tlBoxHtml).join('')+'</div>'+
    '<p><button type="button" class="btn sec sm" id="cs_n_addTl">添加时间线</button></p>'+
    '<div class="cs-note-k">重要事件</div><div id="cs_n_evs">'+evs.map(evBoxHtml).join('')+'</div>'+
    '<p><button type="button" class="btn sec sm" id="cs_n_addEv">添加事件</button></p></div>';
  if($('cs_noteSave'))$('cs_noteSave').onclick=function(){saveNote(era)};
  if($('cs_noteCancel'))$('cs_noteCancel').onclick=function(){NOTE_EDIT=null;if(typeof csmapDrawChrome==='function')csmapDrawChrome()};
  if($('cs_n_addTl'))$('cs_n_addTl').onclick=function(){var box=document.createElement('div');box.innerHTML=tlBoxHtml({n:'',tl:[]});$('cs_n_tls').appendChild(box.firstChild)};
  if($('cs_n_addEv'))$('cs_n_addEv').onclick=function(){var box=document.createElement('div');box.innerHTML=evBoxHtml({h:'',t:''});$('cs_n_evs').appendChild(box.firstChild)};
  note.onclick=function(e){
    var b=e.target.closest&&e.target.closest('.cs-n-evdel');if(!b)return;
    var row=b.closest('.cs-n-ev');if(row&&row.parentNode)row.parentNode.removeChild(row);
  };
}

function defListKinds(){return{person:true,event:false,landmark:false,battle:false,capital:false}}
var LIST_KINDS=defListKinds();
function listKindsOf(o){var d={person:false,event:false,landmark:false,battle:false,capital:false},i,k;if(o==null)return defListKinds();for(i=0;i<CSMAP_LAYERS.length;i++){k=CSMAP_LAYERS[i].k;d[k]=!!o[k]}return d}
function eraListed(s){s=s||csmapGet();return visibleByYear(s,csmapLivePoints(s))}
function normPlaceName(s){return String(s||'').replace(/\s+/g,'').trim()}
function exactPlacePoints(s,name,pts){
  name=normPlaceName(name);
  pts=pts||(typeof csmapLivePoints==='function'?csmapLivePoints(s):[]);
  if(!name)return [];
  return pts.filter(function(p){return p&&!p.del&&normPlaceName(p.place)===name});
}
function searchAddState(s,kinds,q){
  q=String(q||'').trim();
  var exact=q?exactPlacePoints(s,q):[],vis=listPoints(s,kinds,q),ids={},related;
  exact.forEach(function(p){ids[p.id]=1});
  related=vis.filter(function(p){return !ids[p.id]});
  return {q:q,exact:exact,related:related,canAdd:!!q,warn:!!(q&&exact.length)};
}
function nameDupConfirm(name,exact){
  var bits=(exact||[]).map(function(p){return [p.period||'',p.y!=null?yearRangeLab(p):''].filter(Boolean).join(' ')}).filter(Boolean);
  return '已有'+(exact&&exact.length>1?exact.length+' 个':'')+'同名点「'+name+'」'+(bits.length?('（'+bits.join('；')+'）'):'')+'。仍要再添加一个（例如另一个时代）？';
}
var CS_NAME_OK=null;
function startAddNamed(name,confirmed){
  name=String(name||'').trim();
  if(!name)return;
  var exact=exactPlacePoints(null,name);
  if(exact.length&&!confirmed){
    if(typeof confirm==='function'&&!confirm(nameDupConfirm(name,exact)))return;
  }
  CS_NAME_OK=name;
  var it=typeof csmapBlank==='function'?csmapBlank():{place:'',kind:'capital',layers:['capital']};
  it.place=name;
  CS_EDIT=it;
  beginGeoAdd(it);
  return it;
}
function lookupBoxHtml(q,exact){
  var has=!!(exact&&exact.length);
  var hint=has?('已有'+exact.length+' 个同名点「'+esc(q)+'」。可打开已有的，或确认后再添加（例如另一个时代）。'):('应用内没有叫「'+esc(q)+'」的点。可以直接查中文维基百科 / 维基数据（浏览器无法直接读取百度百科），或直接添加。');
  var addLab=has?('仍要添加「'+esc(q)+'」'):('查找并添加「'+esc(q)+'」');
  return '<div class="cs-lookup"><p class="mut" style="margin:0 0 6px">'+hint+'</p>'+
    '<div class="row cs-lookup-btns">'+
    '<button type="button" class="btn sm" id="cs_lookup">'+addLab+'</button>'+
    '<button type="button" class="btn sec sm" id="cs_lookupDirect">直接添加</button>'+
    '</div><div id="cs_lookupMsg" class="mut" style="margin-top:6px"></div></div>';
}
function bindLookupBox(q,exact){
  exact=exact||[];
  function gate(fn){
    return function(){
      if(exact.length){
        if(typeof confirm==='function'&&!confirm(nameDupConfirm(q,exact)))return;
        CS_NAME_OK=q;
      }
      fn();
    };
  }
  if($('cs_lookup'))$('cs_lookup').onclick=gate(function(){doLookup(q)});
  if($('cs_lookupDirect'))$('cs_lookupDirect').onclick=gate(function(){startAddNamed(q,true)});
}
function listItemHtml(p,q){
  return '<button type="button" class="cs-list-it'+(CS_SEL===p.id?' on':'')+'" data-cs-go="'+esc(p.id)+'"><b>'+esc(p.place||'未命名')+'</b><span class="mut">'+esc((q?((p.period||'')+' · '):'')+yearRangeLab(p))+'</span></button>';
}
function listGroupsHtml(rows,nOn,q){
  var groups=[],i,x,part;
  for(i=0;i<CSMAP_LAYERS.length;i++){
    x=CSMAP_LAYERS[i];
    if(!LIST_KINDS[x.k])continue;
    part=rows.filter(function(p){return csmapKindOf(p)===x.k});
    if(part.length)groups.push({n:x.n,rows:part});
  }
  return groups.map(function(g){
    return (nOn>1?'<div class="cs-list-k">'+esc(g.n)+'</div>':'')+g.rows.map(function(p){return listItemHtml(p,q)}).join('');
  }).join('');
}
function listPoints(s,kinds,q){
  s=s||csmapGet();kinds=listKindsOf(kinds||LIST_KINDS);
  q=q==null?'':String(q).trim();
  var src=q?csmapLivePoints(s):visibleByYear(s,csmapLivePoints(s));
  var vis=src.filter(function(p){var k=csmapKindOf(p);return k&&!!kinds[k]});
  var ql=q.toLowerCase();
  if(q)vis=vis.filter(function(p){return [p.place,p.people,p.intro,p.period,p.nowloc,p.ev,p.role,p.exam,p.rel].join(' ').toLowerCase().indexOf(ql)>=0});
  return vis;
}
function drawKinds(){
  var box=$('cs_listKinds');if(!box)return;
  box.innerHTML=CSMAP_LAYERS.map(function(x){var on=!!LIST_KINDS[x.k];return'<button type="button" data-cs-list-kind="'+x.k+'" class="'+(on?'on':'')+'" aria-pressed="'+(on?'true':'false')+'">'+esc(x.n)+'</button>'}).join('');
}
function setListKind(k,on){
  if(!CSMAP_LAYERS.some(function(x){return x.k===k}))return LIST_KINDS;
  if(on==null)on=!LIST_KINDS[k];
  LIST_KINDS[k]=!!on;
  if(on){
    var s=csmapGet();
    if(typeof csmapNormLayers==='function')s.layers=csmapNormLayers(s.layers);
    if(s.layers&&!s.layers[k]){
      s.layers[k]=true;
      if(typeof csmapNow==='function')s.at=csmapNow();
      if(typeof csmapSave==='function')csmapSave(true);
      try{if(typeof csmapDrawChrome==='function')csmapDrawChrome();if(typeof csmapRefreshMap==='function')csmapRefreshMap()}catch(e){}
      return LIST_KINDS;
    }
  }
  drawList();
  return LIST_KINDS;
}
function drawList(){
  var bd=$('cs_listBd');if(!bd)return;
  var s=csmapGet(),era=csmapEraOf(s.year),qel=$('cs_listQ'),q=qel?String(qel.value||'').trim():'';
  var vis=listPoints(s,LIST_KINDS,q),st=q?searchAddState(s,LIST_KINDS,q):null;
  var hd=$('cs_list')&&$('cs_list').querySelector('.cs-list-hd b');
  var nOn=CSMAP_LAYERS.filter(function(x){return LIST_KINDS[x.k]}).length;
  var head;
  if(q&&st)head='「'+q+'」 · 同名 '+st.exact.length+(st.related.length?(' · 相关 '+st.related.length):'');
  else head=(yearModeOf(s)==='all'?'全部':(yearModeOf(s)==='junction'?junctionLab(nearestJunction(s.year),false):(era?era.n:'本时期')))+' · '+vis.length;
  if(hd)hd.textContent=head;
  if($('cs_count')){var all=csmapLivePoints(s).length;$('cs_count').textContent=(yearModeOf(s)==='junction'?'交接 ':'本期 ')+(q&&st?st.exact.length:vis.length)+' 个点 · 共 '+all+' 个'}
  drawKinds();
  if(!nOn){bd.innerHTML='<p class="mut" style="margin:8px">请选择要查看的类型，可多选。</p>';return}
  if(q){
    var html='';
    if(st.exact.length){
      html+='<div class="cs-list-k">同名点</div>'+st.exact.map(function(p){return listItemHtml(p,q)}).join('');
    }
    if(st.related.length){
      html+='<div class="cs-list-k">相关</div><p class="mut cs-list-ref">这些条目提到了「'+esc(q)+'」，但名称不是这个。</p>'+listGroupsHtml(st.related,nOn,q);
    }
    if(!st.exact.length&&!st.related.length)html+='<p class="mut" style="margin:8px">没有找到「'+esc(q)+'」。</p>';
    html+=lookupBoxHtml(q,st.exact);
    bd.innerHTML=html;
    bindGo(bd);
    bindLookupBox(q,st.exact);
    return;
  }
  if(!vis.length){
    bd.innerHTML='<p class="mut" style="margin:8px">这一筛选下没有这类条目。可改选类型、筛选或换一个朝代。</p>';
    return;
  }
  bd.innerHTML=listGroupsHtml(vis,nOn,'');
  bindGo(bd);
}

function onChrome(){ensureDom();ensureMapChrome();enhanceChrome();drawList();enhanceNote();applyCollapseChrome();if(!PLAY_T){var ym=yearModeOf(csmapGet());if(ym==='era')fitEra();else if(ym==='junction')fitJunction()}invalidate()}
function onCard(){enhanceCard($('cs_card'))}
function onSelect(){drawList()}

function bindMoves(){
  if(!CS_LAYER||typeof L==='undefined')return;
  var vis=typeof csmapVisible==='function'?csmapVisible():[],byId={};
  vis.forEach(function(p){if(p&&p.id)byId[p.id]=p});
  CS_LAYER.eachLayer(function(mk){
    if(mk._csHub||mk._csCluster)return;
    var p=(mk._csId&&byId[mk._csId])||matchMarker(mk,vis);if(!p)return;
    bindMove(mk,p);
  });
  ensureMapPan();
}
function doLookup(q){
  var msg=$('cs_lookupMsg'),btn=$('cs_lookup');
  q=String(q||'').trim();
  if(msg)msg.textContent='正在查找…';
  if(btn)btn.disabled=true;
  lookupWiki(q).then(function(data){
    if(msg)msg.textContent='找到「'+data.title+'」，已打开表单，请核对后保存。来源：中文维基百科 / 维基数据。';
    fillFormFromLookup(data);
    if(isMobile())toggleList(false);
  }).catch(function(e){
    if(msg)msg.textContent=(e&&e.message)||'查找失败，请检查网络或改用其他名称。';
    toast((e&&e.message)||'查找失败');
  }).then(function(){if(btn)btn.disabled=false});
}

function colorizeKindChips(){
  var map={person:'#2f6fed',event:'#2f9e5f',landmark:'#d97706',battle:'#b4433b',capital:'#7c3aed'};
  function paint(sel,attr){
    var box=$(sel);if(!box)return;
    [].forEach.call(box.querySelectorAll('['+attr+']'),function(b){
      var k=b.getAttribute(attr),c=map[k];if(!c)return;
      b.style.borderColor=c;
      if(b.classList.contains('on')){b.style.background=c;b.style.color='#fff'}
      else{b.style.background='transparent';b.style.color=c}
    });
  }
  paint('cs_layers','data-cs-layer');
  paint('cs_addKinds','data-cs-add-kind');
  paint('cs_listKinds','data-cs-list-kind');
  var card=$('cs_card');
  if(card)[].forEach.call(card.querySelectorAll('[data-cs-kind]'),function(b){
    var k=b.getAttribute('data-cs-kind'),c=map[k];if(!c)return;
    b.style.borderColor=c;
    if(b.classList.contains('on')){b.style.background=c;b.style.color='#fff'}
    else{b.style.background='transparent';b.style.color=c}
  });
}

var ANNO_COLORS=[{k:'rose',n:'红',c:'#c45c6a'},{k:'amber',n:'橙',c:'#c47b2b'},{k:'teal',n:'青',c:'#2a8f7a'},{k:'blue',n:'蓝',c:'#3b5fc0'},{k:'violet',n:'紫',c:'#6d4db3'}];
var ANNO_MODE=false,ANNO_DRAFT=null,ANNO_SEL_T=0;
function normColor(k){
  k=String(k||'');
  var i;for(i=0;i<ANNO_COLORS.length;i++)if(ANNO_COLORS[i].k===k||ANNO_COLORS[i].c===k)return ANNO_COLORS[i].k;
  return 'rose';
}
function colorOfAnno(a){
  var k=normColor(a&&a.color),i;
  for(i=0;i<ANNO_COLORS.length;i++)if(ANNO_COLORS[i].k===k)return ANNO_COLORS[i].c;
  return ANNO_COLORS[0].c;
}
function normAnno(a,keepDel){
  if(!a||typeof a!=='object')return null;
  var id=String(a.id||'').trim(),phrase=String(a.phrase||'').trim(),at=a.at||'';
  if(a.del)return(keepDel&&id)?{id:id,del:true,at:at,kind:a.kind==='point'?'point':'era',scope:String(a.scope||'').trim(),phrase:phrase||'?'}:null;
  if(!phrase||phrase.length>120)return null;
  var kind=a.kind==='point'?'point':'era',scope=String(a.scope||'').trim();
  if(!scope)return null;
  var occ=+a.occ;if(!isFinite(occ)||occ<0)occ=0;
  return{id:id||'',kind:kind,scope:scope,field:String(a.field||'').trim(),phrase:phrase,ctx:String(a.ctx||'').trim(),occ:occ,color:normColor(a.color),note:String(a.note||'').trim(),at:at};
}
function normAnnos(arr,keepDel){
  var out=[],seen={},i,it,list;
  if(arr&&typeof arr==='object'&&!Array.isArray(arr)){
    list=[];for(i in arr)if(Object.prototype.hasOwnProperty.call(arr,i)){
      it=arr[i];if(it&&typeof it==='object'){if(!it.id)it=Object.assign({id:i},it);list.push(it)}
    }
    arr=list;
  }
  arr=Array.isArray(arr)?arr:[];
  for(i=0;i<arr.length;i++){
    it=normAnno(arr[i],keepDel);if(!it)continue;
    if(!it.id)it.id=typeof uid==='function'?uid():('a'+i);
    if(seen[it.id])continue;seen[it.id]=1;out.push(it);
  }
  return out;
}
function parseAnnoWhen(s){if(typeof parseWhen==='function')return parseWhen(s);var n=Date.parse(s||'');return isNaN(n)?0:n}
function mergeAnnos(a,b){
  a=normAnnos(a,true);b=normAnnos(b,true);
  var m={},i,x;
  function put(x){var o=m[x.id];if(!o||parseAnnoWhen(x.at)>=parseAnnoWhen(o.at))m[x.id]=x}
  for(i=0;i<a.length;i++)put(a[i]);
  for(i=0;i<b.length;i++)put(b[i]);
  return Object.keys(m).map(function(k){return m[k]});
}
function mergePilePrefs(pa,pb,a,b){
  var na=normPiles(pa),nb=normPiles(pb),o={},k;
  var aNewer=parseAnnoWhen(a&&a.at)>=parseAnnoWhen(b&&b.at);
  var first=aNewer?nb:na,second=aNewer?na:nb;
  for(k in first)o[k]=first[k];
  for(k in second)o[k]=second[k];
  return o;
}
function annoList(keepDel){
  var s=typeof csmapGet==='function'?csmapGet():null;
  return normAnnos(s&&s.annos,keepDel);
}
function setAnnos(arr){
  var s=typeof csmapGet==='function'?csmapGet():null;if(!s)return;
  s.annos=normAnnos(arr,true);
  if(typeof csmapSave==='function')csmapSave(true);
}
function addAnno(spec){
  var a=normAnno(spec,true);if(!a||a.del)return null;
  if(!a.id)a.id=typeof uid==='function'?uid():('a'+Date.now().toString(36));
  if(!a.at)a.at=typeof csmapNow==='function'?csmapNow():new Date().toISOString();
  var arr=annoList(true);arr.push(a);setAnnos(arr);return a;
}
function updateAnno(id,patch){
  var arr=annoList(true),i,a;
  id=String(id||'');
  for(i=0;i<arr.length;i++)if(arr[i].id===id&&!arr[i].del){
    a=arr[i];
    if(patch&&patch.color)a.color=normColor(patch.color);
    if(patch&&patch.note!=null)a.note=String(patch.note||'').trim();
    a.at=typeof csmapNow==='function'?csmapNow():new Date().toISOString();
    setAnnos(arr);return a;
  }
  return null;
}
function deleteAnno(id){
  var arr=annoList(true),i;
  id=String(id||'');
  for(i=0;i<arr.length;i++)if(arr[i].id===id){
    arr[i]={id:id,del:true,at:typeof csmapNow==='function'?csmapNow():new Date().toISOString(),kind:arr[i].kind||'era',scope:arr[i].scope||'',phrase:arr[i].phrase||'?'};
    setAnnos(arr);return true;
  }
  return false;
}
function locatePhrase(text,phrase,ctx,occ){
  text=String(text||'');phrase=String(phrase||'');
  if(!phrase)return -1;
  var ci,rel;
  if(ctx){
    ci=text.indexOf(ctx);
    if(ci>=0){
      rel=ctx.indexOf(phrase);
      if(rel>=0&&text.substr(ci+rel,phrase.length)===phrase)return ci+rel;
    }
  }
  var from=0,i,n=0,want=Math.max(0,+occ||0);
  while((i=text.indexOf(phrase,from))>=0){
    if(n===want)return i;
    n++;from=i+Math.max(1,phrase.length);
  }
  return text.indexOf(phrase);
}
function makeAnnoCtx(text,start,end){
  text=String(text||'');start=Math.max(0,+start||0);end=Math.min(text.length,Math.max(start,+end||start));
  var a=Math.max(0,start-16),b=Math.min(text.length,end+16);
  return text.slice(a,b);
}
function annosForEl(kind,scope,field,text){
  return annoList().filter(function(a){
    if(a.del||a.kind!==kind||a.scope!==scope)return false;
    if(a.field&&field&&a.field!==field)return false;
    return locatePhrase(text,a.phrase,a.ctx,a.occ)>=0;
  });
}
function renderMarkedText(text,annos,idx,skipId){
  text=String(text||'');
  var ranges=[],i,a,pos,end,ok,u,used=[];
  for(i=0;i<(annos||[]).length;i++){
    a=annos[i];if(!a||a.del||!a.phrase)continue;
    pos=locatePhrase(text,a.phrase,a.ctx,a.occ);if(pos<0)continue;
    end=pos+a.phrase.length;ok=true;
    for(u=0;u<used.length;u++)if(!(end<=used[u][0]||pos>=used[u][1])){ok=false;break}
    if(ok){ranges.push({s:pos,e:end,a:a});used.push([pos,end])}
  }
  ranges.sort(function(x,y){return x.s-y.s});
  var out='',cur=0;
  function link(s){return(typeof linkify==='function'?linkify(s,idx,skipId):esc(s))}
  for(i=0;i<ranges.length;i++){
    out+=link(text.slice(cur,ranges[i].s));
    out+='<button type="button" class="cs-anno" data-cs-anno="'+esc(ranges[i].a.id)+'" style="color:'+esc(colorOfAnno(ranges[i].a))+'" title="查看注解">'+esc(text.slice(ranges[i].s,ranges[i].e))+'</button>';
    cur=ranges[i].e;
  }
  return out+link(text.slice(cur));
}
function annoFieldFromLab(lab){
  lab=String(lab||'');
  if(/口诀|相关真题|常考问法/.test(lab))return '';
  if(/是什么|经过|作用/.test(lab))return 'intro';
  if(/身份/.test(lab))return 'role';
  if(/相关事件/.test(lab))return 'ev';
  if(/相关人物|主将/.test(lab))return 'people';
  if(/结果/.test(lab))return 'result';
  if(/今地|发生地/.test(lab))return 'nowloc';
  if(/交战/.test(lab))return 'sides';
  return '';
}
function paintAnnoRoot(root,kind,scope){
  if(!root||!scope)return;
  var nodes=root.querySelectorAll('h3, .cs-tl > span, .cs-note-item > b, .cs-note-item > p, .cs-note-ev > p'),i,el,field,text;
  for(i=0;i<nodes.length;i++){
    el=nodes[i];text=el.textContent||'';if(!text)continue;
    if(el.matches('h3'))field='title';
    else if(el.closest&&el.closest('.cs-tl'))field='tl';
    else if(el.matches('b'))field='evh';
    else field='evt';
    el.innerHTML=renderMarkedText(text,annosForEl(kind,scope,field,text),typeof pointIndex==='function'?pointIndex():null);
  }
}
function bindAnnoClicks(root){
  if(!root)return;
  [].forEach.call(root.querySelectorAll('.cs-anno'),function(b){
    if(b._csAnno)return;b._csAnno=1;
    b.addEventListener('click',function(e){
      if(e.target&&e.target.closest&&e.target.closest('.cs-golink'))return;
      if(e){e.preventDefault();e.stopPropagation()}
      openAnnoPop(b.getAttribute('data-cs-anno'),b);
    });
  });
}
function ensureCardAnnoBtn(box){
  if(!box||box.querySelector('#cs_cardAnno'))return;
  var row=box.querySelector('.cs-card-bd .row')||box.querySelector('.cs-card-hd');
  if(!row)return;
  var b=document.createElement('button');
  b.type='button';b.className='btn sec sm';b.id='cs_cardAnno';b.textContent='注解';
  b.setAttribute('aria-label','给介绍着色加注解');
  b.onclick=function(){toggleAnnoMode()};
  row.appendChild(b);
}
function toggleAnnoMode(on){
  ANNO_MODE=on==null?!ANNO_MODE:!!on;
  syncAnnoModeBtns();
  if(!ANNO_MODE)hideAnnoTip();
  if(typeof toast==='function')toast(ANNO_MODE?'选中文字，选颜色并可写注解。点已着色文字可查看。':'已退出注解');
}
function syncAnnoModeBtns(){
  try{
    var root=typeof document!=='undefined'&&$('t-csmap');
    if(root)root.classList.toggle('cs-anno-mode',!!ANNO_MODE);
    [].forEach.call((root||document).querySelectorAll('#cs_annoMode, #cs_cardAnno'),function(b){
      b.textContent=ANNO_MODE?'完成':'注解';
      b.classList.toggle('on',!!ANNO_MODE);
    });
    var host=$('cs_eraNote'),hint=$('cs_annoHint');
    if(ANNO_MODE&&host&&!hint){
      hint=document.createElement('p');
      hint.id='cs_annoHint';hint.className='mut cs-anno-hint';
      hint.textContent='选中文字，选颜色并可写注解。点已着色文字可查看或修改。';
      host.appendChild(hint);
    }
    if(hint)hint.hidden=!ANNO_MODE;
  }catch(e){}
}
function annoScopeFromNode(node){
  var el=node&&node.nodeType===3?node.parentElement||node.parentNode:node;
  if(!el||!el.closest)return null;
  if(el.closest('textarea,input,select,.cs-n-tlbox,.cs-n-ev,#cs_n_title,.cs-note-bar,.cs-form,.cs-anno-tip,.cs-anno-pop'))return null;
  var note=el.closest('#cs_eraNote');
  if(note){
    if(typeof NOTE_EDIT!=='undefined'&&NOTE_EDIT)return null;
    var era=typeof csmapEraOf==='function'&&typeof csmapGet==='function'?csmapEraOf(csmapGet().year):null;
    if(!era)return null;
    var field='evt',host=el.closest('h3, .cs-tl > span, .cs-note-item > b, .cs-note-item > p, .cs-note-ev > p, .cs-tl span');
    if(!host)return null;
    if(host.matches&&host.matches('h3'))field='title';
    else if(host.closest&&host.closest('.cs-tl'))field='tl';
    else if(host.matches&&host.matches('b'))field='evh';
    else field='evt';
    return{kind:'era',scope:era.k,field:field,host:host,root:note};
  }
  var card=el.closest('#cs_card');
  if(card&&!CS_EDIT&&CS_SEL){
    var v=el.closest('.cs-v');if(!v)return null;
    var k=v.previousElementSibling,lab=k&&k.classList&&k.classList.contains('cs-k')?(k.textContent||''):'';
    var field=annoFieldFromLab(lab);if(!field)return null;
    return{kind:'point',scope:CS_SEL,field:field,host:v,root:card};
  }
  return null;
}
function rangeInHost(host,range){
  if(!host||!range)return null;
  try{
    var pre=document.createRange();
    pre.selectNodeContents(host);
    pre.setEnd(range.startContainer,range.startOffset);
    var start=pre.toString().length,phrase=String(range.toString());
    return{start:start,end:start+phrase.length,text:host.textContent||'',phrase:phrase};
  }catch(e){return null}
}
function hideAnnoTip(){
  var t=$('cs_annoTip');if(t)t.remove();
  ANNO_DRAFT=null;
}
function hideAnnoPop(){
  var t=$('cs_annoPop');if(t)t.remove();
}
function colorDotsHtml(cur){
  cur=normColor(cur);
  return '<div class="cs-anno-colors">'+ANNO_COLORS.map(function(c){
    return '<button type="button" class="cs-anno-dot'+(c.k===cur?' on':'')+'" data-cs-color="'+c.k+'" style="background:'+c.c+'" title="'+c.n+'" aria-label="'+c.n+'"></button>';
  }).join('')+'</div>';
}
function bindColorDots(root,get,set){
  if(!root)return;
  root.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-cs-color]');if(!b)return;
    if(e){e.preventDefault();e.stopPropagation()}
    set(b.getAttribute('data-cs-color'));
    [].forEach.call(root.querySelectorAll('[data-cs-color]'),function(x){x.classList.toggle('on',x.getAttribute('data-cs-color')===get())});
  });
}
function placeFloat(el,near){
  if(!el)return;
  var r,vw=window.innerWidth||360,vh=window.innerHeight||640,x,y,w,h;
  if(near&&near.getBoundingClientRect)r=near.getBoundingClientRect();
  else r={left:12,right:12,top:80,bottom:80,width:0,height:0};
  el.style.visibility='hidden';el.style.display='block';
  w=el.offsetWidth||260;h=el.offsetHeight||120;
  x=Math.max(8,Math.min(vw-w-8,r.left+(r.width||0)/2-w/2));
  y=r.bottom+8+h<=vh-8?r.bottom+8:r.top-h-8;
  if(y<8)y=8;
  el.style.left=x+'px';el.style.top=y+'px';el.style.visibility='';
}
function showAnnoTip(draft,near){
  hideAnnoPop();hideAnnoTip();
  ANNO_DRAFT=draft;
  var tip=document.createElement('div');
  tip.id='cs_annoTip';tip.className='cs-anno-tip';tip.setAttribute('role','dialog');tip.setAttribute('aria-label','添加注解');
  tip.innerHTML='<div class="cs-anno-phrase">'+esc(draft.phrase)+'</div>'+colorDotsHtml(draft.color||'rose')+
    '<textarea id="cs_annoText" rows="2" placeholder="写注解（可空，只着色）">'+esc(draft.note||'')+'</textarea>'+
    '<div class="row cs-anno-acts"><button type="button" class="btn sm" id="cs_annoSave">保存</button><button type="button" class="btn sec sm" id="cs_annoCancel">取消</button></div>';
  document.body.appendChild(tip);
  var color=draft.color||'rose';
  bindColorDots(tip,function(){return color},function(k){color=k});
  tip.addEventListener('mousedown',function(e){if(e.target&&e.target.tagName==='TEXTAREA')return;e.preventDefault()});
  $('cs_annoSave').onclick=function(){
    var note=$('cs_annoText')?String($('cs_annoText').value||'').trim():'';
    addAnno({kind:draft.kind,scope:draft.scope,field:draft.field,phrase:draft.phrase,ctx:draft.ctx,occ:draft.occ,color:color,note:note});
    hideAnnoTip();
    try{window.getSelection().removeAllRanges()}catch(e){}
    if(typeof enhanceNote==='function')enhanceNote();
    if(typeof onCard==='function')onCard();
  };
  $('cs_annoCancel').onclick=function(){hideAnnoTip()};
  placeFloat(tip,near);
  try{if(!isMobile())$('cs_annoText').focus()}catch(e){}
}
function openAnnoPop(id,near){
  var arr=annoList(true),a=null,i;
  for(i=0;i<arr.length;i++)if(arr[i].id===id&&!arr[i].del){a=arr[i];break}
  if(!a)return;
  hideAnnoTip();hideAnnoPop();
  var pop=document.createElement('div');
  pop.id='cs_annoPop';pop.className='cs-anno-pop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','查看注解');
  pop.innerHTML='<div class="cs-anno-phrase" style="color:'+esc(colorOfAnno(a))+'">'+esc(a.phrase)+'</div>'+
    colorDotsHtml(a.color)+
    '<textarea id="cs_annoEdit" rows="3" placeholder="写注解（可空）">'+esc(a.note||'')+'</textarea>'+
    '<div class="row cs-anno-acts"><button type="button" class="btn sm" id="cs_annoUpd">保存</button><button type="button" class="btn sec sm" id="cs_annoDel">删除</button><button type="button" class="btn sec sm" id="cs_annoPopX">关闭</button></div>';
  document.body.appendChild(pop);
  var color=a.color;
  bindColorDots(pop,function(){return color},function(k){color=k});
  pop.addEventListener('mousedown',function(e){if(e.target&&e.target.tagName==='TEXTAREA')return;e.preventDefault()});
  $('cs_annoUpd').onclick=function(){
    updateAnno(a.id,{color:color,note:$('cs_annoEdit')?String($('cs_annoEdit').value||'').trim():''});
    hideAnnoPop();
    if(typeof enhanceNote==='function')enhanceNote();
    if(typeof onCard==='function')onCard();
  };
  $('cs_annoDel').onclick=function(){
    deleteAnno(a.id);hideAnnoPop();
    if(typeof enhanceNote==='function')enhanceNote();
    if(typeof onCard==='function')onCard();
  };
  $('cs_annoPopX').onclick=function(){hideAnnoPop()};
  placeFloat(pop,near);
}
function onAnnoSelect(){
  if(typeof document==='undefined')return;
  var sel=window.getSelection&&window.getSelection();
  if(!sel||sel.isCollapsed)return;
  var ae=document.activeElement;
  if(ae&&($('cs_annoTip')&&$('cs_annoTip').contains(ae)||$('cs_annoPop')&&$('cs_annoPop').contains(ae)))return;
  var phrase=String(sel.toString()||'').trim();
  if(!phrase)return;
  if(phrase.length>80){if(typeof toast==='function')toast('选的文字有点长，请缩短后再加注解');return}
  if(!sel.rangeCount)return;
  var range=sel.getRangeAt(0),scope=annoScopeFromNode(sel.anchorNode||range.startContainer);
  if(!scope||!scope.host)return;
  var off=rangeInHost(scope.host,range);if(!off||off.phrase.trim()!==phrase)return;
  var text=off.text,start=off.start,occ=0,from=0,i;
  while((i=text.indexOf(phrase,from))>=0&&i<start){occ++;from=i+Math.max(1,phrase.length)}
  showAnnoTip({kind:scope.kind,scope:scope.scope,field:scope.field,phrase:phrase,ctx:makeAnnoCtx(text,start,off.end),occ:occ,color:'rose',note:''},range);
}
function hookAnnoUi(){
  if(typeof document==='undefined'||hookAnnoUi._on)return;
  hookAnnoUi._on=1;
  document.addEventListener('mouseup',function(e){
    if(e&&e.target&&e.target.closest&&(e.target.closest('.cs-anno-tip')||e.target.closest('.cs-anno-pop')||e.target.closest('.cs-anno')))return;
    setTimeout(onAnnoSelect,0);
  });
  document.addEventListener('touchend',function(e){
    if(e&&e.target&&e.target.closest&&(e.target.closest('.cs-anno-tip')||e.target.closest('.cs-anno-pop')||e.target.closest('.cs-anno')))return;
    setTimeout(onAnnoSelect,60);
  },{passive:true});
  document.addEventListener('click',function(e){
    var t=e&&e.target;
    if(!t||!t.closest)return;
    if(t.closest('.cs-anno-tip')||t.closest('.cs-anno-pop')||t.closest('.cs-anno'))return;
    hideAnnoTip();hideAnnoPop();
  });
  document.addEventListener('keydown',function(e){if(e&&e.key==='Escape'){hideAnnoTip();hideAnnoPop()}});
  window.addEventListener('scroll',function(){if($('cs_annoTip')||$('cs_annoPop')){placeFloat($('cs_annoTip')||$('cs_annoPop'),null)}},true);
}



function ensureMapSize(){
  try{
    var stage=$('cs_stage'),map=$('cs_map'),h,vh,want,mh,mobile;
    if(!stage)return;
    h=stage.offsetHeight||0;
    if(h<80){
      vh=typeof window!=='undefined'&&window.innerHeight?window.innerHeight:600;
      mobile=typeof isMobile==='function'&&isMobile();
      want=Math.round(vh*(mobile?0.62:0.72));
      want=Math.max(mobile?380:460,Math.min(mobile?560:760,want));
      stage.style.height=want+'px';
      stage.style.minHeight=want+'px';
    }
    if(map){
      mh=map.offsetHeight||0;
      if(mh<80&&(stage.offsetHeight||0)>=80){
        map.style.position='absolute';
        map.style.top='0';map.style.right='0';map.style.bottom='0';map.style.left='0';
        map.style.width='100%';map.style.height='100%';
      }
    }
    if(CS_MAP&&typeof CS_MAP.invalidateSize==='function')CS_MAP.invalidateSize();
  }catch(e){}
}
function hookMapSize(){
  if(typeof window==='undefined'||hookMapSize._on)return;
  hookMapSize._on=1;
  window.addEventListener('resize',function(){
    clearTimeout(hookMapSize._t);
    hookMapSize._t=setTimeout(function(){ensureMapSize();if(typeof ensureMapPan==='function')ensureMapPan()},80);
  });
}

function boot(){
  try{window.csmapPanelOk=1}catch(e){}
  wrapFns();
  hookAnnoUi();
  hookMapSize();
  ensureDom();
  onChrome();
  ensureMapSize();
  if(!CS_MAP&&typeof csmapEnsureMap==='function'){
    csmapEnsureMap().then(function(){FIT_ERA=null;fitEra(true);if(typeof csmapRefreshMap==='function')csmapRefreshMap();invalidate()}).catch(function(){});
  }else{FIT_ERA=null;fitEra(true);if(typeof csmapRefreshMap==='function')csmapRefreshMap()}
}

boot.linkify=linkify;
boot.userPoints=userPoints;
boot.fitEra=fitEra;
boot.drawList=drawList;
boot.toggleList=toggleList;
boot.listPoints=listPoints;
boot.exactPlacePoints=exactPlacePoints;
boot.searchAddState=searchAddState;
boot.normPlaceName=normPlaceName;
boot.nameDupConfirm=nameDupConfirm;
boot.startAddNamed=startAddNamed;
boot.geocodePlace=geocodePlace;
boot.wikidataSearch=wikidataSearch;
boot.nominatimSearch=nominatimSearch;
boot.flyToHit=flyToHit;
boot.beginGeoAdd=beginGeoAdd;
boot.offerPreview=offerPreview;
boot.showPlaceCard=showPlaceCard;
boot.acceptHit=acceptHit;
boot.runGeoSearch=runGeoSearch;
boot.hideGeoResults=hideGeoResults;
boot.geoResultsOpen=geoResultsOpen;
boot.ensureGeoSearch=ensureGeoSearch;
boot.syncGeoClose=syncGeoClose;
boot.geoMissText=geoMissText;
boot.clearGeoCache=clearGeoCache;
boot.setGeoFetch=setGeoFetch;
boot.setGeoNow=setGeoNow;
boot.clearGeoPreview=clearGeoPreview;
boot.hitOk=hitOk;
boot.nominatimWait=nominatimWait;
boot.lookupBoxHtml=lookupBoxHtml;
boot.listKinds=function(){return listKindsOf(LIST_KINDS)};
boot.setListKind=setListKind;
boot.defListKinds=defListKinds;
boot.listKindsOf=listKindsOf;
boot.clusterByPx=clusterByPx;
boot.spiderOffsets=spiderOffsets;
boot.isGeoPile=isGeoPile;
boot.pileIsOpen=pileIsOpen;
boot.setPilePref=setPilePref;
boot.normPiles=normPiles;
boot.pilePrefs=pilePrefs;
boot.addPileHub=addPileHub;
boot.effectiveNote=effectiveNote;
boot.userNote=userNote;
boot.presetNote=presetNote;
boot.readNoteForm=readNoteForm;
boot.saveNote=saveNote;
boot.yearSpan=yearSpan;
boot.inYearWindow=inYearWindow;
boot.inEra=inEra;
  boot.periodErasOf=periodErasOf;
  boot.periodEraOf=periodEraOf;
boot.csmapInEra=inEra;
boot.yearModeOf=yearModeOf;
boot.visibleByYear=visibleByYear;
boot.JUNCTION_PAD=JUNCTION_PAD;
boot.JUNCTION_LINK_PAD=JUNCTION_LINK_PAD;
boot.eraJoints=eraJoints;
boot.nearestJunction=nearestJunction;
boot.junctionWindow=junctionWindow;
boot.junctionLab=junctionLab;
boot.junctionPoints=junctionPoints;
boot.parseNoteYears=parseNoteYears;
boot.junctionNoteFilter=junctionNoteFilter;
boot.junctionNoteHtml=junctionNoteHtml;
boot.fitJunction=fitJunction;
boot.wrapFns=wrapFns;
boot.parseChain=parseChain;
boot.findByName=findByName;
boot.relList=relList;
boot.setRel=setRel;
boot.addRelName=addRelName;
boot.delRelName=delRelName;
boot.swapRelBlock=swapRelBlock;
boot.enhanceCard=enhanceCard;
boot.syncRelForLink=syncRelForLink;
boot.yearFull=yearFull;
boot.yearRangeLab=yearRangeLab;
boot.shortIntro=shortIntro;
boot.goToPoint=goToPoint;
boot.openChainForm=openChainForm;
boot.runChain=runChain;
boot.addSeqLink=addSeqLink;
boot.lookupWiki=lookupWiki;
boot.fillFormFromLookup=fillFormFromLookup;
boot.setYearMode=setYearMode;
boot.csmapWarmProsperity=csmapWarmProsperity;
boot.eraProsperity=eraProsperity;
boot.setBaseMode=setBaseMode;
boot.parseDirectedLines=parseDirectedLines;
boot.runDirectedContacts=runDirectedContacts;
boot.upsertDirectedLink=upsertDirectedLink;
boot.showChoices=showChoices;
boot.csmapDrawLinkFancy=csmapDrawLinkFancy;
boot.ensureMapPan=ensureMapPan;
boot.bindMove=bindMove;
boot.cancelMoveArm=cancelMoveArm;
boot.ARM_WAIT=ARM_WAIT;
boot.TAP_GAP=TAP_GAP;
boot.csLinkBendAuto=csLinkBendAuto;
boot.csLinkCurvePts=csLinkCurvePts;
boot.focusLink=focusLink;
boot.contactSuggest=contactSuggest;
boot.drawStrip=drawStrip;
boot.ANNO_COLORS=ANNO_COLORS;
boot.normAnnos=normAnnos;
boot.mergeAnnos=mergeAnnos;
boot.mergePilePrefs=mergePilePrefs;
boot.locatePhrase=locatePhrase;
boot.makeAnnoCtx=makeAnnoCtx;
boot.annosForEl=annosForEl;
boot.renderMarkedText=renderMarkedText;
boot.addAnno=addAnno;
boot.updateAnno=updateAnno;
boot.deleteAnno=deleteAnno;
boot.annoList=annoList;
boot.colorOfAnno=colorOfAnno;
boot.annoFieldFromLab=annoFieldFromLab;
boot.toggleAnnoMode=toggleAnnoMode;
boot.ensureMapSize=ensureMapSize;
boot.pileIsOpen=pileIsOpen;
return boot;
})();
if(typeof csmapPanelBoot==='function')csmapPanelBoot();
