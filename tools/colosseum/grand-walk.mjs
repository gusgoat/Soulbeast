/** เอฟเฟกต์สกิลฉากเดินโคลอสเซียม วาดด้วยชุดเดียวกับสนามหกเหลี่ยม (GrandFX)
 * วาดภาพอย่างเดียว อ่านสถานะจากเซิร์ฟเวอร์ ไม่แตะดาเมจ ระยะ เวลา หรือเสียง
 * เครื่องที่ใช้ไม่ได้หรือช้าเกินไปจะกลับไปใช้ภาพเดิมใน ability-art.mjs เอง
 * ระยะทุกท่าเป็นวงกลมบนจอ เพราะ distance() คูณ FLAT ให้แกน y แล้ว
 */
const FLAT=.64, SCRIPT=new URL('../../battle-ui-v1/skill-fx/grand-fx.js?v=12',import.meta.url).href;
let kit=null,loading=false,off=false;
// ผิดพลาดแม้ครั้งเดียว กลับไปใช้ภาพเดิมจนกว่าจะเปิดหน้าใหม่ สนามต้องไม่หยุดเพราะเอฟเฟกต์
function classic(error){off=true;console.warn('Colosseum effects: classic',error);}
export function prepareGrand(){
 if(loading||off)return;
 loading=true;
 const wake=()=>{try{kit=()=>globalThis.GrandFX.kit();if(!kit()){off=true;return;}bakeMines();}catch(error){classic(error);}};
 const idle=()=>(globalThis.requestIdleCallback||setTimeout)(wake);
 if(globalThis.GrandFX?.kit){idle();return;}
 const s=document.createElement('script');
 s.src=SCRIPT;s.onload=idle;s.onerror=()=>{off=true;};document.head.append(s);
}

// เวลาที่ภาพอยู่ต่อหลังเหตุการณ์เริ่ม (วินาที) ค้างเฉพาะบนจอ ไม่เกี่ยวกับกติกา
const LIFE={thunder:1.05,shock:.7,meteor:4.1,aegis:1.1,veil:1.15,flight:1.3,ammo:.8,blink:1.1,shell:1.45,detonate:1.6,place:.8};
const DARK=[[.3,.16,.85],[.72,.6,1]], EMBER=[[1,.26,.03],[1,.74,.24]], VIOLET=[[.42,.2,1],[.82,.74,1]], SUN=[[1,.56,.06],[1,.9,.5]], SPIRIT=[[.05,.82,.42],[.7,1,.72]], BLUE=[[.12,.42,1],[.66,.94,1]];

export class GrandWalk{
 constructor(){this.seen=new Map();this.mines=new Map();this.quality=1;this.slow=0;this.pace=[0,0];this.last=0;this.busy=false;this.frames=0;this.fixed=false;}
 // คืน true เมื่อเฟรมนี้ใช้ภาพใหม่
 begin(view,{fx=[],players=[],mines=[],now}){
  if(off||!kit)return false;
  this.K=kit();if(!this.K)return false;
  this.pacing();if(off)return false;
  this.view=view;this.now=now;this.players=players;this.t=now%600000/1000;
  for(const f of fx){
   const key=[f.kind,f.at,Math.round(f.x),Math.round(f.y),f.hit??''].join('|');
   if(!this.seen.has(key))this.seen.set(key,{...f,key,seed:(f.at*7+f.x*13+f.y*31)%997|0});
  }
  const spots=new Set();
  for(const m of mines){
   const key=Math.round(m.x)+'|'+Math.round(m.y);spots.add(key);
   if(this.mines.has(key))continue;
   this.mines.set(key,now);
   // เห็นทุ่นใหม่ใต้เท้าพ่อค้า แปลว่าเพิ่งวาง
   if(players.some(p=>(p.baseCls||p.cls)==='merchant'&&Math.hypot(p.x-m.x,(p.y-m.y)*FLAT)<16))this.seen.set('place|'+key+now,{kind:'place',x:m.x,y:m.y,at:now,seed:7});
  }
  for(const key of this.mines.keys())if(!spots.has(key))this.mines.delete(key);
  for(const [key,f] of this.seen)if(now-f.at>LIFE[f.kind]*1000||f.at-now>2000)this.seen.delete(key);
  return true;
 }
 // เทียบเวลาต่อเฟรมตอนมีเอฟเฟกต์กับตอนว่าง ถ้าเครื่องหน่วงจริงจะลดความละเอียด แล้วค่อยกลับไปใช้ภาพเดิม
 pacing(){
  const t=performance.now(),dt=t-this.last;this.last=t;
  if(this.fixed||dt>250)return;
  const i=this.busy?1:0;this.pace[i]=this.pace[i]?this.pace[i]*.95+dt*.05:dt;
  this.frames=this.busy?this.frames+1:0;this.busy=false;
  const [idle,work]=this.pace;if(!idle||this.frames<45||work<24||work<idle*1.35)return;
  this.frames=0;
  if(this.quality>.55)this.quality*=.8;
  else if(work>34&&work>idle*1.6){off=true;console.warn('Colosseum effects: classic');}
 }
 on([x,y],r){const v=this.view;return x>-r&&y>-r&&x<v.w+r&&y<v.h+r;}
 at(o){return [o.x-this.view.left,o.y*FLAT-this.view.top];}
 // แต่ละชั้นรวมทุกท่าแล้ววาดครั้งเดียว ไม่มีท่าทำงานก็ไม่วาดเลย
 layer(c,part){
  const jobs=[];
  for(const p of this.players){
   if(p.sp||p.infantry||p.phase&&p.phase!=='walk')continue;
   const cls=p.baseCls||p.cls,left=(p.activeUntil-this.now)/1000,draw=left>0&&HOLD[cls]||p.flying&&HOLD.druid||p.hiddenWalk&&HOLD.archer;
   if(!draw?.[part]||cls==='druid'&&!p.flying||(cls==='archer'||cls==='thief')&&!p.hiddenWalk)continue;
   const o=this.at(p);if(this.on(o,190))jobs.push([draw[part],o,left,p]);
  }
  for(const f of this.seen.values()){
   const draw=CAST[f.kind]?.[part];if(!draw)continue;
   const o=this.at(f);if(this.on(o,420))jobs.push([draw,o,(this.now-f.at)/1000,f]);
  }
  if(!jobs.length)return;
  const began=performance.now(),v=this.view,s=Math.min(v.scale,1.6,1150/v.cssW)*this.quality,K=this.K,g=K.g;
  g.begin(Math.max(2,Math.round(v.cssW*s)),Math.max(2,Math.round(v.cssH*s)),v.w,v.h,this.t,jobs.length>5?.6:1);
  for(const [draw,o,t,who] of jobs)draw(K,o,t,who,this);
  c.drawImage(g.end(true),v.left,v.top,v.w,v.h);
  this.busy=true;if(this.fixed)return;
  this.slow=this.slow*.92+(performance.now()-began)*.08;
  if(this.slow>10&&this.quality>.55){this.quality*=.8;this.slow=5;}
 }
 ground(c){this.layer(c,'ground');}
 front(c){this.layer(c,'front');}
 // แรงสั่นตอนอุกกาบาตลงใกล้ตัว ขยับเฉพาะภาพ ไม่ขยับกล้องที่ใช้เล็ง
 shake(me){
  let x=0,y=0,most=0;
  for(const f of this.seen.values()){
   if(f.kind!=='meteor')continue;
   const h=(this.now-(f.impactAt??f.at+650))/1000;if(h<0||h>.34)continue;
   const near=1-Math.min(1,Math.hypot(f.x-me.x,(f.y-me.y)*FLAT)/420),a=6*near*(1-h/.34)**2;
   x+=Math.sin(h*71)*a;y+=Math.cos(h*83)*a;most+=a;
  }
  return most>.05?{x,y,zoom:(w,h)=>1+2.1*most/Math.min(w,h)}:null;
 }
 mine(c,m,now){return drawBakedMine(c,m,now);}
}
for(const [name,calm] of [['begin',false],['ground'],['front'],['shake',null],['mine',false]]){
 const draw=GrandWalk.prototype[name];
 GrandWalk.prototype[name]=function(...args){
  if(off)return calm;
  try{return draw.apply(this,args);}catch(error){classic(error);return calm;}
 };
}

const up=(o,x,y)=>[o[0]+x,o[1]-y];
const polar=(o,a,r,lift=0)=>[o[0]+Math.cos(a)*r,o[1]+Math.sin(a)*r-lift];
const live=(t,a,b)=>t>a&&t<b;
const wave=(K,p,t,r,C,L=.5,seed=1,flat=1,a=1)=>{if(live(t,0,L)){const e=K.ease(t/(L*.9));K.g.fx(6,p,[r*1.1*e,r*1.1*flat*e],C,{uP1:t/L,uSeed:seed,uA:a});}};
const flash=(K,p,t,r,C,k=9,a=1)=>{if(t>0&&t<.7)K.g.fx(0,p,[r,r*.92],C,{uA:a*Math.exp(-t*k)});};
const star=(K,p,t,r,C,k=8,turn=0)=>{if(t>0&&t<.5)K.g.fx(10,p,[r,r],C,{uA:1.2*Math.exp(-t*k),uR:turn});};
const boom=(K,p,t,L,r,C,smoke=.75,seed=3)=>{if(live(t,0,L))K.g.fx(2,[p[0],p[1]-t*r*.16],[r,r],C,{uP1:Math.pow(t/L,.75),uP2:smoke,uSeed:seed});};
const flatBolt=(K,a,b,seed,w,br,bright,C,al)=>{K.bolt(a,b,seed,w,br,bright);K.g.bolts(K.verts,C,al);};

// ---------------- ท่าที่ทำงานค้างบนตัวผู้เล่น: (K, จุดเท้า, วินาทีที่เหลือ, ผู้เล่น) ----------------
const HOLD={
 // ดาบอัสนีย์: ดาบแสงยักษ์เงื้อก่อนคลื่นแต่ละลูก
 swordsman:{
  ground(K,o,left,p){
   if(p.thunderAngle==null)return;const t=1.5-left,a=K.env(t,0,.12,1.35,1.5);
   K.g.fx(1,o,[62,38],BLUE,{uP1:K.clamp(t*4),uA:a,uQ:[8,3,1,1],uSeed:4});K.g.fx(0,o,[92,56],BLUE,{uA:a*.55});
  },
  front(K,o,left,p,W){
   if(p.thunderAngle==null)return;const t=1.5-left,j=Math.min(2,Math.floor(t/.5)),h=t-(j*.5+.25),s=j===1?-1:1,{g}=K;if(h>.17||h<-.24)return;
   const q=K.clamp((h+.2)/.3),e=q*q*(3-2*q),turn=p.thunderAngle+s*K.mix(-1.5,1.15,e),al=K.env(h,-.24,-.1,.05,.17),L=j===2?64:52,C=j===2?VIOLET:BLUE;
   for(let i=3;i>=0;i--){const b=turn-s*i*.17*(h>-.12?1:.2),c=polar(o,b,38+L,52);g.obj('sword0',c,L,C,{to:b,uA:al*[1,.42,.24,.12][i],uGl:1.9,uBr:1.35});if(!i){g.fx(29,c,[L*1.25,7],C,{uR:b,uP1:.35,uA:al*.8});g.fx(10,polar(o,b,38+L*2,52),[26,26],C,{uA:al,uR:t*5});}}
   if(h<0)for(let i=0;i<3;i++){const r=K.rng(Math.floor(W.t*22)*7+i),b=turn+(r()-.5)*.5;K.bolt(polar(o,b,30,52),polar(o,b+(r()-.5)*.6,60+r()*L*1.4,52+r()*30),Math.floor(W.t*22)*3+i,1.7,2,al);}g.bolts(K.verts,C);
  }
 },
 // โล่ศักดิ์สิทธิ์: วงเวททอง โดมหกเหลี่ยม และโล่สี่บานโคจร
 gladiator:{
  ground(K,o,left,p,W){
   const t=8-left,a=K.env(t,0,.2,7.72,8),{g}=K;
   g.fx(0,o,[112,68],SUN,{uA:a*.5});g.fx(1,o,[88,55],SUN,{uP1:K.clamp(t*2),uA:a*.95,uQ:[6,2,2,1],uSeed:3});
   if(t<1)g.fx(5,up(o,0,86),[34*K.env(t,0,.15,.5,1)+10,104],SUN,{uP1:1,uA:K.env(t,0,.12,.45,.95)*.75,uSeed:2});
   shields(K,o,t,a,false,W);
  },
  front(K,o,left,p,W){
   const t=8-left,a=K.env(t,0,.12,7.72,8),{g}=K,rise=K.clamp((t-.12)/.72),hit=p.guardAt?(W.now-p.guardAt)/1000:9,b=hit<.6?Math.exp(-hit*6):0,m=up(o,0,62);
   g.fx(14,m,[76+4*b,88+4*b],SUN,{uP1:rise,uA:a*(.62+.5*b)});g.fx(28,m,[80,92],SUN,{uP1:.52-.2*b,uA:a*rise*(.34+b),uSeed:1.5});
   shields(K,o,t,a,true,W);
   const c=t-.78;if(live(c,0,.7)){const e=K.ease(c/.5);g.emb(K.E.shield,m,[40+40*e,44+44*e],SUN,{uA:1.1*(1-c/.7)});wave(K,o,c,128,SUN,.6,2,.62);star(K,up(o,0,98),c,86,K.COL.holy,7);g.part(38,0,0,m,c,SUN,{life:.7,spd:300,drag:3,sz:4.2,str:.014},1);}
   if(hit<.6){const q=(p.guardAt%7)/7*K.TAU,e=[m[0]+Math.cos(q)*66,m[1]+Math.sin(q)*62];g.fx(28,m,[82+60*K.ease(hit/.5),94+60*K.ease(hit/.5)],K.COL.holy,{uP1:hit/.6,uSeed:3});star(K,e,hit,70,K.COL.holy,7,q);g.part(26,0,0,e,hit,SUN,{life:.5,spd:360,ang:[q,2.4],drag:3.2,g:260,sz:4.4,str:.016},1);}
   const z=.3-left;if(z>0)g.part(34,0,3,m,z,SUN,{life:.6,spd:240,drag:2,g:260,sz:7,e:[90,100]},1);
  }
 },
 // นักเวท: วงเวทเดิมอยู่ครบ เสริมลำไฟกับสะเก็ดลอยขึ้น
 mage:{
  ground(K,o,left){const t=.95-left,a=K.env(t,0,.1,.6,.95);K.g.fx(0,o,[130,78],EMBER,{uA:a*.7});K.g.fx(13,o,[118,68],EMBER,{uP1:.25,uA:a*.8,uSeed:2});K.g.fx(5,up(o,0,78),[42,96],EMBER,{uP1:K.clamp(t*5),uA:a*.5,uSeed:5});},
  front(K,o,left){const t=.95-left;K.g.part(34,0,0,o,t,EMBER,{life:.6,spread:.35,spd:210,ang:[-1.571,.5],drag:1.4,sz:4,str:.012,e:[120,46]},1);if(t<.65){const k=K.clamp(t/.6),p=up(o,0,118);K.g.fx(31,p,[17*k,17*k],EMBER,{uSeed:3,uA:1});K.g.fx(0,p,[46*k,46*k],EMBER,{uA:.8});}else star(K,up(o,0,118),t-.65,80,EMBER,9);}
 },
 // มือปืน: กระสุนระเบิดสามนัดโคจรรอบเอว
 gunner:{
  ground(K,o,left,p,W){const t=5-left,a=K.env(t,0,.25,4.75,5);K.g.fx(0,o,[72,44],EMBER,{uA:a*.5});K.g.fx(1,o,[50,31],EMBER,{uP1:K.clamp(t*3),uA:a*.9,uQ:[4,1,1,-1],uSeed:6});rounds(K,o,t,a,false);},
  front(K,o,left,p,W){const t=5-left,a=K.env(t,0,.25,4.75,5);rounds(K,o,t,a,true);}
 },
 // นักอัญเชิญ: วงฟื้นพลังรัศมี 100 เต้นตรงจังหวะฮีลทุก 1 วินาที
 summoner:{
  ground(K,o,left,p,W){
   const t=6-left,a=K.env(t,0,.2,5.7,6),{g}=K,b=t%1,e=K.ease(t/.45);
   g.fx(0,o,[142,142],SPIRIT,{uA:a*.42});g.fx(1,o,[105*e,105*e],SPIRIT,{uP1:1,uA:a*.95,uQ:[12,5,2,1],uSeed:5});g.fx(1,o,[64*e,64*e],K.COL.heal,{uP1:1,uA:a*.7,uQ:[6,2,1,-1],uSeed:2});
   g.fx(6,o,[112*K.ease(b/.8),112*K.ease(b/.8)],SPIRIT,{uP1:b*.85,uA:a*1.1,uSeed:Math.floor(t)});
   if(t>.95)g.fx(0,o,[120,120],SPIRIT,{uA:a*.55*Math.exp(-b*5)});
   spirits(K,o,t,a,false,W);
  },
  front(K,o,left,p,W){
   const t=6-left,a=K.env(t,0,.2,5.7,6),{g}=K;spirits(K,o,t,a,true,W);
   for(let i=0;i<7;i++){const u=(t*.55+i*.143)%1,q=i*2.399,r=34+(i*29)%58;g.flip('plusGreen',[o[0]+Math.cos(q)*r,o[1]+Math.sin(q)*r*.72-70*u],[9,9],0,SPIRIT,{uA:a*K.env(u,0,.18,.6,1),uGl:0,uBr:1});}
  }
 },
 // เหยี่ยว: ปีกแสงข้างหลังและลมหมุนใต้ตัว
 druid:{
  ground(K,o,left,p,W){
   const t=W.t,{g}=K,b=.5+.5*Math.sin(t*3.2),a=left>0?K.clamp(left/.3):1,m=up(o,0,100);
   g.fx(13,o,[76,34],K.COL.wind,{uP1:.3,uA:a*.8,uSeed:3});g.fx(1,o,[50,22],SPIRIT,{uP1:1,uA:a*.45,uQ:[5,2,0,1],uSeed:2});
   g.fx(0,m,[118,82],SPIRIT,{uA:a*(.42+.12*b)});g.obj('wings',up(o,0,112),118+5*b,SPIRIT,{uA:a*(.62+.12*b),uGl:1.5,uBr:1.1});
  },
  front(K,o,left,p,W){
   const t=W.t,{g}=K,a=left>0?K.clamp(left/.3):1;
   for(let i=0;i<3;i++){const u=(t*.8+i/3)%1;g.fx(12,up(o,0,100-10*i),[92-10*i,25],i%2?SPIRIT:K.COL.wind,{uP1:u,uR:i*2.2,uSeed:i,uA:a*.6*Math.sin(u*Math.PI)});}
   for(let i=0;i<5;i++){const u=(t*.42+i/5)%1,q=i*2.399+u*3;g.fx(10,[o[0]+Math.cos(q)*66,o[1]-60-70*u+Math.sin(q)*16],[9,9],SPIRIT,{uA:a*Math.sin(u*Math.PI)});}
  }
 },
 // ล่องหน: เงาม่วงจาง ๆ เฉพาะทีมตัวเองเห็น ไม่บังตัวละคร
 archer:{
  ground(K,o,left,p,W){const t=W.t,{g}=K,a=K.clamp(left/.3);g.fx(9,o,[52,27],DARK,{uA:a*.7});g.fx(13,o,[72,38],DARK,{uP1:.22,uA:a*.95,uSeed:4});g.fx(1,o,[42,24],DARK,{uP1:1,uA:a*.55,uQ:[5,2,0,-1],uSeed:5});for(const s of [-1,1]){const u=(t*.45+(s>0?.5:0))%1;g.fx(0,[o[0]+s*(10+26*u),o[1]-48],[22,52],DARK,{uA:a*.6*Math.sin(u*Math.PI)});}},
  front(K,o,left,p,W){const t=W.t,{g}=K,a=K.clamp(left/.3);for(let i=0;i<2;i++){const u=(t*.5+i/2)%1;g.fx(12,up(o,0,30+30*i),[48,17],DARK,{uP1:u,uR:i*Math.PI,uSeed:i,uA:a*.7*Math.sin(u*Math.PI)});}g.emb(K.E.eye,up(o,0,112),[13,12],DARK,{uA:a*(.55+.25*Math.sin(t*2.6))});}
 }
};
HOLD.thief=HOLD.archer;
function shields(K,o,t,a,front,W){
 const e=K.clamp((t-.25)/.6);if(e<=0)return;
 for(let i=0;i<4;i++){const q=i*Math.PI/2+t*1.15,s=Math.sin(q);if(s>0!==front)continue;const p=[o[0]+Math.cos(q)*74*e,o[1]-56+s*22*e],b=Math.pow(Math.max(0,Math.sin(t*2.4+i*1.57)),8);K.g.fx(0,p,[34,40],SUN,{uA:a*e*(front?.75:.4)});K.g.obj('shield',p,20*e,SUN,{uA:a*(front?1:.6),uGl:1.1+b*1.6,uR:Math.cos(q)*.12});if(front&&b>.15)K.g.fx(10,up(p,5,8),[24*b,24*b],K.COL.holy,{uA:b*a});}
}
function rounds(K,o,t,a,front){
 for(let i=0;i<3;i++){const q=i*K.TAU/3+t*2.9,s=Math.sin(q);if(s>0!==front)continue;const p=[o[0]+Math.cos(q)*44,o[1]-48+s*15],to=q+Math.PI/2;K.g.fx(0,p,[25,25],EMBER,{uA:a*(front?.9:.5)});K.g.fx(18,[p[0]-Math.cos(to)*15,p[1]-Math.sin(to)*5],[20,6],EMBER,{uR:Math.atan2(Math.sin(to)*.34,Math.cos(to)),uP1:.75,uA:a*.9});K.g.obj('bullet',p,12.5,EMBER,{to:Math.atan2(Math.sin(to)*.34,Math.cos(to)),uA:a*(front?1:.55),uGl:1.3});}
}
function spirits(K,o,t,a,front,W){
 const e=K.ease(t/.6);
 for(let i=0;i<4;i++){const q=i*Math.PI/2+t*1.05,s=Math.sin(q);if(s>0!==front)continue;const p=[o[0]+Math.cos(q)*92*e,o[1]+s*92*e-26-5*Math.sin(t*3+i)],al=a*(front?1:.75),dir=q+Math.PI/2;K.g.fx(0,p,[28,28],SPIRIT,{uA:al*.9});K.g.fx(18,[p[0]-Math.cos(dir)*20,p[1]-Math.sin(dir)*20],[26,8],SPIRIT,{uR:dir,uP1:.75,uA:al*.8});K.g.emb(K.E.soul,p,[14,15],SPIRIT,{uA:al});}
}

// ---------------- เหตุการณ์ครั้งเดียว: (K, จุดเกิด, วินาทีหลังเกิด, ข้อมูล) ----------------
const CAST={
 // คลื่นดาบสายฟ้า กรวย 120 องศา ระยะ 300 ตรงกับเขตดาเมจ
 thunder:{
  ground(K,o,h,f,W){
   const {g}=K,a=f.angle,last=f.hit===2,C=last?VIOLET:BLUE,k=K.ease(h/.3);
   if(h<.62)g.fx(20,polar(o,a,158),[172,last?330:290],C,{uR:a,uP1:k*1.12,uP2:K.clamp((h-.16)/.46)*1.1-.15,uA:.42*(1-K.clamp((h-.3)/.32)),uSeed:f.hit+2});
   const tick=Math.floor(h*24),n=last?7:5;if(h<.75){for(let i=0;i<n;i++){const r=K.rng(f.seed+i*17+tick*3),q=a+((i+.5)/n-.5)*1.9+(r()-.5)*.12;if(r()<.22)continue;K.bolt(polar(o,q,46+60*k),polar(o,q+(r()-.5)*.14,60+232*k),f.seed+i*5+tick*11,last?3:2.3,3,1-K.clamp((h-.25)/.5));}g.bolts(K.verts,C);}
   for(let i=0;i<(last?5:3);i++){const r=K.rng(f.seed+i*41),q=a+(r()-.5)*1.6,d=110+r()*165,p=polar(o,q,d),s=30+r()*(last?34:16);if(d<300*k+20)g.fx(4,p,[s*1.3,s],C,{uP1:Math.max(0,1-h/.9),uP2:1,uA:K.env(h,.02,.1,.6,1.05)*.95,uSeed:i+f.hit*3});}
  },
  front(K,o,h,f,W){
   const {g}=K,a=f.angle,last=f.hit===2,s=f.hit===1?-1:1,C=last?VIOLET:BLUE,L=.44,k=K.clamp(h/L),r=K.mix(74,last?316:304,1-(1-k)**2.6),m=up(o,0,38*(1-k)),z=r*.76,n=polar(m,a,r*.27),al=1-K.clamp((k-.62)/.38);
   if(k<1){
    // วงโค้งวางเยื้องไปข้างหน้า ปลายคมจึงจบที่ขอบกรวย ไม่ล้นไปด้านหลัง
    g.fx(12,n,[z,z*1.06*s],C,{uR:a,uP1:.18+k*.42,uSeed:f.hit+1,uA:1.15*al});g.fx(12,polar(n,a,-z*.1),[z*.9,z*.98*s],last?BLUE:K.COL.ice,{uR:a+.05*s,uP1:.2+k*.42,uSeed:f.hit+5,uA:.7*al});if(last)g.fx(12,polar(n,a,-z*.24),[z*.76,z*.86*s],VIOLET,{uR:a-.05,uP1:.22+k*.42,uSeed:9,uA:.6*al});
    const tick=Math.floor(h*26),N=last?7:5;let q=polar(m,a-.92,r*.97);for(let i=1;i<=N;i++){const n=polar(m,a-.92+1.84*i/N,r*(.97-.05*((i+tick)%2)));K.bolt(q,n,f.seed+tick*7+i,last?2.8:2.1,2,al);q=n;}g.bolts(K.verts,K.COL.volt);
    g.fx(0,polar(m,a,r*.9),[r*.42,r*.42],C,{uA:.5*al});
   }
   flash(K,polar(o,a,50,46),h,130,C,10,.9);star(K,polar(o,a,58,46),h,last?120:84,K.COL.ice,9,a);
   g.part(last?120:70,0,0,polar(o,a,90,30),h,[C[0],K.COL.ice[1]],{life:.55,spread:.1,spd:last?1150:900,ang:[a,1.9],drag:3.4,sz:4.6,str:.018},1);
   if(last)for(let i=0;i<4;i++){const w=.04+i*.05,u=h-w;if(!live(u,0,.3))continue;const q=K.rng(f.seed+i*91),p=polar(o,a+(i/3-.5)*1.5,140+q()*130),tick2=Math.floor(u*30);K.bolt([p[0]+(q()-.5)*90,p[1]-330],p,f.seed+i*13+tick2,4.2,6,1-u/.3);g.bolts(K.verts,VIOLET);flash(K,p,u,95,VIOLET,10);g.part(18,0,0,p,u,VIOLET,{life:.4,spd:420,ang:[-1.571,2.8],drag:3,g:700,sz:4,str:.016},1);}
  }
 },
 shock:{
  ground(K,o,h){wave(K,o,h,58,BLUE,.42,2,.6);if(h<.6)K.g.fx(0,o,[70,40],BLUE,{uA:.8*Math.exp(-h*6)});},
  front(K,o,h,f){
   const {g}=K,m=up(o,0,50),tick=Math.floor(h*26),a=1-K.clamp(h/.42);
   if(h<.16){K.bolt([o[0]+((f.seed%60)-30),o[1]-280],m,f.seed+tick,3.6,5,1);}
   if(h<.42)for(let i=0;i<4;i++){const r=K.rng(f.seed+tick*9+i),q=r()*K.TAU,e=q+1.2+r()*1.6;K.bolt([m[0]+Math.cos(q)*30,m[1]+Math.sin(q)*46],[m[0]+Math.cos(e)*34,m[1]+Math.sin(e)*50],f.seed+tick*5+i,1.8,2,a);}
   g.bolts(K.verts,K.COL.volt);flash(K,m,h,72,BLUE,8);star(K,m,h,74,K.COL.ice,9,f.seed);
   g.part(24,0,0,m,h,[BLUE[0],K.COL.ice[1]],{life:.45,spd:430,drag:3,g:420,sz:3.8,str:.016},1);
  }
 },
 // อุกกาบาต: ลูกและหลุมเดิมอยู่ครบ เสริมวงเตือนรัศมี 175 สะเก็ดบริวาร และแรงระเบิด
 meteor:{
  ground(K,o,t,f){
   const {g}=K,I=((f.impactAt??f.at+650)-f.at)/1000,h=t-I;
   if(h<0){const k=t/I;g.fx(0,o,[215,215],EMBER,{uA:.2+.5*k*k});g.fx(1,o,[181,181],EMBER,{uP1:K.clamp(k*2.2),uA:K.clamp(k*4),uQ:[8,3,2,1],uSeed:7});g.fx(6,o,[(205+150*(1-k)),(205+150*(1-k))],EMBER,{uP1:.12,uA:.55*k,uSeed:2});}
   else{g.fx(4,o,[178,140],EMBER,{uP1:Math.max(0,1.25-h*.55),uP2:K.ease(h/.18),uA:K.env(h,0,.05,1.5,2.5)*.9,uSeed:5});if(h<1.6)g.fx(0,o,[230,180],EMBER,{uA:.9*Math.exp(-h*1.9)});wave(K,o,h,290,EMBER,.62,3,.86);wave(K,o,h-.09,205,K.COL.gold,.55,6,.86);}
  },
  front(K,o,t,f){
   const {g}=K,I=((f.impactAt??f.at+650)-f.at)/1000,h=t-I;
   if(h<0&&t>.1){const k=K.clamp((t-.1)/(I-.1)),p=[o[0]+250*(1-k),o[1]-430*(1-k)-30];g.fx(0,p,[150,150],EMBER,{uA:.65});g.part(40,2,0,[o[0]+250,o[1]-460],t-.1,EMBER,{to:[o[0],o[1]-30],life:.45,spread:I-.1,spd:120,drag:2,sz:5,str:.01,e:[60,60]},1);}
   for(let i=0;i<4;i++){const r=K.rng(f.seed+i*23),q=i*1.571+r(),d=70+r()*85,e=[o[0]+Math.cos(q)*d,o[1]+Math.sin(q)*d*.8],w=.05+i*.075,u=h-w,F=.3;if(live(u,-F,0)){const k=1+u/F,p=[e[0]+130*(1-k),e[1]-235*(1-k)];g.fx(3,p,[48,17],EMBER,{uR:Math.atan2(235,-130),uSeed:i});}boom(K,up(e,0,14),u,.5,46,EMBER,.6,i+2);if(u>0)g.part(12,0,0,e,u,EMBER,{life:.5,spd:330,ang:[-1.571,2.4],drag:2.4,g:700,sz:4,str:.014},1);}
   if(h>0){flash(K,up(o,0,30),h,330,EMBER,6,1.15);star(K,up(o,0,40),h,300,K.COL.gold,8,.4);if(h<.5)g.fx(28,up(o,0,20),[215*K.ease(h/.4),190*K.ease(h/.4)],EMBER,{uP1:h/.5,uSeed:2});boom(K,up(o,0,42),h,.85,160,EMBER,.55,4);
    g.part(110,0,0,up(o,0,30),h,EMBER,{life:1.15,spd:820,ang:[-1.571,3.6],drag:2.2,g:620,sz:5.6,str:.014,e:[120,60]},1);g.part(34,0,2,up(o,0,20),h,EMBER,{life:1,spd:620,ang:[-1.571,2.6],drag:1.3,g:1100,sz:9,e:[90,40]},1);
    g.part(26,0,1,up(o,0,20),h-.08,EMBER,{life:1.5,spread:.2,spd:190,ang:[-1.571,2.8],drag:1.5,sz:44,e:[190,90],a:.8},1);g.part(26,0,0,o,h-.25,EMBER,{life:1.1,spread:1.1,spd:90,ang:[-1.571,.7],drag:.8,sz:3.6,str:.01,e:[260,150]},1);}
  }
 },
 aegis:{front(K,o,t){wave(K,o,t,96,SUN,.55,1,.62);K.g.part(30,0,0,o,t,SUN,{life:.75,spread:.2,spd:260,ang:[-1.571,.6],drag:1.6,sz:4.4,str:.013,e:[90,36]},1);}},
 veil:{
  ground(K,o,t){wave(K,o,t,92,DARK,.55,2,.62);if(t<.9)K.g.fx(13,o,[104,62],DARK,{uP1:t/.9,uSeed:4});},
  front(K,o,t){
   const {g}=K,m=up(o,0,52);if(t<.8)for(let i=0;i<4;i++){const u=(t-i*.06)/.55;if(live(u,0,1))g.fx(12,up(o,0,22+24*i),[64*(1.25-.5*u),24*(1.25-.5*u)],i%2?VIOLET:DARK,{uP1:u,uR:i*1.7,uSeed:i});}
   g.part(30,0,1,m,t,DARK,{life:.95,spread:.12,spd:150,drag:2.2,g:-60,sz:30,e:[46,76]},1);g.part(34,1,0,m,t,DARK,{life:.5,spread:.1,spd:110,sz:4,str:.012},1);
   const e=t-.16;if(live(e,0,.75)){const k=e/.75,blink=K.clamp(1-Math.abs(k-.35)*2.1);g.emb(K.E.eye,up(o,0,112),[42,38*blink+2],VIOLET,{uA:Math.sin(k*Math.PI)*1.2});}
   flash(K,m,t,96,DARK,5,.8);
  }
 },
 flight:{
  ground(K,o,t,f){wave(K,o,t,f.owner?120:140,K.COL.wind,.6,2,.62);wave(K,o,t-.12,88,SPIRIT,.5,4,.62);if(t<1)K.g.fx(13,o,[128,74],K.COL.wind,{uP1:t,uSeed:2});},
  front(K,o,t,f){
   const {g}=K,rise=f.owner;if(t<1.05){const a=K.env(t,0,.14,.55,1.05);g.fx(16,up(o,0,86),[74,100],[K.COL.wind[0],SPIRIT[1]],{uP1:1,uA:a*.85,uSeed:3});}
   g.part(26,rise?3:0,6,up(o,0,70),t,[[.62,.42,.2],[1,.93,.74]],{life:1.15,spread:.2,spd:rise?130:260,drag:1.7,g:60,sz:11,str:-1,e:[60,60]},1);
   g.part(30,0,3,up(o,0,40),t,SPIRIT,{life:.95,spread:.2,spd:300,ang:[-1.571,3.4],drag:2.1,g:140,sz:7,str:-1,e:[60,40]},1);
   flash(K,up(o,0,80),t,130,SPIRIT,6);star(K,up(o,0,96),t-.08,120,K.COL.wind,8);
   if(rise&&t<.8){const k=K.ease(t/.6);g.obj('wings',up(o,0,74+44*k),58+110*k,SPIRIT,{uA:1-t/.8,uGl:2.2,uBr:1.4});}
  }
 },
 ammo:{
  ground(K,o,t){wave(K,o,t,86,EMBER,.5,2,.62);},
  front(K,o,t){const {g}=K,m=up(o,0,54);if(t<.6){const k=K.ease(t/.35);g.emb(K.E.aim,m,[70-26*k,70-26*k],EMBER,{uA:1.2*(1-t/.6),uR:t*2.5});}flash(K,m,t,92,EMBER,7);g.part(28,0,0,m,t,EMBER,{life:.5,spd:360,drag:3,g:200,sz:4.2,str:.015},1);}
 },
 // วาร์ป: รอยแยกปิดที่ต้นทาง ประตูแสงเปิดที่ปลายทาง
 blink:{
  ground(K,o,t,f){const C=f.end-f.at<480?VIOLET:BLUE;wave(K,o,t,94,C,.5,2,.62);if(t<.95){const a=K.env(t,0,.08,.4,.95);K.g.fx(1,o,[82,50],C,{uP1:K.clamp(t*5),uA:a*1.1,uQ:[7,2,2,1],uSeed:3});K.g.fx(13,o,[104,62],C,{uP1:t/.95,uSeed:5});}},
  front(K,o,t,f){
   const {g}=K,go=f.end-f.at<480,C=go?VIOLET:BLUE,m=up(o,0,56);
   if(go){if(t<.55){const k=1-K.ease(t/.55);g.fx(34,m,[62,88],C,{uP1:.25+.85*k,uA:K.clamp((.55-t)*8),uSeed:4});}g.part(46,1,0,m,t,C,{life:.42,spread:.12,spd:120,sz:4.4,str:.014},1);star(K,m,t-.42,92,C,9);}
   else{if(t<.8)g.fx(5,up(o,0,96),[30*K.env(t,0,.06,.2,.7)+6,122],C,{uP1:1,uA:.8*K.env(t,0,.05,.2,.7),uSeed:3});if(t<.4)g.fx(34,m,[58,90],C,{uP1:1.05*(1-K.ease(t/.4)),uSeed:6});g.part(44,3,0,m,t,C,{life:.6,spread:.15,spd:96,sz:4.6,str:.013},1);g.part(26,0,0,o,t,C,{life:.7,spd:300,ang:[-1.571,.8],drag:1.8,sz:4,str:.013,e:[80,30]},1);star(K,m,t,126,K.COL.ice,7);
    for(let i=0;i<5;i++){const u=K.clamp((t-.05-i*.03)/.85);if(u>0&&u<1){const q=i*1.257+u*4;g.emb(K.E.soul,[m[0]+Math.cos(q)*(26+34*u),m[1]+40-120*u+Math.sin(q)*12],[12,13],i%2?SPIRIT:C,{uA:Math.sin(u*Math.PI)});}}}
   flash(K,m,t,110,C,7);
  }
 },
 // กระสุนระเบิด: บิน 0.21 วินาทีเท่าเดิม แล้วระเบิดรัศมี 100
 shell:{
  ground(K,o,t,f){const h=t-.21;if(h>0){K.g.fx(4,o,[70,58],EMBER,{uP1:Math.max(0,1.1-h),uP2:K.ease(h/.12),uA:K.env(h,0,.04,.6,1.2)*.9,uSeed:f.seed%9});wave(K,o,h,100,EMBER,.55,3);wave(K,o,h-.07,72,K.COL.gold,.45,5);}},
  front(K,o,t,f,W){
   const {g}=K,s=W.at({x:f.sx,y:f.sy}),a=up(s,0,60),b=up(o,0,34),h=t-.21,q=Math.atan2(b[1]-a[1],b[0]-a[0]),mz=[a[0]+Math.cos(q)*30,a[1]+Math.sin(q)*30];
   if(t<.3){flash(K,mz,t+.01,70,EMBER,12,1.1);if(t<.14)g.fx(18,[mz[0]+Math.cos(q)*30,mz[1]+Math.sin(q)*30],[52,18],EMBER,{uR:q,uP1:.3+t*4});g.part(16,0,0,mz,t+.01,EMBER,{life:.25,spd:520,ang:[q,.9],drag:3,sz:3.6,str:.016},1);g.part(7,0,1,mz,t+.01,EMBER,{life:.5,spd:120,ang:[q,1.4],drag:2,sz:15},1);}
   if(h<0){const k=t/.21,y=K.g?k:0,p=[K.mix(mz[0],b[0],k),K.mix(mz[1],b[1],k)-30*Math.sin(k*Math.PI)],e=Math.atan2(b[1]-mz[1]-94*Math.cos(k*Math.PI),b[0]-mz[0]);g.fx(3,[p[0]-Math.cos(e)*26,p[1]-Math.sin(e)*26],[58,19],EMBER,{uR:e,uSeed:f.seed%7});g.obj('bullet',p,21,EMBER,{to:e,uGl:1.5});g.fx(0,p,[58,58],EMBER,{uA:.8});}
   else blast(K,o,h,f.seed,EMBER,1);
  }
 },
 // ทุ่นระเบิดพ่อค้า: ระเบิดทองพร้อมเหรียญกระจาย รัศมี 100
 detonate:{
  ground(K,o,h,f){K.g.fx(4,o,[84,68],SUN,{uP1:Math.max(0,1.15-h*.9),uP2:K.ease(h/.12),uA:K.env(h,0,.04,.8,1.5)*.95,uSeed:f.seed%9});wave(K,o,h,100,SUN,.6,3);wave(K,o,h-.08,74,EMBER,.5,5);if(h<.8)K.g.fx(0,o,[140,110],SUN,{uA:Math.exp(-h*4)});},
  front(K,o,h,f){const {g}=K;blast(K,o,h,f.seed,EMBER,1.12);if(h<.5)g.fx(5,up(o,0,104),[34*K.env(h,0,.04,.1,.5)+6,128],SUN,{uP1:1,uA:K.env(h,0,.03,.12,.5),uSeed:2});g.part(34,0,4,up(o,0,22),h,SUN,{life:1.25,spd:620,ang:[-1.571,2.2],drag:1.3,g:1050,sz:8.5,str:-2,floor:o[1]},1);}
 },
 place:{
  ground(K,o,t){wave(K,o,t,72,SUN,.5,2,.66);if(t<.7)K.g.fx(1,o,[54,37],SUN,{uP1:K.clamp(t*5),uA:K.env(t,0,.06,.35,.7),uQ:[6,2,1,1],uSeed:2});},
  front(K,o,t){flash(K,up(o,0,8),t,62,SUN,8);star(K,up(o,0,14),t,62,K.COL.gold,8);K.g.part(18,0,0,o,t,SUN,{life:.5,spd:260,ang:[-1.571,2],drag:2.6,g:420,sz:3.6,str:.013},1);}
 }
};
function blast(K,o,h,seed,C,z){
 const {g}=K,m=up(o,0,30);flash(K,m,h,170*z,C,8,1.1);star(K,m,h,150*z,K.COL.gold,9,seed);boom(K,m,h,.72,96*z,C,.8,seed%9+1);boom(K,[m[0]+(seed%2?26:-26),m[1]+12],h-.06,.6,58*z,C,.6,seed%7+3);
 if(h<.36)g.fx(28,m,[104*K.ease(h/.3),98*K.ease(h/.3)],C,{uP1:h/.36,uSeed:2});
 g.part(58,0,0,m,h,C,{life:.8,spd:640,ang:[-1.571,4.4],drag:2.5,g:560,sz:5,str:.015},1);g.part(14,0,2,m,h,C,{life:.8,spd:460,ang:[-1.571,2.8],drag:1.4,g:1000,sz:6.5},1);g.part(12,0,1,m,h-.05,C,{life:1,spread:.1,spd:120,ang:[-1.571,3],drag:1.6,sz:30,e:[70,30],a:.75},1);
}

// ทุ่นระเบิดวางค้างได้ทั้งแมตช์ จึงอบเป็นภาพ 16 เฟรมครั้งเดียวแล้วเล่นวน ไม่กินแรงเครื่อง
const MINE={W:104,H:88,x:52,y:52,n:16,cols:4,w:208,h:176,loop:1600},sheets={};
function bakeMines(tries=0){
 const K=kit?.();if(!K)return;
 if(!K.g.ready&&tries<40){setTimeout(()=>bakeMines(tries+1),250);return;}
 for(const side of ['ally','enemy']){
  const C=side==='enemy'?[[1,.06,.1],[1,.5,.4]]:SUN,{g}=K,w=MINE.w*MINE.cols,h=MINE.h*MINE.n/MINE.cols;
  g.begin(w,h,MINE.W,MINE.H,0,1);
  for(let i=0;i<MINE.n;i++){
   const u=i/MINE.n,b=.5+.5*Math.cos(u*K.TAU),o=[MINE.x,MINE.y];
   g.cell(i%MINE.cols*MINE.w,Math.floor(i/MINE.cols)*MINE.h,MINE.w,MINE.h,MINE.W,MINE.H,0);
   g.fx(0,o,[46,30],C,{uA:.35+.3*b});g.fx(1,o,[37,25],C,{uP1:1,uA:.85,uQ:[6,2,1,0],uSeed:3});g.fx(9,[o[0],o[1]+3],[22,10],C,{uA:1});
   g.obj('bomb',[o[0],o[1]-14],27,C,{to:-Math.PI/2+.35,uGl:.6+.6*b,uBr:1.25});g.fx(0,[o[0]+8,o[1]-30],[11+4*b,11+4*b],EMBER,{uA:.8});g.fx(10,[o[0]+8,o[1]-30],[12+6*b,12+6*b],EMBER,{uA:1,uR:u*K.TAU/4});
  }
  g.whole();
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(g.end(true),0,0);sheets[side]=cv;
 }
}
function drawBakedMine(c,m,now){
 const cv=sheets[m.enemy?'enemy':'ally'];if(!cv)return false;
 const i=Math.floor((now/MINE.loop%1+1)%1*MINE.n)%MINE.n;
 c.drawImage(cv,i%MINE.cols*MINE.w,Math.floor(i/MINE.cols)*MINE.h,MINE.w,MINE.h,m.x-MINE.x,m.y*FLAT-MINE.y,MINE.W,MINE.H);
 return true;
}
