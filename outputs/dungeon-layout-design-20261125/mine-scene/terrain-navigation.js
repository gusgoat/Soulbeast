'use strict';

function createTerrainNavigation({width,height,baseOpen,clearOfProps,walkSeams}){
 let corrections=[],extraLinks=[],useDefaultPaths=true;
 let editProbe;
 function terrainZone(zone){
  const xs=zone.points.map(p=>p[0]),ys=zone.points.map(p=>p[1]);
  return {...zone,path:desertTerrainPath(zone.points),box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};
 }
 function setNavigationEdits(edits){
  useDefaultPaths=edits.base!=='blank';
  corrections=edits.zones.map(terrainZone);
  extraLinks=corrections.filter(z=>z.kind==='link');
 }
 function navigationMask(plane,[red,green,blue]=[27,250,185]){
  const map=document.createElement('canvas');map.width=width;map.height=Math.ceil(height);
  const ctx=map.getContext('2d'),data=ctx.createImageData(map.width,map.height);
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
   if(!baseOpen(x,y,plane,useDefaultPaths))continue;
   const i=4*(y*map.width+x);
   data.data[i]=red;data.data[i+1]=green;data.data[i+2]=blue;data.data[i+3]=106;
  }
  ctx.putImageData(data,0,0);
  const fillColor='rgba('+red+','+green+','+blue+',.42)';
  for(const zone of corrections){
   if(zone.level!==plane||zone.kind==='link')continue;
   ctx.globalCompositeOperation=zone.kind==='block'?'destination-out':'source-over';
   ctx.fillStyle=zone.kind==='block'?'black':fillColor;
   ctx.fill(zone.path);
  }
  return map;
 }
 function contains(zone,x,y){
  const [l,t,r,b]=zone.box;
  editProbe??=document.createElement('canvas').getContext('2d');
  return x>=l&&x<=r&&y>=t&&y<=b&&editProbe.isPointInPath(zone.path,x,y);
 }
 // An authored connector can supply missing floor. An explicit block still wins.
 function floorAt(x,y,plane){
  if(x<0||y<0||x>=width||y>=height)return -1;
  for(let i=corrections.length-1;i>=0;i--){
   const zone=corrections[i];
   if(zone.kind==='link'||zone.level!==plane||!contains(zone,x,y))continue;
   return zone.kind==='add'?1:-1;
  }
  return baseOpen(x,y,plane,useDefaultPaths)?1:0;
 }
 function walkable(x,y,plane='road'){
  return floorAt(x,y,plane)===1&&clearOfProps(x,y,plane);
 }
 function connectorClear(x,y,from,destination){
  return floorAt(x,y,from)>=0&&floorAt(x,y,destination)>=0&&
   clearOfProps(x,y,from)&&clearOfProps(x,y,destination);
 }
 // Survey connected pieces of the ramp so a blocker that cuts it in two
 // cannot make both ends look reachable in the editor.
 function inspectLink(link){
  const zone=terrainZone(link),[left,top,right,bottom]=zone.box;
  const stride=Math.max(.35,Math.sqrt((right-left)*(bottom-top)/16000));
  const columns=Math.max(1,Math.ceil((right-left)/stride)),rows=Math.max(1,Math.ceil((bottom-top)/stride));
  const dx=(right-left)/columns,dy=(bottom-top)/rows;
  const cells=new Uint8Array(columns*rows);
  const point=i=>[left+(i%columns+.5)*dx,top+(Math.floor(i/columns)+.5)*dy];
  const result={fromFloor:false,toFloor:false,overlap:false,forward:null,reverse:null};
  for(let i=0;i<cells.length;i++){
   const [x,y]=point(i);
   if(!contains(zone,x,y))continue;
   const a=walkable(x,y,zone.level),b=walkable(x,y,zone.to);
   result.fromFloor||=a;result.toFloor||=b;result.overlap||=a&&b;
   if(connectorClear(x,y,zone.level,zone.to))cells[i]=4|Number(a)|(Number(b)<<1);
  }
  for(let i=0;i<cells.length;i++){
   if(!cells[i])continue;
   const queue=[i];let floorsFound=0,fromOnly=-1,toOnly=-1;
   for(let j=0;j<queue.length;j++){
    const node=queue[j],floorsHere=cells[node]&3;
    if(!cells[node])continue;
    cells[node]=0;floorsFound|=floorsHere;
    if(floorsHere===1)fromOnly=node;
    if(floorsHere===2)toOnly=node;
    if(node%columns>0&&cells[node-1])queue.push(node-1);
    if(node%columns<columns-1&&cells[node+1])queue.push(node+1);
    if(cells[node-columns])queue.push(node-columns);
    if(cells[node+columns])queue.push(node+columns);
   }
   if(floorsFound!==3)continue;
   if(toOnly>=0)result.forward??=point(toOnly);
   if(fromOnly>=0)result.reverse??=point(fromOnly);
   if(result.forward&&result.reverse)break;
  }
  return result;
 }
 function step(actor,x,y){
  const plane=actor.atlasLevel||'road';
  if(walkable(x,y,plane)){actor.x=x;actor.y=y;return}
  // Stay on the current level across the ramp until reaching the other floor.
  for(const zone of extraLinks){
   const next=plane===zone.level?zone.to:plane===zone.to?zone.level:null;
   if(!next)continue;
   const inside=contains(zone,x,y),wasInside=contains(zone,actor.x,actor.y);
   if(!wasInside&&(!inside||!walkable(actor.x,actor.y,plane)))continue;
   if(!connectorClear(x,y,plane,next))continue;
   if(walkable(x,y,next)){Object.assign(actor,{x,y,atlasLevel:next});return}
   if(inside){actor.x=x;actor.y=y;return}
  }
  if(useDefaultPaths)walkSeams?.(actor,x,y,plane);
 }
 return {setNavigationEdits,navigationMask,inspectLink,step,walkable};
}
