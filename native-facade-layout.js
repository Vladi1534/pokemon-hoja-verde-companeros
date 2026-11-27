/* The entrance uses the native warp width; visible foundations use the
 * collision frontage. A walkable gym wing ends one tile behind its portico. */
var NativeFacade=(()=>{
 const crops=new WeakMap(),assembled=new WeakMap();
 function bounds(frame){if(crops.has(frame.image))return crops.get(frame.image);
  const im=frame.image,c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const p=g.getImageData(0,0,c.width,c.height).data;
  let x0=c.width,y0=c.height,x1=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(p[(y*c.width+x)*4+3]>127){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);}
  const b={x:x0,y:y0,w:x1-x0,h:frame.anchorY-y0};crops.set(im,b);return b;
 }
 function panels(b,frame,crop,tile=32){
  const door=frame.opening||{left:frame.anchorX-10*frame.nativePixelsPerUnit,right:frame.anchorX+10*frame.nativePixelsPerUnit};
  const center=(door.left+door.right)/2,wanted=(b.door.x+.5-b.x)/b.w,ratio=(center-crop.x)/crop.w;
  const mirror=b.kind==='shop'&&Math.abs(1-ratio-wanted)<Math.abs(ratio-wanted);
  const widths=[(b.door.x-b.x)*tile,(b.door.w||1)*tile,(b.x+b.w-b.door.x-(b.door.w||1))*tile];
  const src=[crop.x,door.left,door.right,crop.x+crop.w];
  const dest=mirror?[widths[2],widths[1],widths[0]]:widths;
  let x=0;const strips=dest.map((w,i)=>{const s={sx:src[i],sw:src[i+1]-src[i],x,w};x+=w;return s;});
  return {mirror,strips,opening:{x:(b.door.x-b.x)*tile,w:(b.door.w||1)*tile},x:b.x*tile,y:b.y*tile,w:b.w*tile,h:b.h*tile};
 }
 // Do not move walls or warp cells to suit a model. Native front rows distinguish
 // the recessed walkable sides, the two solid posts, and the door between them.
 function frontage(b,grid){
  return Array.from({length:b.w},(_,i)=>{
   const x=b.x+i,cell=grid?.[b.door.y]?.[x];
   return cell!==undefined&&(x<b.door.x||x>=b.door.x+(b.door.w||1))&&![2,3,7,10].includes(cell)?1:0;
  });
 }
 function canvasOf(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingEnabled=false;return {c,g};}
 function sprite(b,frame,grid,tile){
  const hits=assembled.get(b);if(hits&&hits.image===frame.image&&hits.grid===grid&&hits.tile===tile)return hits.sprite;
  const crop=bounds(frame),p=panels(b,frame,crop,tile);if(crop.w<=0||crop.h<=0||p.strips.some(s=>s.sw<=0||s.w<0))return null;
  const {c,g}=canvasOf(p.w,p.h);if(p.mirror){g.translate(p.w,0);g.scale(-1,1);}
  for(const s of p.strips)if(s.w)g.drawImage(frame.image,s.sx,crop.y,s.sw,crop.h,s.x,0,s.w,p.h);
  const inset=frontage(b,grid);let result=c;
  if(inset.some(Boolean)){
   // Keep the roof continuous, matching the footprint with the lowest two
   // bands of the facade instead of slicing the painted foundation off.
   const {c:cut,g:dst}=canvasOf(p.w,p.h),base=Math.min(2*tile,p.h),top=p.h-base;
   if(top)dst.drawImage(c,0,0,p.w,top,0,0,p.w,top);
   for(let first=0;first<b.w;){let end=first+1;while(end<b.w&&inset[end]===inset[first])end++;
    const x=first*tile,w=(end-first)*tile,h=base-inset[first]*tile;
    if(h>0)dst.drawImage(c,x,top,w,base,x,top,w,h);first=end;
   }
   result=cut;
  }
  assembled.set(b,{image:frame.image,grid,tile,sprite:result});return result;
 }
 function draw(c,b,frame,ox,oy,tile=32,grid){const im=sprite(b,frame,grid,tile);if(!im)return false;c.drawImage(im,b.x*tile-ox,b.y*tile-oy);return true;}
 // Actors are sorted by their feet, so the middle of the entrance row separates
 // people behind the building from those walking on the front apron.
 function depth(b,tile=32){return (b.door.y+.5)*tile;}
 return {draw,panels,frontage,depth};
})();
if(typeof module==='object'&&module.exports)module.exports=NativeFacade;
