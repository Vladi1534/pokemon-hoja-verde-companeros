// Forced spinner tiles continue across ordinary floor until a brake, wall or
// warp. Keeping this in navigation makes client prediction match the Worker.
export function conveyorStep(world,step,cell,map,before,next,dir,state){
 if(state.forcedSpin||next.map!==before.map||next.x===before.x&&next.y===before.y)return next;
 const turns={84:'right',85:'left',86:'up',87:'down'};let heading=turns[cell(map,next.x,next.y,state).behavior];
 if(!heading)return next;
 const visited=new Set(),path=[{map:next.map,x:next.x,y:next.y,dir:next.dir}];
 for(let i=0;i<512;i++){
  const behavior=cell(map,next.x,next.y,state).behavior;if(behavior===0x58)break;
  heading=turns[behavior]||heading;const key=next.x+','+next.y+','+heading;if(visited.has(key))break;visited.add(key);
  const n=step(next,heading,{...state,forcedSpin:true});if(n.map===next.map&&n.x===next.x&&n.y===next.y)break;
  next=n;path.push({map:next.map,x:next.x,y:next.y,dir:next.dir});if(next.map!==map.id)break;
 }
 if(next.map===before.map){next.fx=before.x;next.fy=before.y;}
 return {...next,forcedPath:path};
}
