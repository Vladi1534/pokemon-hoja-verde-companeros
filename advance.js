/* Local emulator-style states. Keep account transfers and online sessions separate. */
const QuickSlots=(()=>{
 let busy=false,menuId=0;
 const record=()=>Coop.active?Personal.record:Personal.read();
 const owner=()=>record()?.portable?.trainer?.id;
 const pref=id=>'kanto-slot-v1:'+id;
 function chosen(id=owner()){try{return [1,2,3].find(n=>n===Number(localStorage.getItem(pref(id))))||1}catch{return 1}}
 function update(){
  const n=chosen();
  for(const el of document.querySelectorAll('[data-slot-no]'))el.textContent=n;
  for(const [key,label] of [['stateSave','Guardar'],['stateLoad','Cargar']]){
   const el=$(key);el.title=label+' · espacio rápido '+n+' ('+(key==='stateSave'?'F2':'F4')+')';el.setAttribute('aria-label',el.title);
  }
 }
 function blocked(){
  if(Personal.changing||Personal.connecting||Personal.pending()||Coop.requestBusy||Coop.flight||Coop.queue?.length||Game.anim)return 'Espera a que termine la acción.';
  if(Personal.mode==='online'||record()?.mode==='online'||Personal.read()?.mode==='online')return 'Vuelve a jugar en solitario para usar los espacios rápidos.';
  if(Game.mode==='dialog'||UI.opened&&!['start','quick-slots','personal-title','cart-bag','hg-bag','hg-team','hg-item-target'].includes(UI.kind))return 'Cierra el menú o termina el diálogo primero.';
  if(!owner())return 'Empieza o carga una partida primero.';
  return '';
 }
 // If IndexedDB refuses a write (for example under storage pressure), keep
 // that slot and its backup together in one atomic localStorage entry.
 const key=(id,n)=>'kanto-state-v1:'+id+':'+n;
 function transaction(id,write,task){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open('kanto-quick-points-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('states');
   req.onerror=()=>reject(req.error||Error('No se pudo abrir el almacenamiento local.'));
   req.onblocked=()=>reject(Error('Cierra las otras pestañas de Kanto y vuelve a intentar.'));
   req.onsuccess=()=>{
    const db=req.result;
    try{
     const tx=db.transaction('states',write?'readwrite':'readonly'),s=tx.objectStore('states');
     const result=task({get:n=>s.get(id+':'+n),put:(n,val)=>s.put(val,id+':'+n)});
     tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error||Error('No se pudo guardar el espacio.'));
    }catch(e){reject(e)}finally{db.close()}
   };
  });
 }
 function canFallback(e){return typeof indexedDB==='undefined'||['SecurityError','UnknownError','QuotaExceededError','InvalidStateError'].includes(e.name)}
 async function readSlots(id,nums){
  let rows;
  try{rows=await transaction(id,false,db=>Object.fromEntries(nums.map(n=>[n,db.get(n)])))}
  catch(e){if(!canFallback(e))throw e}
  return Object.fromEntries(nums.map(n=>{
   const fallback=localStorage.getItem(key(id,n));
   return [n,fallback?JSON.parse(fallback):rows?.[n].result];
  }));
 }
 async function storeSlot(id,n,current){
  const k=key(id,n);
  if(localStorage.getItem(k)===null){
   try{
    await transaction(id,true,db=>{
     const r=db.get(n);
     r.onsuccess=()=>db.put(n,{current,previous:n?r.result?.current:null});
    });
    return;
   }catch(e){
    if(!canFallback(e))throw e;
   }
  }
  const previous=n?(await readSlots(id,[n]))[n]?.current:null;
  localStorage.setItem(k,JSON.stringify({current,previous}));
 }

 function snapshot(){
  const eng=Coop.active?Personal.engine:new PersonalEngine.LocalGame(record().portable,record().local);
  const local=eng.snapshot(),b=eng.state().battle,m=eng.member;
  const info={name:m.name,lead:m.party[0]?.species,place:MAPS[m.position.map]?.name||COOP_WORLD.maps[m.position.map]?.name||'Kanto',turn:b&&!b.ended?b.turn:null,stamp:Date.now()};
  return {local,info};
 }
 async function perform(action,n=chosen()){
  if(busy)return;
  const reason=blocked();if(reason)return UI.toast(reason);
  if(action==='save'&&Coop.playback)return UI.toast('Espera a que termine la animación para guardar.');
  if(![0,1,2,3,'prev1','prev2','prev3'].includes(n))return;
  busy=true;
  const id=owner(),engine=Personal.engine,rev=engine?.row.revision,fromMenu=UI.opened&&UI.kind==='quick-slots';
  try{
   if(action==='save'){
    const snap=snapshot();
    await storeSlot(id,n,snap);
    if(fromMenu&&UI.kind==='quick-slots')UI.close(true);
    UI.toast('Espacio '+n+' guardado · '+(snap.info.turn?'Turno '+snap.info.turn:snap.info.place));
   }else{
    const slot=typeof n==='string'?Number(n.slice(4)):n;
    const row=(await readSlots(id,[slot]))[slot];
    const point=typeof n==='string'?row?.previous:row?.current;
    if(!point)return UI.toast('Este espacio está vacío.');
    const state=point.local;
    if(state?.format!=='kanto-local'||state.version!==1)throw Error('Este punto no es compatible.');
    const next=new PersonalEngine.LocalGame(null,state),data=next.state();
    if(next.member.id!==id)throw Error('Este punto pertenece a otro entrenador.');
    const valid=()=>!blocked()&&owner()===id&&engine===Personal.engine&&engine?.row.revision===rev;
    if(!valid())return UI.toast('La partida cambió. Vuelve a cargar.');
    const before=snapshot();
    await storeSlot(id,0,before);
    if(!valid())return UI.toast('La partida cambió. Vuelve a cargar.');
    const rec={format:'kanto-player',version:1,key:record().key,mode:'solo',portable:next.portable(),local:next.snapshot()};
    localStorage.setItem(Personal.storage,JSON.stringify(rec));
    Personal.record=rec;Personal.mode='solo';Personal.engine=next;
    Personal.install(data,{room:'local',key:rec.key,name:next.member.name});
    if(Coop.battleIntro)Coop.finishEntrance();
    UI.toast(n===0?'Carga deshecha':typeof n==='string'?'Versión anterior recuperada':'Espacio '+n+' cargado');
   }
  }catch(e){UI.toast(e?.name==='QuotaExceededError'?'Falta espacio en el navegador.':e?.message||'No se pudo acceder al espacio rápido.')}
  finally{busy=false}
 }
 async function menu(){
  if(busy)return;
  const reason=blocked();if(reason)return UI.toast(reason);
  const id=owner(),ticket=++menuId,epoch=Personal.epoch,kind=UI.kind;
  const keys=[0,1,2,3];
  try{
   const items=await readSlots(id,keys);
   if(ticket!==menuId||owner()!==id||blocked()||epoch!==Personal.epoch||kind!==UI.kind)return;
   for(const k of keys){items['prev'+k]=items[k]?.previous?.info;items[k]=items[k]?.current?.info;}
   const row=n=>{
    const info=items[n],pic=info?.lead&&ASSETS.front?.[info.lead];
    const place=info?info.place+(info.turn?' · Turno '+info.turn:''):'Espacio vacío';
    const meta=info?info.name+' · '+new Date(info.stamp).toLocaleString('es-CL',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):'Disponible para guardar';
    return `<div class="state-row"><button class="state-select" data-state="${n}"><i>${n}</i>${pic?`<img src="${pic}" alt="">`:''}<span><b>${esc(place)}</b><small>${esc(meta)}</small></span></button><div><button data-quick="save" data-n="${n}" title="${info?'Sobrescribir':'Guardar'} en espacio ${n}">Guardar</button><button data-quick="load" data-n="${n}" ${info?'':'disabled'}>Cargar</button></div></div>`;
   };
   UI.open('quick-slots',UI.top('Partidas rápidas','ESTE NAVEGADOR · '+record().portable.trainer.name,false)+
    `<div class="state-panel"><p><span>Selecciona un espacio. F2 guarda y F4 carga.</span><em>Toca el número para elegir un espacio.</em></p>${[1,2,3].map(row).join('')}<div class="state-foot"><button id="stateCloud">Cuenta y nube</button><button id="stateUndo" ${items[0]?'':'hidden'}>Deshacer carga</button><button id="statePrev" hidden>Versión anterior</button><button id="stateBack">Volver</button></div></div>`);
   const select=n=>{
    try{localStorage.setItem(pref(id),n)}catch{return UI.toast('No se ha podido seleccionar el espacio.')}
    update();
    for(const el of document.querySelectorAll('[data-state]')){
     el.setAttribute('aria-pressed',String(+el.dataset.state===n));
     el.closest('.state-row').classList.toggle('is-current',+el.dataset.state===n);
    }
    $('statePrev').hidden=!items['prev'+n];
   };
   select(chosen(id));
   for(const el of document.querySelectorAll('[data-state]'))el.onclick=()=>select(+el.dataset.state);
   for(const el of document.querySelectorAll('[data-quick]'))el.onclick=()=>{if(busy)return;select(+el.dataset.n);perform(el.dataset.quick,+el.dataset.n)};
   $('stateUndo').onclick=()=>perform('load',0);
   $('statePrev').onclick=()=>perform('load','prev'+chosen(id));
   $('stateBack').onclick=()=>Coop.active?UI.close(true):Personal.title();
   $('stateCloud').onclick=()=>KantoAccount.open();
  }catch(e){UI.toast(e?.message||'Los espacios rápidos requieren almacenamiento local.')}
 }
 return {menu,perform,update};
})();


(()=>{
 const shell=document.createElement('div');
 shell.id='advanceShell';
 const screen=$('screen'),pad=document.querySelector('.mobile-controls');
 screen.before(shell);
 shell.innerHTML=`<div class="hardware">
   <button id="stateSave" class="shoulder"><strong>L</strong><span>GUARDAR</span></button>
   <button id="stateLoad" class="shoulder"><span>CARGAR</span><strong>R</strong></button>
   <svg class="advance-case" aria-hidden="true" viewBox="0 0 1600 820" fill="none">
    <defs>
     <path id="caseOutline" d="M24 193 Q28 137 84 117 C200 82 225 12 379 12 L1221 12 C1375 12 1400 82 1516 117 Q1572 137 1576 193 Q1593 454 1573 631 Q1568 708 1478 728 C1370 751 1314 802 1198 802 L402 802 C286 802 230 751 122 728 Q32 708 27 631 Q7 454 24 193Z"/>
     <linearGradient id="advanceEdge" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#b3abed"/><stop offset=".38" stop-color="#6d64ad"/><stop offset=".85" stop-color="#423970"/><stop offset="1" stop-color="#372c61"/>
     </linearGradient>
     <linearGradient id="advanceFace" x1="0" y1="0" x2=".6" y2="1">
      <stop stop-color="#8e81d9"/><stop offset=".25" stop-color="#7367bf"/><stop offset=".52" stop-color="#675bb6"/><stop offset=".84" stop-color="#5d50a6"/><stop offset="1" stop-color="#51468f"/>
     </linearGradient>
     <linearGradient id="advanceRim">
      <stop stop-color="#aba8ad"/><stop offset=".022" stop-color="#e1e1e4"/><stop offset=".06" stop-color="#757383"/><stop offset=".094" stop-color="#4e457f"/><stop offset=".45" stop-color="#6b60a9"/><stop offset=".9" stop-color="#453976"/><stop offset=".94" stop-color="#9895a8"/><stop offset=".986" stop-color="#e0e0e3"/><stop offset="1" stop-color="#7b798a"/>
     </linearGradient>
     <radialGradient id="advanceLight" cx=".42" cy=".14" r=".9"><stop stop-color="#c5bcff" stop-opacity=".22"/><stop offset="1" stop-color="#978add" stop-opacity="0"/></radialGradient>
     <filter id="advanceGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".86" numOctaves="3" stitchTiles="stitch"/></filter>
     <path id="edgeLine" d="M34 191 Q36 145 85 128 C205 91 232 23 382 23 H1218 C1368 23 1395 91 1515 128 Q1564 145 1566 191"/>
    </defs>
    <use href="#caseOutline" transform="translate(0 16)" fill="url(#advanceRim)" stroke="#19142f" stroke-width="3"/>
    <use href="#caseOutline" transform="translate(0 8)" fill="url(#advanceEdge)" stroke="#32285c" stroke-width="2"/>
    <use href="#caseOutline" fill="url(#advanceEdge)" stroke="#4b407f" stroke-width="2"/>
    <use href="#caseOutline" transform="translate(5 4) scale(.99375 .982)" fill="url(#advanceFace)"/>
    <use href="#caseOutline" transform="translate(5 4) scale(.99375 .982)" fill="url(#advanceLight)"/>
    <clipPath id="advanceClip"><use href="#caseOutline"/></clipPath>
    <g clip-path="url(#advanceClip)"><rect width="1600" height="820" filter="url(#advanceGrain)" opacity=".09"/></g>
    <use href="#edgeLine" stroke="#e4ddff" stroke-width="2.4" opacity=".3"/>
    <path d="M36 178Q20 395 35 613Q39 699 125 717 M1564 178Q1580 395 1565 613Q1561 699 1475 717" stroke="#cbc6ff" stroke-width="3" stroke-linecap="round" opacity=".28"/>
   </svg>
   <div class="case-stamp">Kanto</div>
   <div class="advance-bezel"><div class="bezel-type"><b>GAME BOY</b> <span>ADVANCE</span></div></div>
   <div class="power-led"><i></i> POWER</div>
   <div class="speaker-grill">${'<i></i>'.repeat(5)}</div>
   <button id="stateButton" class="slot-key" title="Partidas rápidas" aria-label="Partidas rápidas">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-8h10v8"/><path d="M13 4v3"/></svg>
    <span>SLOT <b data-slot-no>1</b></span><i></i></button>
  </div>`;
 shell.append(screen,pad);
 const userIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
 const actions=document.querySelector('.top-actions');
 $('saveButton').title='Guardado normal en este navegador';
 $('saveButton').textContent='Guardar partida';
 const buttons=`<button id="topSlots" aria-label="Partidas rápidas" title="Partidas rápidas">${$('stateButton').innerHTML}</button>
   <button id="topAccount" title="Iniciar sesión · Partidas en la nube" aria-label="Iniciar sesión · Partidas en la nube">${userIcon}<span>Iniciar sesión</span></button>`;
 actions.insertAdjacentHTML('beforeend',buttons);
 const syncBadge=()=>{
  let known=false;
  try{known=!!localStorage.getItem('kanto-auth-v1')}catch{}
  const btn=$('topAccount');btn.classList.toggle('account-known',known);
  btn.title=known?'Mi cuenta · Partidas en la nube':'Iniciar sesión · Partidas en la nube';
  btn.setAttribute('aria-label',btn.title);btn.querySelector('span').textContent=known?'Mi cuenta':'Iniciar sesión';
 };
 syncBadge();
 window.addEventListener('storage',syncBadge);window.addEventListener('kanto-account-change',syncBadge);
 const account=()=>{
  if(Game.mode==='dialog'||Personal.pending()||Personal.changing||Personal.connecting||Coop.requestBusy||Coop.playback||['starter','learning','evolution','transfer','start-error','joining'].includes(UI.kind)&&UI.opened)return UI.toast('Completa la acción pendiente antes de abrir tu cuenta.');
  if(UI.opened&&UI.kind==='kanto-account')return;
  KantoAccount.open();
 };
 $('topAccount').onclick=account;
 $('stateButton').onclick=$('topSlots').onclick=()=>QuickSlots.menu();
 $('stateSave').onclick=()=>QuickSlots.perform('save');
 $('stateLoad').onclick=()=>QuickSlots.perform('load');
 const install=Personal.install;
 Personal.install=function(...args){const v=install.apply(this,args);QuickSlots.update();return v};
 QuickSlots.update();
 const shortcuts=document.createElement('span');shortcuts.className='state-shortcuts';
 shortcuts.innerHTML='<span><kbd>F2</kbd> Guardar</span><span><kbd>F4</kbd> Cargar</span>';
 document.querySelector('.underbar').insertBefore(shortcuts,document.querySelector('.time-tag'));
 const press=(b,on)=>b?.classList.toggle('hardware-pressed',on);
 function shortcut(e){
  if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  const k=e.key.toLowerCase(),up=e.type==='keyup';
  if(k==='f2'||k==='f4'){
   if(UI.opened&&UI.kind==='kanto-account')return;
   e.preventDefault();e.stopImmediatePropagation();
   const save=k==='f2';
   press($(save?'stateSave':'stateLoad'),!up);
   if(!up&&!e.repeat)QuickSlots.perform(save?'save':'load');return;
  }
  const dir={w:'up',arrowup:'up',s:'down',arrowdown:'down',a:'left',arrowleft:'left',d:'right',arrowright:'right'}[k];
  const button=dir?document.querySelector('.dpad [data-dir="'+dir+'"]'):({z:'.action-pad [data-action="confirm"]',x:'.action-pad .b',m:'#advanceShell [data-action="select"]',enter:'#startButton'})[k];
  if(button)press(dir?button:document.querySelector(button),!up);
  if(!up&&['enter',' '].includes(k)&&e.target.closest?.('#topAccount,#topSlots,.hardware button,.touch-center button'))e.stopImmediatePropagation();
 }
 window.addEventListener('keydown',shortcut,true);window.addEventListener('keyup',shortcut,true);
 window.addEventListener('blur',()=>document.querySelectorAll('.hardware-pressed').forEach(b=>press(b,false)));
})();
