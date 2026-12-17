// Rendering only. All timings refer to the server's existing tower shot.
const sprites={}, TAU=Math.PI*2, BURST_MS=320;
export function prepareTowerFx(){
 for(const key of ['hit4','explosion_boom7','flame6_11','flame6_9','smoke8_1']){
  if(sprites[key])continue;
  const im=sprites[key]=new Image();
  im.src=new URL('./art/field-fx/'+key+'.webp',import.meta.url).href;
 }
 return Object.values(sprites);
}
function frame(c,key,u,x,y,w,h=w){
 const im=sprites[key];
 if(!im?.naturalWidth)return false;
 const i=Math.min(15,Math.floor(u*16)),s=im.naturalWidth/4;
 c.drawImage(im,(i%4)*s,(i>>2)*s,s,s,x-w/2,y-h/2,w,h);
 return true;
}
function bloom(c,x,y,r,col){
 const gr=c.createRadialGradient(x,y,0,x,y,r);
 gr.addColorStop(0,col);gr.addColorStop(.4,col+'87');gr.addColorStop(1,col+'00');
 c.fillStyle=gr;c.fillRect(x-r,y-r,r*2,r*2);
}
function facet(c,x,y,a,w,h,col){
 const dx=w*Math.cos(a),dy=w*Math.sin(a),nx=-h*Math.sin(a),ny=h*Math.cos(a);
 c.fillStyle=col;c.beginPath();c.moveTo(x+dx,y+dy);c.lineTo(x+nx,y+ny);
 c.lineTo(x-dx,y-dy);c.lineTo(x-nx,y-ny);c.closePath();c.fill();
}
const ice=['#1455ff','#00bcff','#84f6ff','#f1ffff'];
const fire=['#e31a06','#ff6408','#ffbf22','#fffbc0'];
function projectile(c,s,t,reduced){
 const dx=s.x-s.ox,dy=s.y-s.oy,r=Math.hypot(dx,dy);
 const lift=Math.min(39,r*.18),p=s.red?fire:ice;
 const x=s.ox+dx*t,y=s.oy+dy*t-4*lift*t*(1-t);
 const theta=Math.atan2(dy+4*lift*(2*t-1),dx);
 c.save();
 if(!reduced&&t<.49){
  c.globalAlpha=(1-t/.49)*.84;
  bloom(c,s.ox,s.oy,42*s.size,p[1]);
  facet(c,s.ox,s.oy,0,28,3,p[3]);facet(c,s.ox,s.oy,1.57,21,4,p[3]);
 }
 // Sample the curved path backwards from the core. Keep the trail short on close shots.
 const tail=Math.min(t,reduced?.19:.47,109/(r+1));
 const trail=(width,color,alpha,wave=0)=>{
  c.fillStyle=color;c.globalAlpha=alpha;c.beginPath();
  for(const sign of [-1,1])for(let j=0;j<=10;j++){
   const f=sign<0?j/10:1-j/10,u=t-tail*f;
   const a=Math.atan2(dy+4*lift*(2*u-1),dx);
   const offset=s.size*((1-f)*sign*width+wave*Math.sin(f*6-t*11)*Math.sin(f*Math.PI));
   c.lineTo(s.ox+dx*u-Math.sin(a)*offset,s.oy+dy*u-4*lift*u*(1-u)+Math.cos(a)*offset);
  }
  c.closePath();c.fill();
 };
 trail(15,p[0],.46);trail(9,p[1],.9);trail(5,p[2],.94);trail(2,p[3],1);
 if(!reduced){
  for(const a of [-1,1])trail(1.5,p[2],.95,13*a);
  for(let j=0;j<11;j++){
   const f=(j*.618+t*1.6)%1,u=t-tail*f;
   c.globalAlpha=(1-f)*Math.min(1,t*8);
   facet(c,s.ox+dx*u+Math.cos(j*7)*14*f,s.oy+dy*u-4*lift*u*(1-u)+Math.sin(j*11)*(6+21*f),theta,2+f*3,1.3,p[2+j%2]);
  }
 }
 c.globalAlpha=1;c.translate(x,y);c.rotate(theta);c.scale(s.size,s.size);
 bloom(c,0,0,29,p[1]);
 if(s.red){
  if(!reduced){
   c.save();c.rotate(-Math.PI/2);
   frame(c,'flame6_9',(.11+t*.8),0,-5,56,61);c.restore();
  }
  bloom(c,0,0,17,p[2]);
  c.fillStyle=p[3];c.beginPath();c.ellipse(0,0,9,7,0,0,TAU);c.fill();
 }else{
  facet(c,0,0,0,20,10,p[3]);facet(c,-2,0,0,17,8,p[1]);
  facet(c,2,-2,0,14,4,p[3]);facet(c,-3,0,1.57,15,1.5,p[3]);
 }
 c.restore();
}
function burst(c,s,t,reduced){
 const p=s.red?fire:ice,fade=Math.min(1,(1-t)*1.8),q=1-(1-t)**3;
 c.save();c.translate(s.x,s.y);c.scale(s.size,s.size);
 c.globalAlpha=.78*(1-t);bloom(c,0,0,40+24*q,p[1]);
 if(!reduced){
  c.globalAlpha=fade;
  if(s.red)frame(c,'explosion_boom7',.13+t*.86,0,-8*t,60+40*q);
  else frame(c,'hit4',t,0,0,117);
  c.globalAlpha=(1-t)**2;c.lineWidth=3-2*t;c.strokeStyle=p[2];
  c.beginPath();c.arc(0,0,10+36*q,0,TAU);c.stroke();
  for(let j=0;j<16;j++){
   const a=j*2.4+.13,r=8+(34+(j*17)%29)*q;
   const x=Math.cos(a)*r,y=Math.sin(a)*r*.84+t*t*16;
   c.globalAlpha=fade*(.95-.3*t);
   const h=(s.red?1.5:3.5)*(1-t),w=(s.red?9:17)*(1-t);
   facet(c,x,y,a,w,h,p[1+j%2]);facet(c,x,y,a,w*.78,h*.42,p[3]);
  }
 }
 c.globalAlpha=(1-t)**3;bloom(c,0,0,28,p[3]);
 facet(c,0,0,.08,53,4,p[3]);facet(c,0,0,1.65,35,4,p[3]);c.restore();
}
// Keep a visible shot just long enough for the local burst after the flight
// disappears from snapshots. A player can move away from the impact position.
export function drawTowerShots(c,shots,effects,bases,seen,now,flat,reduced,castleFor){
 for(const e of effects){
  if(e.kind!=='tower'||now<e.at||now>=e.until+BURST_MS)continue;
  const prev=shots.get(e.id);
  if(prev?.at===e.at)continue;
  const b=bases.find(v=>v.id===e.baseId),target=seen.find(v=>v.id===e.playerId);
  if(!b||!target)continue;
  const im=castleFor(b),w=b.main?225:b.tier==='medium'?177:136;
  const h=im?.naturalWidth?w*im.naturalHeight/im.naturalWidth:w;
  const low=b.hp<=.25*b.maxHp&&b.tier==='medium';
  shots.set(e.id,{at:e.at,until:e.until,bid:b.id,pid:target.id,red:!!e.side,
   ox:b.x,oy:b.y*flat-h*(low?.53:b.main?.72:.59),size:w===136?.94:w===177?1:1.12});
 }
 for(const [id,s] of shots){
  const b=bases.find(v=>v.id===s.bid),age=now-s.until;
  if(age>=BURST_MS||now<s.at||!b||!!b.side!==s.red||b.hp<=0){shots.delete(id);continue;}
  if(!s.hit){
   const target=seen.find(v=>v.id===s.pid);
   if(target&&(target.phase==='battle'||Math.hypot(target.x-b.x,target.y-b.y)>400)){
    shots.delete(id);continue;
   }
   if(target){
    s.x=target.x;s.y=target.y*flat-(target.infantry?46:57);
   }else if(age<0||s.x==null){shots.delete(id);continue;}
   if(age<0){
    if(!effects.some(e=>e.kind==='tower'&&e.id===id)){shots.delete(id);continue;}
    projectile(c,s,(now-s.at)/(s.until-s.at),reduced);continue;
   }
   s.hit=true;
  }
  burst(c,s,age/BURST_MS,reduced);
 }
}

// Anchor each emitter to visible masonry on the six sets of damaged sprites.
// Coordinates are percentages of the sprite from the upper-left, followed by scale.
const vents={
 small:[
  [[[55,26,.86],[30,57,.72]],[[58,25,1],[28,58,.8],[77,54,.9]],[[56,36,1],[19,64,.86],[81,61,.9],[40,54,.73]]],
  [[[43,32,.82],[68,61,.8]],[[51,26,1],[30,53,.78],[82,56,.8]],[[53,33,1.1],[35,58,.87],[83,66,.95],[24,80,.68]]]
 ],
 medium:[
  [[[41,33,.82],[69,59,.75]],[[57,29,1],[28,55,.9],[79,56,.8]],[[50,51,1.14],[20,57,.91],[84,58,.9],[70,71,.74]]],
  [[[61,32,.84],[31,57,.78]],[[61,30,1],[35,52,.92],[75,58,.8]],[[52,50,1.13],[25,61,.94],[77,63,.9],[29,78,.64]]]
 ],
 large:[
  [[[46,24,.85],[70,51,.68]],[[53,25,1],[23,68,.91],[72,43,.78]],[[49,32,1.03],[19,57,.93],[69,38,.87],[77,71,.72],[35,62,.74]]],
  [[[55,24,.87],[23,60,.73]],[[52,27,1],[17,62,.95],[72,44,.74]],[[51,24,1.02],[21,62,.93],[70,37,.88],[81,75,.74],[34,47,.66]]]
 ]
};
export function drawTowerFire(c,b,x,y,w,h,level,now,reduced){
 if(level<0||b.hp<=0)return;
 const spots=vents[b.main?'large':b.tier==='medium'?'medium':'small'][b.side][level];
 c.save();
 const time=reduced?400:now;
 c.beginPath();c.rect(x-w*.65,y-h-6,w*1.3,h+6);c.clip();
 for(let i=0;i<spots.length;i++){
  const [u,v,scale]=spots[i],px=x+w*(u/100-.5),py=y-h*(1-v/100);
  const seed=i*.381+Math.abs(x%71)/71;
  const size=w*(.19+.049*level)*scale;
  if(!reduced){
   for(let j=0;j<2;j++){
    const a=(time/1420+seed+j*.5)%1;
    const plume=Math.min(size,(py-y+h+5)/1.67);
    c.globalAlpha=(.34+level*.09)*Math.sin(a*Math.PI);
    frame(c,'smoke8_1',a,px+a*plume*.45,py-plume*(.46+.57*a),plume*(1.06+a*.47));
   }
  }
  c.globalAlpha=.52+.10*Math.sin(time*.015+i);
  bloom(c,px,py-size*.11,size*.68,'#ff5606');
  c.globalAlpha=1;
  const anim=(time/(764+i*71)+seed)%1,phase=.5-.49*Math.cos(anim*TAU);
  if(!frame(c,i%2?'flame6_9':'flame6_11',phase,px,py-.28*size,size*.92,size*1.17))
   facet(c,px,py-size*.21,1.57,size*.32,size*.125,'#ffb438');
  if(!reduced)for(let j=0;j<3;j++){
   const age=(time/(623+j*113)+seed+j*.31)%1;
   const dx=.17*Math.sin(i*5+j+age*8)+.34*age;
   c.globalAlpha=Math.sin(age*Math.PI);
   facet(c,px+size*dx,py-size*(.4+age*1.17),1.8,1.8,.91,j%2?'#ffe880':'#ff8d22');
  }
 }
 c.restore();
}
