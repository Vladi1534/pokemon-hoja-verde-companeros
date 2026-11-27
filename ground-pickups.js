/* Original item art is embedded: offline markers have the same colours as the bag. */
const GroundPickups={
 images:{},
 draw(ctx,item,x,y,T,time=0){
  if(item.hidden)return;
  const key=item.groundModel||item.data?.groundModel||'ball',src=FIELD_ITEM_ART[key]||FIELD_ITEM_ART.ball;
  let image=this.images[key];if(!image){image=new Image();image.src=src;this.images[key]=image;}
  if(!image.complete||!image.naturalWidth)return;
  const size=key==='ball'?Math.round(T*.8):Math.round(T*.94),dx=Math.round(x+(T-size)/2),dy=Math.round(y+T-size-3);
  ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.fillStyle='rgba(20,34,43,.38)';ctx.beginPath();ctx.ellipse(Math.round(x+T/2),Math.round(y+T-4),Math.round(T*.30),Math.max(2,Math.round(T*.08)),0,0,Math.PI*2);ctx.fill();
  // Two-pixel dark shadow retains the real sprite silhouette on sand and snow.
  ctx.shadowColor='rgba(12,25,32,.9)';ctx.shadowBlur=0;ctx.shadowOffsetX=1;ctx.shadowOffsetY=2;ctx.drawImage(image,dx,dy,size,size);ctx.restore();
 }
};
(()=>{
 const oldImage=HGInterface.image,entries=HGInterface.entries,interact=Game.interact;
 HGInterface.image=function(group,key,cls=''){return group==='items'&&FIELD_ITEM_ART[key]?'<img class="'+cls+'" src="'+FIELD_ITEM_ART[key]+'" alt="">':oldImage.call(this,group,key,cls);};
 HGInterface.entries=function(){return entries.call(this).map(i=>({...i,passive:!!i.passive||!!Coop.state?.catalog[i.key]?.passive}));};
 Game.interact=function(){
  if(Coop.active&&this.mode==='world'&&!this.busy&&!UI.opened){const p=this.player;
   const under=this.map.items.find(i=>i.underfoot&&i.x===p.x&&i.y===p.y&&!this.flags[i.id]);
   if(under)return Coop.action('explore',{object:under.id});
  }
  return interact.call(this);
 };
})();
