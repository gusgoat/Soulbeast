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

function bolt(c,unit,target,progress){
 const mage=unit.role==='mage';
 const release=mage?.50:.37;
 if(!target||progress<release||unit.role==='sword')return;
 const t=.24+.76*(progress-release)/(1-release);
 const dx=target.x-unit.x,dy=(target.y-unit.y)*FLAT+12;
 c.save();
 c.translate(unit.x+dx*t,unit.y*FLAT-51+dy*t);
 c.rotate(Math.atan2(dy,dx));
 const glow=mage?(unit.side?'#ff3b6b':'#49ccff'):'#ff9b38';
 c.shadowColor=glow;c.shadowBlur=10;
 const tail=c.createLinearGradient(-28,0,1,0);
 tail.addColorStop(0,glow+'00');tail.addColorStop(1,glow);
 c.fillStyle=tail;c.beginPath();c.moveTo(-28,0);c.lineTo(0,-5);c.lineTo(0,5);c.fill();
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
 if(attacking&&unit.role)bolt(c,unit,target,progress);
 const hp=Math.ceil(unit.hp);
 c.fillStyle='#0b1018';c.fillRect(x-22,y-104,44,5);
 c.fillStyle=color;c.fillRect(x-21,y-103,42*unit.hp/unit.maxHp,3);
 c.textAlign='center';c.font='bold 13px system-ui';
 c.lineWidth=3;c.strokeStyle='#0b1018';c.fillStyle='#fff4df';
 c.strokeText(`${hp}/${unit.maxHp}`,x,y-108);
 c.fillText(`${hp}/${unit.maxHp}`,x,y-108);
 c.restore();
}
