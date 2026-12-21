// Orthographic relief, in the same map units as forest-25d. The field is
// shared with the offline landscape renderer. Physics stays in (x,z).
export const zones=['training','moonlight','mist','desert','dragon','heaven','demon','binding'];
const scale=3, w=98*scale+1, n=Math.ceil(106.4*scale)+1;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>(t=clamp(t),t*t*(3-2*t));
const bell=t=>Math.max(0,1-t*t)**2;
function bump(x,z,cx,cz,rx,rz){return bell((x-cx)/rx)*bell((z-cz)/rz)}
export function createRelief(theme,tracks){
 const k=zones.indexOf(theme);
 if(k<0)throw Error('Unknown forest '+theme);
 const rise=[1,.93,1.08,1.17,1.28,1.06,1.15,1.02][k];
 const grades=new Float32Array(n*w);
 const phase=k*1.934;
 // Preserve the winding bends of the game routes without an expensive
 // closest-segment search in the frame loop.
 const trail=Array.from({length:n},(_,j)=>{
  const z=54.6-j/scale;
  return tracks.map(line=>{
   const end=line.at(-1);
   if(z<=line[0][1])return line[0][0];
   if(z>=end[1])return end[0];
   const i=line.findIndex(p=>p[1]>z),a=line[i-1],b=line[i];
   return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);
  });
 });
 // The flat parts of the landscape are intentional. A pool's plane and
 // the plinths of a multi-part facade must share one contact height.
 for(let i=0;i<w;i++){
  const x=i/scale-49;
  for(let j=0;j<n;j++){
   const z=54.6-j/scale;
   const X=x+Math.sin(z*.36+x*.18+phase)*.77+Math.sin(x*.84-z*.23)*.46;
   const Z=z+Math.cos(x*.49+phase+z*.111)*.84+Math.sin(x*.91-z*.64+phase)*.26;
   // Uneven shoulders, open saddle, and a high spur separating the branches.
   let h=1.48*Math.sin(.17*x+.052*z+phase)*Math.cos(.118*z-.07*x)
    +1.16*Math.cos(.079*x-.173*z+phase)+.77*Math.sin(.33*X+.075*Z+phase)
    +.35*Math.cos(.46*X-.27*Z+phase);
   const ridge=(cx,cz,rx,rz,a,skew)=>{
    const dx=X-cx,dz=Z-cz-skew*dx;
    return a*bell(dx/rx)*bell(dz/(dz<0?rz:rz*1.87));
   };
   h+=ridge(-12,-32+Math.sin(phase)*3,10.6,7.2,5.9,.26)
      +ridge(14,-27+Math.cos(phase)*4,9.8,6.4,6.3,-.3)
      +ridge(-16,-9,9,6,4.4,.5)+ridge(16,-8,9,6.3,4.4,-.24)
      +ridge(-14,3,10.6,6.5,5.5,.43)+ridge(15,3,10.5,8,5,-.4)
      +ridge(1,12+Math.sin(phase)*2,9,8,6.5,.02)
      +ridge(-6,26,14,9,5,.19)+ridge(11,31,12,8,6.1,-.23)
      +ridge(-29,14,10,8,6.3,.24)+ridge(31,18,10,6.9,5.9,-.24)
      +ridge(-43,32,10.5,7,4.8,-.3)+ridge(42,38,11,9,4.7,.3)
      +ridge(-30,-24,12,9,5.5,-.16)+ridge(31,-28,11,8,5.8,.32)
      +ridge(-23,-43,13,7,4.2,.32)+ridge(25,-45,13,6,4.7,-.34);
   // A rolling pass along the trunk and opposing grades up either arm.
   h+=3.25*bump(x,z,1,-31+Math.sin(phase)*2,8.8,11)
      +2.7*bump(x,z,-14,19+Math.sin(phase)*4,9,13)
      -1.96*bump(x,z,15,13+Math.cos(phase)*3,8,11)
      +3.24*bump(x,z,26,26+Math.cos(phase)*4,10,12)
      -1.3*bump(x,z,-23,28+Math.cos(phase)*2,10,10);
   // Grade the tread across steep banks. The junction climbs out of the
   // glade, and each branch follows its own contour to the upper clearing.
   const offset=Math.abs(x-trail[j][z<-1.75?0:x<0?1:2]);
   const path=1-ease((offset-3.4)/6.8);
   const crest=1.36+.29*Math.sin(phase)+2.12*bell((z-12)/12)
      +Math.sin(x*.107)*Math.sin((z-4)*.215+phase)*1.47;
   const dip=-1.03+(crest+1.03)*ease((z+4.5)/12);
   const line=z<-11.9?(3.42+.5*Math.sin(phase))*bell((z+32.3)/11.1)
      -1.03*ease((z+34)/12):dip;
   h=h*rise*(1-path*.90)+line*path*.90;
   const apron=ease((Math.hypot((x-1.05)*.86,z+11.9)-8.7)/6.6);
   const gate=ease(Math.max((Math.abs(x)-8)/6,(z+42.6)/5));
   const turn=ease((Math.hypot(x-44,z+15)-6)/4);
   const edge=ease(Math.min((z+51.8)/6,(54.6-z)/10));
   grades[j*w+i]=((h*apron-1.03*(1-apron))*gate*turn)*edge;
  }
  // Bound slopes in screen depth, keeping paths monotone on a descent.

  for(let j=1;j<n;j++)grades[j*w+i]=Math.min(grades[j*w+i],grades[(j-1)*w+i]+.39/scale);
 }
 // A short filter keeps transitions between cut banks and slopes smooth.
 for(let i=0;i<w;i++){
  let a=grades[i];
  for(let j=1;j<n-1;j++){
   const id=j*w+i,b=grades[id];grades[id]=(a+2*b+grades[id+w])*.25;a=b;
  }
 }
 function heightAt(x,z){
  const u=Math.min(w-1.00001,Math.max(0,(x+49)*scale)),v=Math.min(n-1.00001,Math.max(0,(54.6-z)*scale));
  const x0=u|0,y0=v|0,ix=y0*w+x0,a=u-x0,b=v-y0;
  return (grades[ix]*(1-a)+grades[ix+1]*a)*(1-b)+(grades[ix+w]*(1-a)+grades[ix+w+1]*a)*b;
 }
 return {heightAt};
}



// Keep the current area's main texture and at most one alternate strip.
// The town connector and the boss dead end must not paint a false fork.
const pool=new Map();
function texture(key){
 if(pool.has(key)){
  const prior=pool.get(key);pool.delete(key);pool.set(key,prior);return prior;
 }
 const pending=new Promise((resolve,reject)=>{
  const img=new Image();
  const fail=()=>reject(new Error('Forest terrain '+key));
  const timer=setTimeout(fail,6500);
  img.onload=()=>{clearTimeout(timer);resolve(img)};
  img.onerror=()=>{clearTimeout(timer);fail()};
  img.src=new URL('./relief/'+key+'.webp?v=slopes-1',import.meta.url).href;
 });
 pool.set(key,pending);
 if(pool.size>2)pool.delete(pool.keys().next().value);
 pending.catch(()=>{if(pool.get(key)===pending)pool.delete(key)});
 return pending;
}
let last;
export async function forestTerrain(theme,boss,exit,tracks){
 const patch=boss?'-boss':exit?'-exit':'';
 const [base,overlay]=await Promise.all([texture(theme),patch&&texture(theme+patch)]);
 if(!last||last.theme!==theme)last={theme,...createRelief(theme,tracks)};
 const left=boss?0:theme==='demon'?672:768,top=boss?0:theme==='demon'?0:450;
 return {...last,base,overlay,left,top};
}

function shadeStamp(){
 const c=document.createElement('canvas');c.width=128;c.height=64;
 const g=c.getContext('2d');g.scale(1,.5);
 const shade=g.createRadialGradient(64,64,0,64,64,64);
 shade.addColorStop(0,'rgba(14,10,21,.86)');
 shade.addColorStop(.35,'rgba(14,11,18,.53)');
 shade.addColorStop(1,'rgba(14,19,31,0)');
 g.fillStyle=shade;g.fillRect(0,0,128,128);return c;
}
let stamp;
// Project all contact marks once, independent of the camera or animation tick.
export function forestFloor(land,props,images){
 const {base,overlay,heightAt,theme}=land;
 const floor=document.createElement('canvas');floor.width=base.width;floor.height=base.height;
 const scale=floor.width/98;
 const g=floor.getContext('2d',{alpha:false});
 g.drawImage(base,0,0);
 if(overlay)g.drawImage(overlay,land.left,land.top);
 const toX=x=>(x+49)*scale,toY=(x,z)=>((54.6-z)*.64-heightAt(x,z))*scale;
 stamp||=shadeStamp();
 function shadow(x,y,w,h,amount){
  g.globalAlpha=amount;g.drawImage(stamp,x-w/2,y-h/2,w,h);
 }
 for(const p of props){
  if(p.renderHidden||p.ground||p.elevation||p.kind==='thicket')continue;
  const x=toX(p.x),y=toY(p.x,p.z),w=p.width*scale;
  if(p.kind==='well'){
   // The water line is level, and the wettest soil is at the outer lip.
   const spring=p.effectId==='well-spring';
   const foot=y+w*(spring?.197:.162);
   shadow(x,foot,w*1.32,w*.35,.87);
   for(let i=0;i<23;i++){
    const a=.12+i*.131;
    shadow(x+Math.cos(a)*w*.412,y+w*(.025+Math.sin(a)*(spring?.193:.163)),w*.26,w*.108,.59);
   }
   continue;
  }
  if(p.bossStatue||p.kind==='gate')shadow(x,y,w*1.23,w*.18,.9);
  const tree=p.kind==='tree', large=w>100;
  // Contact darkening and broad canopy shade between the cast silhouettes.
  if(tree)shadow(x+w*.17,y-w*.1,w*1.75,w*.88,.54);
  shadow(x,y-(large?w*.02:0),tree?w*.68:w*1.18,w*(tree?.24:large?.31:.44),large?.74:.55);
 }
 // Small fragments of the local stone and understory blend the shoulders
 // into the path. These lie beneath the live actors and are never colliders.
 const fragments=props.filter(p=>!p.renderHidden&&!p.ground&&['grass','wildflower','rock','shrub'].includes(p.kind)&&p.width<4.1);
 let seed=(zones.indexOf(theme)+5)*6463;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 if(fragments.length){
  const foliage=['training','mist','moonlight','binding'].includes(theme);
  const stones=fragments.filter(p=>p.kind==='rock');
  // Break up bare tree roots. Keep small ferns behind the player layer.
  const greens=fragments.filter(p=>p.kind==='shrub'||p.kind==='grass');
  if(foliage&&greens.length)for(const p of props){
   if(p.kind!=='tree'||p.renderHidden)continue;
   for(const side of [-1,1]){
    const f=greens[Math.floor(rand()*greens.length)],img=images[f.art];
    const crop=f.source||[0,0,img.width,img.height];
    const w=scale*(1.43+rand()*1.65),h=w*crop[3]/crop[2];
    const x=toX(p.x)+w*side*.47,y=toY(p.x,p.z);
    shadow(x,y,w*1.18,w*.41,.92);
    g.globalAlpha=.95;g.drawImage(img,...crop,x-w*.5,y-h*.87,w,h);
   }
  }
  for(let i=0;i<540;i++){
   const z=rand()*92-47;
   const side=rand()>.5?1:-1;
   const center=z>0?(z+1.75)*.9*side:z<-23?1.1:1.05;
   const shoulder=z>0?(rand()>.46?1:-1)*(5.8+rand()*4.9):side*(4.1+rand()*4.3);
   const x=center+shoulder;
   if(Math.abs(x)>46||Math.hypot(x-1.05,z+11.9)<11.9||Math.hypot(x,z+47.6)<9.7||Math.abs(z)<6&&Math.abs(x)<6)continue;
   if(z>0&&(Math.abs(x)-Math.abs(center))*Math.sign(shoulder*side)<5.4)continue;
   if(overlay&&(land.left===0&&z>-7||land.left>0&&Math.abs(z+15)<8&&x>0||land.left===672&&Math.abs(x)<6))continue;
   const bag=stones.length&&rand()<(foliage?.18:.53)?stones:fragments;
   const p=bag[Math.floor(rand()*bag.length)],img=images[p.art];
   const crop=p.source||[0,0,img.width,img.height];
   const size=(.36+rand()**2*(p.kind==='rock'?1.34:foliage?1.46:.72))*scale;
   const xx=toX(x),yy=toY(x,z),h=size*crop[3]/crop[2];
   shadow(xx,yy,size*1.34,size*.5,.84);
   g.globalAlpha=.90;g.drawImage(img,...crop,xx-size/2,yy-h*(p.pivot??.82),size,h);
  }
 }
 g.globalAlpha=1;
 return floor;
}


// At the north-facing castle exit the camera looks fourteen units past the
// playable bounds. Extend the ground into haze, underneath all gate layers.
export function drawLandscape(ctx,floor,x,y,w,h,width,height,zoom,castle){
 const left=x>.5,right=x+w<width-.5,above=y>.5,below=y+h<height-.5;
 if(above||below||left||right){
  ctx.save();
  ctx.translate(x,y);
  const cols=left?-1:0, rows=above?-1:0;
  for(let i=cols;i<=(right?1:0);i++)for(let j=rows;j<=(below?1:0);j++){
   if(!i&&!j)continue;
   ctx.save();
   ctx.translate(i>0?w+.75:i<0?.75:-.75,j>0?h+.75:j<0?.75:-.75);
   ctx.scale(i?-1:1,j?-1:1);
   ctx.drawImage(floor,0,0,w+1.5,h+1.5);
   ctx.restore();
  }
  ctx.restore();
 }
 ctx.drawImage(floor,x,y,w,h);
 if(castle&&y+3*zoom>0){
  const haze=ctx.createLinearGradient(0,y-10*zoom,0,y+3*zoom);
  haze.addColorStop(0,'#17101ffd');
  haze.addColorStop(.55,'#291525bb');
  haze.addColorStop(1,'#36101b00');
  ctx.fillStyle=haze;ctx.fillRect(0,0,width,y+3*zoom);
 }
}
