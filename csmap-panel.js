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
    '<div class="cs-list-kinds" id="cs_listKinds" role="group" aria-label="条目类型"></div>'+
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
function eraListed(s){s=s||csmapGet();var era=s.eraOnly===false?null:csmapEraOf(s.year);return csmapLivePoints(s).filter(function(p){return!(era&&!csmapInEra(p,era))})}
function listPoints(s,kinds,q){
  s=s||csmapGet();kinds=listKindsOf(kinds||LIST_KINDS);
  var vis=eraListed(s).filter(function(p){var k=csmapKindOf(p);return k&&!!kinds[k]});
  q=q==null?'':String(q).trim().toLowerCase();
  if(q)vis=vis.filter(function(p){return [p.place,p.people,p.intro,p.period,p.nowloc,p.ev,p.role,p.exam].join(' ').toLowerCase().indexOf(q)>=0});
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
  if(hd)hd.textContent=(s.eraOnly===false?'全部':(era?era.n:'本时期'))+' · '+vis.length;
  drawKinds();
  if(!nOn){bd.innerHTML='<p class="mut" style="margin:8px">请选择要查看的类型，可多选。</p>';return}
  if(!vis.length){bd.innerHTML='<p class="mut" style="margin:8px">本时期没有这类条目。可改选类型或换一个朝代。</p>';return}
  var groups=[],i,x,rows;
  for(i=0;i<CSMAP_LAYERS.length;i++){
    x=CSMAP_LAYERS[i];
    if(!LIST_KINDS[x.k])continue;
    rows=vis.filter(function(p){return csmapKindOf(p)===x.k});
    if(rows.length)groups.push({n:x.n,rows:rows});
  }
  bd.innerHTML=groups.map(function(g){
    return (nOn>1?'<div class="cs-list-k">'+esc(g.n)+'</div>':'')+g.rows.map(function(p){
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
return boot;
})();
if(typeof csmapPanelBoot==='function')csmapPanelBoot();
