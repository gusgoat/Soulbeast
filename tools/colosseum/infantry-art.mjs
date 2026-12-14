import {FLAT, TEAM_SPEED} from './arena.mjs?v=team-bot-tactics-1';

const sheets=new Map();
const teams=['sapphire','ruby'];
const frameSize=192;

function sprite(side,role,motion){
 const key=teams[side]+'-'+role+'-'+motion;
 if(!sheets.has(key)){
  const image=new Image();
  image.src=new URL('./art/infantry/'+key+'-v1.webp',import.meta.url).href;
  sheets.set(key,image);
 }
 return sheets.get(key);
}

// Atlas order: S, SW, W, NW, N, NE, E, SE. [frame, x, y] in the 192px cell.
// Both uniforms share the same motion. North-facing cannon lifts into view one frame later.
const releases={
 mage:[[4,95,95],[4,46,86],[4,36,68],[4,55,56],[5,109,44],[4,150,57],[4,162,67],[4,146,87]],
 cannon:[[3,106,137],[3,51,117],[3,43,90],[3,38,60],[4,95,21],[3,146,56],[3,157,82],[3,155,99]]
};
const launched=new WeakMap();

function bolt(c,unit,target,progress,size){
 const marks=releases[unit.role];
 if(!target||!marks)return;
 const mage=unit.role==='mage';
 let shot=launched.get(unit);
 if(!shot||shot.tick!==unit.nextHitAt||shot.target!==target.id||progress<shot.progress){
  const [frame,x,y]=marks[unit.dir];
  if(progress<frame/8){launched.delete(unit);return;}
  // Use the exact same destination rectangle and foot anchor as drawImage.
  shot={tick:unit.nextHitAt,target:target.id,release:frame/8,
   x:unit.x+(x-frameSize/2)*size/frameSize,y:unit.y*FLAT+(y-176)*size/frameSize};
  launched.set(unit,shot);
 }
 shot.progress=progress;
 const dx=target.x-shot.x,dy=target.y*FLAT-39-shot.y;
 // Hold the launch point for the first 25 ms, even when the first paint is one frame late.
 const t=Math.max(0,(progress-shot.release-.025)/(1-shot.release-.025));
 c.save();
 c.translate(shot.x+dx*t,shot.y+dy*t);
 c.rotate(Math.atan2(dy,dx));
 const glow=mage?(unit.side?'#ff3b6b':'#49ccff'):'#ff9b38';
 c.shadowColor=glow;c.shadowBlur=10;
 const length=Math.min(28,Math.hypot(dx,dy)*t);
 if(length>0){
  const tail=c.createLinearGradient(-length,0,1,0);
  tail.addColorStop(0,glow+'00');tail.addColorStop(1,glow);
  c.fillStyle=tail;c.beginPath();c.moveTo(-length,0);c.lineTo(0,-5);c.lineTo(0,5);c.fill();
 }
 c.fillStyle=mage?'#e4fbff':'#482a21';c.strokeStyle=glow;c.lineWidth=2;
 c.beginPath();c.arc(0,0,mage?4:6,0,Math.PI*2);c.fill();c.stroke();
 c.restore();
}

export function drawInfantry(c,unit,color,now,target){
 const role=unit.role??'sword',attacking=unit.pose==='slash';
 const walk=sprite(unit.side,role,'walk'),attack=sprite(unit.side,role,'attack');
 const sheet=attacking&&attack.naturalWidth?attack:walk;
 if(!sheet.complete||!sheet.naturalWidth)return;
 const progress=attacking
  ?Number.isFinite(unit.nextHitAt)?Math.max(0,Math.min(.999,1-(unit.nextHitAt-now)/1000)):unit.frame/2
  :Number.isFinite(unit.stride)?unit.stride/(TEAM_SPEED*.8*.68)%1:unit.frame/4;
 const {x}=unit,y=unit.y*FLAT,size=120;
 c.save();
 c.fillStyle='#0a101965';
 c.beginPath();c.ellipse(x,y,16,6,0,0,Math.PI*2);c.fill();
 c.strokeStyle=color;c.lineWidth=1.25;c.stroke();
 c.drawImage(sheet,Math.floor(progress*8)*frameSize,unit.dir*frameSize,frameSize,frameSize,
  x-size/2,y-size*(176/frameSize),size,size);
 if(attacking&&sheet===attack)bolt(c,unit,target,progress,size);
 else launched.delete(unit);
 // Keep the lifted barrel and its flash clear of the status bar.
 if(attacking&&role==='cannon'&&unit.dir===4)c.translate(0,-15);
 const hp=Math.ceil(unit.hp);
 c.fillStyle='#0b1018';c.fillRect(x-22,y-104,44,5);
 c.fillStyle=color;c.fillRect(x-21,y-103,42*unit.hp/unit.maxHp,3);
 c.textAlign='center';c.font='bold 13px system-ui';
 c.lineWidth=3;c.strokeStyle='#0b1018';c.fillStyle='#fff4df';
 c.strokeText(`${hp}/${unit.maxHp}`,x,y-108);
 c.fillText(`${hp}/${unit.maxHp}`,x,y-108);
 c.restore();
}
