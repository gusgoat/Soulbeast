import {createMeteorVfx,meteorFiles} from './meteor-vfx.generated.mjs?v=meteor-hex-1';

let meteorArt,meteorImages;
export function prepareMeteor(){
 if(!meteorArt){
  const images={};
  for(const [key,file] of Object.entries(meteorFiles)){
   const image=images[key]=new Image();
   image.src=new URL('./art/field-fx/'+file,import.meta.url).href;
  }
  meteorArt=createMeteorVfx(images);
  meteorImages=Object.values(images);
 }
 return meteorImages;
}
// Map the hex cast to the authoritative field impact. Preserve the entire
// post-impact animation and keep the decal underneath troops and towers.
function drawMeteor(c,f,now,reduced,ground){
 if(!meteorArt)prepareMeteor();
 const fx=meteorArt,impact=f.impactAt??f.at+650;
 const seconds=now<impact?fx.release+(fx.hit-fx.release)*(now-f.at)/(impact-f.at)
   :fx.hit+(now-impact)/1000;
 const width=350/3.26,center={x:f.x,y:f.y*flat};
 if(ground)fx.drawGround(c,center,[center],width,seconds);
 else fx.draw(c,null,center,[center],width,seconds,reduced,false);
}
export function fieldGround(c,list,now){
 for(const f of list)if(f.kind==='meteor'&&now>=f.at&&now<f.end)drawMeteor(c,f,now,false,true);
}
const TAU=Math.PI*2,flat=.64;
const tone={aegis:'#ffc94f',veil:'#a4adff',blink:'#5deeff',flight:'#76ffd2',ammo:'#ffab46',shell:'#ff9b27',detonate:'#ffbc49'};
const sheets={};
export function prepareSkills(){
 if(!sheets.hawk){
  const im=sheets.hawk=new Image();
  im.src=new URL('./art/field-fx/hawk.png',import.meta.url).href;
 }
 for(const key of ['circle7','lightning3','explosion_boom7','circle5','smoke14','sparks5']){
  if(!sheets[key]){
   const im=sheets[key]=new Image();
   im.src=new URL('./art/field-fx/'+key+'.webp',import.meta.url).href;
  }
 }
 return Object.values(sheets);
}
function sprite(c,key,t,x,y,w,h=w){
 const im=sheets[key];if(!im?.naturalWidth)return;
 const n=im.naturalWidth/4,i=Math.max(0,Math.min(15,Math.floor(t*16)));
 c.drawImage(im,i%4*n,(i>>2)*n,n,n,x-w/2,y-h/2,w,h);
}
function glow(c,x,y,r,col){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,'#fff7dc');g.addColorStop(.16,col);g.addColorStop(1,col+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function rim(c,x,y,r,col,w=1){
 c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
}
export function reticle(c,x,y,r,col='#ffb149',angle=0){
 c.save();c.translate(x,y);c.rotate(angle);
 c.fillStyle=col+'21';c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
 rim(c,0,0,r,col,2);rim(c,0,0,r-6,col+'88');
 for(let i=0;i<24;i++){
  c.rotate(TAU/24);c.fillStyle=i%3?'#ffe3b4bb':'#fff1ba';
  c.fillRect(-1.4,r-7,2.8,i%3?5:12);
  if(!(i%6)){c.beginPath();c.moveTo(-7,r-12);c.lineTo(7,r-12);c.lineTo(0,r-25);c.fill();}
 }
 rim(c,0,0,6,col,2);c.restore();
}
export function drawMine(c,m,now){
 const x=m.x,y=m.y*flat;
 c.save();c.translate(x,y);c.scale(1,.68);
 if(m.enemy){rim(c,0,0,25,'#e72539',4);rim(c,0,0,27,'#fff1ca',1.5);}
 glow(c,0,0,23,'#ffa12a');rim(c,0,0,17,'#412022',5);rim(c,0,0,18,'#ffc860',2);
 c.fillStyle='#341d28';c.beginPath();c.arc(0,0,13,0,TAU);c.fill();
 for(let i=0;i<6;i++){c.rotate(TAU/6);c.fillStyle='#ffcc7b';c.fillRect(-2,10,4,5)}
 glow(c,0,0,9+2*Math.sin(now/173),'#ff4b16');c.restore();
}
// Keep the original transformation atlas as a fallback during GLB loading.
export function bird(c,x,y,heading,time,hawk=null,phase=null){
 const frame=Math.floor(time*21/1000)%49;
 c.save();c.translate(x,y);
 c.fillStyle='#170c1559';c.beginPath();c.ellipse(0,0,39,10,0,0,TAU);c.fill();
 const halo=c.createRadialGradient(0,-95,4,0,-95,88);
 halo.addColorStop(0,'#a2ffe675');halo.addColorStop(.57,'#57ffe424');halo.addColorStop(1,'#81fbea00');
 c.fillStyle=halo;c.fillRect(-90,-185,180,180);
 if(time)for(let i=0;i<7;i++){
  const t=(time/975+i/7)%1;
  c.fillStyle='rgba(217,255,199,'+Math.sin(Math.PI*t)*.86+')';
  c.beginPath();c.arc(56*Math.cos(i*19+t),-85+57*t,1.1+i%3*.4,0,TAU);c.fill();
 }
 if(hawk?.draw(c,0,-65,254,heading,true,false,null,phase)){c.restore();return;}
 if(sheets.hawk?.naturalWidth){
  c.scale(Math.sin(heading*Math.PI/4)>.01?-1:1,1);
  c.drawImage(sheets.hawk,frame%7*512,Math.floor(frame/7)*512,512,512,-239,-420,512,512);
 }else glow(c,0,-86,32,'#e4ae56');
 c.restore();
}
export function aegisCast(p,now,moving,reduced){
 if((p.baseCls||p.cls)!=='gladiator'||!(p.activeUntil>now)||reduced)return null;
 const t=(now-(p.activeUntil-8000))/1100;
 return t>=0&&t<1?{kind:'aegis',progress:t,moving}:null;
}

// This is the caster's sigil. It follows the visible mage independently
// of the meteor's fixed destination and remains under the player sprites.
export function meteorSigil(c,p,now,reduced){
 if((p.baseCls||p.cls)!=='mage'||!(p.activeUntil>now))return;
 const age=now-p.activeUntil+950;
 if(age<0)return;
 const t=reduced?0:age/1000;
 const opacity=Math.min(1,age/85,(950-age)/300);
 const scale=reduced?1:1-.34*Math.max(0,1-age/230)**2;
 c.save();c.translate(p.x,p.y*flat);c.scale(scale,.56*scale);
 c.globalAlpha*=opacity;
 const bg=c.createRadialGradient(0,0,6,0,0,102);
 bg.addColorStop(0,'#c9341322');bg.addColorStop(.63,'#8a100884');
 bg.addColorStop(.8,'#ff59006e');bg.addColorStop(1,'#ff880000');
 c.fillStyle=bg;c.fillRect(-104,-104,208,208);
 for(const r of [49,72,86]){
  rim(c,0,0,r,'#ff4c00aa',5);
  rim(c,0,0,r,'#ffdf76',1.6);
 }
 c.rotate(t*1.55);
 c.beginPath();
 for(let i=0;i<2;i++){
  for(let j=0;j<3;j++){
   const a=(i+2*j)*TAU/6;
   c[j?'lineTo':'moveTo'](71*Math.cos(a),71*Math.sin(a));
  }
  c.closePath();
 }
 c.strokeStyle='#ff8728';c.lineWidth=3;c.stroke();
 c.strokeStyle='#fff2a5';c.lineWidth=1.1;c.stroke();
 for(let i=0;i<6;i++){
  c.rotate(TAU/6);
  glow(c,71,0,11,'#ff9a18');
  c.beginPath();c.arc(0,0,43,.07,.95);c.lineWidth=2;c.stroke();
 }
 c.rotate(-t*2.64);
 for(let i=0;i<36;i++){
  c.rotate(TAU/36);c.beginPath();
  if(i%3){c.moveTo(77,-2);c.lineTo(82,0);c.lineTo(77,2);}
  else{c.moveTo(73,0);c.lineTo(81,-4);c.lineTo(91,0);c.lineTo(81,4);c.closePath();}
  c.lineWidth=1.6;c.strokeStyle='#fff3af';c.stroke();
 }
 c.restore();
}

export function barrier(c,p,now,reduced){
 if((p.baseCls||p.cls)!=='gladiator'||!(p.activeUntil>now))return;
 const age=8000-(p.activeUntil-now),t=reduced?0:age/1000;
 const flare=p.guardAt?Math.max(0,1-(now-p.guardAt)/285):0;
 c.save();c.translate(p.x,p.y*flat);
 c.globalAlpha=Math.max(0,Math.min(1,age/160,(p.activeUntil-now)/210));
 sprite(c,'circle7',.4+.12*Math.sin(t*4),0,-5,160,102);
 const rise=reduced?1:Math.min(1,Math.max(0,age/810));
 const height=.08+.92*rise*rise*(3-2*rise);
 c.translate(0,-65*height);c.scale(1,1.19*height);
 const invocation=reduced?0:Math.max(0,1-Math.abs(age-795)/200);
 const r=64+invocation*5+(reduced?0:Math.sin(t*5)*1.7+flare*3);
 const grad=c.createRadialGradient(0,0,0,0,0,r);
 grad.addColorStop(0,'#fff7b008');grad.addColorStop(.6,'#ffcc2121');grad.addColorStop(.90,'#ffa90b5e');grad.addColorStop(1,'#ffe888cf');
 c.beginPath();c.arc(0,0,r,0,TAU);c.fillStyle=grad;c.fill();
 c.save();c.clip();
 const a=c.globalAlpha;
 c.globalAlpha=a*(.26+flare*.43);
 for(let row=-4;row<=4;row++)for(let col=-4;col<=4;col++){
  const x=col*20+(row%2)*10,y=row*17;
  if(Math.hypot(x,y)<35)continue;
  c.beginPath();
  for(let j=0;j<6;j++)c.lineTo(x+11*Math.sin(j*TAU/6),y+11*Math.cos(j*TAU/6));
  c.closePath();c.lineWidth=1;c.strokeStyle='#fff6ae';c.stroke();
 }
 c.restore();
 rim(c,0,0,r,'#fff5ab',1.6+2*flare+2*invocation);rim(c,0,0,r+3,'#ffbb379c',1);
 for(let j=0;j<4;j++){
  const v=j*TAU/4+t*.81;
  c.strokeStyle='#fffbd5';c.beginPath();c.arc(0,0,r-3,v,v+.35);c.stroke();
  glow(c,r*Math.cos(v),r*Math.sin(v),7+flare*5,'#ffc52b');
 }
 if(flare&&!reduced){c.globalAlpha=a*flare*.55;glow(c,41,-16,39,'#ffbc21')}
 c.restore();
}
// The shock front leaves the sword at contact. Narrow bevel and trailing
// filaments turn with the cut; only the last horizontal cut has a wide wake.
function blade(c,t,a,index,reduced){
 const last=index===2,sign=index===1?-1:1;
 const travel=reduced?1:1-(1-t)**3.6;
 const radius=78+222*travel,fade=reduced?1-t:Math.min(1,(1-t)*1.54);
 const blue=last?'#7542ff':'#115aff',ice=last?'#bcaaff':'#54deff';
 c.translate(0,-57+13*travel);c.rotate(a);c.scale(1,sign);
 c.lineJoin='round';c.lineCap='round';
 const half=last?1.02:.93;
 function point(u,lag=0){
  const angle=half*u,rr=radius-lag;
  return [rr*Math.cos(angle),rr*Math.sin(angle)*(last?.81:.94)-.095*radius*Math.cos(angle*1.8)];
 }
 const head=reduced?1:Math.min(1,-.56+8*t);
 const tail=reduced?-1:Math.max(-1,-1.76+t*1.84);
 function band(width,lag,color,opacity){
  c.fillStyle=color;c.globalAlpha=fade*opacity;c.beginPath();
  for(const side of [-.08,.92])for(let j=0;j<=24;j++){
   const s=side<0?j/24:1-j/24;
   c.lineTo(...point(tail+(head-tail)*s,lag+side*width*Math.sin(Math.PI*s)**.77));
  }
  c.closePath();c.fill();
 }
 const w=(last?1.32:1)*(.7+.3*travel);
 band(61*w,1,blue,.18);band(36*w,0,blue,.37);band(18*w,0,ice,.63);
 band(8*w,0,'#dcffff',.9);band(3*w,-.5,'#ffffff',1);
 if(reduced)return;
 band(2*w,25*w,ice,.84);band(1.3,41*w,ice,.52);
 const random=i=>Math.sin(i*174.39+index*24.5);
 // Uneven, branching arcs skim the front, without radial spokes.
 for(let j=0;j<(last?3:2);j++){
  c.beginPath();
  for(let k=0;k<=19;k++){
   const v=k/19,u=tail+(head-tail)*v;
   const n=k+35*j+Math.floor(t*6)*83;
   const lag=6+(j*13+random(n)*11+random(n*3)*5)*Math.sin(v*Math.PI);
   const [x,y]=point(u,lag);
   c.lineTo(x,y);
   if(k%7===4){
    c.lineTo(...point(u+.04,lag+10));c.lineTo(...point(u-.04,lag+16));c.lineTo(...point(u+.03,lag+27));c.moveTo(x,y);
   }
  }
  c.globalAlpha=fade*.64;c.strokeStyle=blue;c.lineWidth=4;c.stroke();
  c.globalAlpha=fade;c.strokeStyle='#dbfaff';c.lineWidth=1.25;c.stroke();
 }
 c.globalAlpha=fade*.85;
 glow(c,...point(head,-1),last?24:16,ice);
 for(let j=0;j<(last?26:16);j++){
  const u=random(j+8)*.94;
  if(u>head)continue;
  const lag=(.25+.7*Math.abs(random(j+77)))*travel*112;
  c.beginPath();c.moveTo(...point(u,lag));c.lineTo(...point(u+.02,lag+5+6*random(j)));
  c.globalAlpha=fade*(1-t)*.94;c.lineWidth=1+random(j+45)*.64;c.strokeStyle=j%2?ice:'#fff7cf';c.stroke();
 }
}

export function skillAura(c,p,now,reduced){
 const t=reduced?0:now/1000,x=p.x,y=p.y*flat;
 if(p.hiddenWalk){
  c.save();c.globalAlpha=.65;sprite(c,'smoke14',.33+.13*Math.sin(t*4),x,y-54,116,141);c.restore();
 }else if((p.baseCls||p.cls)==='gunner'&&p.activeUntil>now){
  c.save();c.translate(x,y);c.scale(1,.43);
  rim(c,0,0,36,'#ffac47',2);c.rotate(t*3);
  for(let i=0;i<3;i++){glow(c,36,0,10,'#ff650a');c.rotate(TAU/3)}
  c.restore();
 }
}
export function fieldEffects(c,list,now,reduced){
 for(const f of list){
  if(now<f.at||now>=f.end)continue;
  if(f.kind==='meteor'){drawMeteor(c,f,now,reduced,false);continue;}
  const x=f.x,y=f.y*flat,age=now-f.at,k=f.kind,col=tone[k];
  let t=age/(f.end-f.at);
  c.save();c.translate(x,y);
  if(k==='thunder'){
   blade(c,t,f.angle,f.hit,reduced);
  }else if(k==='shock'){
   c.globalAlpha=1-t;
   if(!reduced)sprite(c,'lightning3',t,0,-49,134,144);
   glow(c,0,-48,29,'#67cfff');
  }else if(k==='shell'&&age<210){
   t=age/210;const dx=f.sx-x,dy=f.sy*flat-y-64;
   c.translate(dx*(1-t),dy*(1-t)-40*t-29*Math.sin(t*Math.PI));
   glow(c,0,0,20,col);rim(c,0,0,6,'#fff4ac',2);
  }else if(['detonate','shell'].includes(k)){
   const r=100;
   t=k==='shell'?(age-210)/400:t;
   c.globalAlpha=Math.min(1,(1-t)*2);
   rim(c,0,0,r,'#ffb5489c',2);glow(c,0,-15,r*.67,col);
   if(!reduced){
    rim(c,0,0,r*(1-(1-t)**4),'#ffe794',3*(1-t));
    sprite(c,'explosion_boom7',.16+.82*t,0,-34,r*1.38);
    sprite(c,'sparks5',t,0,-30,r*1.66);
   }
  }else{
   c.globalAlpha=Math.sin(t*Math.PI)**.6;
   c.save();c.scale(1,.5);rim(c,0,0,35+28*t,col,2);c.restore();
   if(k==='blink')sprite(c,'circle5',t,0,0,192);
   if(k==='veil')sprite(c,'smoke14',t,0,-54,156);
   for(let i=0;i<(reduced?2:14);i++){
    const theta=i*2.4+t*3,r=31+12*Math.sin(i*14);
    const u=Math.cos(theta)*r,v=-144*((i*.61+t)%1);
    glow(c,u,v,8,col);
    if(k==='blink'){c.fillStyle='#afffff88';c.fillRect(u,v,2,36);}
    if(k==='flight'){c.fillStyle='#9bfdc3';c.beginPath();c.ellipse(u,v,3,10,theta,0,TAU);c.fill();}
   }
  }
  c.restore();
 }
}

// The circle is in world coordinates, before any player is rendered.
// distance() already applies FLAT to y, so its radius is 100 on both axes.
export function healingCircle(c,p,now,reduced){
 if((p.baseCls||p.cls)!=='summoner'||!(p.activeUntil>now))return;
 const age=6000-(p.activeUntil-now);
 if(age<0)return;
 const t=reduced?0:age/1000,beat=reduced?0:t%1;
 c.save();c.translate(p.x,p.y*flat);
 c.globalAlpha*=Math.min(1,age/140,(6000-age)/200);
 const aura=c.createRadialGradient(0,0,0,0,0,100);
 aura.addColorStop(0,'#55fbaa14');aura.addColorStop(.67,'#0ad99738');
 aura.addColorStop(.91,'#063b2db5');aura.addColorStop(1,'#16ff8daa');
 c.fillStyle=aura;c.beginPath();c.arc(0,0,100,0,TAU);c.fill();
 rim(c,0,0,99,'#00f990',4);rim(c,0,0,100,'#dbffbf',1.25);
 rim(c,0,0,82,'#a3ffca',1.5);
 c.save();c.rotate(-t*.44);
 for(let i=0;i<12;i++){
  c.rotate(TAU/12);
  c.fillStyle='#bfffd3';c.beginPath();
  c.moveTo(84,0);c.lineTo(90,-3.6);c.lineTo(98,0);c.lineTo(90,3.6);c.closePath();c.fill();
  c.strokeStyle='#52f3ae';c.lineWidth=1.6;c.beginPath();c.arc(0,0,90,.085,.43);c.stroke();
  c.beginPath();c.moveTo(80,0);c.quadraticCurveTo(27,-3,23,40);c.quadraticCurveTo(60,31,80,0);c.stroke();
 }
 c.restore();
 if(!reduced){c.save();c.globalAlpha*=1-beat;rim(c,0,0,12+beat*85,'#b6ffd5',3);c.restore()}
 for(let i=0;i<6;i++){
  const a=i*TAU/6+t*.18,x=62*Math.cos(a),y=62*Math.sin(a),h=reduced?.45:(t+i*.37)%1;
  c.save();c.translate(x,y-24*h);c.globalAlpha*=Math.sin(h*Math.PI);
  glow(c,0,0,16,'#21fc84');c.fillStyle='#f5ffda';c.fillRect(-6,-1.6,12,3.2);c.fillRect(-1.6,-6,3.2,12);c.restore();
 }
 c.restore();
}
