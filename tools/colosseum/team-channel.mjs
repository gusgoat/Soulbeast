import {blockedChat,cleanChat} from './chat-filter.mjs?v=team-1';

export const CHAT_LIMIT=20, PING_LIFE=5000, PING_COOLDOWN=15000;
const sessions=new WeakMap();
const eligible=(room,p)=>room?.phase==='match' && !room.solo && p?.connected && !p.bot && !p.retired &&
  (p.side===0||p.side===1) && room.players.includes(p);

function channel(room,side) {
  let teams=sessions.get(room);
  if(!teams) {
    teams=[0,1].map(()=>({posts:[],pings:[],version:0,members:new Map()}));
    sessions.set(room,teams);
  }
  return teams[side];
}
export function clearTeam(room) { sessions.delete(room); }

// Only the connection's assigned room and player can choose the recipients,
// sender and clock. Never copy arbitrary command fields into an outgoing event.
export function teamCommand(room,p,m,now) {
  if(m.type!=='teamChat'&&m.type!=='teamPing')return false;
  if(!eligible(room,p)||now>=room.ends)throw Error('team_unavailable');
  const team=channel(room,p.side);
  const member=team.members.get(p.id)??{sent:0,readyAt:0};
  if(m.type==='teamChat') {
    if(member.sent>=CHAT_LIMIT)throw Error('team_limit');
    const text=cleanChat(m.text);
    if(!text)throw Error('team_invalid');
    if(blockedChat(text))throw Error('team_language');
    team.posts.push({id:p.id,name:p.name,text,at:now});
    member.sent++;
  } else {
    if(now<member.readyAt)throw Error('team_wait');
    if(!['attack','defend','alert'].includes(m.kind)||
       ![m.x,m.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw Error('team_position');
    member.readyAt=now+PING_COOLDOWN;
    team.pings=team.pings.filter(item=>item.until>now);
    team.pings.push({id:p.id,kind:m.kind,x:m.x,y:m.y,until:now+PING_LIFE});
  }
  team.members.set(p.id,member);
  team.version++;
  return true;
}

// One cursor per connection, separate from the frequent shared arena snapshots.
// Reconnecting replays this team's bounded log in small chunks, preserving quotas.
export function pushTeam(peer,now,send) {
  const {room,player:p}=peer;
  if(!eligible(room,p)||now>=room.ends)return;
  const team=channel(room,p.side);
  if(team.pings.some(item=>item.until<=now)){
    team.pings=team.pings.filter(item=>item.until>now);
    team.version++;
  }
  const last=peer.teamCursor;
  const same=last&&last.room===room.id&&last.side===p.side&&last.id===p.id;
  const start=same?last.count:0;
  if(same&&last.version===team.version&&start===team.posts.length)return;
  const posts=team.posts.slice(start,start+16);
  const member=team.members.get(p.id);
  const backlog=same?last.backlog:team.posts.length;
  const result=send({type:'teamSync',room:room.id,side:p.side,me:p.id,start,posts,backlog,pings:team.pings.slice(),
    left:CHAT_LIMIT-(member?.sent??0),readyAt:member?.readyAt??0,now});
  if(result!==false)peer.teamCursor={room:room.id,id:p.id,side:p.side,count:start+posts.length,version:team.version,backlog};
}
