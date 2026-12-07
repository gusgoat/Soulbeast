const assert=require('node:assert/strict');
const fixture=require('./fixture.cjs');
(async()=>{
 const {applyCampFrame}=await import('../../battle-ui-v1/camp-playback.mjs');
 for(const strong of [true,false]){
  const g=await fixture([{job:'thief',lv:strong?60:12},{job:'archer',gender:'female',lv:strong?12:60}],'guild');
  const call=(i,action,data)=>{const v=g.send(i,action,data);assert(v.ok,action+' '+v.error);return v;};
  const guilds=[];
  for(let i=0;i<2;i++){
   const p=g.profiles[i];call(i,'camp_register',{pets:p.party});call(i,'guild_sync');
   const coupons=g.book.tables.Coupons;let row=coupons.slice(1).find(r=>r[0]===p.code);if(!row){row=[p.code,p.name,0];coupons.push(row);}row[2]=10;
   const res=call(i,'guild_create',{name:'Guild '+(i?'Moon':'Sun'),flag:'mandrake'});
   guilds.push(res.guild.id);
  }
  for(const id of guilds){const row=g.book.tables.GuildState.find(r=>r[0]==='g:'+id),guild=JSON.parse(row[1]);guild.score=200;row[1]=JSON.stringify(guild);}
  const options={guildId:guilds[1],pets:g.profiles[0].party};
  const before=call(0,'guild_sync');assert(before.war.open&&!before.war.used);
  const res=call(0,'guild_war_attack',options),r=res.warRoom;
  assert.equal(r.status,'finished');assert(res.war.used);assert.equal(r.winner,strong?0:1);
  const {initial,frames,rules}=r.hexReplay;assert.equal(rules,'guild-lab-v1');assert.equal(initial.economyMode,'guild');
  const s=structuredClone(initial),H=(await import('../functions/soulbeast-accounts/duel-lab.mjs')).guildWarRules();
  for(const [seat,p] of g.profiles.entries()){
   const team=s.units.filter(u=>u.team===seat);assert.equal(team.length,p.party.length+1);
   assert.equal(team[0].characterId,p.cls+'-'+p.gender);
   const saved=p.hexFormations[1].hero,row=H.firstRow+saved.row;
   assert.equal(H.key(team[0].pos),H.key(H.cell(H.edgeColumn(saved.depth,row,seat),row)));
  }
  for(const f of frames){assert.equal(H.current(s).id,f.event.actor);applyCampFrame(s,f);}
  assert.equal(s.winner,r.winner);assert(frames.some(f=>f.event.action?.id==='shadow_clone'));
  const after=call(0,'guild_sync');
  const scores=after.warLeaderboard.map(x=>[x.id,x.warScore,x.score]);assert.equal(scores.find(x=>x[0]===guilds[r.winner])[1],100);
  assert.equal(scores.find(x=>x[0]===guilds[1-r.winner])[2],strong?150:200);
  assert.equal(call(0,'guild_war_attack',options).warRoom.id,r.id);assert.deepEqual(call(0,'guild_sync').warLeaderboard,after.warLeaderboard);
  const camp=call(0,'camp_list');assert.equal(camp.used,0);
  g.tick(86400000);assert.equal(call(0,'guild_sync').war.open,false);assert.equal(g.send(1,'guild_war_attack',{guildId:guilds[0]}).ok,false);
  console.log({winner:r.winner,frames:frames.length,score:100,weeklyUse:1});
  if(strong&&process.env.GUILD_BROWSER_FIXTURE)require('fs').writeFileSync(process.env.GUILD_BROWSER_FIXTURE,JSON.stringify({started:res,player:g.profiles[0],list:before}));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
