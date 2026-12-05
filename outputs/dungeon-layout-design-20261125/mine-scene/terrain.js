'use strict';
// Distance from the nearest dry pixel, sampled once at half map resolution.
// Normalise each basin independently so a narrow pond still reaches chest depth.
function mineDepthField(mask,width,height){
 const columns=Math.ceil(width/2),rows=Math.ceil(height/2),dist=new Float32Array(columns*rows);
 const diag=Math.SQRT2;
 for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
  const i=y*columns+x,k=(2*y*width+2*x)*4;
  if(mask[k+3]<160||!x||!y||x===columns-1||y===rows-1)continue;
  dist[i]=Math.min(1+dist[i-1],1+dist[i-columns],diag+dist[i-columns-1],diag+dist[i-columns+1]);
 }
 let peak=1;
 for(let y=rows-2;y>0;y--)for(let x=columns-2;x>0;x--){
  const i=y*columns+x;
  dist[i]=Math.min(dist[i],1+dist[i+1],1+dist[i+columns],diag+dist[i+columns-1],diag+dist[i+columns+1]);
  peak=Math.max(peak,dist[i]);
 }
 return (x,y)=>{
  x=Math.max(0,Math.min(columns-2,x/2));y=Math.max(0,Math.min(rows-2,y/2));
  const a=Math.floor(x),b=Math.floor(y),i=b*columns+a,u=x-a,v=y-b;
  return ((dist[i]*(1-u)+dist[i+1]*u)*(1-v)+(dist[i+columns]*(1-u)+dist[i+columns+1]*u)*v)/peak;
 };
}
// Coordinates refer to the trimmed waterfall artwork, with its bottom at p.y.
// Only the two veils (or the narrow outflow of a single fall) admit waders.
function mineFallSurface(p,x,y){
 const u=(x-p.x)/p.w+.5,v=1+(y-p.y)/p.h;
 if(u<0||u>1||v<0||v>1)return 0;
 if(p.key==='cascade'){
  if(v>.80&&((u>.14&&u<.385)||(u>.48&&u<.68)))return 1;
  if(v>.95&&(u<.13||u>.89))return 0;
  return -1;
 }
 if(v>.68&&Math.abs(u-.55)<(v>.865?.049:.16))return 1;
 if(Math.abs(u-.5)>(.50-.27*Math.max(0,v-.79)*4-.21*Math.max(0,.48-v)*2))return 0;
 return -1;
}
const mineRockImages=new WeakMap();
const mineRockKeys=new Set(['cliff','boulder','stalagmites','bank1','bank2','bank3','bank4','oreGold','oreCyan','orePurple']);
function rockProfile(image){
 if(mineRockImages.has(image))return mineRockImages.get(image);
 const n=96,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
 const c=canvas.getContext('2d');c.drawImage(image,0,0,n,n);
 const alpha=c.getImageData(0,0,n,n).data,top=new Float32Array(n).fill(1),bottom=new Float32Array(n);
 for(let x=0;x<n;x++)for(let y=0;y<n;y++)if(alpha[4*(y*n+x)+3]>=105){
  top[x]=Math.min(top[x],y/n);bottom[x]=(y+1)/n;
 }
 const profile={top,bottom,n};mineRockImages.set(image,profile);return profile;
}
function rockColumn(p,x){
 const u=(x-p.x)/p.w*(p.flip?-1:1)+.5;
 return u>=0&&u<1?Math.floor(u*p.profile.n):-1;
}
function hitsMineRock(p,x,y){
 const v=(y-p.y+p.h)/p.h;
 for(const dx of [-1.15,0,1.15]){
  const i=rockColumn(p,x+dx);
  if(i<0)continue;
  const top=p.profile.top[i],bottom=p.profile.bottom[i];
  if(p.key==='colonnade'&&bottom<.56)continue;
  // The upper half overhangs the walking plane. Feet can pass behind it.
  const baseTop=(top+bottom)*.5;
  if(bottom>top&&v>=baseTop&&v<=bottom+.85/p.h)return true;
 }
 return false;
}
function propDepth(p,hero){
 const fraction=(hero.x-p.x)/p.w+.5;
 if(p.frontSlope){
  const [left,right]=p.frontSlope;
  return p.y+left+(right-left)*Math.max(0,Math.min(1,fraction));
 }
 if(p.baseOutline){
  let front=0;
  for(let i=0;i<p.baseOutline.length;i++){
   const [ax,ay]=p.baseOutline[i],[bx,by]=p.baseOutline[(i+1)%p.baseOutline.length];
   if(fraction<Math.min(ax,bx)||fraction>Math.max(ax,bx))continue;
   front=Math.max(front,ax===bx?Math.max(ay,by):ay+(by-ay)*(fraction-ax)/(bx-ax));
  }
  if(front)return p.y+(front-1)*p.h;
 }
 if(p.profile){
  const i=rockColumn(p,hero.x);
  if(i>=0&&p.profile.bottom[i]>0&&hero.y>=p.y-p.h+p.profile.bottom[i]*p.h)return Math.min(p.y,hero.y-.01);
 }
 if((p.key==='fall'||p.key==='cascade')&&mineFallSurface(p,hero.x,hero.y)===1)return hero.y-1;
 return p.y;
}
// Footprint of the wooden bandit camp, from the palisade to the posts beside the gate.
const mineCampBaseOutline=[[.03,.70],[.11,.57],[.29,.50],[.57,.48],[.83,.52],[.97,.60],[.99,.66],
 [.95,.74],[.875,.86],[.807,.906],[.68,.897],[.589,.834],[.48,.821],[.373,.814],
 [.294,.815],[.18,.80],[.07,.766],[.026,.738]];

function mineBaseShape(p,h){
 const path=new Path2D(),xs=[],ys=[];
 for(const [i,[u,v]] of p.baseOutline.entries()){
  const x=p.x+(u-.5)*p.w*(p.flip?-1:1),y=p.y+(v-1)*h+(p.baseOffset||0);
  path[i?'lineTo':'moveTo'](x,y);xs.push(x);ys.push(y);
 }
 path.closePath();
 const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
 return {path,x:(l+r)/2,y:(t+b)/2,rx:(r-l)/2,ry:(b-t)/2};
}
function mineDoorOpening(p,h){
 const [left,right,lip]=p.doorway;
 return {left:p.x+(left-.5)*p.w,right:p.x+(right-.5)*p.w,top:p.y-(1-lip)*h,bottom:p.y+3};
}
function mineInDoorOpening(door,x,y){
 return x>=door.left&&x<=door.right&&y>=door.top&&y<=door.bottom;
}
function mineCollisionIndex(props,art,room=false){
 const bins=new Map(),size=32;
 let probe;
 for(const p of props){
  if(p.surface)continue;

  const h=p.h||p.w*art[p.key].height/art[p.key].width;
  if(p.baseOutline){p.h=h;probe??=document.createElement('canvas').getContext('2d')}
  else if(mineRockKeys.has(p.key)||['stairs','stairway','desertRock','desertColumn','colonnade','effigy'].includes(p.key)||p.key.startsWith('sandstone')){p.profile=rockProfile(art[p.key]);p.h=h}
  const rx=p.foot?.[0]??Math.max(.8,p.w*(p.key==='lamp'?.20:.36));
  const ry=p.foot?.[1]??Math.max(.75,Math.min(p.w*.18,h*.17));
  // The cliff supporting a waterfall is solid; the pool at its foot stays open.
  const cascade=p.key==='fall'||p.key==='cascade';
  const facade=!p.foot&&(p.key==='camp'||p.key==='bossGate'||p.key==='desertGate'||p.key==='temple'||p.key==='returnGate');
  // Keep the full building and its rear inaccessible. The doorstep remains on the south side.
  const front=p.y+2.7,back=room?0:p.y-h-4;
  const f=p.baseOutline?mineBaseShape(p,h):p.profile?{rock:p,x:p.x,y:p.y-h*.5,rx:p.w*.5+1.2,ry:h*.5+1}:cascade?{fall:p,x:p.x,y:p.y-h*.5,rx:p.w*.5,ry:h*.5}:p.key==='campfire'?{x:p.x,y:p.y-h*.33,rx:p.w*.4,ry:h*.29}:facade?{rect:true,x:p.x,y:(front+back)/2,rx:p.w*.5+1.7,ry:(front-back)/2}:{x:p.x,y:p.y-ry,rx:rx+.7,ry:ry+.55};
  if(p.doorway)f.door=mineDoorOpening(p,h);
  for(let j=Math.floor((f.y-f.ry)/size);j<=Math.floor((f.y+f.ry)/size);j++)
   for(let i=Math.floor((f.x-f.rx)/size);i<=Math.floor((f.x+f.rx)/size);i++){
    const key=i+','+j;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(f);
   }
 }
 return (x,y)=>(bins.get(Math.floor(x/size)+','+Math.floor(y/size))||[]).some(f=>
  (!f.door||!mineInDoorOpening(f.door,x,y))&&
  (f.path?probe.isPointInPath(f.path,x,y):f.rock?hitsMineRock(f.rock,x,y):f.fall?mineFallSurface(f.fall,x,y)<0:f.rect?Math.abs(x-f.x)<=f.rx&&Math.abs(y-f.y)<=f.ry:((x-f.x)/f.rx)**2+((y-f.y)/f.ry)**2<=1));
}
// Smooth the combined floor area before taking its walkable contour. This rounds
// the inside of a fork as well as the outside of an individual bend.
function mineFloorField(width,height,paint,radius){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const c=canvas.getContext('2d');paint(c);
 const rgba=c.getImageData(0,0,width,height).data;
 const values=new Uint8Array(width*height),tmp=new Uint8Array(values.length);
 for(let i=0;i<values.length;i++)values[i]=rgba[i*4+3];
 const span=2*radius+1;
 for(let pass=0;pass<3;pass++){
  for(let y=0;y<height;y++){
   const row=y*width;let sum=0;
   for(let x=0;x<=radius;x++)sum+=values[row+x];
   for(let x=0;x<width;x++){
    tmp[row+x]=Math.round(sum/span);
    if(x>=radius)sum-=values[row+x-radius];
    if(x+radius+1<width)sum+=values[row+x+radius+1];
   }
  }
  for(let x=0;x<width;x++){
   let sum=0;for(let y=0;y<=radius;y++)sum+=tmp[y*width+x];
   for(let y=0;y<height;y++){
    values[y*width+x]=Math.round(sum/span);
    if(y>=radius)sum-=tmp[(y-radius)*width+x];
    if(y+radius+1<height)sum+=tmp[(y+radius+1)*width+x];
   }
  }
 }
 const face=c.createImageData(width,height),gravel=c.createImageData(width,height),solid=c.createImageData(width,height);
 for(let i=0;i<values.length;i++){
  const a=values[i];if(!a)continue;
  const x=i%width,y=Math.floor(i/width),j=i*4;
  const erosion=a<252?9*Math.sin(x*.18+y*.11)+7*Math.sin(y*.29-x*.07)+4*Math.sin(x*.71-y*.37):0;
  const v=a+erosion;
  const feather=(lo,hi)=>{const t=Math.min(1,Math.max(0,(v-lo)/(hi-lo)));return Math.round(255*t*t*(3-2*t))};
  face.data[j+3]=feather(63,209);gravel.data[j+3]=feather(8,136);
  if(v>=117){solid.data[j]=255;solid.data[j+3]=255}
 }
 function layer(pixels){const image=document.createElement('canvas');image.width=width;image.height=height;image.getContext('2d').putImageData(pixels,0,0);return image}
 return {face:layer(face),gravel:layer(gravel),solid:layer(solid),values,width,height};
}
function mineTrailCurve(points){
 const path=new Path2D();path.moveTo(...points[0]);
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1];
  // Keep each corner close to its survey point, including beside the mine rails.
  path.lineTo(b[0]+(a[0]-b[0])*.23,b[1]+(a[1]-b[1])*.23);
  path.quadraticCurveTo(...b,b[0]+(c[0]-b[0])*.23,b[1]+(c[1]-b[1])*.23);
 }
 path.lineTo(...points[points.length-1]);return path;
}
