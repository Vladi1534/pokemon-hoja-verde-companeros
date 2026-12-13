/* Services stay inside the game screen. Prices and outcomes are server-owned. */
const TrainerServices={
 footer(back='Volver al juego'){return `<div class="hg-menu-footer"><span>₽ ${Coop.state.trainer.money.toLocaleString('es-CL')}</span><button data-action="close">${back}</button></div>`;},
 open(dialog){const n=Game.map.npcs.find(n=>n.id===dialog.npc);if(!n)return;if(dialog.service==='nature')this.nature(n);if(dialog.service==='casino')this.casino(n);if(dialog.service==='tutor')this.teach(null,n);if(dialog.service==='drinks')this.drinks(n);},
 nature(n,uid=null,nature=null){
  const t=Coop.state.trainer,mon=t.party.find(m=>m.uid===uid)||t.party.find(m=>!m.eggSteps);if(!mon)return UI.toast('Trae un Pokémon que haya nacido.');
  const choices=PersonalEngine.natureAdvice(mon).ranked,selected=nature||mon.nature,preview=PersonalEngine.naturePreview(mon,selected),labels={hp:'PS',atk:'Ataque',def:'Defensa',spa:'At. especial',spd:'Def. especial',spe:'Velocidad'};
  UI.open('nature-clinic',UI.top('Enfermera Iris','CONSULTA DE NATURALEZAS')+`<div class="service-intro"><span class="service-emblem">✚</span><p>Un cambio de carácter, el mismo compañero.<small>Conserva nivel, experiencia, IV, EV, habilidad y movimientos.</small></p></div><div class="clinic-team">${t.party.filter(m=>!m.eggSteps).map(m=>`<button data-clinic-mon="${m.uid}" aria-pressed="${m.uid===mon.uid}">${HGInterface.monImage(m)}<span>${esc(m.name)}</span></button>`).join('')}</div><div class="nature-controls"><label>Nueva naturaleza<select id="clinicNature">${choices.map(c=>`<option value="${c.id}" ${c.id===selected?'selected':''}>${esc(c.name)}${c.id===mon.nature?' · actual':''}</option>`).join('')}</select></label><p>${esc(preview.description)}</p></div><div class="nature-comparison">${Object.entries(labels).map(([key,label])=>`<div class="${preview.after[key]>preview.before[key]?'nature-up':preview.after[key]<preview.before[key]?'nature-down':''}"><span>${label}</span><b>${preview.before[key]} <i>→</i> ${preview.after[key]}</b></div>`).join('')}</div><div class="clinic-checkout"><span>Tratamiento <b>₽ ${preview.price.toLocaleString('es-CL')}</b></span><button id="clinicApply" class="primary" ${mon.nature===selected||t.money<preview.price||mon.pending.length?'disabled':''}>Confirmar cambio</button></div>${mon.pending.length?'<p>Resuelve primero los aprendizajes pendientes de este Pokémon.</p>':''}${this.footer()}`);
  document.querySelectorAll('[data-clinic-mon]').forEach(b=>b.onclick=()=>this.nature(n,b.dataset.clinicMon));$('clinicNature').onchange=()=>this.nature(n,mon.uid,$('clinicNature').value);
  $('clinicApply').onclick=async()=>{if(await Coop.action('nature_change',{npc:n.id,mon:mon.uid,nature:selected})){Audio.effect('heal');this.nature(n,mon.uid,selected);}};
 },
 percent(chance){return (100*chance).toLocaleString('es-CL',{minimumFractionDigits:chance===1?0:2,maximumFractionDigits:2})+' %';},
 shop(n,key=null){
  const stock=PersonalEngine.shopStock(n),size=5,pages=Math.ceil(stock.length/size);
  const selected=stock.includes(key)?key:stock[0],page=Math.floor(stock.indexOf(selected)/size);
  const list=stock.slice(page*size,page*size+size),catalog=Coop.state.catalog;
  const title=PersonalEngine.shopTitles[n.data?.stock]||'Objetos de viaje';
  const money=v=>'₽ '+v.toLocaleString('es-CL');
  const icon=k=>{
   const art=HGInterface.image('items',k);
   if(!art.includes('hg-placeholder'))return art;
   if(k==='superrepel')return HGInterface.image('items','repel');
   return HGInterface.image('pockets',catalog[k].pocket||'items');
  };
  UI.open('department-shop',CartridgeScreens.head('Tienda','<span id="shopCash"></span>')+`
   <div class="mart-section">
    <b>${esc(title)}</b>
    ${pages>1?`<button id="shopPrev" aria-label="Página anterior" ${page?'':'disabled'}>◀</button><span>${page+1} / ${pages}</span><button id="shopNext" aria-label="Página siguiente" ${page+1<pages?'':'disabled'}>▶</button>`:''}
   </div>
   <div class="cart-bag-list mart-stock" role="group" aria-label="Artículos en venta">
    ${list.map(k=>`<button data-stock="${k}" aria-pressed="${k===selected}">
      <i class="cart-list-arrow" aria-hidden="true">▶</i>${icon(k)}<b>${esc(catalog[k].name)}</b><span>${money(catalog[k].price)}</span>
    </button>`).join('')}
    ${Array.from({length:size-list.length},()=>'<div class="cart-bag-empty" aria-hidden="true">—</div>').join('')}
   </div>
   <section class="cart-bag-description mart-info" aria-live="polite">
    <div id="shopIcon"></div><section><strong id="shopName"></strong><p id="shopDetail"></p></section>
   </section>
   <footer class="cart-bag-footer mart-footer">
    <div class="mart-qty">
     <button id="shopLess" aria-label="Quitar uno">−</button>
     <select id="shopQuantity" aria-label="Cantidad"></select>
     <button id="shopMore" aria-label="Agregar uno">+</button>
    </div>
    <button id="shopBuy" class="primary"><span id="shopAction">Comprar</span><b id="shopTotal"></b></button>
    <button data-action="close">Salir</button>
   </footer>`);
  const buy=$('shopBuy'),qty=$('shopQuantity'),less=$('shopLess'),more=$('shopMore');
  const buttons=[...$('modal').querySelectorAll('[data-stock]')];
  let current=selected,limit=0,busy=false;
  const total=()=>{
   const count=Number(qty.value),amount=count*catalog[current].price;
   less.disabled=busy||count<=1;more.disabled=busy||count>=limit;qty.disabled=busy||limit<=1;
   buy.disabled=busy||!count||count>limit;
   $('shopTotal').textContent=money(amount);
   $('shopAction').textContent=busy?'Comprando…':limit?'Comprar':(Coop.state.trainer.bag[current]||0)>=9999?'Sin espacio':'Falta dinero';
  };
  const show=k=>{
   current=k;
   const t=Coop.state.trainer,i=catalog[k],owned=t.bag[k]||0;
   limit=Math.max(0,Math.min(99,9999-owned,Math.floor(t.money/i.price)));
   $('shopCash').textContent=money(t.money);
   buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stock===k)));
   $('shopName').textContent=i.name+' · En mochila ×'+owned;
   $('shopIcon').innerHTML=icon(k);
   $('shopDetail').textContent=HGInterface.description.call({battle:null},{...i,key:k});
   qty.innerHTML=Array.from({length:Math.max(1,limit)},(_,j)=>`<option value="${j+1}">×${j+1}</option>`).join('');
   total();
  };
  for(const b of buttons)b.onclick=()=>{if(!busy&&current!==b.dataset.stock){Audio.effect('menu');show(b.dataset.stock);}};
  if(pages>1){
   $('shopPrev').onclick=()=>{if(!busy)this.shop(n,stock[(page-1)*size]);};
   $('shopNext').onclick=()=>{if(!busy)this.shop(n,stock[(page+1)*size]);};
  }
  qty.onchange=total;
  less.onclick=()=>{qty.selectedIndex--;total();};
  more.onclick=()=>{qty.selectedIndex++;total();};
  buy.onclick=async()=>{
   if(busy||buy.disabled)return;
   busy=true;total();
   try{
    if(await Coop.action('buy',{npc:n.id,item:current,qty:Number(qty.value)}))Audio.effect('item');
   }finally{
    busy=false;
    if(buy.isConnected&&UI.opened)show(current);
   }
  };
  show(selected);
  clearTimeout(UI.focusTimer);
  buttons.find(b=>b.dataset.stock===selected)?.focus({preventScroll:true});
 },
 teach(item,n=null,uid=null){
  const id=n?n.data.move:item.teach,t=Coop.state.trainer,mon=t.party.find(m=>m.uid===uid),name=n?'Contraataque':item.name;
  const send=async(q,slot)=>{const result=await Coop.action('teach_move',{mon:q.uid,slot,...n?{npc:n.id}:{item:item.key}});if(result){Audio.effect('level');Coop.mon(q.uid);}};
  UI.open('move-school',UI.top('Aprender un movimiento',name)+`<p>${n?'Este tutor puede enseñar su movimiento una sola vez.':item.reusable?'Esta MO es reutilizable. Elige un compañero compatible; si conoce cuatro movimientos, tú eliges cuál olvidar.':'La MT se consume al aprender. Puedes cancelar sin gastarla.'}</p>${mon?`<h3>¿Qué movimiento olvidará ${esc(mon.name)}?</h3><div class="hg-party-list">${mon.moves.map((m,i)=>`<button data-forget="${i}"><span><b>${esc(m.name)}</b><small>${m.pp}/${m.maxpp} PP</small></span></button>`).join('')}</div>`:`<div class="hg-party-list">${t.party.map(m=>`<button data-learner="${m.uid}" ${!PersonalEngine.canTeach(m,id,!!n)||m.pending.length?'disabled':''}>${HGInterface.monImage(m)}<span><b>${esc(m.name)}</b><small>${PersonalEngine.canTeach(m,id,!!n)?'Puede aprender':'No compatible o ya lo conoce'}</small></span></button>`).join('')}</div>`}${this.footer('Cancelar')}`);
  document.querySelectorAll('[data-learner]').forEach(b=>b.onclick=()=>{const q=t.party.find(m=>m.uid===b.dataset.learner);q.moves.length<4?send(q,null):this.teach(item,n,q.uid);});document.querySelectorAll('[data-forget]').forEach(b=>b.onclick=()=>send(mon,+b.dataset.forget));
 },
 casino(n,result=null){
  const t=Coop.state.trainer,mode=n.data.service,has=!!t.bag.coin_case;
  let body=!has?'<p>Necesitas un Monedero. Un cliente del restaurante de Azulona puede darte uno.</p>':mode==='coins'?'<p>Compra solo las fichas que quieras utilizar. También sirven para canjear premios sin jugar.</p><div class="save-options"><button data-coins="50">50 fichas · ₽1.000</button><button data-coins="500">500 fichas · ₽10.000</button></div>':mode==='slots'?`<div class="casino-machine"><div class="slot-reels" aria-label="Resultado">${(result?.symbols||['7','★','BAR']).map(v=>`<span>${v}</span>`).join('')}</div><p id="slotResult" role="status">${esc(result?.text||'Tres símbolos. Una línea. Una tirada cuesta 3 fichas.')}</p><button id="slotSpin" class="primary" ${t.coins<3?'disabled':''}>Jugar · 3 fichas</button><details><summary>Premios y reglas</summary><p>777: 300 · BAR: 50 · ★★★: 20 · ●●●: 10 · ♥♥: 3 fichas. Es una adaptación simplificada de las tragaperras. El resultado es aleatorio; no hay compra con dinero real.</p></details></div>`:`<div class="prize-list">${PersonalEngine.casinoPrizes[n.data.prizeGroup].map(p=>`<button data-prize="${p.key}" ${t.coins<p.coins?'disabled':''}>${p.species?`<img src="${ASSETS.front[p.species]}" alt="">`:HGInterface.image('items',p.key)}<span><b>${esc(p.species?SPECIES[p.species].name:Coop.state.catalog[p.key].name)}</b><small>${p.species?'Nivel '+p.level+' · equipo o PC':'Se guarda en la mochila'}</small></span><strong>${p.coins.toLocaleString('es-CL')} fichas</strong></button>`).join('')}</div>`;
  UI.open('game-corner',UI.top(n.name,'CASINO DE AZULONA')+`<div class="casino-wallet"><span>◉ Monedero</span><b>${(t.coins||0).toLocaleString('es-CL')} / 9.999</b></div>${body}${this.footer()}`);
  document.querySelectorAll('[data-coins]').forEach(b=>b.onclick=async()=>{if(await Coop.action('casino_buy',{npc:n.id,qty:+b.dataset.coins}))this.casino(n);});
  document.querySelectorAll('[data-prize]').forEach(b=>b.onclick=()=>{const p=PersonalEngine.casinoPrizes[n.data.prizeGroup].find(p=>p.key===b.dataset.prize);UI.ask('Canjear premio',`Se gastarán ${p.coins} fichas de tu Monedero.`,[{label:'Canjear',fn:async()=>{await Coop.action('casino_prize',{npc:n.id,prize:p.key});this.casino(n);}},{label:'Volver',fn:()=>this.casino(n)}]);});
  if($('slotSpin'))$('slotSpin').onclick=async()=>{$('slotSpin').disabled=true;document.querySelector('.slot-reels').classList.add('spinning');const r=await Coop.action('casino_spin',{npc:n.id});setTimeout(()=>{if(UI.kind==='game-corner'){this.casino(n,r?.dialog);if(r?.dialog?.prize)Audio.effect('item');}},750);};
 },
 drinks(n){UI.open('drink-gift',UI.top('Una bebida por una MT','NIÑA DE LA AZOTEA')+`<p>Cada regalo puede conseguirse una vez.</p><div class="save-options">${[['freshwater','tm16'],['sodapop','tm20'],['lemonade','tm33']].map(([key,reward])=>`<button data-drink="${key}" ${!Coop.state.trainer.bag[key]?'disabled':''}>${esc(Coop.state.catalog[key].name)} → ${esc(Coop.state.catalog[reward].name)}</button>`).join('')}</div>${this.footer()}`);document.querySelectorAll('[data-drink]').forEach(b=>b.onclick=async()=>{await Coop.action('give_drink',{npc:n.id,item:b.dataset.drink});this.drinks(n);});},
 async bicycle(){if(Game.mode!=='world'||UI.opened)return;Input.clear();await Coop.action('bicycle');},
 update(){const button=$('bikeButton');if(button){button.hidden=!Coop.active||!Coop.state?.trainer.bag.bicycle||Game.mode!=='world';button.textContent=Coop.state?.trainer.cycling?'A pie · B':'Bici · B';button.setAttribute('aria-pressed',String(!!Coop.state?.trainer.cycling));}}
};
(()=>{
 const action=Coop.action,apply=Coop.apply,use=HGInterface.use,entries=HGInterface.entries,description=HGInterface.description,canUse=Immersion.canUse;
 Coop.action=async function(name,args={}){const r=await action.call(this,name,args);if(name==='quest'&&r?.dialog?.service)TrainerServices.open(r.dialog);TrainerServices.update();return r;};
 Coop.shop=n=>TrainerServices.shop(n);
 Coop.apply=function(data,initial){const r=apply.call(this,data,initial);TrainerServices.update();return r;};
 HGInterface.entries=function(){return entries.call(this).map(i=>i.key==='bicycle'?{...i,passive:false}:i);};
 HGInterface.description=function(i){
  if(i?.rate){
   const v=this.battle?.you,chance=v?.capture?.[i.key],info=v?.captureInfo;
   if(i.key==='masterball')return 'Captura garantizada (100 %) en encuentros salvajes.';
   const factor='×'+i.rate.toLocaleString('es-CL');
   if(chance===undefined)return ({
    ball:'Factor de captura ×1. La Ball básica para Pokémon salvajes.',
    superball:'Factor de captura ×1,5. Mejora la captura frente a la Poké Ball.',
    ultraball:'Factor de captura ×2. Es la más eficaz de las tres que venden en tiendas.'
   })[i.key]||description.call(this,i);
   const pct=TrainerServices.percent,detail=info?.balls[i.key];
   const first='Factor '+factor+' · Captura '+pct(chance);
   if(!detail)return first;
   const status=({par:'Parálisis ×1,5',psn:'Veneno ×1,5',tox:'Veneno grave ×1,5',brn:'Quemadura ×1,5',slp:'Sueño ×2',frz:'Congelación ×2'})[info.status];
   const hp='PS '+info.hp+'/'+info.maxhp+' · '+(status||'Sin estado');
   const before=status?'Sin estado '+pct(detail.noStatus):'Con PS completos '+pct(detail.healthy);
   const tip=detail.bestHP?'Bajar más los PS ya no ayuda.':'Menos PS mejoran la captura.';
   return ['Ball '+factor+' · '+hp,'Captura '+pct(chance)+' ('+before.toLowerCase()+')',chance===1?'Captura segura.':tip].join('\n');
  }
  if(i?.key==='coin_case')return `${description.call(this,i)} Tienes ${Coop.state.trainer.coins||0} fichas.`;
  return description.call(this,i);
 };
 HGInterface.use=async function(i,b){
  if(i?.key==='bicycle'){UI.close(true);return TrainerServices.bicycle();}
  if(i?.teach){if(b)return UI.toast('Las MT se usan fuera del combate.');return TrainerServices.teach(i);}
  if(i?.held){if(b)return UI.toast('Equipa objetos fuera del combate.');UI.open('equip-item',UI.top('Equipar objeto',i.name)+`<div class="hg-party-list">${Coop.state.trainer.party.filter(m=>!m.eggSteps).map(m=>`<button data-equip="${m.uid}">${this.monImage(m)}<span><b>${esc(m.name)}</b><small>${m.heldItem?esc(Coop.state.catalog[m.heldItem].name)+' · se devuelve a la mochila':'Sin objeto equipado'}</small></span></button>`).join('')}</div>`);document.querySelectorAll('[data-equip]').forEach(el=>el.onclick=async()=>{if(await Coop.action('equip_item',{mon:el.dataset.equip,item:i.key}))this.bag();});return;}
  if(i?.boost||i?.volatile||i?.sideCondition||i?.escape||i?.volatileCure){if(!b)return UI.toast('Este objeto se usa durante el combate.');UI.close(true);return Coop.action('battle_item',{battle:b.id,turn:b.turn,item:i.key,mon:b.you.team.find(m=>m.active)?.uid});}
  if(i?.vitamin&&b)return UI.toast('Las vitaminas se usan fuera del combate.');
  return use.call(this,i,b);
 };
 Immersion.canUse=(i,m)=>i.vitamin?!m.eggSteps&&m.evs?.[i.vitamin]<100&&Object.values(m.evs||{}).reduce((a,b)=>a+b,0)<510:canUse(i,m);
 const mon=Coop.mon;Coop.mon=function(uid){mon.call(this,uid);const m=this.state.trainer.party.find(m=>m.uid===uid);if(m?.heldItem){const button=document.createElement('button');button.textContent='Retirar '+this.state.catalog[m.heldItem].name;button.onclick=async()=>{if(await this.action('equip_item',{mon:uid,item:null}))this.mon(uid);};$('campaignBack')?.parentElement.append(button);}};
 const button=document.createElement('button');button.id='bikeButton';button.hidden=true;button.onclick=()=>TrainerServices.bicycle();document.querySelector('.canvas-tools').append(button);
 window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='b'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)){e.preventDefault();TrainerServices.bicycle();}});
})();
