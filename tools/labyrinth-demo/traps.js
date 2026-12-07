(function(g){'use strict';
const types={blast:{name:'ระเบิด',color:'#ffb24d',symbol:'✹'},poison:{name:'พิษ',color:'#b478ff',symbol:'☠',status:'poison'},fire:{name:'ไฟ',color:'#ff573d',symbol:'♨',status:'burn'},electric:{name:'ไฟฟ้า',color:'#ffeb67',symbol:'ϟ',status:'static'},ice:{name:'น้ำแข็ง',color:'#74e4ff',symbol:'❄',status:'freeze'}};
const RADIUS=290,DELAY=2;
// One cached transparent atlas per type, reused by solo, party and island views.
const effectUrls={"poison":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/traps/poison-atlas-v1-c96a259350855bcb.webp","fire":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/traps/fire-atlas-v1-1e1a4a996c0bee76.webp","electric":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/traps/electric-atlas-v1-cf84f9ed16f44bd6.webp","ice":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/traps/ice-atlas-v1-3b85dbc36c26fce0.webp"},effectImages=new Map();
function preloadEffects(kinds=Object.keys(effectUrls)){
 if(typeof Image==='undefined')return;
 for(const kind of new Set(kinds)){if(!effectUrls[kind]||effectImages.has(kind))continue;const image=new Image();image.crossOrigin='anonymous';image.decoding='async';image.src=effectUrls[kind];effectImages.set(kind,image);}
}
function effectFrame(burst){return burst>0?Math.min(15,Math.floor(Math.max(0,1-burst/.8)*16)):-1;}
function drawEffect(c,type,p,burst,scale=1){
 const frame=effectFrame(burst);if(frame<0||!effectUrls[type])return false;
 preloadEffects([type]);const image=effectImages.get(type);if(!image?.complete||!image.naturalWidth)return false;
 const cw=image.naturalWidth/4,ch=image.naturalHeight/4,width=RADIUS*2.6*scale,height=width*.82;
 c.save();c.globalAlpha*=Math.min(1,burst/.18);c.drawImage(image,frame%4*cw,Math.floor(frame/4)*ch,cw,ch,p.x-width/2,p.y-height*.58,width,height);c.restore();return true;
}

function apply(type,p,maxHp){if(type==='blast'){const damage=Math.max(1,Math.round(maxHp*.10)),before=p.hp;p.hp=Math.max(0,p.hp-damage);return Math.max(0,before-p.hp)}const key=types[type]?.status;if(key){p.ailments||={};p.ailments[key]=Math.max(2,Number(p.ailments[key])||0)}return 0}
function drawOne(c,p,type,a,F){const t=types[type],burst=a.done,progress=burst?1-a.burst/.8:1-a.remaining/DELAY;c.save();c.translate(p.x,p.y);c.scale(1,F);c.globalAlpha=burst?Math.min(1,a.burst*2):.85;c.strokeStyle=t.color;c.fillStyle=t.color;c.shadowColor=t.color;c.shadowBlur=18;c.lineWidth=3;c.beginPath();c.arc(0,0,RADIUS,0,Math.PI*2);c.stroke();c.globalAlpha*=burst?.42:.09;c.fill();c.globalAlpha=burst?Math.max(0,a.burst):.9;for(const r of [RADIUS*.88,RADIUS*.65]){c.beginPath();c.arc(0,0,r*(burst?1+progress*.35:1),0,Math.PI*2);c.stroke()}c.rotate(progress*(burst?1.5:.5));for(let i=0;i<8;i++){c.rotate(Math.PI/4);c.strokeRect(-10,-RADIUS*.81,20,20);c.beginPath();c.moveTo(0,-RADIUS*.65);c.lineTo(RADIUS*.46,-RADIUS*.46);c.stroke()}c.restore();if(burst)drawEffect(c,type,p,a.burst);c.save();c.textAlign='center';c.font='bold 22px Tahoma';c.fillStyle=t.color;c.shadowColor='#000';c.shadowBlur=5;c.fillText(burst?t.symbol:t.symbol+' '+a.remaining.toFixed(1)+' วินาที',p.x,p.y-28);c.restore()}
function create(data,nav,state={},options={}){let seed=options.seed||71371;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),list=[],keys=options.blastOnly?['blast']:Object.keys(types);state.revealed||={};
 const candidates=data.cells.filter(p=>!data.roomAt(p)&&nav.walkable(p.x,p.y)&&nav.distance(p,data.spawn)>800);for(let i=candidates.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]]}
 for(const p of candidates){if(list.some(t=>nav.distance(t,p)<(options.spacing??550)))continue;list.push({...p,id:'trap-'+list.length,type:keys[list.length%keys.length]});if(list.length>=(options.count??35))break}
 preloadEffects(list.map(t=>t.type));
 function test(type,p){if(!types[type])return;list.push({...p,id:'test-'+list.length,type});}
 function update(dt,people){const events=[];for(const trap of list){let a=state.revealed[trap.id];if(!a){if(!people.some(p=>p.alive!==false&&nav.distance(p.position,trap)<=32))continue;a=state.revealed[trap.id]={remaining:DELAY,burst:0,done:false};events.push({kind:'armed',trap});continue}if(a.done){a.burst=Math.max(0,a.burst-dt);continue}a.remaining=Math.max(0,a.remaining-dt);if(a.remaining<=1e-8){a.done=true;a.burst=.8;events.push({kind:'explode',trap,hit:people.filter(p=>p.alive!==false&&nav.distance(p.position,trap)<=RADIUS).map(p=>p.id)})}}return events}
 function draw(c,screen,F){for(const trap of list){const a=state.revealed[trap.id];if(!a||a.done&&!a.burst)continue;drawOne(c,screen(trap),trap.type,a,F)}}
 return {update,draw,test,list,state};}
const api={create,apply,drawOne,types,RADIUS,DELAY,preloadEffects,effectFrame,drawEffect};g.DungeonTraps=api;g.DungeonTrapArt=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
