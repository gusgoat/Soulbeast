'use strict';
function createDesertLandscape(){
 const sheet=new Image();
 sheet.crossOrigin='anonymous';sheet.src=window.mineStartupImages['floor-2-desert-prop-scale/environment/props.webp'];
 const hits=document.createElement('canvas').getContext('2d');
 const pieces=desertPropLayout.map(({kind,plane,box,source,outline})=>{
  const path=new Path2D();
  outline.forEach((point,i)=>path[i?'lineTo':'moveTo'](...point));
  path.closePath();
  return {kind,plane,box,source,path,base:Math.max(...outline.map(p=>p[1]))};
 });
 function blocks(x,y,plane){
  return pieces.some(p=>{
   if(p.plane!==plane)return false;
   const [left,top,w]=p.box;
   return x>=left&&x<=left+w&&y>=(top+p.base)*.5&&y<=p.base&&hits.isPointInPath(p.path,x,y);
  });
 }
 function draw(c,view,hero,front){
  if(!sheet.naturalWidth)return;
  for(const p of pieces){
   const [x,y,w,h]=p.box;
   if(x>view.x+view.w||x+w<view.x||y>view.y+view.h||y+h<view.y)continue;
   if(front!==(p.plane===hero.atlasLevel&&hero.y<p.base))continue;
   c.drawImage(sheet,...p.source,...p.box);
  }
 }
 function drawShadows(c,view){
  c.save();c.fillStyle='#28202c';
  for(const p of pieces){
   const [x,y,w,h]=p.box;
   if(x>view.x+view.w||x+w+h*.56<view.x||p.base<view.y||p.base-h*.364>view.y+view.h)continue;
   c.globalAlpha=p.kind==='gate'?.15:p.kind==='lamp'?.19:.24;
   c.save();c.translate(0,p.base);c.transform(1,0,-.56,.364,0,0);c.translate(0,-p.base);
   c.fill(p.path);c.restore();
  }
  c.restore();
 }
 return {blocks,draw,drawShadows};
}
