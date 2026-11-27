/* The Pokégear uses the same list of actual visits as the field service. */
const FieldTravel={
 selected:null,busy:false,sections:{kanto:'Kanto',sevii123:'Islas Prima, Secunda y Tera',sevii45:'Islas Quarta e Inta',sevii67:'Islas Exta y Sétima'},
 open(map=null){
  const t=Coop.state?.trainer,plan=t?.flight;if(!plan||Game.mode!=='world')return;
  const current=Game.mapId,region=plan.region||plan.destinations.find(d=>d.map===current)?.section||'kanto',places=plan.destinations.filter(d=>d.section===region);
  this.selected=places.find(d=>d.map===(map||this.selected))?.map||places.find(d=>d.visited&&d.map!==current)?.map||places.find(d=>d.visited)?.map||places[0]?.map;
  const dest=places.find(d=>d.map===this.selected),person=t.party.find(m=>m.hp>0&&!m.eggSteps&&m.moves.some(a=>a.id===19)),can=!plan.reason&&dest?.visited;
  const mapImage=FLIGHT_ART[region];
  UI.open('air-chart',UI.top('Carta de vuelo',this.sections[region]+' · POKÉGEAR')+
   '<div class="air-body"><div class="air-chart"><img class="air-land" alt="Mapa de '+esc(this.sections[region])+'" src="'+mapImage+'">'+
   places.map(d=>'<button class="air-pin '+(d.visited?'known':'unknown')+(d.map===this.selected?' pointing':'')+'" data-air-map="'+d.map+'" aria-label="'+esc(d.name+(d.visited?' · visitado':' · por descubrir'))+'" style="left:'+((8*d.mapX+12)/200*100)+'%;top:'+((8*d.mapY+12)/128*100)+'%"><i></i></button>').join('')+
   '</div><div class="air-stops" aria-label="Destinos">'+places.map(d=>'<button data-air-map="'+d.map+'" aria-pressed="'+(d.map===this.selected)+'"><span aria-hidden="true">'+(d.visited?'◆':'◇')+'</span> '+esc(d.name)+'</button>').join('')+'</div></div>'+
   '<div class="air-ticket"><div><small>'+ (dest?.visited?'PUNTO DE ATERRIZAJE':'SIN REGISTRAR')+'</small><strong>'+esc(dest?.name||'Elige un destino')+'</strong><p>'+esc(plan.reason||(!dest?.visited?'Visita este lugar a pie o en barco para registrarlo.':(person?.name||'Tu compañero')+' te llevará hasta aquí.'))+'</p></div><button id="takeFlight" class="primary" '+(!can?'disabled':'')+'>Volar aquí</button></div><div class="air-bottom"><span>◆ Visitado　◇ Por descubrir</span><button id="airBack">Volver al mapa</button></div>');
  document.querySelectorAll('[data-air-map]').forEach(b=>b.onclick=()=>this.open(b.dataset.airMap));$('airBack').onclick=()=>Coop.mapPanel('region');
  $('takeFlight').onclick=async()=>{if(!can||this.busy)return;this.busy=true;$('takeFlight').disabled=true;Input.clear();try{const r=await Coop.action('fly',{destination:dest.map});if(r){UI.close(true);Audio.effect('travel');this.announce(dest.name);}}finally{this.busy=false;if(UI.kind==='air-chart')this.open();}};
 },
 announce(name){const old=$('airArrival');old?.remove();const label=document.createElement('div');label.id='airArrival';label.setAttribute('role','status');label.textContent='✦  '+name;$('screen').append(label);setTimeout(()=>label.remove(),1500);},
 legendaries(){
  const guide=Coop.state.journal.legendary||[];UI.open('air-guide',UI.top('Atlas de legendarios','CUADERNO DE CAMPO')+'<div class="air-guide-list">'+guide.map(v=>'<article><img src="'+(ASSETS.front[v.species]||'')+'" alt=""><div><small>'+esc(v.caught?'CAPTURADO':(v.level?'NIVEL '+v.level:'AVISTAMIENTO'))+'</small><b>'+esc(v.name)+'</b><p>'+esc(v.route||v.hint||'')+'</p></div></article>').join('')+'</div><button id="legendBack">Volver al mapa</button>');$('legendBack').onclick=()=>Coop.mapPanel('region');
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
