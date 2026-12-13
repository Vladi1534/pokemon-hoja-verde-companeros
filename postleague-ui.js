/* A ceremony that can be resumed from either an old Hall save or a new victory. */
const HallOfFame={
 seen:null,busy:false,
 open(){
  const h=Coop.state?.trainer.hall;if(!h?.available)return;
  const team=h.record?.team||Coop.state.trainer.party.filter(p=>!p.eggSteps);
  UI.open('hall-ceremony',UI.top('Salón de la Fama','CAMPEÓN DE KANTO · REGISTRO '+h.clear)+
   '<div class="hall-stage"><div class="hall-medal">★</div><h3>¡Enhorabuena, '+esc(Coop.state.members.find(p=>p.id===Coop.state.me).name)+'!</h3><p>El vínculo con tus compañeros queda en la historia de la Liga.</p><div class="hall-team">'+team.map(p=>'<figure><img src="'+ASSETS.front[p.species]+'" alt="'+esc(p.name)+'"><figcaption><b>'+esc(p.name)+'</b><small>Nv. '+p.level+'</small></figcaption></figure>').join('')+'</div></div>'+
   '<div class="hall-dialog"><b>Profesor Oak</b><p>'+ (h.inHall?'Estos son los compañeros que te acompañaron hasta la victoria. Regresemos a Paleta: todavía te espera una nueva aventura en las islas.':'Tu equipo merece un lugar en el Salón de la Fama. Acompáñame; registraré a tus Pokémon antes de que volvamos a casa.')+'</p></div>'+
   '<div class="hall-actions"><button id="hallContinue" class="primary">'+(h.inHall?'Volver a Paleta':'Acompañar al profesor Oak')+'</button><button id="hallLater">Quedarme un momento</button></div>');
  $('hallLater').onclick=()=>UI.close(true);
  $('hallContinue').onclick=async()=>{if(this.busy)return;this.busy=true;$('hallContinue').disabled=true;
   try{const r=await Coop.action(h.inHall?'hall_return':'hall_enter');if(r){UI.close(true);if(h.inHall){Audio.effect('heal');this.unlocked();}else this.open();}}
   finally{this.busy=false;if($('hallContinue'))$('hallContinue').disabled=false;}
  };
 },
 unlocked(){
  const online=Personal.mode==='online';
  const goOn=()=>{UI.close(true);Game.say('Profesor Oak','Tu equipo quedó registrado. Visítame en el laboratorio para continuar en las Islas Sete.');};
  UI.open('story-unlocked',UI.top('¡Felicidades por ganar la Liga!','HISTORIA ALTERNATIVA DESBLOQUEADA',false)+
   '<div class="hall-dialog"><b>Team Rocket Edition</b><p>En esta historia empezarás con un equipo nuevo. Tus Pokémon, medallas y avances de Kanto quedan a salvo. Puedes volver cuando quieras.</p>'+
   (online?'<p>Para cambiar de historia debes salir de la sesión online. Si eres anfitrión, se cerrará tu mundo para los invitados.</p>':'')+
   '</div><div class="hall-actions"><button class="primary" id="hallRocket">'+(online?'Guardar, salir y abrir Team Rocket':'Jugar Team Rocket Edition')+'</button><button id="hallKanto">Seguir en Kanto</button></div>');
  $('hallKanto').onclick=goOn;
  $('hallRocket').onclick=async()=>{
   if(online){await Personal.leave();if(Personal.mode!=='solo')return;}
   await Personal.rocket(true);
  };
 },
 check(){
  const h=Coop.state?.trainer.hall;if(!Coop.active||!h?.available||!h.pending||Game.mode!=='world'||UI.opened||Game.anim||Coop.playback||Coop.requestBusy)return;
  const key=[Coop.state.room,Coop.state.me,h.clear,h.inHall].join(':');if(this.seen===key)return;this.seen=key;Input.clear();this.open();
 },
 records(){
  const records=Coop.state?.trainer.hall?.records||[];
  UI.open('hall-records',UI.top('Equipos campeones','SALÓN DE LA FAMA')+(records.length?records.slice().reverse().map(r=>'<section class="hall-record"><b>Registro '+r.clear+'</b><div class="hall-team">'+r.team.map(p=>'<figure><img src="'+ASSETS.front[p.species]+'" alt="'+esc(p.name)+'"><figcaption>'+esc(p.name)+'<small>Nv. '+p.level+'</small></figcaption></figure>').join('')+'</div></section>').join(''):'<p>Tu próximo equipo campeón tendrá aquí su registro.</p>')+'<button data-action="close">Volver</button>');
 }
};
(()=>{
 const update=Story.update,talk=Game.talk,trainer=HGInterface.trainer;
 Story.update=function(dt){const r=update.call(this,dt);HallOfFame.check();return r;};
 Game.talk=function(n){if(n.data?.key==='lostelle'&&!Coop.state.progress.lostelle_rescued)return UI.ask('Perdida','¡Un Hypno se acerca! ¿Vas a ayudarla?',[{label:'Proteger a Perdida',fn:()=>{UI.close(true);Coop.challenge('coop',n.id);}},{label:'Preparar mi equipo',fn:()=>UI.close(true)}]);if(n.data?.key==='hall_ceremony')return HallOfFame.open();return talk.call(this,n);};
 HGInterface.trainer=function(){trainer.call(this);if(Coop.state?.progress.champion){const b=document.createElement('button');b.textContent='Salón de la Fama';b.onclick=()=>Coop.state.trainer.hall?.available?HallOfFame.open():HallOfFame.records();$('modal').append(b);}};
})();
