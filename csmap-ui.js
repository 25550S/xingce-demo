function csmapFormHtml(it,ll){it=it||csmapBlank();ll=ll||CS_FORM_LL||((it.lat!=null&&it.lng!=null)?{lat:it.lat,lng:it.lng}:null);
 var eras=[''].concat(CSMAP_ERAS.map(function(e){return e.n}));if(it.period&&eras.indexOf(it.period)<0)eras.push(it.period);
 var per=eras.map(function(n){return'<option value="'+esc(n)+'"'+(n===it.period?' selected':'')+'>'+(n||'选择时期')+'</option>'}).join('');
 var ch=CSMAP_LAYERS.map(function(x){return'<label><input type="checkbox" data-cs-ly="'+x.k+'"'+(it.layers.indexOf(x.k)>=0?' checked':'')+'>'+esc(x.n)+'</label>'}).join('');
 var pos=ll?'已在地图上选定位置':'尚未选定，请先点地图选位';
 return'<div class="row" style="justify-content:space-between;align-items:flex-start"><h3 style="margin:0">'+(it.at||it.place?'编辑知识点':'添加知识点')+'</h3><button type="button" class="btn sec sm" id="cs_formCancel">取消</button></div>'+
  '<p class="mut" id="cs_formPos" style="margin:8px 0 0">'+esc(pos)+' <button type="button" class="btn sec sm" id="cs_rePick">重选位置</button></p>'+
  '<div class="cs-form form grid g2" style="margin-top:10px">'+
  '<label>年代 / 时期<select id="cs_f_period">'+per+'</select></label>'+
  '<label>年份（可改）<input id="cs_f_year" type="number" value="'+esc(it.y)+'"></label>'+
  '<label style="grid-column:1/-1">地点名<input id="cs_f_place" value="'+esc(it.place)+'" placeholder="如：长安（今陕西西安）"></label>'+
  '<label style="grid-column:1/-1">人物<input id="cs_f_people" value="'+esc(it.people)+'" placeholder="可空"></label>'+
  '<label style="grid-column:1/-1">短介绍<textarea id="cs_f_intro" rows="3" placeholder="是什么，一两句即可">'+esc(it.intro)+'</textarea></label>'+
  '<label style="grid-column:1/-1">常见考法<textarea id="cs_f_exam" rows="2" placeholder="常考怎么问">'+esc(it.exam)+'</textarea></label>'+
  '<label style="grid-column:1/-1">口诀<input id="cs_f_memo" value="'+esc(it.memo)+'" placeholder="可空"></label>'+
  '<label style="grid-column:1/-1">相关真题（选填）<textarea id="cs_f_q" rows="2" placeholder="可记下卷名、题号，不必链接">'+esc(it.q)+'</textarea></label>'+
  '</div><div class="cs-k" style="margin-top:10px">图层分类</div><div class="cs-checks">'+ch+'</div>'+
  '<div class="row" style="margin-top:12px"><button type="button" class="btn" id="cs_formSave">保存</button></div>'}

function csmapCardHtml(p){if(!p)return'';var layers=p.layers.map(function(k){var x=CSMAP_LAYERS.filter(function(z){return z.k===k})[0];return x?x.n:k}).filter(Boolean).join('、');
 var rel=csmapLinksOf(p.id).map(function(l){var o=csmapPoint(csmapOther(l,p.id));if(!o||o.del)return'';return'<button type="button" data-cs-go="'+esc(o.id)+'"><b>'+esc(o.place||'未命名')+'</b>'+(l.note?'<div class="mut">'+esc(l.note)+'</div>':'')+'</button>'}).join('');
 var h='<div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><h3>'+esc(p.place||'未命名地点')+'</h3><button type="button" class="btn sec sm" id="cs_cardClose" aria-label="关闭">关闭</button></div>';
 h+='<div class="mut" style="margin-top:2px">'+esc((p.period||'')+(p.y!=null?' · '+(p.y<0?'前'+Math.abs(p.y):p.y)+' 年':''))+(layers?' · '+esc(layers):'')+'</div>';
 if(p.people){h+='<div class="cs-k">人物</div><div class="cs-v">'+esc(p.people)+'</div>'}
 if(p.intro){h+='<div class="cs-k">是什么</div><div class="cs-v">'+esc(p.intro)+'</div>'}
 if(p.exam){h+='<div class="cs-k">常考问法</div><div class="cs-v">'+esc(p.exam)+'</div>'}
 if(p.memo){h+='<div class="cs-k">口诀</div><div class="cs-v">'+esc(p.memo)+'</div>'}
 if(p.q){h+='<div class="cs-k">相关真题</div><div class="cs-v">'+esc(p.q)+'</div>'}
 if(rel){h+='<div class="cs-k">相关点</div><div class="cs-rel">'+rel+'</div>'}
 h+='<div class="row"><button type="button" class="btn sm" id="cs_cardEdit">编辑</button><button type="button" class="btn sec sm" id="cs_cardLink">'+(CS_LINK_ON?'点另一个点完成连接':'添加连接')+'</button><button type="button" class="btn sec sm" id="cs_cardDel">删除</button></div>';
 if(CS_LINK_ON)h+='<p class="mut" style="margin:8px 0 0">再点地图上另一个知识点，写下关系或次序说明。</p>';
 return h}
