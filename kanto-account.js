/* Supabase Auth + private save slots. Loaded on demand so offline play never depends on Auth. */
const KantoAccount=(()=>{
 const config={"url":"https://pxselkvhjlskeiitpjsp.supabase.co","key":"sb_publishable_M5gw3Q8TLIkUFU7D1msaNw_v9oSAcpk","sri":"sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV"};
 const sdk='./vendor/supabase-2.120.0.js';
 const recoveryKey='KANTO_RECOVERY_V1',backupKey='KANTO_BEFORE_CLOUD_V1';
 const enabled=!!config?.url&&/^sb_publishable_/.test(config.key);
 const fields='slot,revision,updated_at,save';
 let client,loading,generation=0,busy=false,owner=null,rows=[];
 const accountOpen=()=>UI.opened&&UI.kind==='kanto-account';
 const active=t=>accountOpen()&&generation===t;
 const redirect=()=>location.origin+location.pathname;
 const authError=error=>{
  if(error?.code==='invalid_credentials')return 'Revisa el correo y la contraseña.';
  if(error?.code==='email_not_confirmed')return 'Confirma tu correo antes de entrar. Revisa también el correo no deseado.';
  if(error?.code==='weak_password')return 'Elige una contraseña más larga con letras y números.';
  if(error?.code==='same_password')return 'Elige una contraseña diferente de la anterior.';
  if(error?.code==='23505'||error?.code==='stale')return 'La partida cambió en otro dispositivo. Actualiza la lista y compara los avances antes de guardar.';
  if(error?.code==='42501'||error?.code==='PGRST303'||error?.code==='PGRST301')return 'La sesión dejó de ser válida. Vuelve a iniciar sesión.';
  if(error?.status===429)return 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.';
  if(error?.code==='email_address_not_authorized'||error?.code==='unexpected_failure')return 'El servicio no pudo enviar el correo. Inténtalo más tarde o consulta al administrador.';
  if(error?.code==='validation_failed')return 'Revisa los datos ingresados.';
  if(error?.local)return error.message;
  return 'No se pudo conectar con la nube. Comprueba tu conexión. Tu partida local sigue disponible.';
 };
 function problem(message,code){return Object.assign(new Error(message),{local:true,code})}
 function init(){
  if(client)return Promise.resolve(client);
  if(!enabled)throw problem('Las cuentas aún no están disponibles.');
  if(!loading)loading=new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   const timer=setTimeout(()=>fail(),14000);
   const fail=()=>{clearTimeout(timer);loading=null;script.remove();reject(problem('No se pudieron cargar las cuentas. Comprueba tu conexión e inténtalo de nuevo.'))};
   script.src=sdk;script.async=true;script.integrity=config.sri;script.crossOrigin='anonymous';
   script.onerror=fail;
   script.onload=()=>{
    clearTimeout(timer);
    try{
     client=window.supabase.createClient(config.url,config.key,{
      auth:{storageKey:'kanto-auth-v1',flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:true},
      global:{fetch:(url,opts={})=>fetch(url,{...opts,cache:'no-store',signal:opts.signal&&AbortSignal.any?AbortSignal.any([opts.signal,AbortSignal.timeout(18000)]):opts.signal||AbortSignal.timeout(18000)})}
     });
     client.auth.onAuthStateChange((ev,s)=>{
      if(typeof window.CustomEvent==='function')window.dispatchEvent(new window.CustomEvent('kanto-account-change'));
      if(owner&&s?.user?.id!==owner.id&&['SIGNED_OUT','SIGNED_IN','TOKEN_REFRESHED'].includes(ev)){
       owner=null;rows=[];
       if(accountOpen()){generation++;busy=false;login('login','La sesión cambió. Inicia sesión de nuevo.')}
      }
     });
     resolve(client);
    }catch{fail()}
   };
   document.head.appendChild(script);
  });
  return loading;
 }
 function status(message,issue=false){
  const el=$('acctNote');if(!el)return;
  el.textContent=message;el.classList.toggle('acct-error',issue);
 }
 function screen(title,body,tag='CUENTA DE ENTRENADOR'){
  generation++;busy=false;
  UI.open('kanto-account',UI.top(title,tag,false)+'<div class="acct">'+body+
   '<p class="acct-note" aria-live="polite" role="status" id="acctNote"></p><footer><button type="button" class="ghost" id="acctBack">Volver al juego</button></footer></div>');
  $('acctBack').onclick=back;
 }
 function back(){generation++;busy=false;if(Coop.active)UI.close(true);else Personal.title()}
 async function run(label,fn){
  if(busy)return;
  busy=true;const t=generation;
  const buttons=[...document.querySelectorAll('.acct button:not(#acctBack)')].filter(b=>!b.disabled);
  for(const b of buttons)b.disabled=true;
  status(label);
  try{await fn(t)}
  catch(e){if(active(t)){if(owner&&['stale','23505'].includes(e?.code))dashboard();status(authError(e),true)}}
  finally{if(active(t)){busy=false;for(const b of buttons)b.disabled=false}}
 }
 function open(){
  screen('Tus partidas','<p>Entra con la misma cuenta desde el teléfono o el computador.</p><button id="acctRetry">Volver a intentar</button>');
  $('acctRetry').onclick=open;
  run('Comprobando tu sesión…',async t=>{
   const api=await init();
   if(!active(t))return;
   const {data,error}=await api.auth.getSession();if(error)throw error;
   if(!active(t))return;
   if(!data.session){owner=null;rows=[];login();return}
   await enter(t);
  })
 }
 const input=(id,label,type,auto)=>`<label for="${id}">${label}<input id="${id}" type="${type}" autocomplete="${auto}" required ${type==='email'?'autocapitalize="none" spellcheck="false" maxlength="254"':'minlength="8" maxlength="128"'}></label>`;
 function login(mode='login',message='',email=''){
  const sign=mode==='register',reset=mode==='recover',change=mode==='change';
  const title=sign?'Crear cuenta':reset?'Recuperar contraseña':change?'Elige otra contraseña':'Iniciar sesión';
  const hint=reset?'Abre el enlace en este mismo navegador para cambiar la contraseña.':change?'Usa al menos ocho caracteres.':'Guarda hasta tres partidas en la nube para continuar en otro dispositivo.';
  screen(title,`<p>${hint}</p><form id="acctForm">
  ${change?'':input('acctEmail','Correo electrónico','email','email')}
  ${reset?'':input('acctPass',sign||change?'Contraseña · mínimo 8 caracteres':'Contraseña','password',sign||change?'new-password':'current-password')}
  ${sign||change?input('acctCheck','Repite la contraseña','password','new-password'):''}
  <div class="acct-actions"><button class="primary" type="submit">${reset?'Enviar enlace':change?'Actualizar contraseña':sign?'Crear cuenta':'Entrar'}</button>
  ${mode==='login'?'<button type="button" id="acctNew">Crear cuenta</button>':'<button type="button" id="acctExisting">Iniciar sesión</button>'}</div>
  </form>${mode==='login'?'<button id="acctRecovery" class="acct-link">Olvidé mi contraseña</button>':''}`);
  const address=()=>$('acctEmail')?.value.trim();
  if($('acctEmail'))$('acctEmail').value=email;
  if($('acctNew'))$('acctNew').onclick=()=>login('register','',address());
  if($('acctRecovery'))$('acctRecovery').onclick=()=>login('recover','',address());
  if($('acctExisting'))$('acctExisting').onclick=()=>login('login','',address());
  status(message);
  $('acctForm').onsubmit=e=>{
   e.preventDefault();const email=address(),password=$('acctPass')?.value;
   if((sign||change)&&password!==$('acctCheck').value)return status('Las contraseñas deben coincidir.',true);
   run('Un momento…',async t=>{
    const api=await init();if(!active(t))return;
    let response;
    if(reset){
     localStorage.setItem(recoveryKey,String(Date.now()));
     response=await api.auth.resetPasswordForEmail(email,{redirectTo:redirect()});
    }else if(change)response=await api.auth.updateUser({password});
    else if(sign){localStorage.removeItem(recoveryKey);response=await api.auth.signUp({email,password,options:{emailRedirectTo:redirect()}})}
    else response=await api.auth.signInWithPassword({email,password});
    if(!active(t))return;
    if(response.error)throw response.error;
    if(reset)return login('login','Si tienes cuenta, revisa tu correo y abre el enlace en este navegador.',email);
    if(sign&&!response.data.session)return login('login','Revisa tu correo. Si recibiste un enlace de confirmación, ábrelo antes de entrar.',email);
    await enter(t,change?'Contraseña actualizada.':'');
   });
  };
 }
 async function enter(t,notice=''){
  const {data,error}=await client.auth.getUser();
  if(!active(t))return;
  if(error||!data.user){owner=null;rows=[];return login('login','No se pudo verificar la sesión. Vuelve a entrar.')}
  owner={id:data.user.id,email:data.user.email};
  await refresh(t,notice);
 }
 function verify(t,id){if(!active(t)||owner?.id!==id)throw problem('La sesión cambió.')}
 async function refresh(t,notice){
  const id=owner.id;
  const {data,error}=await client.from('kanto_saves').select(fields).eq('owner_id',id).order('slot');
  verify(t,id);
  if(error){dashboardError(error);return}
  rows=data;dashboard(notice);
 }
 function dashboardError(error){
  screen('Tus partidas','<p>No pudimos cargar tus espacios. Puedes seguir jugando en este navegador.</p><div class="acct-actions"><button id="acctRetry">Reintentar</button><button id="acctLogout">Cerrar sesión</button></div>');
  status(authError(error),true);$('acctRetry').onclick=open;$('acctLogout').onclick=logout;
 }
 function logout(){
  run('Cerrando sesión…',async t=>{
   const {error}=await client.auth.signOut({scope:'local'});
   if(error)throw error;
   if(active(t)){owner=null;rows=[];login('login','Sesión cerrada. La partida de este navegador sigue aquí.')}
  })
 }


 function describe(game){
  const m=game?.portable?.trainer;if(!m)return 'Sin partida';
  const count=Array.from({length:8},(_,i)=>!!m.progress?.['badge'+(i+1)]).filter(Boolean).length;
  const level=Math.max(0,...(Array.isArray(m.party)?m.party.slice(0,6):[]).map(p=>Number(p?.level)||0));
  return esc(String(m.name||'Entrenador').slice(0,16))+' · '+(m.progress?.champion?'Campeón':count+' de 8 medallas')+' · Nv. '+level;
 }
 function stamp(d){
  return d&&Number.isFinite(Date.parse(d))?esc(new Date(d).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short'})):'';
 }
 function current(){return Coop.active?Personal.record:Personal.read()}
 function locked(r){
  if(Personal.pending()||Personal.changing||Personal.connecting||Coop.requestBusy||Coop.flight||Coop.queue?.length)return 'Termina la conexión o el movimiento antes de cambiar de partida.';
  if(r?.mode==='online'||Coop.active&&Personal.mode==='online')return 'Elige «Guardar y seguir solo» antes de usar la nube.';
  if(Coop.playback||Coop.active&&Personal.engine?.activeBattle)return 'Termina el combate antes de usar la nube.';
  if(!Coop.active&&r?.local){
   try{if(new PersonalEngine.LocalGame(null,r.local).activeBattle)return 'Termina el combate antes de usar la nube.'}
   catch{return 'Revisa la partida local antes de usar la nube.'}
  }
  return '';
 }
 function previous(){try{return JSON.parse(localStorage.getItem(backupKey))}catch{return null}}
 function dashboard(notice=''){
  const local=current(),reason=locked(local),old=previous();
  const cards=[1,2,3].map(slot=>{
   const row=rows.find(r=>r.slot===slot);
   return `<li><div><small>ESPACIO ${slot}${row?' · '+stamp(row.updated_at):''}</small><b>${row?describe(row.save):'Libre'}</b></div>
    <div class="acct-actions">${row?`<button data-load="${slot}" ${reason?'disabled':''}>Cargar</button>`:''}
    ${local?`<button data-write="${slot}" ${reason?'disabled':''}>${row?'Actualizar':'Guardar aquí'}</button>`:''}</div></li>`;
  }).join('');
  screen('Mis partidas',`<div class="acct-head"><span>${esc(owner.email||'Cuenta de Kanto')}</span><button id="acctLogout">Cerrar sesión</button></div>
   <section class="acct-here"><small>EN ESTE NAVEGADOR</small><b>${describe(local)}</b>
    <p>${reason||(!local?'Crea un entrenador desde el inicio o carga una partida de la nube.':'Guarda aquí tu avance antes de cambiar de dispositivo. La nube se actualiza manualmente.')}</p>
   </section><ol>${cards}</ol>
   <div class="acct-actions"><button id="acctRefresh">Actualizar lista</button>${old&&!reason?'<button id="acctUndo">Recuperar copia local</button>':''}</div>
   <p class="acct-help">Solo para Kanto. Al cerrar sesión, la partida local permanece en este navegador.</p>`,'NUBE DE KANTO');
  status(notice);
  $('acctLogout').onclick=logout;$('acctRefresh').onclick=open;
  if($('acctUndo'))$('acctUndo').onclick=()=>confirm('undo',0);
  document.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>confirm('load',+b.dataset.load));
  document.querySelectorAll('[data-write]').forEach(b=>b.onclick=()=>confirm('write',+b.dataset.write));
 }
 function validate(record){
  Personal.requireEngine();
  if(!/^[a-f0-9]{36}$/.test(record?.key||''))throw problem('La partida no tiene una identidad válida.');
  try{
   const portable=PersonalEngine.validatePortable(record.portable);
   new PersonalEngine.LocalGame(portable).state();
   return {key:record.key,portable};
  }catch{throw problem('La partida es incompatible o está dañada. Conservamos tu partida actual.')}
 }
 function conflict(){return problem('El espacio ha cambiado.','stale')}
 async function put(id,slot,row,save){
  const table=client.from('kanto_saves');
  const stmt=row?table.update({save}).eq('owner_id',id).eq('slot',slot).eq('revision',row.revision)
                :table.insert({owner_id:id,slot,save});
  const {error,data}=await stmt.select(fields);
  if(error)throw error;
  if(data?.length!==1)throw conflict();
  return data[0];
 }
 function confirm(action,slot){
  const row=rows.find(r=>r.slot===slot),write=action==='write',undo=action==='undo',local=current();
  const source=write?local:undo?previous():row?.save;
  const before=localStorage.getItem(Personal.storage),id=owner.id;
  const info=write?(row?'Reemplazarás el avance de este espacio en la nube.':'Crearás una copia privada en tu cuenta.')+
    ' Incluye el equipo, los objetos, la historia y la identidad de tu entrenador para jugar con amigos.':
    (local?'Guardaremos la partida actual como copia local antes de cambiar. Puedes recuperarla desde Mis partidas.':'Se guardará una copia en este navegador.');
  screen(write?'Guardar en la nube':undo?'Recuperar copia local':'Cargar de la nube',
   `<section class="acct-here"><small>${write?'DESDE ESTE NAVEGADOR':undo?'COPIA LOCAL':'DESDE EL ESPACIO '+slot}</small><b>${describe(source)}</b></section>
   ${write&&row||!write&&local?`<p>${write?'En la nube':'En este navegador'} · ${describe(write?row.save:local)}</p>`:''}
   <p>${info}</p><div class="acct-actions"><button class="primary" id="acctOK">${write?row?'Reemplazar espacio '+slot:'Guardar en espacio '+slot:'Cargar y continuar'}</button><button id="acctCancel">Cancelar</button></div>`,undo?'RESPALDO':('ESPACIO '+slot+' DE 3'));
  $('acctCancel').onclick=()=>dashboard();
  $('acctOK').onclick=()=>run(write?'Guardando en la nube…':'Validando la partida…',async t=>{
   const check=()=>{
    verify(t,id);
    const reason=locked(current());if(reason)throw problem(reason);
    if(before!==localStorage.getItem(Personal.storage))throw problem('La partida local ha cambiado. Vuelve a comparar antes de continuar.');
   };
   check();
   const {data,error}=await client.auth.getUser();
   if(error||data?.user?.id!==id)throw problem('Vuelve a iniciar sesión con tu cuenta.');
   check();
   if(write){
    if(Coop.active&&!Personal.persist())throw problem('No pudimos guardar tu progreso en este navegador.');
    const snapshot=validate(current());
    const fresh=await put(id,slot,row,snapshot);
    verify(t,id);rows=[...rows.filter(r=>r.slot!==slot),fresh];
    dashboard('Partida guardada en el espacio '+slot+'. Ya puedes abrirla en otro dispositivo.');
    return;
   }
   let record=source;
   if(!undo){
    const result=await client.from('kanto_saves').select(fields).eq('owner_id',id).eq('slot',slot).eq('revision',row.revision);
    if(result.error)throw result.error;
    if(result.data?.length!==1)throw conflict();
    record=result.data[0].save;
   }
   check();
   const next={format:'kanto-player',version:1,mode:'solo',...validate(record)};
   try{
    if(before)localStorage.setItem(backupKey,before);
    localStorage.setItem(Personal.storage,JSON.stringify(next));
   }catch{throw problem('No hay espacio para conservar la copia local. Descarga tu partida antes de continuar.')}
   await Personal.resume(next);
   if(Personal.saveError)return;
   if(!Coop.active||Personal.record!==next)return;
   if(!UI.opened)UI.toast(undo?'Copia local recuperada.':'Partida de la nube cargada.');
  });
 }
 function callback(){
  if(!enabled)return;
  const url=new URL(location.href),code=url.searchParams.get('code');
  if(!code||!localStorage.getItem('kanto-auth-v1-code-verifier'))return;
  url.searchParams.delete('code');history.replaceState(null,'',url.pathname+url.search+url.hash);
  const recover=Number(localStorage.getItem(recoveryKey))>Date.now()-3600000;
  localStorage.removeItem(recoveryKey);
  screen('Confirmar correo','<p>Estamos verificando el enlace de tu cuenta.</p>');
  run('Comprobando…',async t=>{
   const api=await init();if(!active(t))return;
   const {error}=await api.auth.exchangeCodeForSession(code);
   if(!active(t))return;
   if(error)throw problem('El enlace venció o se abrió en otro navegador. Solicita otro desde Iniciar sesión.');
   if(recover)return login('change');
   await enter(t,'Correo confirmado.');
  });
 }
 return {enabled,open,callback};
})();

if(KantoAccount.enabled&&location.search.includes('code='))setTimeout(()=>{try{KantoAccount.callback()}catch{UI.toast('No se pudo verificar el enlace de correo.')}},0);
