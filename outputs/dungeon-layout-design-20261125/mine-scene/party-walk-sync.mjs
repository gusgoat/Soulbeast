// Keep a short playback buffer. Sender timestamps provide spacing even when packets arrive together.
export function appendPose(previous,pose,now){
 const last=previous?.samples.at(-1);
 const sent=Number.isFinite(pose.sentAt)?pose.sentAt:now;
 const reset=!last||pose.session!==last.session||now-previous.at>2200||Math.hypot(pose.x-last.x,pose.y-last.y)>35;
 const track=reset?{samples:[],offset:now-sent}:previous;
 track.offset=Math.min(track.offset+.2,now-sent);
 const time=sent+track.offset;
 track.samples.push({...pose,time});
 if(track.samples.length>8)track.samples.shift();
 track.at=now;
 return track;
}
export function readPose(track,now,delay=140){
 const samples=track.samples,t=now-delay;
 let i=0;while(i+1<samples.length&&samples[i+1].time<=t)i++;
 const a=samples[i],b=samples[i+1];
 if(!b||t<=a.time)return a;
 // Following a long stationary heartbeat, movement begins near the new sample.
 const start=Math.max(a.time,b.time-delay*1.5);
 const ratio=Math.max(0,Math.min(1,(t-start)/Math.max(1,b.time-start)));
 return {...(ratio>.01?b:a),x:a.x+(b.x-a.x)*ratio,y:a.y+(b.y-a.y)*ratio};
}
export function sharedPatrolMotion(code,peers,publish,now=()=>performance.now()){
 let scene=null,owner=null,lastFull=0,lastSend=-Infinity;
 const poses=new Map(),sent=new Map();
 function leader(key,at){
  let name=code;
  for(const [other,p] of peers)if(p.floor===key&&at-p.at<4200&&other<name)name=other;
  return name;
 }
 function select(key,at){
  const next=leader(key,at);
  if(scene!==key||owner!==next){scene=key;owner=next;poses.clear();sent.clear();lastSend=-Infinity;lastFull=-Infinity;}
  return owner;
 }
 return {
  accept(other,msg){
   const at=now();
   if(select(msg.floor,at)!==other||!Array.isArray(msg.rows)||msg.rows.length>40)return;
   for(const row of msg.rows){
    if(!Array.isArray(row)||row.length!==5)continue;
    const [slot,x,y,heading,gait]=row;
    if(!Number.isInteger(slot)||slot<0||slot>=40||![x,y,heading].every(Number.isFinite)||x<0||y<0||x>20000||y>20000)continue;
    poses.set(slot,appendPose(poses.get(slot),{x,y,heading,moving:!!gait,sentAt:msg.sentAt,session:msg.session},at));
   }
  },
  step(key,map,local,advance){
   const at=now();
   if(select(key,at)!==code){
    for(const p of map.patrols){const track=poses.get(p.slot);if(track){const pose=readPose(track,at,260);Object.assign(p,{x:pose.x,y:pose.y,heading:pose.heading,moving:pose.moving});}}
    return;
   }
   const players=[local];
   for(const [other,p] of peers)if(p.floor===key&&at-p.at<4200)players.push({x:p.x,y:p.y,atlasLevel:p.layer||'road',wet:!!p.wet,code:other});
   advance(players);
   if(at-lastSend<240)return;
   lastSend=at;
   const full=at-lastFull>=1500,rows=[];
   if(full)lastFull=at;
   for(const p of map.patrols){
    const row=[p.slot,Math.round(p.x*100)/100,Math.round(p.y*100)/100,Math.round(p.heading*100)/100,Number(p.moving)],old=sent.get(p.slot);
    if(full||!old||row.some((v,i)=>v!==old[i])){rows.push(row);sent.set(p.slot,row);}
   }
   if(rows.length)publish(rows);
  }
 };
}
