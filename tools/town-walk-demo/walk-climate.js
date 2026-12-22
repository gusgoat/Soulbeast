(function(scope){
'use strict';
const path=new URL('../../assets/audio/walk/',document.currentScript?.src||location.href);
const forests={training:'butterflies',moonlight:'fireflies',mist:'rain',dragon:'snow',heaven:'butterflies',demon:'fire',binding:'embers'};
const themes={snow:'snow',jungle:'rain',castle:'butterflies',lava:'fire',roots:'fireflies'};
const counts={snow:64,rain:105,fireflies:22,butterflies:6,fire:35,embers:16};
const mod=(x,y)=>((x%y)+y)%y;
function create(){
 const particles=Array.from({length:105},()=>[Math.random(),Math.random(),Math.random(),Math.random()*6.28]);
 let track=null,src='',retry=0,volume=.35,check=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function silence(){if(track&&!track.paused)track.pause()}
 function clear(){silence();if(track){track.removeAttribute('src');track.load();track.remove();track=null}src=''}
 function mix(type,enabled,now){
  const sound=type==='rain'?'rain':type==='fire'||type==='embers'?'fire':'';
  if(sound!==src)clear();
  if(!sound||!enabled||document.hidden){silence();return}
  if(now>=check){
   check=now+400;
   try{const p=JSON.parse(localStorage.getItem('sealbeast_audio_v1')||'{}');volume=Math.max(0,Math.min(1,(p.volume??.35)*(p.effectsVolume??1)))}catch{}
  }
  if(volume===0){silence();return}
  if(!track){
   src=sound;track=new Audio(new URL(sound+'.mp3',path).href);track.loop=true;track.hidden=true;
   track.dataset.walkAudioTrack='weather';document.body.append(track);retry=0;
  }
  track.volume=volume*(type==='embers'?.17:.36);
  if(track.paused&&now>=retry){retry=now+1600;track.play()?.catch(()=>{})}
 }
 function hide(){if(document.hidden)silence()}
 document.addEventListener('visibilitychange',hide);
 window.addEventListener('pagehide',silence);
 function draw(canvas,type,now,enabled){
  mix(type,enabled,now);
  if(!counts[type]||!canvas||document.hidden)return;
  const w=canvas.clientWidth,h=canvas.clientHeight,c=canvas.getContext('2d');
  if(!w||!h||!c)return;
  const t=now*.001*(reduced.matches?.33:1),tau=Math.PI*2;
  c.save();c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  const count=Math.ceil(counts[type]*(reduced.matches?.34:Math.min(1,w*h/300000)));
  if(type==='fire'){
   const haze=c.createLinearGradient(0,h*.74,0,h);
   haze.addColorStop(0,'#fd731000');haze.addColorStop(1,'#ff521c38');
   c.fillStyle=haze;c.fillRect(0,h*.74,w,h*.26);
   // Warm rising wisps behind the sparks.
   for(let i=0;i<9;i++){
    const [a,b,r,p]=particles[i],life=mod(b+t*(.16+r*.1),1);
    const x=a*w+Math.sin(t+p)*18,y=h*(1.02-.46*life);
    c.save();c.translate(x,y);c.scale(.42,1);
    const g=c.createRadialGradient(0,0,0,0,0,84);
    g.addColorStop(0,'rgba(255,190,107,'+(.1*Math.sin(life*Math.PI))+')');
    g.addColorStop(1,'rgba(250,119,38,0)');
    c.fillStyle=g;c.fillRect(-84,-84,168,168);c.restore();
   }
   for(let i=0;i<16;i++){
    const x=(i<8?0:w)+(i<8?1:-1)*(i%8)*7,y=h+8;
    const length=25+Math.sin(t*4+i)*12+32*(1-(i%8)/8),sway=8*Math.sin(t*4+i);
    const g=c.createLinearGradient(x,y,x,y-length);
    g.addColorStop(0,'#ffde78aa');g.addColorStop(.55,'#ff6d204f');g.addColorStop(1,'#f9521100');
    c.fillStyle=g;c.beginPath();c.moveTo(x-10,y);c.bezierCurveTo(x+8,y-length*.3,x-14,y-length*.6,x+sway,y-length);
    c.quadraticCurveTo(x+13,y-length*.35,x+10,y);c.fill();
   }
  }
  for(let i=0;i<count;i++){
   const [a,b,r,p]=particles[i];
   let x=a*w,y=b*h;
   if(type==='rain'){
    const f=(y+t*(410+r*350))/(h+30);
    y=mod(f,1)*(h+30)-15;x=mod(x-y*.23+Math.floor(f)*73,w);
    c.strokeStyle='rgba(202,235,255,'+(.16+.26*r)+')';c.lineWidth=.65+.65*r;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+2+r*3,y-9-r*12);c.stroke();
    if(i%6===0){
     const age=mod(t*1.9+p,1);c.strokeStyle='rgba(202,235,255,'+(.4*(1-age))+')';
     c.beginPath();c.ellipse(a*w,h*(.43+b*.55),age*7+.1,age*2+.1,0,0,tau);c.stroke();
    }
   }else if(type==='snow'){
    y=mod(y+t*(22+r*34),h+12)-6;x=mod(x+Math.sin(t*.88+p)*14+t*9,w);
    c.fillStyle='rgba(244,252,255,'+(.36+r*.55)+')';c.beginPath();c.arc(x,y,.7+r*1.65,0,tau);c.fill();
   }else if(type==='butterflies'){
    x=mod(x+t*(7+r*13)+Math.sin(t+p)*17,w+40)-20;y=h*(.17+.68*b)+Math.sin(t*1.7+p)*21+Math.cos(t*.51+p)*14;
    c.save();c.translate(x,y);c.rotate(1+.65*Math.sin(t*1.7+p));const flap=.28+.72*Math.abs(Math.sin(12*t+p));
    for(const side of [-1,1]){
     c.save();c.scale(flap*side*(r*.35+.72),.75+r*.4);c.strokeStyle='#261633dc';c.lineWidth=1.2;
     c.fillStyle=['#72d8ff','#ffc452','#dfabff'][i%3];
     for(const [cx,cy,rx,ry] of [[4,-2,3.4,5],[3,3,2.6,3]]){
      c.beginPath();c.ellipse(cx,cy,rx,ry,.6,0,tau);c.fill();c.stroke();
     }
     c.fillStyle='white';c.fillRect(4,-5,1.5,1.5);c.restore();
    }
    c.fillStyle='#41253d';c.fillRect(-.8,-4,1.6,9);c.restore();
   }else{
    const glow=type==='fireflies',life=mod(t*(.11+r*.12)+b,1);
    x+=Math.sin(t+p)*14;y=glow?y+Math.cos(t*.8+p)*18:h*(1-life*.83);
    c.globalAlpha=glow?.48+.44*Math.sin(p+t*2):Math.sin(life*Math.PI);
    const g=c.createRadialGradient(x,y,0,x,y,9);
    g.addColorStop(0,glow?'#fffdb3':'#ffce71');g.addColorStop(.26,glow?'#dbff645e':'#ff853352');g.addColorStop(1,'#ffba2500');
    c.fillStyle=g;c.fillRect(x-9,y-9,18,18);
    c.fillStyle=glow?'#ffffbc':'#ffcb62';c.fillRect(x,y,1.7,glow?1.7:3.5);
   }
  }
  c.restore();
 }
 return {draw,silence,dispose(){clear();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',silence)}};
}
// Preserve actor identity for the voice cooldown even as positions change.
function voiceActors(){
 const cache=new WeakMap(),models=new Map((scope.LivingBeastCatalog?.models||[]).map(m=>[m.id,m]));
 return (actors,scale=1)=>{
  const out=[];
  for(const e of actors){
   if(!e||e.state&&e.state!=='roaming'||e.dead||e.cooldown>0||e.hp===0)continue;
   // Party enemies carry appearance, solo enemies carry beastForm, regional patrols only a model ID.
   const model=models.get(e.modelId||e.beastModelId);
   const sp=e.appearance?.sp||e.beastSpecies||e.sp||model?.sp||e.modelId;
   if(!sp)continue;
   const beastForm=e.appearance?.form??e.appearance?.evo??e.beastForm??e.evo??e.form??model?.form??0;
   const p=e.position||e;let point=cache.get(e);
   if(!point||point.sp!==sp||point.beastForm!==beastForm){
    point={sp,beastForm};cache.set(e,point);
   }
   point.beastModelId=model?.sp===sp&&model.form===beastForm?model.id:undefined;
   point.x=p.x*scale;point.y=p.y*scale;out.push(point);
  }
  return out;
 };
}
scope.WalkClimate={create,forests,themes,voiceActors};
})(globalThis);
