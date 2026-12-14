function guildSiegeBattle_(match,front,opens,closes,registeredProfiles){
 const H=duelLab,players=[],profiles=[],rosters=[[],[]];
 const frontCastles=front.castles.map(id=>match.castles[id]);
 for(const [side,codes] of front.players.entries())for(const code of codes){
  const member=match.registrations[code],raw=structuredClone(registeredProfiles[code]),seat=players.length;
  const prepared=pvpTeam_(raw,seat,'3v3');
  players.push({code,side,name:prepared.name,lv:prepared.lv,cls:prepared.cls,gold:prepared.gold,auto:false});
  profiles.push(raw);
  rosters[side].push(...prepared.team.filter(u=>u.cls||!member.vitals?.pets[u.uid]||member.vitals.pets[u.uid].hp>0));
 }
 const room={id:front.id,mode:'3v3',siege:true,players,status:'active',rev:1,expires:closes,
  battle:{kind:'guildSiege',allies:rosters[0],enemies:rosters[1],turns:0}};
 duelStart(room,profiles,H);
 const s=room.hex.state;
 const anchor=H.cell(3,H.firstRow+1);
 const parts=H.footprint({size:4},anchor);
 s.props=[{id:'siege-obstacle',art:'siege-obstacle',parts,width:170}];
 s.terrainVersion=1;
 const occupied=new Set(parts.map(H.key));
 const row=H.firstRow+2;
 for(const [side,castle] of frontCastles.entries()){
  const pos=H.cell(H.edgeColumn(0,row,side===1),row);
  const exemplar=H.create('custom',false,[['redcap'],['redcap']]).units[side];
  const stats=castleTypes[castle.type];
  Object.assign(exemplar,{id:'siege-keep-'+side,team:side,pos,kit:[],name:'ปราสาท'+({small:'เล็ก',medium:'กลาง',large:'ใหญ่'})[castle.type],
   hp:stats.hp,max:stats.hp,mp:0,maxMp:0,size:1,types:[],pas:[],defense:1+stats.defense/160,aimStats:{acc:100,eva:0},
   siegeCastle:castle.type,siegeFlag:match.teams[side].flag});
  s.units.push({...exemplar,usedOnce:[],attackers:[],previousAttackers:[]});
  occupied.add(H.key(pos));
 }
 for(const u of s.units.filter(u=>!u.siegeCastle)){
  const side=u.team,raw=rosters[side].find(v=>v.id===u.nativeId),code=players[u.duelSeat].code;
  const member=match.registrations[code];
  u.siegeHero=!!raw.cls;
  if(!u.siegeHero)u.siegePet=raw.uid;
  if(occupied.has(H.key(u.pos))){
   const free=H.cells.filter(c=>H.edgeColumn(H.column(c),c.r,side===1)<3&&!occupied.has(H.key(c)))
    .sort((a,b)=>H.distance(a,u.pos)-H.distance(b,u.pos))[0];
   if(!free)throw Error('siege_no_spawn');
   u.pos=free;
  }
  occupied.add(H.key(u.pos));
  const life=raw.cls?member.vitals?.hero:member.vitals?.pets[raw.uid];
  if(life){u.hp=Math.min(u.max,life.hp);u.mp=Math.min(u.maxMp,life.mp);}
 }
 s.order=s.order.filter(id=>s.units.some(u=>u.id===id&&u.hp>0));
 s.cursor=0;
 room.deadline=opens+15000;
 room.nextAt=opens;
 return room;
}
const guildSiegeService_=makeGuildSiegeService({
 clock:()=>Date.now(),read:guildRead_,write:guildWrite_,rank:guildRank_,member:guildMember_,publicId:guildPublicId_,
 adjustGuildScore:(id,delta)=>{
  const guild=guildRead_('g:'+id);
  if(!guild||guild.deleted)return 0;
  const before=guild.score;
  guild.totalPoints??=before;
  guild.score=Math.max(0,before+delta);
  guildWrite_('g:'+id,guild);
  return guild.score-before;
 },
 savePlayer:code=>campRaw_(code).P,buildBattle:guildSiegeBattle_,
 stepBattle:(room,command)=>duelStep(room,command,duelLab),
 viewBattle:(room,seat)=>{
  const side=room.players[seat].side,auto=room.players[seat].auto,hex=duelSideView(room,side);
  const over=room.status==='finished'?{title:room.winner<0?'เสมอ':room.winner===side?'ยึดปราสาทสำเร็จ':'ปราสาทถูกยึด',lines:[]}:null;
  return {side,battle:'siege:'+room.id,revision:room.rev,hex,auto,endsAt:room.deadline,sequence:hex.revision,
   presenting:!!hex.event,canChoose:!over&&!auto&&hex.owner===seat&&!hex.state.units.find(u=>u.id===hex.state.order[hex.state.cursor])?.pendingCast,over};
 },
});
