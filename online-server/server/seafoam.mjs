// Native Strength puzzle. Floor positions can reset on exit (like FRLG);
// dropping a boulder into a shaft or stopping a current persists personally.
// Keys are numbers/booleans so the existing portable-save format preserves them.
const slot=(m,i)=>'seafoam_pos_'+m.stage+'_'+i, drop=(stage,i)=>'seafoam_drop_'+stage+'_'+i;
const calm=(stage)=>stage===3?'seafoam_deep_calm':'seafoam_upper_calm';
export function seafoamStones(map,flags={}){
 const m=map.seafoam;if(!m)return [];
 const out=[];
 m.stones.forEach(([x,y],i)=>{
  if(m.stage>0&&m.stage<3&&!flags[drop(m.stage-1,i)])return;
  if(flags['seafoam_sunk_'+m.stage+'_'+i])return;
  const v=flags[slot(m,i)];if(Number.isInteger(v)){x=v%256;y=Math.floor(v/256);}
  out.push({x,y,i});
 });
 m.landed.forEach(([x,y],i)=>{if(flags[drop(m.stage-1,i)])out.push({x,y,i:-1});});
 return out;
}
export function seafoamStep(map,actor,x,y,dx,dy,state,canPush){
 const m=map.seafoam;if(!m)return null;
 const f=state.progress,old=seafoamStones(map,f),stone=old.find(o=>o.x===x&&o.y===y);
 if(stone){
  if(stone.i<0)return actor;
  if(!canPush)return {...actor,notice:'La roca es muy pesada. Necesitas Fuerza y la Medalla Arcoíris para empujarla.'};
  const tx=x+dx,ty=y+dy,h=m.holes.findIndex(([a,b])=>a===tx&&b===ty),t=map.grid[ty]?.[tx],warp=[...map.doors,...map.portals].some(d=>d.x===tx&&d.y===ty);
  if(t===undefined||[2,3,7,10].includes(t)||warp&&h<0||old.some(o=>o.x===tx&&o.y===ty)||h>=0&&f[drop(m.stage,h)])return actor;
  const patch={[slot(m,stone.i)]:ty*256+tx};
  if(h>=0){patch[drop(m.stage,h)]=true;patch['seafoam_sunk_'+m.stage+'_'+stone.i]=true;}
  // Each upper shaft drops the boulder to the next floor; on B3F either
  // correctly positioned boulder can fill either hole, just as on the cart.
  const complete=h>=0&&[2,3].includes(m.stage)&&m.holes.every((a,i)=>patch[drop(m.stage,i)]||f[drop(m.stage,i)]);
  if(complete)patch[calm(m.stage)]=true;
  return {...actor,x,y,fx:actor.x,fy:actor.y,fdir:actor.dir,seafoamChanges:patch,...(h>=0?{notice:complete?'¡Las dos rocas han frenado la corriente del piso inferior!':'La roca cae por el agujero; se oye un golpe en el piso inferior.'}:{})};
 }
 if([3,4].includes(m.stage)&&map.grid[y]?.[x]===3&&map.native.behavior[y]?.[x]>=80&&map.native.behavior[y]?.[x]<=83&&!f[calm(m.stage-1)]){
  if(m.stage===4&&x>=25)return null; // eastern landing, safe way back to stairs
  return {...actor,notice:'La corriente no te deja avanzar. Empuja dos rocas por los agujeros del piso superior.'};
 }
 return null;
}
export function seafoamTransition(before,map,next,progress){
 // Only uncommitted positions reset when leaving a room; never undo a
 // completed shaft. An arrival in swift water ends on the original dry ledge.
 if(before.map!==next.map&&map.seafoam)for(let i=0;i<map.seafoam.stones.length;i++)delete progress[slot(map.seafoam,i)];
 if(before.map!==next.map&&map.native?.name==='SeafoamIslands_B3F'&&next.x<=9&&next.y===17&&!progress.seafoam_deep_calm){
  Object.assign(next,{x:12,y:12,fx:12,fy:12,dir:'up',fdir:'up',notice:'¡La corriente te arrastró hasta la orilla! Las rocas del sótano 3 pueden frenarla.'});
 }
}
