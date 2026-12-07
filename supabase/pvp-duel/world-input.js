  const H=worldLabRules(),b=room.battle,boss=b.enemies[0];
  const actors=Object.entries(H.legacy.actors);
  const members=room.players.map((p,seat)=>{
    const units=b.allies.filter(u=>u.owner===seat).map(u=>{
      const human=u.kind==='player';
      const art=human?p.cls+'-'+(p.gender==='female'?'female':'male'):
        actors.find(([,a])=>a.species===u.sp&&(a.stage||0)===(u.evo||0))?.[0];
      if(!H.legacy.actors[art])throw Error('missing world boss actor '+(u.sp||p.cls));
      const extra=human?u.skills.filter(id=>id!=='wb_guard'&&!humanSkills(p.cls,u.lv,{}).includes(id)):[];
      return {art,name:u.name,level:u.lv,stats:u.st,passives:u.pas,types:u.types||[],stab:u.stab||[],atkType:u.atkType,
        skills:extra.map(id=>H.skills[id]?id:'original_'+id).filter(id=>H.skills[id])};
    });
    return {units,spots:p.layouts[room.players.length]};
  });
  const input={version:4,seed:Math.floor(Math.random()*4294967296),members,
    bossHp:boss.worldBaseHp,bossAttack:Math.max(boss.st.matk,boss.st.patk),bossDefense:(boss.st.mdef+boss.st.pdef)/2,bossCrit:boss.st.crit};
  const run=openWorldLab(input,H,applyFighterProfile,commonBeastScale);
