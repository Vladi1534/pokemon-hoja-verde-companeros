/* One portable trainer, one set of rules: local adventures and private online worlds. */
const Personal={
 version:1,storage:'KANTO_PERSONAL_V1',mode:'solo',engine:null,record:null,epoch:0,changing:false,saveError:false,
 read(){try{return JSON.parse(localStorage.getItem(this.storage)||'null')}catch{return null}},
 pending(){try{return JSON.parse(localStorage.getItem('KANTO_PERSONAL_PENDING')||'null')}catch{return null}},
 requireEngine(){if(!window.PersonalEngine)throw Error('No se pudo cargar el motor. Recarga con conexión para descargarlo una vez.');},
 backup(){const old=localStorage.getItem(this.storage);if(old)localStorage.setItem('KANTO_PERSONAL_BACKUP',old);},
 persist(data,notify=false){
  if(!this.record)return false;
  if(data?.portable)this.record.portable=data.portable;
  this.record.mode=this.mode;
  if(this.mode==='solo'&&this.engine){this.record.local=this.engine.snapshot();this.record.portable=this.engine.portable();delete this.record.session;}
  try{localStorage.setItem(this.storage,JSON.stringify(this.record));this.saveError=false;if(notify)UI.toast('Partida guardada en este navegador.');return true;}
  catch{this.saveError=true;UI.toast('No queda espacio para guardar. Descarga una copia desde Mi partida antes de cerrar.');return false;}
 },
 async save(notify=true){if(!Coop.active)return false;if(this.mode==='solo')return this.persist(null,notify);const data=await Coop.action('checkpoint');if(data&&notify)UI.toast('Progreso online guardado y copia local actualizada.');return !!data;},
 async rocket(launchNow=false){
  if(this.changing||this.connecting||this.pending()||Coop.requestBusy)return UI.toast('Espera a que termine la conexión.');
  const record=Coop.active?this.record:this.read();
  if(!(Coop.active?Coop.state?.progress:record?.portable?.trainer?.progress)?.champion)return UI.toast('Gana la Liga Pokémon para abrir Team Rocket Edition.');
  if(record?.mode==='online'||(Coop.active&&this.mode==='online'))return UI.toast('En Mi partida elige «Guardar y seguir solo» para cambiar de historia.');
  if(Coop.active){
   if(Coop.playback||this.engine?.activeBattle)return UI.toast('Termina el combate para cambiar de historia.');
   try{await Coop.flushMovement();}catch{return UI.toast('Espera a que termine el movimiento.');}
   if(this.changing||this.pending()||this.mode!=='solo'||this.engine?.activeBattle||Coop.playback||!this.persist())return;
  }
  const target=new URL('./rocket/index.html',location.href);
  if(/\/play(?:\.html)?$/.test(location.pathname))target.searchParams.set('from','play');
  if(launchNow)target.searchParams.set('start','1');
  location.assign(target.href);
 },
 inviteCode(raw=location.hash){
  const value=new URLSearchParams(raw.slice(1)).get('sala')?.trim()||'';
  return /^(?:[a-f0-9]{8}|[a-f0-9]{36})$/i.test(value)?value:'';
 },
 showTransfer(message=''){
  const request=this.pending();
  if(!request)return;
  const verb={host:'Abriendo tu mundo',join:'Entrando al mundo de tu amigo',depart:'Guardando tu visita'}[request.action]||'Conectando';
  UI.open('transfer',UI.top(message?'Falta confirmar la conexión':verb,'PARTIDA EN PAUSA',false)+
   (message?'<p role="alert">'+esc(message)+'</p><p>El movimiento está en pausa hasta confirmar dónde quedó tu entrenador. Revisa tu conexión y vuelve a intentarlo con la misma partida.</p><button class="primary" id="transferRetry">Reintentar conexión</button>':'<p role="status">Espera un momento mientras confirmamos tu partida…</p>'));
  if(message){
   $('transferRetry').onclick=()=>this.retryTransfer();
   if(!Coop.active){
    const back=document.createElement('button');back.id='transferHome';back.textContent='Volver al inicio';back.onclick=()=>this.title();
    $('modal').append(back);
   }
  }
 },
 joinForm(code,message=''){
  UI.open('guest-invite',UI.top(message?'No pudimos entrar':'Invitación a un mundo','MULTIJUGADOR')+
   (message?'<p role="alert">'+esc(message)+'</p>':'<p>Entrarás con tu entrenador y tu equipo. Puedes volver a tu partida después de la visita.</p>')+
   '<label class="coop-label">Código del mundo<input id="guestCode" maxlength="300" value="'+esc(code)+'" autocapitalize="characters" spellcheck="false"></label><div class="save-options"><button id="guestJoin" class="primary">Unirme al mundo</button><button id="guestSolo">Jugar en solitario</button></div>');
  $('guestJoin').onclick=()=>{
   let value=$('guestCode').value.trim();
   try{value=this.inviteCode(new URL(value).hash);}catch{}
   if(!/^(?:[a-f0-9]{8}|[a-f0-9]{36})$/i.test(value))return UI.toast('Revisa el código de invitación.');
   this.connect('join',value);
  };
  $('guestSolo').onclick=()=>{this.invitation=null;UI.close(true);};
 },
 // Only the active trainer and unfinished transfer can affect a new start.
 // Cloud auth, manual snapshots, friends and the other campaign stay separate.
 restartKeys(){
  return [this.storage,'KANTO_PERSONAL_PENDING',typeof STORE==='string'?STORE:'POKEMON_HOJA_VERDE_COMPANEROS_V1'];
 },
 restartBusy(){
  return Coop.active||this.changing||this.connecting||Coop.requestBusy;
 },
 requestRestart(){
  if(this.restartBusy()||UI.kind!=='personal-title')return UI.toast('Espera a que termine la conexión.');
  let entries;
  try{
   entries=this.restartKeys().map(k=>[k,localStorage.getItem(k)]);
  }catch{return UI.toast('El navegador bloqueó el acceso a la partida local.')}
  if(entries.every(([,v])=>v===null))return this.restart(entries);
  const name=this.read()?.portable?.trainer?.name;
  const pending=entries[1][1]!==null;
  const hasGame=entries[0][1]!==null||entries[2][1]!==null;
  const what=!hasGame?'la conexión pendiente':
   (entries[0][1]!==null&&entries[2][1]!==null?'la partida local y la del formato anterior':name?'la partida local de <b>'+esc(name)+'</b>':'la partida local')+(pending?' y la conexión pendiente':'');
  UI.open('personal-reset',UI.top('¿Empezar de cero?','AYUDA · PARTIDA LOCAL',false)+
   `<p>Vas a borrar ${what} de este navegador.</p>
   <p>Conservas tu cuenta, tus partidas en la nube${this.inviteCode()||this.invitation?', tus espacios rápidos y la invitación':' y tus espacios rápidos'}.</p>
   <p class="restart-tip">Para deshacerlo, vuelve al inicio antes de crear otro entrenador, recargar o cerrar la página.</p>
   <div class="save-options"><button id="resetCancel">Cancelar</button><button id="resetConfirm">Reiniciar y elegir</button></div>`);
  $('resetCancel').onclick=()=>this.title();
  $('resetConfirm').onclick=()=>this.restart(entries);
 },
 restart(entries){
  if(this.restartBusy()||!['personal-title','personal-reset'].includes(UI.kind))return;
  const copy=entries.filter(([,v])=>v!==null);
  const removed=[];
  try{
   if(entries.some(([k,v])=>localStorage.getItem(k)!==v)){
    this.title();return UI.toast('La partida cambió en otra pestaña. Revísala antes de reiniciar.');
   }
   for(const [k,v] of copy){localStorage.removeItem(k);removed.push([k,v])}
  }catch{
   for(const [k,v] of removed){try{localStorage.setItem(k,v)}catch{}}
   return UI.toast('No se pudo limpiar la partida. Comprueba los permisos de almacenamiento.');
  }
  if(copy.length)this.beforeRestart=copy;
  try{sessionStorage.removeItem('KANTO_COOP_ACTIVE')}catch{}
  clearTimeout(Coop.timer);
  Object.assign(Coop,{state:null,session:null,seq:0,queue:[],flight:null,polling:false,offline:false,moveTimes:[],moveSerials:[],lastSyncError:null});
  this.epoch++;
  this.mode='solo';this.record=null;this.engine=null;this.saveError=false;
  this.invitation=this.inviteCode()||this.invitation||null;
  Game.anim=null;Input.clear();
  if(typeof QuickSlots!=='undefined')QuickSlots.update();
  this.newForm();
  // Let the worker check for a new build without delaying offline character selection.
  try{navigator.serviceWorker?.getRegistration().then(r=>r?.update()).catch(()=>{})}catch{}
 },
 undoRestart(){
  if(!this.beforeRestart||this.restartBusy()||UI.kind!=='personal-title')return;
  const written=[];
  try{
   if(this.restartKeys().some(k=>localStorage.getItem(k)!==null)){
    this.title();return UI.toast('Ya hay otra partida activa. Se ha conservado.');
   }
   for(const [k,v] of this.beforeRestart){localStorage.setItem(k,v);written.push(k)}
  }catch{
   for(const k of written){try{localStorage.removeItem(k)}catch{}}
   return UI.toast('No se pudo recuperar la partida. Libera espacio y vuelve a intentar.');
  }
  this.beforeRestart=null;
  if(typeof QuickSlots!=='undefined')QuickSlots.update();
  this.title();UI.toast('Reinicio deshecho. Tu partida anterior vuelve a estar disponible.');
 },
 async title(){
  const saved=this.read(),legacy=Game.saved(),old=Coop.saved(),pending=this.pending();
  const code=!pending&&(this.invitation||this.inviteCode());
  if(code)this.invitation=code;
  UI.open('personal-title',UI.top(code?'Te invitaron a jugar':'Tu aventura en Kanto','KANTO COMPAÑEROS · 3.4.0',false)+`<p>${code?'Mundo <b>'+esc(code)+'</b> · '+(saved?'Continúa con tu entrenador o crea uno nuevo para la visita.':'Pulsa «Nueva partida» para elegir tu entrenador y unirte a tu amigo.'):pending?'Tu partida está en pausa. Confirma la conexión para recuperar el movimiento.':'Juega en solitario o únete al mundo de tus amigos con su código.'}</p><div class="save-options">${pending?'<button class="primary" id="personalResumeTransfer">Completar conexión pendiente</button>':saved?`<button class="primary" id="personalContinue">Continuar como ${esc(saved.portable?.trainer?.name||'entrenador')} · ${saved.mode==='online'?'Online':'1 jugador'}</button>`:''}${!pending&&saved?.portable?.trainer?.progress?.champion&&saved.mode!=='online'?'<button id="personalRocket">Historia alternativa · Team Rocket Edition</button>':''}${!pending?'<button id="personalNew">Nueva partida</button>':''}${legacy&&!saved?'<button id="personalMigrate">Continuar mi partida anterior</button>':''}${typeof KantoAccount!=='undefined'&&KantoAccount.enabled&&!pending?'<button id="personalAccount">Cuenta y nube</button>':''}<button data-action="import">Importar mi partida</button><button id="personalReset"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4v6h6M3.5 10A9 9 0 1 1 5 18"/></svg>Reiniciar desde cero</button>${this.beforeRestart&&!saved&&!pending&&!legacy?'<button id="personalUndoReset">Deshacer reinicio</button>':''}</div>${old.length?`<details class="coop-resumes"><summary>Recuperar una partida online anterior</summary>${old.map((s,i)=>`<button data-old-profile="${i}">${esc(s.name)} · mundo ${esc(s.room.slice(0,6))}</button>`).join('')}<p class="coop-note">Conserva su equipo y convierte su historia actual en progreso personal.</p></details>`:''}<details class="coop-recover"><summary>Tengo una llave de recuperación online</summary><input id="personalRecovery" placeholder="sala.llave privada"><button id="personalRecover">Recuperar entrenador</button></details><p class="coop-note">Hasta 4 jugadores por mundo y 2 por combate. ${typeof KantoAccount!=='undefined'&&KantoAccount.enabled?'Para cambiar de dispositivo, guarda tu partida en la nube o descarga una copia.':'Tu partida se guarda en este navegador. Descarga una copia para llevarla a otro equipo.'}</p>`);
  if($('personalAccount'))$('personalAccount').onclick=()=>KantoAccount.open();
  $('personalReset').onclick=()=>this.requestRestart();
  if($('personalUndoReset'))$('personalUndoReset').onclick=()=>this.undoRestart();
  if($('personalRocket'))$('personalRocket').onclick=()=>this.rocket();
  if($('personalContinue'))$('personalContinue').onclick=()=>this.resume(saved);
  if($('personalResumeTransfer'))$('personalResumeTransfer').onclick=()=>this.retryTransfer();
  if($('personalNew'))$('personalNew').onclick=()=>saved?UI.ask('Nueva aventura','Guardaremos una copia de respaldo de la partida actual en este navegador.',[{label:'Crear otro entrenador',fn:()=>this.newForm()},{label:'Continuar mi partida',fn:()=>this.resume(saved)}]):this.newForm();
  if($('personalMigrate'))$('personalMigrate').onclick=()=>this.migrate(legacy);
  document.querySelectorAll('[data-old-profile]').forEach(b=>b.onclick=()=>this.restore(old[+b.dataset.oldProfile]));
  $('personalRecover').onclick=()=>{const [room,key,...rest]=$('personalRecovery').value.trim().split('.');if(rest.length||!/^[a-f0-9]{20}$/.test(room||'')||!/^[a-f0-9]{36}$/.test(key||''))return UI.toast('La llave tiene el formato sala.llave privada.');this.restore({room,key,name:'Entrenador'});};
 },
 newForm(){
  const code=this.invitation||this.inviteCode();
  const guest=code?'Visita '+Coop.key().slice(0,4).toUpperCase():'';
  UI.open('personal-new',UI.top('Elige tu entrenador',code?'INVITACIÓN · '+code:'NUEVO ENTRENADOR · 1 JUGADOR',false)+`<div class="coop-form"><label>Tu nombre<input id="personalName" maxlength="16" value="${guest}" placeholder="Entrenador" autocomplete="nickname"></label><label>Personaje<select id="personalAvatar"><option value="red">Rojo</option><option value="leaf">Hoja</option></select></label></div><div class="coop-starters">${[1,4,7].map((id,i)=>`<label><input type="radio" name="personalStarter" value="${id}" ${i?'':'checked'}><img src="${ASSETS.front[id]}" alt=""><b>${SPECIES[id].name}</b><small>Nivel 5</small></label>`).join('')}</div><div class="save-options"><button class="primary" id="personalBegin">${code?'Crear y unirme':'Comenzar mi partida'}</button>${code?'<button id="personalSolo">Jugar en solitario</button>':''}<button data-action="close">Volver al inicio</button></div><p class="coop-note" id="beginHint" role="status">${code?'Entrarás en Pueblo Paleta con tu propio equipo.':'Muévete con las flechas, WASD o la cruceta táctil.'}</p>`);
  const begin=async join=>{
   if(Coop.active||this.changing||UI.kind!=='personal-new')return;
   try{
    this.requireEngine();
    const name=$('personalName').value.trim()||guest||'Entrenador';
    const profile=PersonalEngine.newPersonal(name,+document.querySelector('[name="personalStarter"]:checked').value,$('personalAvatar').value);
    this.backup();
    this.record={format:'kanto-player',version:1,key:Coop.key(),portable:profile};
    this.startSolo(profile);
    if(join){
     if(this.saveError)return this.joinForm(code,'Libera espacio en el navegador antes de conectar.');
     return await this.connect('join',code);
    }
    this.invitation=null;
    UI.toast('¡Ya puedes caminar! Usa las flechas, WASD o la cruceta.');
   }catch(e){
    if(Coop.active)return this.startError(e);
    $('beginHint').textContent=e.message;
    UI.toast(e.message);
   }
  };
  $('personalBegin').onclick=()=>begin(!!code);
  if(code)$('personalSolo').onclick=()=>begin(false);
 },
 startError(error){
  console.error('Kanto startup',error);
  UI.open('start-error',UI.top('No se pudo iniciar el mapa','INICIO DE PARTIDA',false)+'<p role="alert">'+esc(error.message)+'</p><button id="recoverStart" class="primary">Recargar el juego</button>');
  $('recoverStart').onclick=()=>location.reload();
 },
 async resume(record=this.read()){
  try{this.requireEngine();if(this.pending())return this.retryTransfer();if(!record)throw Error('No hay una partida guardada.');this.record=record;if(record.mode==='online'&&record.session)return await this.restore(record.session,false);this.startSolo(record.portable,record.local);this.incoming();}catch(e){if(Coop.active&&!UI.opened)return this.startError(e);UI.toast(e.message)}
 },
 migrate(raw){try{this.requireEngine();raw=Game.validate(raw);this.backup();const mapping=Object.fromEntries(Object.entries(KANTO_RULES.moves).map(([id,m])=>[m.key,+id]));const profile=PersonalEngine.legacyPersonal(raw,mapping,'Entrenador');this.record={format:'kanto-player',version:1,key:Coop.key(),portable:profile};this.startSolo(profile);UI.toast('Partida anterior convertida. El guardado original sigue disponible.');}catch(e){UI.toast('No pudimos convertir la partida: '+e.message)}},
 startSolo(profile,saved){this.requireEngine();this.engine=new PersonalEngine.LocalGame(profile,saved);this.mode='solo';this.record.portable=this.engine.portable();this.install(this.engine.state(),{room:'local',key:this.record.key,name:this.engine.member.name});this.persist();},
 install(data,session){
  this.beforeRestart=null;
  clearTimeout(Coop.timer);Coop.cancelPlayback?.();this.epoch++;Coop.queue=[];Coop.flight=null;Coop.polling=false;Coop.requestBusy=false;Coop.lastSyncError=null;Coop.moveTimes=[];Coop.moveSerials=[];
  if(!Coop.active){for(const[id,map]of Object.entries(COOP_WORLD.maps)){Coop.originalMaps[id]=MAPS[id];MAPS[id]=map;}Object.assign(SPECIES,COOP_EXTRA_SPECIES);}
  Coop.active=true;Coop.session=session;Coop.state=null;Coop.remotes={};Coop.dismissed=data.battle?.ended?data.battle.id:null;Coop.sideSignature=null;Coop.lastNotice=null;Coop.offline=false;Coop.effectStamp=null;
  Game.reset();Renderer.cache={};$('coopBattle')?.remove();document.body.classList.remove('online-battle');document.body.classList.add('online-mode');document.body.classList.toggle('personal-online',this.mode==='online');document.body.classList.toggle('personal-solo',this.mode==='solo');
  Coop.seq=data.members.find(m=>m.id===data.me).position.seq;Coop.lastGood=Date.now();Coop.apply(data,true);UI.close(true);UI.refresh();
  if(this.mode==='online')Coop.remember();history.replaceState(null,'',location.pathname+location.search+(this.mode==='online'?'#online':''));Coop.poll();
 },
 incoming(){
  const code=this.invitation||this.inviteCode();
  if(!code||this.mode!=='solo')return;
  this.invitation=code;
  if(this.engine?.activeBattle)return UI.toast('Termina el combate para unirte al mundo de tu amigo.');
  this.joinForm(code);
 },
 async restore(session,backup=true){
  if(this.changing)return;this.changing=true;
  try{this.requireEngine();if(backup)this.backup();const data=await this.remote({action:'adopt',room:session.room,requestId:Coop.key()},session.key);session.name=data.portable.trainer.name;this.record={format:'kanto-player',version:1,key:session.key,portable:data.portable,session};this.mode='online';this.engine=null;this.persist(data);this.install(data,session);if(!data.open)setTimeout(()=>this.leave(),0);}
  catch(e){UI.toast(e.message);}finally{this.changing=false;}
 },
 async connect(kind,invite=''){
  if(this.pending())return this.showTransfer(this.changing?'':'Hay una conexión pendiente.');
  if(this.changing||Coop.requestBusy||this.connecting)return UI.toast('Espera un momento mientras se confirma tu partida.');
  if(this.mode==='online')return this.menu();
  this.connecting=true;
  if(kind==='join')UI.open('joining',UI.top('Preparando tu visita','MULTIJUGADOR',false)+'<p role="status">Guardando tu posición…</p>');
  try{if(Coop.playback)throw Error('Espera a que termine la secuencia del combate.');if(this.engine?.activeBattle)throw Error('Termina el combate antes de abrir tu partida a amigos.');await Coop.flushMovement();if(this.engine?.activeBattle)throw Error('Termina el combate antes de abrir tu partida a amigos.');if(!this.persist())throw Error('Libera espacio en el navegador antes de conectar.');
   const payload={action:kind,portable:this.engine.portable(),key:this.record.key,requestId:Coop.key(),...(invite?{invite}:{})};
   // Persist the exact transfer request before sending it. A lost response can be retried without copying rewards.
   localStorage.setItem('KANTO_PERSONAL_PENDING',JSON.stringify(payload));await this.retryTransfer();
  }catch(e){if(kind==='join'&&!this.pending())this.joinForm(invite,e.message);else UI.toast(e.message);}
  finally{this.connecting=false;}
 },
 async retryTransfer(){
  if(this.changing)return;const payload=this.pending();if(!payload)return;this.changing=true;Coop.offline=true;clearTimeout(Coop.timer);
  try{
   this.showTransfer();
   this.requireEngine();const data=await this.remote(payload,payload.key);if(payload.action==='depart'){this.record=this.record||this.read();this.record.portable=data.portable;this.startSolo(data.portable);if(!this.persist())throw Error('La visita terminó, pero falta guardar la copia local. Libera espacio y reintenta.');localStorage.removeItem('KANTO_PERSONAL_PENDING');if(UI.kind==='transfer')UI.close(true);UI.toast('Guardado. Ahora juegas en solitario con todo tu progreso.');return;}this.record=this.record||this.read()||{format:'kanto-player',version:1,key:payload.key};this.record.portable=data.portable;this.record.session={room:data.room,key:payload.key,name:data.portable.trainer.name};this.mode='online';this.engine=null;
   if(!this.persist(data))throw Error('La conexión se completó, pero falta guardar su llave. Libera espacio y vuelve a intentarlo.');localStorage.removeItem('KANTO_PERSONAL_PENDING');this.invitation=null;this.install(data,this.record.session);if(payload.action==='host')this.invite();else UI.toast('Llegaste a Pueblo Paleta. Tu equipo y tu historia siguen contigo.');
  }catch(e){
   // Validation errors did not create or modify a world. Transport failures keep the retry locked.
   if(e.httpStatus&&e.httpStatus<500&&e.httpStatus!==409){localStorage.removeItem('KANTO_PERSONAL_PENDING');Coop.offline=false;if(Coop.active)Coop.poll();}
   if(this.pending())this.showTransfer(e.name==='AbortError'||e.name==='TypeError'?'El servidor no respondió.':e.message);
   else if(Coop.active&&payload.action==='join'&&this.mode==='solo')this.joinForm(payload.invite,e.message);
   else if(Coop.active&&this.mode==='online'&&payload.action!=='depart'&&!e.httpStatus)this.startError(e);
   else{UI.toast(e.message);if(Coop.active)this.menu();else this.title();}
  }finally{this.changing=false;if(Coop.active&&!this.pending()){clearTimeout(Coop.timer);Coop.timer=setTimeout(()=>Coop.poll(),0);}}
 },
 async leave(){
  if(this.mode!=='online'||this.changing||Coop.requestBusy)return;
  try{await Coop.flushMovement();const payload={action:'depart',room:Coop.session.room,key:Coop.session.key,requestId:Coop.key()};localStorage.setItem('KANTO_PERSONAL_PENDING',JSON.stringify(payload));await this.retryTransfer();}
  catch(e){UI.toast(e.message+' Seguimos en online para conservar tu progreso.');}
 },
 menu(invite=''){
  if(!Coop.active){this.invitation=invite||this.invitation;this.title();return;}
  const online=this.mode==='online',host=Coop.state.host===Coop.state.me,pending=this.pending();
  UI.open('online',UI.top(online?(host?'Tu mundo está abierto':'Estás visitando otro mundo'):'Esta es tu partida personal',online?'ONLINE · '+(host?'ANFITRIÓN':'VISITANTE'):'1 JUGADOR · GUARDADO LOCAL')+`<p>${online?'Conservas tu equipo, mochila, Pokédex e historia. Al salir, guardarás tu avance y los cambios del mundo en este navegador.':'Puedes avanzar sin otros jugadores. Abre este mismo mundo para recibir amigos o visita el de otra persona llevando tu entrenador.'}</p>${pending?'<p id="personalConnection">Hay una conexión pendiente. Complétala para evitar dos copias activas de tu equipo.</p><button class="primary" id="retryPersonal">Reintentar conexión</button>':online?`<div class="save-options">${host?'<button id="personalInvite">Ver código de invitación</button>':''}<button class="primary" id="personalLeave">Guardar y seguir solo</button></div>${host?'<p class="coop-note">Para cerrar tu mundo, todos deben terminar sus combates. Después tus invitados guardarán sus partidas y pasarán a solitario.</p>':''}`:`<div class="save-options"><button class="primary" id="personalHost">Abrir a amigos</button></div><label class="coop-label">Código del mundo de tu amigo<input id="personalCode" maxlength="300" value="${esc(invite)}" placeholder="Ej. 7A3F2B9C" autocapitalize="characters" spellcheck="false"></label><button id="personalJoin">Unirme con código</button><p id="personalConnection" role="status"></p>`}<div class="save-options"><button id="personalSave">Guardar partida</button>${typeof KantoAccount!=='undefined'&&KantoAccount.enabled&&!pending?'<button id="personalAccount">Iniciar sesión · Mis partidas</button>':''}<button id="personalExport">Descargar copia</button><button id="personalSound">${Audio.on?'Silenciar':'Activar sonido'}</button></div><p class="coop-note">Los regalos requieren aceptación. Las medallas y los objetos clave son personales; los combates dobles avanzan a sus participantes. ${online?'Si se corta la conexión, espera a reconectar antes de salir.':'Para jugar sin internet, carga esta versión una vez y espera el aviso «Disponible sin conexión».'}</p>`);
  if($('personalHost'))$('personalHost').onclick=()=>this.connect('host');if($('personalJoin'))$('personalJoin').onclick=()=>{let code=$('personalCode').value.trim();try{code=new URLSearchParams(new URL(code).hash.slice(1)).get('sala')||code}catch{}if(!/^(?:[a-f0-9]{8}|[a-f0-9]{36})$/i.test(code))return UI.toast('Introduce el código de ocho caracteres de tu amigo.');this.connect('join',code);};
  if($('personalLeave'))$('personalLeave').onclick=()=>this.leave();if($('personalInvite'))$('personalInvite').onclick=()=>this.invite();if($('retryPersonal'))$('retryPersonal').onclick=()=>this.retryTransfer();
  if($('personalAccount'))$('personalAccount').onclick=()=>KantoAccount.open();
  $('personalSave').onclick=()=>this.save();$('personalExport').onclick=()=>this.export();$('personalSound').onclick=()=>{Audio.toggle();this.menu(invite);};
 },
 invite(){if(this.mode!=='online')return this.menu();const code=Coop.state.invite,link=location.origin+location.pathname+'#sala='+code;UI.open('online',UI.top('Invita a tu mundo','ONLINE · CÓDIGO DE INVITACIÓN')+`<p>Tu amigo pulsa <b>Mi partida → Unirme con código</b>. Entrará en Pueblo Paleta con su propio entrenador; si empieza de cero, elegirá su inicial.</p><div class="personal-code">${esc(code)}</div><div class="save-options"><button class="primary" id="personalCopyCode">Copiar código</button><button id="personalCopyLink">Copiar enlace</button><button id="personalBack">Mi partida</button></div><input class="coop-link" id="coopInviteLink" readonly value="${esc(link)}"><p class="coop-note">${Coop.state.members.length}/4 entrenadores. Los amigos deben estar cerca para intercambiar, regalar o retarse.</p>`);$('personalCopyCode').onclick=()=>Coop.copy(code,'Código copiado.');$('personalCopyLink').onclick=()=>Coop.copy(link,'Enlace copiado.');$('personalBack').onclick=()=>this.menu();},
 async export(){if(Coop.requestBusy||this.changing)return;await this.save(false);if(!this.record)return;const blob=new Blob([JSON.stringify(this.record)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='kanto-'+(this.record.portable?.trainer.name||'partida')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);UI.toast(this.mode==='online'?'Copia descargada. Recupera esta misma visita online.':'Copia personal descargada.');},
 import(raw){try{this.requireEngine();if(this.mode==='online'&&Coop.active)throw Error('Guarda y sigue solo antes de importar otra partida.');if(this.pending())throw Error('Completa la conexión pendiente antes de importar.');if(raw.format!=='kanto-player'){if([1,2].includes(raw.schema))return this.migrate(raw);throw Error('Copia de partida incompatible.');}if(raw.version!==1||!/^[a-f0-9]{36}$/.test(raw.key||''))throw Error('Identidad de guardado inválida.');PersonalEngine.validatePortable(raw.portable);if(raw.local)new PersonalEngine.LocalGame(null,raw.local);UI.ask('Importar a '+esc(raw.portable.trainer.name),'Se guardará una copia de respaldo de tu partida actual.',[{label:'Importar y continuar',fn:()=>{this.backup();this.resume(raw);}},{label:'Cancelar',fn:()=>UI.close(true)}]);}catch(e){UI.toast('No se pudo importar: '+e.message)}},
 gift(){if(this.mode!=='online')return this.menu();const others=Coop.state.members.filter(m=>m.id!==Coop.state.me);if(!others.length)return this.invite();UI.ask('Elige al destinatario','Debe estar cerca. Recibirá una propuesta que puede aceptar o rechazar.',others.map(m=>({label:esc(m.name),fn:()=>this.giftTo(m)})));},
 giftTo(member){const t=Coop.state.trainer;UI.open('online',UI.top('Un regalo para '+esc(member.name),'ENTRE AMIGOS · ACEPTACIÓN OBLIGATORIA')+`<p>Los objetos permanecen contigo hasta que ${esc(member.name)} acepte.</p><div class="coop-form"><label>Objeto<select id="giftItem">${Object.entries(t.bag).filter(([k,n])=>n>0&&Coop.state.catalog[k]).map(([k,n])=>`<option value="${k}">${esc(Coop.state.catalog[k].name)} · tienes ${n}</option>`).join('')}</select></label><label>Cantidad<input id="giftQty" type="number" min="1" max="99" value="1"></label></div><button id="giftSend">Proponer regalo</button><p>También puedes regalar un Pokémon si conservas otro capaz de combatir.</p><div class="save-options">${t.party.filter(m=>!m.eggSteps&&!m.pending.length).map(m=>`<button data-gift-mon="${m.uid}">${esc(m.name)} · Nv. ${m.level}</button>`).join('')}</div>`);const send=async args=>{const result=await Coop.action('propose',{kind:'gift',other:member.id,...args});if(result)UI.close(true);};$('giftSend').onclick=()=>send({item:$('giftItem').value,qty:+$('giftQty').value});document.querySelectorAll('[data-gift-mon]').forEach(b=>b.onclick=()=>send({mon:b.dataset.giftMon}));},
 reviewGift(pr){UI.ask('Regalo de '+esc(Coop.state.members.find(m=>m.id===pr.from)?.name),pr.gift.type==='item'?`${pr.gift.qty} × ${pr.gift.name}`:`${pr.gift.name} · Nivel ${pr.gift.level}`,[{label:'Aceptar regalo',fn:async()=>{const r=await Coop.action('respond',{proposal:pr.id,accept:true});if(r)UI.close(true);}},{label:'Rechazar',fn:async()=>{await Coop.action('respond',{proposal:pr.id,accept:false});UI.close(true);}}]);}
};
(function(){
 const close=UI.close;
 UI.close=function(force=false){
  if(this.kind==='start-error'||this.kind==='transfer'&&!force&&Personal.pending())return;
  if(Personal.pending()&&Coop.active&&!force){
   if(this.kind!=='transfer')Personal.showTransfer(Personal.changing?'':'Confirma la conexión pendiente.');
   return;
  }
  return close.call(this,force);
 };
 const originalMove=Game.move;Game.move=function(dir){if(Personal.changing||Personal.pending())return;return originalMove.call(this,dir);};
 const originalApi=Coop.api,originalApply=Coop.apply,originalStatus=Coop.status,originalRender=Coop.renderBattle,originalSave=Game.save;
 Personal.remote=async function(payload,key){try{return await originalApi.call(Coop,payload,key)}catch(e){throw e}};
 Coop.api=async function(payload,key){if(Personal.mode==='solo'&&Personal.engine)return Personal.engine.dispatch(payload);return Personal.remote(payload,key||this.session?.key);};
 Coop.acknowledgeMovement=function(position){
  const accepted=Number.isSafeInteger(position.seq)?position.seq:0;
  // A restored 2.4 checkpoint may report an earlier sequence. Drop unaccepted
  // predictions and use its actual position; never retry an impossible packet forever.
  if(this.flight&&accepted!==this.flight.seq){this.queue=[];this.moveTimes=[];this.moveSerials=[];Game.anim=null;}
  this.seq=accepted;this.flight=null;
 };
 Coop.poll=async function(){
  if(!this.active||this.polling||Personal.pending())return;
  if(this.requestBusy&&!this.queue.length&&!this.flight){clearTimeout(this.timer);this.timer=setTimeout(()=>this.poll(),150);return;}
  clearTimeout(this.timer);const epoch=Personal.epoch;this.polling=true;
  try{
   if(!this.flight&&this.queue.length){const count=Math.min(6,this.queue.length);this.flight={seq:this.seq+1,steps:this.queue.splice(0,count),times:(this.moveTimes||[]).splice(0,count),serials:(this.moveSerials||[]).splice(0,count)};}
   const flight=this.flight,clock=typeof MotionClient!=='undefined'?MotionClient.clock():undefined;
   const data=await this.api({action:'sync',room:this.session.room,...(flight?{seq:flight.seq,steps:flight.steps,times:flight.times}:{}),lookTime:clock});
   if(epoch!==Personal.epoch||this.state&&data.revision<this.state.revision)return;
   const pos=data.members.find(m=>m.id===data.me)?.position;
   if(!pos)throw Error('Esta visita terminó. Recupera tu partida desde Mi partida.');
   this.acknowledgeMovement(pos);if(typeof MotionClient!=='undefined')MotionClient.ack(flight?.serials?.at(-1)??(!flight&&!this.queue.length?MotionClient.serial:undefined),data);const recovered=this.offline;this.lastGood=Date.now();this.lastSyncError=null;this.apply(data);if(recovered)UI.toast('Conexión recuperada. Ya puedes moverte.');
   if(!data.open&&!this.requestBusy)setTimeout(()=>Personal.leave(),0);
  }catch(e){if(epoch===Personal.epoch){this.lastSyncError=e.message;if(Date.now()-this.lastGood>4000){if(!this.offline)UI.toast('Movimiento en pausa. Intentando recuperar la conexión…');this.offline=true;this.status();}}}
  finally{if(epoch===Personal.epoch){this.polling=false;if(this.active)this.timer=setTimeout(()=>this.poll(),this.offline?1800:this.queue.length?0:Personal.mode==='solo'?300:150);}}
 };
 Coop.apply=function(data,initial=false){const oldRevision=this.state?.revision;originalApply.call(this,data,initial);if(data.portable&&(initial||data.revision!==oldRevision||Personal.mode==='online'))Personal.persist(data);};
 Coop.status=function(){originalStatus.call(this);const online=Personal.mode==='online',host=this.state.host===this.state.me;document.body.classList.toggle('personal-online',online);document.body.classList.toggle('personal-solo',!online);$('onlineButton').textContent=online?'Online · '+(host?'Tu mundo':'Visita'):'1 jugador · Mi partida';$('saveNote').textContent=Personal.saveError?'Sin guardar · descarga una copia':this.offline?'Sin conexión · reconectando…':online?'Online · progreso guardado':'Guardado local'+(Personal.cached?' · Disponible sin conexión':'');$('placeSub').textContent=online?(host?'Tu mundo':'Mundo de '+(this.state.members.find(m=>m.id===this.state.host)?.name||'tu amigo'))+' · '+this.state.members.filter(m=>this.state.serverTime-m.position.seen<20000).length+'/4 conectados':'1 jugador · tu aventura personal';if($('coopDeadline')&&!online)$('coopDeadline').textContent='· sin límite de tiempo';const p=Game.player,tile=Game.map.grid[p.y]?.[p.x];let habitat=$('personalHabitat');if(!habitat){habitat=document.createElement('div');habitat.id='personalHabitat';habitat.className='personal-habitat';$('screen').append(habitat);}habitat.textContent=Game.map.pool?.length?([4,6].includes(tile)||Game.map.dungeon||Game.map.kind==='sea'?(this.state.trainer.repel?'Repelente · '+this.state.trainer.repel+' pasos':'Zona de Pokémon salvajes'):'Busca la hierba alta para encontrar Pokémon'):'Zona segura';};
 Coop.side=function(){
  if(!this.active)return;const t=this.state.trainer,pr=this.state.proposal,me=this.state.me,b=this.state.battle,hp=m=>{const live=(this.playback?.frame||b)?.you?.team.find(p=>p.uid===m.uid);return live&&!(this.playback?.frame||b)?.ended?100*live.hp/live.maxHp:100*m.hp/m.maxHp;},online=Personal.mode==='online';$('panelTitle').textContent='Mi aventura';$('partyCount').textContent=online?this.state.members.length+' / 4':'1 jugador';
  $('sideContent').innerHTML=`<div class="personal-mode ${online?'connected':''}"><i></i><div><b>${online?'ONLINE · '+(this.state.host===me?'TU MUNDO':'VISITANTE'):'1 JUGADOR'}</b><small>${online?'Tu entrenador conserva su progreso':'Partida personal · guardado local'}</small></div></div><div class="campaign-badges">${this.state.journal.badges.map(b=>`<span title="Medalla ${esc(b.name)}" class="${b.won?'won':''}">${b.won?'◆':'◇'}</span>`).join('')}</div><p class="personal-wallet">${t.caught} especies <span>₽ ${t.money.toLocaleString('es-CL')}</span></p><div class="personal-team">${t.party.map(m=>`<button data-personal-mon="${m.uid}" title="${esc(m.name)} · Nv. ${m.level}"><img src="${ASSETS.front[m.species]}" alt="${esc(m.name)}"><small>${m.eggSteps?'Huevo':'Nv. '+m.level}</small><div class="hpbar"><i style="width:${hp(m)}%"></i></div></button>`).join('')}</div><button class="primary coop-wide" data-personal="team">Tu equipo${t.party.some(m=>m.pending.length)?' · ¡Decisión pendiente!':''}</button><div class="coop-side-actions"><button data-personal="bag">Mochila</button><button data-personal="journal">Mapa y diario</button></div><button class="coop-wide personal-open" data-personal="menu">${online?'Mi partida · guardar y salir':'Abrir a amigos / Unirme'}</button>${online?`<div class="personal-players"><small>ENTRENADORES EN ESTE MUNDO</small>${this.state.members.map(m=>`<div><span class="${this.state.serverTime-m.position.seen<20000?'present':''}">●</span><b>${esc(m.name)}${m.id===me?' · Tú':''}</b><small>${esc(COOP_WORLD.maps[m.position.map]?.name||'Kanto')}</small></div>`).join('')}</div><div class="coop-side-actions"><button data-personal="invite">Invitar</button><button data-personal="gift">Regalar</button><button data-personal="trade">Intercambiar</button><button data-personal="pvp">Duelo PvP</button></div>`:''}${t.spotted?'<button class="primary coop-wide" data-personal="spotted">¡Un entrenador te ha visto!</button>':''}${pr?`<div class="coop-invitation" role="status"><b>${esc(this.state.members.find(m=>m.id===pr.from)?.name)} propone ${pr.kind==='gift'?'un regalo: '+esc(pr.gift.name):pr.kind==='trade'?'un intercambio':pr.kind==='pvp'?'un duelo':'combatir contra '+esc(pr.encounter.name)}</b>${pr.players.includes(me)?`<div class="save-options">${!pr.accepted.includes(me)?'<button id="personalAccept">Revisar y aceptar</button>':'Esperando respuesta…'}<button id="personalDecline">Cancelar</button></div>`:''}</div>`:''}${(this.state.battles||[]).filter(b=>!b.players.includes(me)&&b.id!==this.state.battle?.id).map(b=>`<button class="coop-wide" data-watch-battle="${b.id}">Observar · ${esc(b.title)}</button>`).join('')}${b&&this.dismissed===b.id&&!b.ended?'<button class="coop-wide" data-personal="watch">Observar combate</button>':''}`;
  document.querySelectorAll('[data-personal]').forEach(el=>el.onclick=()=>{const a=el.dataset.personal;if(a==='pvp')this.challenge('pvp');else if(a==='spotted')this.challenge('coop',t.spotted);else if(a==='watch'){this.dismissed=null;this.apply(this.state);}else if(['menu','gift','invite'].includes(a))Personal[a]();else this[a]();});document.querySelectorAll('[data-watch-battle]').forEach(el=>el.onclick=()=>{this.dismissed=null;this.action('watch',{battle:el.dataset.watchBattle});});document.querySelectorAll('[data-personal-mon]').forEach(el=>el.onclick=()=>this.mon(el.dataset.personalMon));if($('personalAccept'))$('personalAccept').onclick=()=>pr.kind==='gift'?Personal.reviewGift(pr):pr.kind==='trade'?this.trade(pr):this.action('respond',{proposal:pr.id,accept:true});if($('personalDecline'))$('personalDecline').onclick=()=>this.action('respond',{proposal:pr.id,accept:false});
 };
 Coop.form=code=>Personal.menu(code);Coop.options=()=>Personal.menu();Coop.invite=()=>Personal.invite();Coop.leave=()=>Personal.leave();Coop.restore=s=>Personal.restore(s);
 UI.title=()=>{Personal.invitation ||=Personal.inviteCode();Personal.title();};
 Game.save=function(notify=true){if(Coop.active){if(Personal.mode==='solo')return Personal.persist(null,notify);return Personal.save(notify);}return originalSave.call(this,notify)};Game.export=()=>Personal.export();
 Coop.renderBattle=function(b,force=false){originalRender.call(this,b,force);const el=$('coopBattle');if(el){el.classList.toggle('singles',b.sides.length===2);el.classList.toggle('doubles',b.sides.length===4);}if(Personal.mode==='solo'&&$('coopDeadline'))$('coopDeadline').textContent='· sin límite de tiempo';};
 if('serviceWorker'in navigator&&window.isSecureContext){
  const sw=navigator.serviceWorker;
  sw.addEventListener('message',({data})=>{
   if(data?.type==='kanto-ready'&&data.release===window.kantoBuild){Personal.cached=true;if(Coop.active)Coop.status();}
  });
  sw.register('./sw.js',{updateViaCache:'none'}).then(()=>sw.ready).then(reg=>{
   const warm=()=>reg.active?.postMessage({type:'kanto-offline',release:window.kantoBuild});
   if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:5000});else setTimeout(warm,1500);
   sw.addEventListener('controllerchange',warm);
  }).catch(()=>{});
 }
})();
