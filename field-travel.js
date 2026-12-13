// The pillar sits on a single 16-pixel tile in the same depth order as the trainer.
const LegendaryPillars={
 colors:{144:['#3daeda','#b9f7ff'],145:['#f5ad2f','#fff897'],146:['#e74f35','#ffb354'],150:['#9662de','#efd3ff']},
 draw(c,p,x,y,t,time){
  const [gem,glint]=this.colors[p.species]||['#2cae90','#afffe0'],s=t/16;
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(s,s);
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const ink='#203043',shadow='#50617b',light='#f9efd3',stone='#a4afbd',gold='#e9b35e';
  const diamond=(x,y,r,color)=>{for(let i=-r;i<=r;i++){const w=r-Math.abs(i);rect(color,x-w,y+i,2*w+1,1);}};
  rect('rgba(19,30,44,.36)',1,12,14,3);
  if(p.roaming){
   rect(ink,1,6,14,6);rect(gold,2,7,12,4);rect(ink,3,8,10,2);
   diamond(8,8,4,ink);diamond(8,8,3,gem);diamond(8,8,1,p.marked?light:glint);
  }else{
   rect(ink,2,10,12,5);rect(ink,1,12,14,3);rect(shadow,2,13,12,1);
   rect(light,3,11,10,1);rect(stone,3,12,10,1);
   rect(ink,3,-1,10,12);rect(stone,4,0,8,10);rect(light,4,0,2,10);rect(shadow,10,0,2,10);
   rect(ink,6,2,4,7);rect(p.marked?glint:gem,7,3,2,4);rect(gold,7,8,2,1);
   rect(ink,1,-4,14,5);rect(gold,2,-3,12,3);rect(light,2,-3,12,1);
   rect(ink,3,-6,10,2);rect(ink,5,-8,6,2);
   rect(stone,4,-5,8,1);rect(ink,4,-4,8,4);
   diamond(8,-4,4,ink);diamond(8,-4,3,gem);diamond(8,-5,1,glint);
   if(p.marked){rect(glint,4,9,8,1);rect('#fff',8,-6,1,3);rect('#fff',7,-5,3,1);}
  }
  const h=p.roaming?1:-11;
  if(p.marked){rect(glint,6,h,5,1);rect(light,8,h-2,1,5);}
  else if((Math.floor(time*2)%2)===0){rect(light,12,h+2,3,1);rect('#fff',13,h+1,1,3);}
  c.restore();
 },
 hint(){
  const p=FieldTravel.current();
  let b=$('pillarAction');
  if(!p?.near||UI.opened||Game.mode!=='world'||Game.busy){if(b)b.hidden=true;return;}
  if(!b){b=document.createElement('button');b.id='pillarAction';b.type='button';b.onclick=()=>FieldTravel.activate();$('screen').append(b);}
  b.hidden=false;
  const text=(p.marked?'✦ Volar desde el pilar':'✦ Marcar pilar de '+p.name);
  if(b.textContent!==text)b.textContent=text;
 }
};
(()=>{
 const hint=Renderer.hint,interact=Game.interact;
 Renderer.hint=function(){hint.call(this);LegendaryPillars.hint();};
 Game.interact=function(){
  if(Coop.active&&this.mode==='world'&&!this.busy&&!UI.opened){
   const p=FieldTravel.current(),a=this.player,[dx,dy]=DIR[a.dir];
   if(p?.near&&((a.x+dx===p.px&&a.y+dy===p.py)||(p.roaming&&p.px===a.x&&p.py===a.y)))return FieldTravel.activate();
  }
  return interact.call(this);
 };
})();
/* The Pokégear uses the same list of actual visits as the field service. */
const FieldTravel={
 selected:null,busy:false,sections:{kanto:'Kanto',sevii123:'Islas Prima, Secunda y Tera',sevii45:'Islas Quarta e Inta',sevii67:'Islas Exta y Sétima'},
 current(){
  const p=Coop.state?.trainer?.flight?.pillar;
  return Coop.active&&p?.map===Game.mapId?p:null;
 },
 async activate(){
  const p=this.current();
  if(!p?.near||this.busy||Game.mode!=='world')return;
  if(p.marked)return this.open();
  this.busy=true;Input.clear();
  try{
   const r=await Coop.action('mark_pillar',{pillar:p.id});
   if(r?.trainer?.flight?.pillar?.marked){
    Audio.effect('select');
    if(!UI.opened||UI.kind==='air-chart')this.open();
   }
  }finally{this.busy=false;}
 },
 open(map=null,section=null){
  const t=Coop.state?.trainer,plan=t?.flight;if(!plan||Game.mode!=='world')return;
  const marks=plan.pillars||[],p=this.current(),mark=p?.near&&!p.marked;
  const home=plan.region||'kanto',current=Game.mapId;
  const regions=Object.keys(this.sections).filter(k=>k===home||plan.atPillar&&plan.destinations.some(d=>d.section===k&&d.visited));
  const showPillars=section==='pillars'&&marks.length;
  const region=showPillars?'pillars':regions.includes(section)?section:home;
  const places=showPillars?marks.map(q=>({...q,map:q.id,visited:true})):plan.destinations.filter(d=>d.section===region);
  // Prefer a visited town whose shop has the strongest standard Ball in stock.
  const stock=new Map();
  if(plan.atPillar&&!showPillars)for(const d of places.filter(d=>d.visited)){
   const town=COOP_WORLD.maps[d.map];
   if(!town)continue;
   const items=[...town.doors,...town.portals].flatMap(door=>COOP_WORLD.maps[door.to]?.npcs.filter(n=>n.role==='shop').flatMap(n=>PersonalEngine.shopStock(n))||[]);
   stock.set(d.map,items);
  }
  const suggested=['ultraball','superball','ball'].map(key=>places.find(d=>stock.get(d.map)?.includes(key))).find(Boolean);
  const dest=places.find(d=>d.map===map)||suggested||places.find(d=>d.visited&&d.map!==(showPillars?p?.id:current))||places.find(d=>d.visited)||places[0];
  if(!dest)return;
  this.selected=dest.map;
  const person=t.party.find(m=>m.hp>0&&!m.eggSteps&&m.moves.some(a=>a.id===19));
  const same=Game.mapId===(showPillars?marks.find(q=>q.id===dest.id)?.map:dest.map)&&Game.player.x===dest.x&&Game.player.y===dest.y;
  const reason=plan.reason||(same?'Ya estás en este punto de aterrizaje.':!dest.visited?'Visita este lugar a pie o en barco para registrarlo.':'');
  const sale=(stock.get(dest.map)||[]).filter(key=>['ball','superball','ultraball'].includes(key)).map(key=>Coop.state.catalog[key]?.name).filter(Boolean);
  const info=reason||(sale.length?'En la tienda venden '+sale.join(' y ')+'.':'')||(dest.roaming?'Último punto marcado. Puede haber cambiado de ruta.':showPillars?'Aterrizarás junto al pilar.':(person?.name||'Tu compañero')+' te llevará hasta aquí.');
  const tabs=marks.length?'<nav class="air-tabs" aria-label="Tipo de destino">'+
   '<button id="airCities" aria-pressed="'+!showPillars+'">Localidades</button>'+
   '<button id="airPillars" aria-pressed="'+!!showPillars+'">✦ Pilares ('+marks.length+')</button></nav>':'';
  const options=regions.length>1&&!showPillars?'<select id="airSection" aria-label="Región de vuelo">'+regions.map(k=>'<option value="'+k+'" '+(region===k?'selected':'')+'>'+esc(this.sections[k])+'</option>').join('')+'</select>':'';
  const prompt=mark?'<button id="airMark" class="primary">✦ Marcar pilar de '+esc(p.name)+'</button>':'';
  const markedList=()=>'<div class="air-pillars">'+places.map(q=>'<button aria-pressed="'+(q.map===dest.map)+'" data-air-map="'+q.map+'"><i class="gem-'+q.species+'" aria-hidden="true"></i><span><b>'+esc(q.name)+'</b><small>'+esc(q.site)+'</small></span></button>').join('')+'</div>';
  const body=showPillars?markedList():
   '<div class="air-body"><div class="air-chart"><img class="air-land" alt="Mapa de '+esc(this.sections[region])+'" src="'+FLIGHT_ART[region]+'">'+
   places.map(d=>'<button class="air-pin '+(d.visited?'known':'unknown')+(d.map===dest.map?' pointing':'')+'" data-air-map="'+d.map+'" aria-label="'+esc(d.name+(d.visited?' · visitado':' · por descubrir'))+'" style="left:'+((8*d.mapX+12)/200*100)+'%;top:'+((8*d.mapY+12)/128*100)+'%"><i></i></button>').join('')+
   '</div><div class="air-stops" aria-label="Destinos">'+places.map(d=>'<button data-air-map="'+d.map+'" aria-pressed="'+(d.map===dest.map)+'"><span aria-hidden="true">'+(d.visited?'◆':'◇')+'</span> '+esc(d.name)+'</button>').join('')+'</div></div>';
  const label=showPillars?'Pilar de '+dest.name:dest.name;
  UI.open('air-chart',UI.top('Carta de vuelo',(showPillars?'Pilares marcados':this.sections[region])+' · POKÉGEAR')+
   prompt+tabs+options+body+
   '<div class="air-ticket"><div><small>'+esc(showPillars?dest.site:dest.visited?'PUNTO DE ATERRIZAJE':'SIN REGISTRAR')+'</small><strong>'+esc(label)+'</strong><p>'+esc(info)+'</p></div><button id="takeFlight" class="primary" '+(reason?'disabled':'')+'>Volar aquí</button></div><div class="air-bottom"><span>'+(showPillars?'✦ Tus marcas se guardan con tu partida.':plan.atPillar?'✦ Vuelve desde Vuelo → Pilares.':'◆ Visitado　◇ Por descubrir')+'</span><button id="airBack">Volver al mapa</button></div>');
  if($('airMark'))$('airMark').onclick=()=>this.activate();
  if($('airSection'))$('airSection').onchange=e=>this.open(null,e.target.value);
  if($('airCities'))$('airCities').onclick=()=>this.open();
  if($('airPillars'))$('airPillars').onclick=()=>this.open(null,'pillars');
  const list=document.querySelector('#modal .air-stops, #modal .air-pillars'),active=list?.querySelector('[aria-pressed=true]');
  if(active&&list.scrollHeight>list.clientHeight)list.scrollTop=Math.max(0,active.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight/2+active.offsetHeight/2);
  document.querySelectorAll('[data-air-map]').forEach(b=>b.onclick=()=>this.open(b.dataset.airMap,region));$('airBack').onclick=()=>Coop.mapPanel('region');
  $('takeFlight').onclick=async()=>{
   if(reason||this.busy)return;
   this.busy=true;$('takeFlight').disabled=true;Input.clear();
   try{const r=await Coop.action('fly',{destination:dest.map});if(r){UI.close(true);Audio.effect('travel');if(!r.message)this.announce(label);}}
   finally{this.busy=false;if(UI.kind==='air-chart'&&UI.opened)this.open(dest.map,region);}
  };
 },
 announce(name){const old=$('airArrival');old?.remove();const label=document.createElement('div');label.id='airArrival';label.setAttribute('role','status');label.textContent='✦  '+name;$('screen').append(label);setTimeout(()=>label.remove(),1500);},
 legendaries(){
  const guide=Coop.state.journal.legendary||[];UI.open('air-guide',UI.top('Atlas de legendarios','CUADERNO DE CAMPO')+'<p class="coop-note">Junto a un legendario, marca su pilar para volver desde Mapa → Vuelo → Pilares. La marca de un errante recuerda el lugar del encuentro, aunque cambie de ruta.</p><div class="air-guide-list">'+guide.map(v=>'<article><img src="'+(ASSETS.front[v.species]||'')+'" alt=""><div><small>'+esc(v.caught?'CAPTURADO':(v.level?'NIVEL '+v.level:'AVISTAMIENTO'))+'</small><b>'+esc(v.name)+'</b><p>'+esc(v.route||v.hint||'')+'</p></div></article>').join('')+'</div><button id="legendBack">Volver al mapa</button>');$('legendBack').onclick=()=>Coop.mapPanel('region');
 }
};
(()=>{
 const map=Coop.mapPanel,use=HGInterface.use,objective=HGInterface.objective;
 Coop.mapPanel=function(tab){map.call(this,tab);if(UI.kind!=='map')return;const bar=document.querySelector('#modal .map-tabs');if(!bar)return;
  const b=document.createElement('button');b.textContent='Vuelo';b.onclick=()=>FieldTravel.open();bar.append(b);
  if(this.state.journal.legendary?.length){const a=document.createElement('button');a.textContent='Legendarios';a.onclick=()=>FieldTravel.legendaries();bar.append(a);}
 };
 HGInterface.use=function(i,b){if(i?.reusable&&!b&&['fly','flash'].includes(i.key)){const opts=[{label:'Enseñar '+(i.key==='fly'?'Vuelo':'Destello'),fn:()=>TrainerServices.teach(i)}];
  if(i.key==='fly')opts.push({label:'Abrir carta de vuelo',fn:()=>FieldTravel.open()});
  else opts.push({label:'Iluminar la cueva',fn:async()=>{if(await Coop.action('light_cave'))UI.close(true);}});
  opts.push({label:'Volver a la mochila',fn:()=>this.bag()});return UI.ask(i.name,i.description,opts);}
  return use.call(this,i,b);};
 HGInterface.objective=function(){objective.call(this);$('screen')?.classList.toggle('dark-tunnel',!!Coop.active&&Game.mode==='world'&&Game.map?.native?.name?.startsWith('RockTunnel_')&&!Coop.state?.progress.rock_tunnel_lit);};
})();
