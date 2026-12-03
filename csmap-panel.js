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
  side.id='cs_list';side.className='cs-list card';side.setAttribute('aria-label','本时期条目');
  side.innerHTML='<div class="cs-list-hd"><b>本时期</b><button type="button" class="btn sec sm" id="cs_listClose" aria-label="关闭条目">关闭</button></div>'+
    '<input id="cs_listQ" type="search" placeholder="搜索本时期条目" aria-label="搜索本时期条目" autocomplete="off">'+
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
}

function toggleList(on){
  var tab=$('t-csmap'),mask=$('cs_listMask');
  if(!tab)return;
  if(on==null)on=!tab.classList.contains('cs-list-open');
  tab.classList.toggle('cs-list-open',!!on);
  if(mask){if(on&&isMobile())mask.removeAttribute('hidden');else mask.setAttribute('hidden','')}
  setTimeout(invalidate,60);
}

function wrapFns(){
  if(csmapDrawChrome._panel)return;
  var dc=csmapDrawChrome,card=csmapDrawCard,sel=csmapSelect,enter=csmapEnter;
  csmapDrawChrome=function(){dc.apply(this,arguments);onChrome()};
  csmapDrawChrome._panel=1;
  csmapDrawCard=function(){card.apply(this,arguments);onCard()};
  csmapSelect=function(){var r=sel.apply(this,arguments);onSelect();return r};
  if(enter&&!enter._panel){
    csmapEnter=function(){var r=enter.apply(this,arguments);setTimeout(function(){ensureDom();onChrome();invalidate()},0);return r};
    csmapEnter._panel=1;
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
    b.addEventListener('click',function(e){if(e){e.preventDefault();e.stopPropagation()}CS_LINK_ON=false;csmapSelect(b.getAttribute('data-cs-go'));if(isMobile())toggleList(false)});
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
  var s=csmapGet(),era=csmapEraOf(s.year),idx=pointIndex();
  walkLinkify(note,idx);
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

function drawList(){
  var bd=$('cs_listBd');if(!bd)return;
  var s=csmapGet(),era=csmapEraOf(s.year),vis=csmapVisible(s);
  var q=$('cs_listQ')?String($('cs_listQ').value||'').trim().toLowerCase():'';
  if(q)vis=vis.filter(function(p){return [p.place,p.people,p.intro,p.period,p.nowloc,p.ev,p.role,p.exam].join(' ').toLowerCase().indexOf(q)>=0});
  var hd=$('cs_list')&&$('cs_list').querySelector('.cs-list-hd b');
  if(hd)hd.textContent=(s.eraOnly===false?'全部':(era?era.n:'本时期'))+' · '+vis.length;
  if(!vis.length){bd.innerHTML='<p class="mut" style="margin:8px">本时期没有可见条目。可打开图层或换一个朝代。</p>';return}
  var groups=[],rest,i,x,rows;
  for(i=0;i<CSMAP_LAYERS.length;i++){
    x=CSMAP_LAYERS[i];
    rows=vis.filter(function(p){return csmapKindOf(p)===x.k});
    if(rows.length)groups.push({n:x.n,rows:rows});
  }
  rest=vis.filter(function(p){return !CSMAP_LAYERS.some(function(z){return csmapKindOf(p)===z.k})});
  if(rest.length)groups.push({n:'其他',rows:rest});
  bd.innerHTML=groups.map(function(g){
    return '<div class="cs-list-k">'+esc(g.n)+'</div>'+g.rows.map(function(p){
      return '<button type="button" class="cs-list-it'+(CS_SEL===p.id?' on':'')+'" data-cs-go="'+esc(p.id)+'"><b>'+esc(p.place||'未命名')+'</b><span class="mut">'+esc(yearLab(p.y))+'</span></button>';
    }).join('');
  }).join('');
  bindGo(bd);
}

function onChrome(){ensureDom();drawList();enhanceNote();fitEra();invalidate()}
function onCard(){enhanceCard($('cs_card'))}
function onSelect(){drawList()}

function boot(){
  try{window.csmapPanelOk=1}catch(e){}
  wrapFns();
  ensureDom();
  onChrome();
  if(!CS_MAP&&typeof csmapEnsureMap==='function'){
    csmapEnsureMap().then(function(){FIT_ERA=null;fitEra(true);invalidate()}).catch(function(){});
  }else{FIT_ERA=null;fitEra(true)}
}

boot.linkify=linkify;
boot.userPoints=userPoints;
boot.fitEra=fitEra;
boot.drawList=drawList;
boot.toggleList=toggleList;
return boot;
})();
if(typeof csmapPanelBoot==='function')csmapPanelBoot();
