'use strict';

const jungleRootBridgeTrails=[
  [21,[[653,192],[644,210],[628,228],[609,241],[593,253],[584,264],[588,275],[601,283],[622,290]]],
  [14,[[622,290],[642,298],[668,308],[695,317],[721,326],[747,336],[773,344],
    [803,351],[827,354],[855,357],[878,360],[897,364]]],
  [22,[[897,364],[921,370],[943,381],[953,394],[949,410],[938,424],[919,435],[886,450],
    [860,466],[845,483],[833,504],[825,527],[814,548],[802,563]]]
 ];

function makeFourTilePainter(tiles,tileW,tileH){
 return (c,view)=>{
  const transform=c.getTransform();
  const edgeX=x=>(Math.round(transform.a*x+transform.e)-transform.e)/transform.a;
  const edgeY=y=>(Math.round(transform.d*y+transform.f)-transform.f)/transform.d;
  for(const {x,y,image} of tiles){
   if(!image.naturalWidth||x>view.x+view.w||x+tileW<view.x||y>view.y+view.h||y+tileH<view.y)continue;
   const l=edgeX(x),t=edgeY(y);
   c.drawImage(image,l,t,edgeX(x+tileW)-l,edgeY(y+tileH)-t);
  }
 };
}

function makeJungleDetailWalk(art){
 const width=558,height=376,left=557,top=188;
 const local=([x,y])=>[x-left,y-top];
 const field=document.createElement('canvas');field.width=width;field.height=height;
 const pen=field.getContext('2d',{willReadFrequently:true});
 pen.lineJoin=pen.lineCap='round';
 for(const [span,points] of jungleRootBridgeTrails){pen.lineWidth=span;pen.stroke(mineTrailCurve(points.map(local)))}
 const mask=pen.getImageData(0,0,width,height).data;
 const walkable=(x,y)=>x>=0&&y>=0&&x<width&&y<height&&mask[(Math.floor(y)*width+Math.floor(x))*4+3]>=128;
 const stops=[
  [628,228,'ต้นทางฝั่งบันไดหิน'],
  [770,341,'กลางสะพานรากไม้'],
  [935,377,'ทางโค้งข้างต้นไม้ยักษ์'],
  [825,526,'ทางลาดลง']
 ].map(([x,y,name])=>({x:x-left,y:y-top,name}));
 const tiles=['C2','D2','C3','D3'].map((id,i)=>({
  x:(i%2)*279,y:Math.floor(i/2)*188,image:art['jungleTile'+id]
 }));
 const drawGround=makeFourTilePainter(tiles,279,188);
 const rail=[[80,110],[106,119],[132,129],[157,138],[181,147],[207,155],
  [231,162],[258,168],[286,172],[307,174],[320,176]];
 const nearRail=new Path2D();
 rail.forEach(([x,y],i)=>nearRail[i?'lineTo':'moveTo'](x,y-1.35));
 rail.toReversed().forEach(([x,y])=>nearRail.lineTo(x,y+2.3));
 nearRail.closePath();
 function drawForeground(c,hero){
  const end=rail.findIndex(([x])=>x>=hero.x);
  if(end<1)return;
  const [a,y]=rail[end-1],[b,lastY]=rail[end];
  if(hero.y>y+(lastY-y)*(hero.x-a)/(b-a)+2)return;
  c.save();c.clip(nearRail);
  drawGround(c,{x:hero.x-16,y:hero.y-28,w:32,h:37});
  c.restore();
 }
 return {name:'ชั้น 3 · ทดลองขนาด 4 ช่อง',jungleSample:true,atlas:true,scale:.9,width,height,
  spawn:{x:stops[0].x,y:stops[0].y,atlasLevel:'road',under:false},stops,
  camps:[],chests:[],props:[],falls:[],relief:{pieces:[]},interactions:[],
  drawGround,drawBridge(){},drawForeground,walkable,depth:()=>0,surfaceSpeed:()=>1,
  step(actor,x,y){if(walkable(x,y)){actor.x=x;actor.y=y}}
 };
}
