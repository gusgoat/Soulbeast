// Used only by the seven-floor labyrinth. The separate storage preview keeps its own flat renderer.
(function(scope){
'use strict';
const surfaces=new WeakMap();
function forMap(data,theme){
 if(!surfaces.has(data))surfaces.set(data,CavernSurface.create(data,theme));
 return surfaces.get(data);
}
function paint(data,theme,art){
 return forMap(data,theme).bake(art);
}
function inset(data,surface,sx,sy){
 const {cell:C,flatten:F}=data;
 const point=p=>{const q=surface.project(p);return {x:q.x*sx,y:q.y*sy/F}};
 function paint(c,allowed){
  const {cols,rows}=data;
  const center=(x,y)=>point({x:(x+.5)*C,y:(y+.5)*C});
  const path=new Path2D(),w=C*sx,rooms=new Path2D();
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   if(!allowed(x,y))continue;
   const p=center(x,y);
   path.moveTo(p.x,p.y);path.lineTo(p.x+.01,p.y);
   for(const [dx,dy] of [[1,0],[0,1]]){
    if(x+dx>=cols||y+dy>=rows||!allowed(x+dx,y+dy))continue;
    path.moveTo(p.x,p.y);
    for(let i=1;i<=4;i++){const a=center(x+dx*i/4,y+dy*i/4);path.lineTo(a.x,a.y)}
   }
   if(x+1<cols&&y+1<rows&&allowed(x+1,y)&&allowed(x+1,y+1)&&allowed(x,y+1)){
    rooms.moveTo(p.x,p.y);for(const q of [center(x+1,y),center(x+1,y+1),center(x,y+1)])rooms.lineTo(q.x,q.y);
    rooms.closePath();
   }
  }
  c.save();
  c.fillStyle=surface.palette.shadow;c.fillRect(0,0,c.canvas.width,c.canvas.height);
  c.lineJoin=c.lineCap='round';
  c.lineWidth=w*1.12;c.strokeStyle='#060f18';c.stroke(path);
  c.strokeStyle=c.fillStyle=surface.palette.pen;c.fill(rooms);c.lineWidth=w*.86;c.stroke(path);
  c.strokeStyle='#fff4c933';c.lineWidth=w*.46;c.stroke(path);
  c.beginPath();
  data.river.forEach((p,i)=>{const q=point(p);if(i)c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y)});
  c.strokeStyle=data.floor===7?'#ff7b36':'#48bad3';c.lineWidth=maxPixel(w*.43);c.stroke();c.restore();
 }
 return {paint,point};
}
function maxPixel(v){return Math.max(1,v)}
function camera(surface,focus,anchorX,anchorY,s){
 const center=surface.project(focus),ox=anchorX-center.x*s,oy=anchorY-center.y*s;
 function screen(p){const q=surface.project(p);return {x:q.x*s+ox,y:(q.y+(p.wellOffset||0))*s+oy}}
 return {ox,oy,screen};
}
function draw(c,tiles,surface,w,h,cam,s,F,t,open){
 const {ox,oy}=cam;
 const rect={left:-ox/s,top:-oy/s,right:(w-ox)/s,bottom:(h-oy)/s};
 c.save();c.translate(ox,oy);c.scale(s,s);
 surface.margins(c,rect);
 c.restore();
 tiles.draw(c,rect,x=>ox+x*s,y=>oy+y*F*s,s,F);
 c.save();c.translate(ox,oy);c.scale(s,s);
 surface.live(c,rect,s,t,open);
 c.restore();
 return rect;
}
function wellAnchor(p,size){return {...p,wellOffset:size*.34}}
// The shadow is shared by solid scenery only. Keep all interaction markers above the ground.
const contact=document.createElement('canvas');contact.width=160;contact.height=52;
const cc=contact.getContext('2d');cc.scale(1,.325);
const shade=cc.createRadialGradient(80,80,0,80,80,80);
shade.addColorStop(0,'#0c0805d0');shade.addColorStop(.48,'#08081288');shade.addColorStop(1,'#07031200');
cc.fillStyle=shade;cc.fillRect(0,0,160,160);
function scenery(c,im,p,q,size){
 c.drawImage(contact,q.x-size*.49,q.y-size*.23,size*1.13,size*.35);
 if(p.reflect){
  c.translate(q.x,0);c.scale(-1,1);c.drawImage(im,-size/2,q.y-size*.94,size,size);
 }else c.drawImage(im,q.x-size/2,q.y-size*.94,size,size);
}
scope.DungeonGround={forMap,paint,inset,camera,draw,wellAnchor,scenery};
})(window);
