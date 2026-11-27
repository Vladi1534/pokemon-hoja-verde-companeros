// Count eligible habitat tiles, not requests, turns, or time spent standing.
export const POST_BATTLE_STEPS=7;
export function resetEncounterPace(member){member.wildGrace=POST_BATTLE_STEPS;member.wildDistance=0;}
export function paceStep(next,nav,method,rate,roll){
 if(!method||!next.enabled||!next.healthy)return false;
 next.wildGrace=Math.max(0,(nav.wildGrace??0)-1);
 if((nav.wildGrace||0)>0||next.grace||nav.repel>0){next.wildDistance=0;return false;}
 next.wildDistance=Math.min(64,(nav.wildDistance||0)+1);
 const factor=Math.min(1,.36+next.wildDistance*.08);
 const chance=Math.min(.125,Math.max(0,rate)/100*.56)*(nav.cycling?.8:1)*factor;
 return roll<chance;
}
