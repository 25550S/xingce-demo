/* 常识地图侧栏与跳转。由 csmapLoadPanel 在主脚本作用域里 eval，勿加 var csmapPanelBoot。 */
csmapPanelBoot=(function(){
function yearLab(y){y=+y;if(!isFinite(y))return '';return y<0?('前'+Math.abs(y)):String(y)}
function kindName(p){var k=csmapKindOf(p),x;for(x=0;x<CSMAP_LAYERS.length;x++)if(CSMAP_LAYERS[x].k===k)return CSMAP_LAYERS[x].n;return ''}
function invalidate(){try{if(CS_MAP)CS_MAP.invalidateSize()}catch(e){}}
function isMobile(){return window.matchMedia&&window.matchMedia('(max-width:720px)').matches}

function ensureDom(){
  if($('cs_list'))return;
  var stage=$('cs_stage');if(!stage||!stage.parentNode)return;
  var wrap=document.createElement('div');
  wrap.id='cs_body';wrap.className='cs-body';
  stage.parentNode.insertBefore(wrap,stage);
  wrap.appendChild(stage);
  var side=document.createElement('aside');
  side.id='cs_list';side.className='cs-list card';side.setAttribute('aria-label','条目');
  side.innerHTML='<div class="cs-list-hd"><b>本时期</b><button type="button" class="btn sec sm" id="cs_listClose" aria-label="关闭条目">关闭</button></div>'+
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
  if($('cs_listQ'))$('cs_listQ').addEventListener('input',function(){drawList()});
  var kinds=$('cs_listKinds');
  if(kinds&&!kinds._csK){
    kinds._csK=1;
    kinds.addEventListener('click',function(e){
      var b=e.target.closest('[data-cs-list-kind]');if(!b)return;
      setListKind(b.getAttribute('data-cs-list-kind'));
    });
  }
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
function yearModeOf(s){s=s||(typeof csmapGet==='function'?csmapGet():{});return s.yearMode==='year'||s.yearMode==='around'||s.yearMode==='era'?s.yearMode:'era'}
function visibleByYear(state,pts){
  state=state||csmapGet();
  var mode=yearModeOf(state),year=+state.year,era=typeof csmapEraOf==='function'?csmapEraOf(year):null;
  pts=pts||csmapLivePoints(state);
  return pts.filter(function(p){
    if(mode==='year')return inYearWindow(p,year,year);
    if(mode==='around')return inYearWindow(p,year-5,year+5);
    if(state.eraOnly!==false&&era&&!csmapInEra(p,era))return false;
    return true;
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
  if(mode!=='year'&&mode!=='around'&&mode!=='era')mode='era';
  s.yearMode=mode;
  if(mode==='era')s.eraOnly=true;
  s.at=csmapNow();
  csmapSave(true);
  if(typeof csmapDrawChrome==='function')csmapDrawChrome();
  if(typeof csmapRefreshMap==='function')csmapRefreshMap();
  drawList();
}
function setBaseMode(mode){
  var s=csmapGet();
  s.baseMode=mode==='simple'?'simple':'detail';
  s.at=csmapNow();
  csmapSave(true);
  if(CS_MAP&&typeof csmapBasemap==='function')csmapBasemap(CS_MAP);
  drawBaseTog();
}

var SIMPLE_PACK=null,SIMPLE_P=null,CS_SIMPLE_LY=null,CS_CITY_LY=null,STRIP_OFF=false,PLAY_T=null,HOLD={};

function loadSimple(){
  if(SIMPLE_PACK)return Promise.resolve(SIMPLE_PACK);
  if(SIMPLE_P)return SIMPLE_P;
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
  if(map&&map.getContainer)map.getContainer().classList.remove('cs-simple');
}
function addSimpleLayers(map,pack){
  if(!map||typeof L==='undefined'||!pack)return;
  clearSimpleLayers(map);
  map.getContainer().classList.add('cs-simple');
  var dark=typeof isDarkTheme==='function'&&isDarkTheme();
  CS_SIMPLE_LY=L.geoJSON(pack.provinces,{
    interactive:false,
    style:function(){return{className:'cs-prov',color:dark?'#6a6e62':'#8d917e',weight:1,fillColor:dark?'#2a2c28':'#f6f4ec',fillOpacity:1}}
  });
  CS_SIMPLE_LY.addTo(map);
  CS_CITY_LY=L.layerGroup();
  (pack.cities||[]).forEach(function(c){
    CS_CITY_LY.addLayer(L.marker([c.lat,c.lng],{
      interactive:false,keyboard:false,
      icon:L.divIcon({className:'cs-city-lab',html:'<span>'+esc(c.n)+'</span>',iconSize:[0,0],iconAnchor:[0,0]})
    }));
  });
  CS_CITY_LY.addTo(map);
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
    if($('cs_stripTog'))$('cs_stripTog').onclick=function(){STRIP_OFF=!STRIP_OFF;enhanceChrome()};
    if($('cs_play'))$('cs_play').onclick=function(){togglePlay()};
  }
  if(!$('cs_yearModes')){
    var modes=document.createElement('div');
    modes.id='cs_yearModes';modes.className='cs-year-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label','展示范围');
    var only=$('cs_eraOnly');
    if(only){only.style.display='none';only.parentNode.insertBefore(modes,only)}
    else eraBox.insertBefore(modes,$('cs_year')||null);
    modes.addEventListener('click',function(e){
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
    eras.innerHTML=CSMAP_ERAS.map(function(e){
      return'<button type="button" role="tab" data-cs-era="'+e.k+'" class="'+(era&&era.k===e.k?'on':'')+'" aria-selected="'+(era&&era.k===e.k?'true':'false')+'">'+esc(e.short||e.n)+'</button>';
    }).join('');
    if(!eras._csE){
      eras._csE=1;
      eras.addEventListener('click',function(e){
        var b=e.target.closest('[data-cs-era]');if(!b)return;
        var er=null,i;
        for(i=0;i<CSMAP_ERAS.length;i++)if(CSMAP_ERAS[i].k===b.getAttribute('data-cs-era'))er=CSMAP_ERAS[i];
        if(!er)return;
        stopPlay();
        var s=csmapGet();
        s.year=csmapClampY(er.y0);
        s.at=csmapNow();
        csmapSave(true);
        FIT_ERA=null;
        csmapDrawChrome();
        csmapRefreshMap();
      });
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
    modes.innerHTML='<span class="cs-year-count">这一时期 <b>'+visN+'</b>件</span>'+
      [['year','仅当年'],['around','前后5年'],['era','整个时期']].map(function(x){
        return'<button type="button" data-cs-ym="'+x[0]+'" class="'+(mode===x[0]?'on':'')+'">'+x[1]+'</button>';
      }).join('');
  }
  drawBaseTog();
  drawStrip();
  eraBox.classList.toggle('cs-strip-off',!!STRIP_OFF);
}
function drawBaseTog(){
  var box=$('cs_baseTog');if(!box)return;
  var mode=(csmapGet().baseMode==='simple')?'simple':'detail';
  box.innerHTML='<button type="button" data-cs-base="simple" class="'+(mode==='simple'?'on':'')+'">简图</button>'+
    '<button type="button" data-cs-base="detail" class="'+(mode==='detail'?'on':'')+'">详图</button>';
}
function drawStrip(){
  var box=$('cs_evstrip');if(!box)return;
  if(STRIP_OFF){box.setAttribute('hidden','');box.innerHTML='';return}
  box.removeAttribute('hidden');
  var s=csmapGet(),mode=yearModeOf(s),era=csmapEraOf(s.year),year=+s.year;
  var pts=visibleByYear(s).slice();
  pts.sort(function(a,b){return yearSpan(a).y0-yearSpan(b).y0||String(a.id).localeCompare(String(b.id))});
  if(!pts.length){box.innerHTML='<p class="mut" style="margin:10px 8px;font-size:12px">这一筛选下没有条目。</p>';return}
  var y0,y1;
  if(mode==='era'&&era){y0=era.y0;y1=Math.min(era.y1,CSMAP_Y1)}
  else{y0=year-40;y1=year+40}
  if(y1<=y0)y1=y0+1;
  var span=y1-y0,slot=Math.max(2,Math.round(span/18));
  var bags=[],i,p,ys,key,cur=null;
  for(i=0;i<pts.length;i++){
    p=pts[i];ys=yearSpan(p);
    // place by start year; if span covers current year, prefer current for current cluster
    var py=ys.y0;
    if(ys.y0<=year&&year<=ys.y1)py=year;
    if(py<y0-slot||py>y1+slot)continue;
    key=Math.round((py-y0)/slot);
    if(!cur||cur.key!==key){cur={key:key,y:py,pts:[]};bags.push(cur)}
    cur.pts.push(p);
    cur.y=Math.round((cur.y*(cur.pts.length-1)+py)/cur.pts.length);
  }
  var width=Math.max(100, bags.length?Math.max(100, bags.length*88):100);
  box.innerHTML='<div class="cs-evline" style="width:'+width+'%">'+bags.map(function(g){
    var pct=((g.y-y0)/span*100);
    pct=Math.max(2,Math.min(98,pct));
    var title=g.pts[0].place||'未命名';
    var sub=(g.y<0?'前':'')+Math.abs(g.y);
    if(g.pts.length===2)title=title+' +1';
    else if(g.pts.length>2){title=title;sub=sub+' · '+g.pts.length+'件事件'}
    var on=g.pts.some(function(x){var s2=yearSpan(x);return s2.y0<=year&&year<=s2.y1});
    return'<button type="button" class="cs-evit'+(on?' on':'')+'" data-cs-evy="'+g.y+'" style="left:'+pct.toFixed(2)+'%"><b>'+esc(title)+'</b><span>'+esc(sub)+'</span></button>';
  }).join('')+'</div>';
  if(!box._csS){
    box._csS=1;
    box.addEventListener('click',function(e){
      var b=e.target.closest('[data-cs-evy]');if(!b)return;
      stopPlay();
      var s=csmapGet();
      s.year=csmapClampY(+b.getAttribute('data-cs-evy'));
      s.at=csmapNow();
      csmapSave(true);
      csmapDrawChrome();
      csmapRefreshMap();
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

function openChainForm(seed){
  var box=$('cs_card');if(!box)return;
  CS_LINK_ON=false;
  var start=seed||((CS_SEL&&csmapPoint(CS_SEL)&&csmapPoint(CS_SEL).place)||'');
  box.style.display='flex';
  box.innerHTML='<div class="cs-card-hd row" style="justify-content:space-between;align-items:flex-start"><h3 style="margin:0">按顺序连接</h3><button type="button" class="btn sec sm" id="cs_formCancel">取消</button></div>'+
    '<div class="cs-card-bd"><p class="mut">按顺序输入多个名称，用短横线分隔，例如：齐桓公-宋襄公-晋文公-楚庄王-秦穆公。会按相邻顺序连上，并写入彼此的「相关」。</p>'+
    '<div class="cs-chain"><textarea id="cs_chainNames" placeholder="齐桓公-宋襄公-晋文公-楚庄王-秦穆公">'+esc(start?start+'-':'')+'</textarea></div>'+
    '<div id="cs_chainMsg" class="mut" style="margin-top:8px"></div>'+
    '<div class="row" style="margin-top:12px"><button type="button" class="btn" id="cs_chainGo">连接</button></div></div>';
  if(typeof csmapGuardLayer==='function')csmapGuardLayer(box);
  if($('cs_formCancel'))$('cs_formCancel').onclick=function(){CS_EDIT=null;csmapDrawCard()};
  if($('cs_chainGo'))$('cs_chainGo').onclick=function(){runChain($('cs_chainNames')?$('cs_chainNames').value:'')};
  var ta=$('cs_chainNames');if(ta){ta.focus();ta.selectionStart=ta.value.length}
}
function showChoices(name,cands,onPick){
  var box=$('cs_chainMsg');if(!box)return;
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
    if(ll.length===1)CS_MAP.setView(ll[0],7,{animate:true});
    else CS_MAP.fitBounds(L.latLngBounds(ll),{padding:[48,48],maxZoom:8,animate:true});
  }catch(e){}
}

function bindMove(mk,p){
  if(!mk||!p||mk._csMove||!CS_MAP)return;
  if(mk.getElement&&mk.getElement()&&mk.getElement().classList.contains('cs-cluster'))return;
  mk._csMove=1;
  var timer=null,start=null,armed=false;
  function clearT(){if(timer){clearTimeout(timer);timer=null}}
  function arm(ev){
    if(CS_PICK||CS_LINK_ON)return;
    armed=false;start=ev&&ev.latlng?ev.latlng:mk.getLatLng();
    clearT();
    timer=setTimeout(function(){
      timer=null;armed=true;
      try{
        if(CS_MAP.dragging)CS_MAP.dragging.disable();
        if(mk.dragging)mk.dragging.enable();
        var el=mk.getElement&&mk.getElement();if(el)el.classList.add('cs-hold');
        toast('可以拖到新位置后松开');
      }catch(e){}
    },480);
  }
  function cancel(){
    clearT();
    if(!armed)return;
    armed=false;
    try{if(mk.dragging)mk.dragging.disable();if(CS_MAP.dragging)CS_MAP.dragging.enable()}catch(e){}
    var el=mk.getElement&&mk.getElement();if(el)el.classList.remove('cs-hold');
  }
  mk.on('mousedown',function(e){if(e.originalEvent&&e.originalEvent.button)return;arm(e)});
  mk.on('touchstart',function(e){arm(e)});
  mk.on('mouseup',function(){if(!armed)clearT()});
  mk.on('mousemove',function(e){
    if(!timer||!start||!e.latlng)return;
    var d=CS_MAP.latLngToLayerPoint(start).distanceTo(CS_MAP.latLngToLayerPoint(e.latlng));
    if(d>10)clearT();
  });
  mk.on('dragend',function(e){
    var ll=mk.getLatLng();
    cancel();
    HOLD.ignoreClick=p.id;
    if(!ll||!isFinite(ll.lat)||!isFinite(ll.lng))return;
    var it=csmapPoint(p.id);if(!it||it.del)return;
    it.lat=Math.round(ll.lat*1e5)/1e5;
    it.lng=Math.round(ll.lng*1e5)/1e5;
    it.upd=csmapNow();
    csmapSave();
    SPIDER_OPEN=null;
    csmapRefreshMap();
    toast('已更新位置');
    setTimeout(function(){if(HOLD.ignoreClick===p.id)HOLD.ignoreClick=null},400);
  });
  mk.on('click',function(e){
    if(HOLD.ignoreClick===p.id){
      if(e&&e.originalEvent){L.DomEvent.stop(e)}
      HOLD.ignoreClick=null;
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
  var search='https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(q)+'&srlimit=5&utf8=1&format=json&origin=*';
  return fetch(search).then(function(r){if(!r.ok)throw new Error('百科查询失败');return r.json()}).then(function(d){
    var hits=(d.query&&d.query.search)||[];
    if(!hits.length)throw new Error('没有找到「'+q+'」');
    var title=hits[0].title;
    var info='https://zh.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages|coordinates|pageprops&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=400&titles='+encodeURIComponent(title)+'&format=json&origin=*';
    return fetch(info).then(function(r){if(!r.ok)throw new Error('条目读取失败');return r.json()}).then(function(info){
      var pages=info.query&&info.query.pages||{},k,page=null;
      for(k in pages)if(pages[k]&&pages[k].pageid)page=pages[k];
      if(!page)throw new Error('条目读取失败');
      var data={source:'zhwiki',title:page.title,name:page.title,intro:shortIntro(page.extract||''),img:'',lat:null,lng:null,y:null,yEnd:null,qid:page.pageprops&&page.pageprops.wikibase_item||''};
      if(page.thumbnail&&page.thumbnail.source)data.img=page.thumbnail.source;
      if(page.coordinates&&page.coordinates[0]){data.lat=+page.coordinates[0].lat;data.lng=+page.coordinates[0].lon}
      if(!data.qid)return data;
      return fetch('https://www.wikidata.org/w/api.php?action=wbgetentities&ids='+encodeURIComponent(data.qid)+'&props=claims|labels&languages=zh&format=json&origin=*').then(function(r){return r.ok?r.json():null}).then(function(wd){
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

var BASE0=null,CS_BASE_APPLY=null;

function wrapFns(){
  if(csmapDrawChrome._panel)return;
  var dc=csmapDrawChrome,card=csmapDrawCard,sel=csmapSelect,enter=csmapEnter;
  var rf=typeof csmapRefreshMap==='function'?csmapRefreshMap:null;
  var cl=typeof csmapClose==='function'?csmapClose:null;
  var nh=typeof csmapEraNoteHtml==='function'?csmapEraNoteHtml:null;
  csmapDrawChrome=function(){dc.apply(this,arguments);onChrome()};
  csmapDrawChrome._panel=1;
  csmapDrawCard=function(){card.apply(this,arguments);onCard()};
  csmapSelect=function(){var r=sel.apply(this,arguments);onSelect();return r};
  if(enter&&!enter._panel){
    csmapEnter=function(){var r=enter.apply(this,arguments);setTimeout(function(){ensureDom();onChrome();invalidate()},0);return r};
    csmapEnter._panel=1;
  }
  if(rf&&!rf._panel){
    csmapRefreshMap=function(){
      var z=CS_MAP&&typeof CS_MAP.getZoom==='function'?CS_MAP.getZoom():null;
      if(z!=null&&LAST_Z!=null&&z!==LAST_Z&&!CS_SEL)SPIDER_OPEN=null;
      if(z!=null)LAST_Z=z;
      rf.apply(this,arguments);
      decorateOverlap();
      bindMoves();
    };
    csmapRefreshMap._panel=1;
  }
  if(cl&&!cl._panel){
    csmapClose=function(){SPIDER_OPEN=null;return cl.apply(this,arguments)};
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
      if(it.rel)repl+='<input type="hidden" id="cs_f_rel" value="'+esc(it.rel)+'">';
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
      if($('cs_f_rel'))it.rel=$('cs_f_rel').value;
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
      if($('cs_f_rel'))row.rel=$('cs_f_rel').value;
      else if(row.rel==null&&CS_EDIT&&CS_EDIT.rel)row.rel=CS_EDIT.rel;
      return sp.call(this,row);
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
function fitEra(force){
  if(!CS_MAP||typeof L==='undefined')return;
  var s=csmapGet(),era=s.eraOnly===false?null:csmapEraOf(s.year),key=era?era.k:'all';
  if(!era){FIT_ERA=key;return}
  if(!force&&key===FIT_ERA)return;
  FIT_ERA=key;
  var pts=csmapVisible(s).filter(function(p){return isFinite(+p.lat)&&isFinite(+p.lng)});
  if(!pts.length)return;
  clearTimeout(FIT_T);
  FIT_T=setTimeout(function(){
    try{
      if(pts.length===1)CS_MAP.setView([pts[0].lat,pts[0].lng],6,{animate:true});
      else CS_MAP.fitBounds(L.latLngBounds(pts.map(function(p){return [p.lat,p.lng]})),{padding:[48,48],maxZoom:7,animate:true});
    }catch(e){}
  },160);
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

function enhanceNote(){
  var note=$('cs_eraNote');if(!note)return;
  var s=csmapGet(),era=csmapEraOf(s.year);
  if(NOTE_EDIT&&era&&NOTE_EDIT===era.k){mountNoteEditor(era);return}
  NOTE_EDIT=null;
  if(!note.querySelector('.cs-note-bar')&&era){
    var bar=document.createElement('div');
    bar.className='cs-note-bar';
    bar.innerHTML=noteBarHtml(era);
    note.insertBefore(bar,note.firstChild);
    bindNoteBar(bar,era);
  }
  walkLinkify(note,pointIndex());
  mountUserNotes(note,era,s);
  bindGo(note);
}

function enhanceCard(box){
  if(!box||CS_EDIT||!CS_SEL)return;
  var p=csmapPoint(CS_SEL);if(!p)return;
  var idx=pointIndex(),ks=box.querySelectorAll('.cs-k'),i,lab,v;
  for(i=0;i<ks.length;i++){
    lab=ks[i].textContent||'';v=ks[i].nextElementSibling;
    if(!v||!v.classList||!v.classList.contains('cs-v'))continue;
    if(/口诀|相关真题|常考问法/.test(lab))continue;
    v.innerHTML=linkify(v.textContent,idx,p.id);
  }
  bindGo(box);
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
function bindSpiderClick(){
  if(!CS_MAP||CS_MAP._csSpClick)return;
  CS_MAP._csSpClick=1;
  CS_MAP.on('click',function(){if(CS_PICK)return;if(SPIDER_OPEN){SPIDER_OPEN=null;csmapRefreshMap()}});
}
function addClusterMarker(g){
  var pts=g.pts,i,cx=0,cy=0,kinds={},nk=0,col='#2f3e8f',title,icon,mk;
  for(i=0;i<pts.length;i++){cx+=+pts[i].lat;cy+=+pts[i].lng;if(pts[i].kind)kinds[pts[i].kind]=1}
  for(i in kinds)nk++;
  if(nk===1&&typeof csmapPinColor==='function')col=csmapPinColor(pts[0]);
  cx/=pts.length;cy/=pts.length;
  title=(pts[0].place||'点')+' 等'+pts.length+'个';
  icon=L.divIcon({className:'cs-pin cs-cluster',html:'<i style="background:'+col+'"><b>'+pts.length+'</b></i><span class="cs-lab">'+esc(title)+'</span>',iconSize:[0,0],iconAnchor:[0,0]});
  mk=L.marker(L.latLng(cx,cy),{icon:icon,keyboard:true,title:title});
  mk._csCluster=g.key;
  mk.on('click',function(e){
    L.DomEvent.stop(e);
    if(CS_PICK){var ll=e&&e.latlng?e.latlng:L.latLng(cx,cy);CS_FORM_LL={lat:ll.lat,lng:ll.lng};CS_PICK=false;if($('cs_pickBar'))$('cs_pickBar').classList.remove('on');if(typeof csmapOpenForm==='function')csmapOpenForm(CS_EDIT||csmapBlank(),CS_FORM_LL);return}
    SPIDER_OPEN=g.key;csmapRefreshMap();
  });
  CS_LAYER.addLayer(mk);
}
function decorateOverlap(){
  if(!CS_MAP||!CS_LAYER||typeof L==='undefined')return;
  bindSpiderClick();
  var vis=csmapVisible().filter(function(p){return isFinite(+p.lat)&&isFinite(+p.lng)});
  var byMk=[],used={};
  CS_LAYER.eachLayer(function(mk){
    if(!mk.getLatLng||mk._csCluster)return;
    var p=matchMarker(mk,vis);if(!p||used[p.id])return;
    used[p.id]=1;mk._csId=p.id;byMk.push({mk:mk,p:p});
  });
  var th=isMobile()?36:28;
  var groups=clusterByPx(byMk.map(function(x){return x.p}),function(p){return CS_MAP.latLngToLayerPoint(L.latLng(+p.lat,+p.lng))},th);
  var mkOf={};
  byMk.forEach(function(x){mkOf[x.p.id]=x.mk});
  var sel=CS_SEL&&csmapPoint(CS_SEL);
  groups.forEach(function(g){
    var i,mk,off,cpx,center,ll,el,open;
    if(g.pts.length<2)return;
    open=SPIDER_OPEN===g.key||(sel&&g.pts.some(function(p){return p.id===sel.id}));
    if(open){
      SPIDER_OPEN=g.key;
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
    }else{
      for(i=0;i<g.pts.length;i++){mk=mkOf[g.pts[i].id];if(mk)CS_LAYER.removeLayer(mk)}
      addClusterMarker(g);
    }
  });
  clearTimeout(LAB_T);
  LAB_T=setTimeout(deconflictLabs,0);
}

function presetNote(era){return (era&&typeof CS_ERA_NOTES!=='undefined'&&CS_ERA_NOTES&&CS_ERA_NOTES[era.k])||{}}
function userNote(era){
  var n=era&&csmapGet()&&csmapGet().notes;
  n=n&&n[era.k];
  return n&&typeof n==='object'&&!n.del?n:null;
}
function effectiveNote(era){
  var pre=presetNote(era),over=userNote(era),o={},k;
  for(k in pre)o[k]=pre[k];
  if(over)for(k in over)if(k!=='at'&&k!=='del')o[k]=over[k];
  return o;
}
function noteBarHtml(era){
  var u=userNote(era);
  return '<button type="button" class="btn sec sm" id="cs_noteEdit">编辑</button>'+(u?'<span class="mut">已按你的修改显示</span><button type="button" class="btn sec sm" id="cs_noteReset">恢复预置</button>':'');
}
function bindNoteBar(root,era){
  var ed=root.querySelector('#cs_noteEdit'),rs=root.querySelector('#cs_noteReset');
  if(ed)ed.onclick=function(){NOTE_EDIT=era.k;mountNoteEditor(era)};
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
  var s=csmapGet(),era=csmapEraOf(s.year),vis=listPoints(s,LIST_KINDS,$('cs_listQ')?$('cs_listQ').value:'');
  var hd=$('cs_list')&&$('cs_list').querySelector('.cs-list-hd b');
  var nOn=CSMAP_LAYERS.filter(function(x){return LIST_KINDS[x.k]}).length;
  var qel=$('cs_listQ'),q=qel?String(qel.value||'').trim():'';
  if(hd)hd.textContent=(q?'全部':(s.eraOnly===false&&yearModeOf(s)==='era'?'全部':(era?era.n:'本时期')))+' · '+vis.length;
  drawKinds();
  if(!nOn){bd.innerHTML='<p class="mut" style="margin:8px">请选择要查看的类型，可多选。</p>';return}
  if(!vis.length){
    var empty='<p class="mut" style="margin:8px">'+(q?'没有找到「'+esc(q)+'」。':'这一筛选下没有这类条目。可改选类型、筛选或换一个朝代。')+'</p>';
    if(q)empty+='<div class="cs-lookup"><p class="mut" style="margin:0 0 6px">应用内没有这条。可以直接查中文维基百科 / 维基数据（浏览器无法直接读取百度百科）。</p><button type="button" class="btn sm" id="cs_lookup">查找并添加「'+esc(q)+'」</button><div id="cs_lookupMsg" class="mut" style="margin-top:6px"></div></div>';
    bd.innerHTML=empty;
    if($('cs_lookup'))$('cs_lookup').onclick=function(){doLookup(q)};
    return;
  }
  var groups=[],i,x,rows;
  for(i=0;i<CSMAP_LAYERS.length;i++){
    x=CSMAP_LAYERS[i];
    if(!LIST_KINDS[x.k])continue;
    rows=vis.filter(function(p){return csmapKindOf(p)===x.k});
    if(rows.length)groups.push({n:x.n,rows:rows});
  }
  bd.innerHTML=groups.map(function(g){
    return (nOn>1?'<div class="cs-list-k">'+esc(g.n)+'</div>':'')+g.rows.map(function(p){
      return '<button type="button" class="cs-list-it'+(CS_SEL===p.id?' on':'')+'" data-cs-go="'+esc(p.id)+'"><b>'+esc(p.place||'未命名')+'</b><span class="mut">'+esc((q?((p.period||'')+' · '):'')+yearRangeLab(p))+'</span></button>';
    }).join('');
  }).join('');
  bindGo(bd);
}

function onChrome(){ensureDom();enhanceChrome();drawList();enhanceNote();if(yearModeOf(csmapGet())==='era'&&!PLAY_T)fitEra();invalidate()}
function onCard(){enhanceCard($('cs_card'))}
function onSelect(){drawList()}

function bindMoves(){
  if(!CS_LAYER||typeof L==='undefined')return;
  var vis=typeof csmapVisible==='function'?csmapVisible():[];
  CS_LAYER.eachLayer(function(mk){
    var p=matchMarker(mk,vis);if(!p)return;
    bindMove(mk,p);
  });
}
function doLookup(q){
  var msg=$('cs_lookupMsg'),btn=$('cs_lookup');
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

function boot(){
  try{window.csmapPanelOk=1}catch(e){}
  wrapFns();
  ensureDom();
  onChrome();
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
boot.listKinds=function(){return listKindsOf(LIST_KINDS)};
boot.setListKind=setListKind;
boot.defListKinds=defListKinds;
boot.listKindsOf=listKindsOf;
boot.clusterByPx=clusterByPx;
boot.spiderOffsets=spiderOffsets;
boot.effectiveNote=effectiveNote;
boot.userNote=userNote;
boot.presetNote=presetNote;
boot.readNoteForm=readNoteForm;
boot.saveNote=saveNote;
boot.yearSpan=yearSpan;
boot.inYearWindow=inYearWindow;
boot.yearModeOf=yearModeOf;
boot.visibleByYear=visibleByYear;
boot.parseChain=parseChain;
boot.findByName=findByName;
boot.relList=relList;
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
boot.setBaseMode=setBaseMode;
return boot;
})();
if(typeof csmapPanelBoot==='function')csmapPanelBoot();
