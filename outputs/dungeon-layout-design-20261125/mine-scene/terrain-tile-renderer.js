'use strict';

function createTerrainTileRenderer(preview,columns,rows,assets){
 const width=columns.at(-1),height=rows.at(-1);
 const tiles=[],cache=new Map();
 for(let row=0;row<rows.length-1;row++)for(let col=0;col<columns.length-1;col++){
  tiles.push({id:'abcdef'[col]+(row+1),left:columns[col],top:rows[row],right:columns[col+1],bottom:rows[row+1]});
 }
 function requestTile(tile){
  const image=new Image();tile.image=image;tile.loading=true;
  image.onload=()=>{tile.loading=false};
  const fail=()=>{tile.failed=true;tile.loading=false};
  image.crossOrigin='anonymous';
  image.onerror=fail;
  image.src=regionalMedia[assets+'tiles-30/'+tile.id+'.webp'];
 }
 function drawGround(c,view){
  c.drawImage(preview,0,0,width,height);
  const t=c.getTransform(),now=performance.now();
  const xEdge=x=>(Math.round(x*t.a+t.e)-t.e)/t.a;
  const yEdge=y=>(Math.round(y*t.d+t.f)-t.f)/t.d;
  const ahead=55;
  for(const tile of tiles){
   const {left,top,right,bottom}=tile;
   if(right<view.x-ahead||left>view.x+view.w+ahead||bottom<view.y-ahead||top>view.y+view.h+ahead)continue;
   if(!tile.image&&!tile.failed)requestTile(tile);
   cache.delete(tile);cache.set(tile,now);
   if(!tile.image?.naturalWidth||right<view.x||left>view.x+view.w||bottom<view.y||top>view.y+view.h)continue;
   const l=xEdge(left),y=yEdge(top);
   c.drawImage(tile.image,l,y,xEdge(right)-l,yEdge(bottom)-y);
  }
  while(cache.size>13){
   const [old,seen]=cache.entries().next().value;
   if(now-seen<1200||old.loading)break;
   cache.delete(old);old.image=null;
  }
 }
 return {drawGround,get loadedTileCount(){return tiles.filter(tile=>tile.image?.naturalWidth).length}};
}
