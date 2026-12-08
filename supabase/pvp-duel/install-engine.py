"""Apply the hex duel adapter to the deployed accounts source (preserve existing rooms)."""
from pathlib import Path
import sys
import subprocess
import shutil
p=Path(sys.argv[1]);data=p.read_bytes()
s=data.decode().replace('\r\n','\n')
def sub(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
sub("import {openEncounter}", "import {campRules,guildWarRules,kingdomWarRules,kingdomBossRules,worldLabRules,duelLab,applyFighterProfile,commonBeastScale} from './duel-lab.mjs';\nimport {openEncounter}")
kingdom_source=(Path(__file__).resolve().parents[1]/'kingdom-boss/engine-body.js').read_text('utf8')
for begin,end in [('function kbInitHex(', 'function kbStart('), ('function kbView(', 'function kbCleanup(')]:
 s=s[:s.index(begin)]+kingdom_source[kingdom_source.index(begin):kingdom_source.index(end)]+s[s.index(end):]
sub("import {openRaid,raidActors}","import {openRaid,raidActors,makeRaidRules}")
sub("function pvpAutoStep_(r,timeout=false){",Path(__file__).with_name('duel.js').read_text(encoding='utf8')+"\nfunction pvpAutoStep_(r,timeout=false){if(r.hex){if(r.status!=='active'||(!timeout&&((!r.players[duelOwner(r)].auto&&!r.hex.state.units.find(u=>u.id===r.hex.state.order[r.hex.state.cursor])?.pendingCast)||Date.now()<r.hexNextAt)))return false;duelStep(r,null);return true;}")
sub("room:{mode:r.mode||'1v1',side:pvpSide_", "room:{...(r.hex?{hex:duelView(r,seat)}:{}),mode:r.mode||'1v1',side:pvpSide_")
sub("turnSeconds:30,rev:r.rev","turnSeconds:r.hex?DUEL_TURN_MS/1000:30,rev:r.rev")
sub("S={P:{gold:0},battle:r.battle};for(const u of allU())if(hasPas(u,'intimidate')){foesOf(u).forEach(f=>f.buffs.push({st:'patk',amt:-.2,tn:4}));blog(u.name+' ข่มขวัญฝ่ายตรงข้าม')}pvpNext_(r)","duelStart(r);")
sub("'⌛ ไม่เลือกคำสั่งครบ 15 วินาที เปิดออโต้ให้ '","'⌛ ไม่เลือกคำสั่งครบ '+(r.hex?DUEL_TURN_MS:PVP_TURN_MS)/1000+' วินาที เปิดออโต้ให้ '")
sub(" S={P:{gold:r.players[seat].gold},battle:r.battle};const u=uById(r.battle.cur);", """ if(r.hex){
  if(duelOwner(r)!==seat||r.players[seat].auto)pvpFail_('not your turn');
  duelStep(r,d);r.receipts.push({request,seat});r.receipts=r.receipts.slice(-20);
  pvpWrite_(r,row);return pvpView_(r,seat);
 }
 S={P:{gold:r.players[seat].gold},battle:r.battle};const u=uById(r.battle.cur);""")
sub('cls: profile.cls, lv: profile.lv, gold: profile.gold, side, ready: false','cls: profile.cls, lv: profile.lv, gold: profile.gold, side, ready: false, duelSetup:duelTeamSetup(auth.P,profile.team)')
sub("side:0,ready:false}],battle:{teamPvp:d.mode==='2v2'","side:0,ready:false,...(d.mode==='2v2'?{duelSetup:duelTeamSetup(auth.P,profile.team)}:{})}],battle:{teamPvp:d.mode==='2v2'")
for old,new in [
 ("['1v1','2v2'].includes(d.mode)", "['1v1','2v2','3v3'].includes(d.mode)"),
 ("mode:d.mode==='2v2'?'2v2':'1v1'", "mode:d.mode||'1v1'"),
 ('duelTeamSetup(auth.P,profile.team)}', 'duelTeamSetup(auth.P,profile.team,duelTeamSize(d.mode))}'),
 ('duelSetup:duelTeamSetup(auth.P,profile.team)\n', 'duelSetup:duelTeamSetup(auth.P,profile.team,size)\n'),
 ("if (room.status !== 'waiting' || room.players.length >= 4)", "const size=duelTeamSize(room.mode);\n if (room.status !== 'waiting' || room.players.length >= 2*size)"),
 ('(side === 0 ? countA : countB) >= 2', '(side === 0 ? countA : countB) >= size'),
 ('room.players.length === 4', 'room.players.length === 2*size'),
 ('ผู้เล่นครบแล้ว รอทั้งสี่คนยืนยัน', 'ผู้เล่นครบแล้ว รอทุกคนยืนยัน'),
 ('destination.length < 2', 'destination.length < duelTeamSize(room.mode)'),
 ("opened?.r.mode==='2v2'", 'duelTeamSize(opened?.r.mode)>1'),
 ("room.mode === '2v2'", 'duelTeamSize(room.mode)>1'),
 ("room.mode !== '2v2'", 'duelTeamSize(room.mode)===1'),
 ("r.mode==='2v2'", 'duelTeamSize(r.mode)>1'),
 ("r.mode!=='2v2'", 'duelTeamSize(r.mode)===1'),
 ("d.mode==='2v2'", 'duelTeamSize(d.mode)>1'),
]:
 assert old in s,old
 s=s.replace(old,new)
sub('pvpWrite_(r);c.used++;c.active=id;campWrite_(c);finishTeamEncounter_(r,[P,target]);pvpWrite_(r,findRow_(sheet_(PVP_ROOM,PVP_HEAD),id));',"const winner=simulateAutoRaid(r,[P,target]);c.used++;c.active=id;campWrite_(c);pvpFinish_(r,winner,winner<0?'เสมอ':r.players[winner].name+' ชนะ');pvpWrite_(r);")
sub("finishTeamEncounter_(r,[auth.P,raw]);if(r.status!=='finished')pvpFinish_(r,-1,'เสมอ: ครบขีดจำกัดสงครามกิล');","const outcome=simulateAutoRaid(r,[auth.P,raw]);pvpFinish_(r,outcome,outcome<0?'เสมอ':r.players[outcome].name+' ชนะ');")
sub('function finishTeamEncounter_',Path(__file__).with_name('camp.js').read_text('utf8').strip()+'\nfunction finishTeamEncounter_')
sub('players.push({code:m.code,name:m.name,country:m.country})','players.push({code:m.code,name:m.name,country:m.country,side})')
sub('const result=teamEncounter_(sides.map((members,side)=>members.map(m=>({profile:m,units:(side?enemies:allies).filter(u=>players[u.owner].code===m.code)}))),120);\n room.hexReplay=result.replay;b.round=result.round;b.turns=result.turns;room.winner=result.winner;',"const profiles=sides.flat().map(m=>({gender:m.team.find(u=>u.kind==='player')?.gender,hexFormations:m.hexFormations}));\n room.winner=simulateAutoRaid(room,profiles);b.turns=room.hexReplay.frames.length;")
sub("cwRecord(m);m.lastActionDay=campDate_();m.lastAction='attack';cwSpentAction(m);cwPut(m);",'')
sub('  const after=cwState(),remaining=',"  cwRecord(m);m.lastActionDay=campDate_();m.lastAction='attack';cwSpentAction(m);cwPut(m);\n  const after=cwState(),remaining=")
sub('  const involved=[...attackers,...defenders];',"  if(room.hexReplay){guildWrite_('cw:replay:'+room.id,room.hexReplay);delete room.hexReplay;room.sharedReplay=true;}\n  const involved=[...attackers,...defenders];")
sub('function cwView(code){',"function cwLastResult(m,code){\n if(!m?.lastResult)return null;\n const r=guildRead_('cw:result:'+m.lastResult+':'+code);\n if(r?.sharedReplay){r.hexReplay=guildRead_('cw:replay:'+r.id);delete r.sharedReplay;}\n return r;\n}\nfunction cwView(code){")
sub("last:m?.lastResult?guildRead_('cw:result:'+m.lastResult+':'+code):null",'last:cwLastResult(m,code)')
sub("status:'active',target,terrain:b.terrain,attackers:attackers.length","status:'active',expires:Date.now()+DUEL_TURN_MS,target,terrain:b.terrain,attackers:attackers.length")
shutil.copyfile(Path(__file__).resolve().parents[2]/'battle-ui-v1/world-lab.mjs',p.with_name('world-lab.mjs'))
sub('import {openEncounter}',"import {openWorldLab} from './world-lab.mjs';\nimport {openEncounter}")
start=s.index('  const b=room.battle,boss=b.enemies[0]',s.index('function finishHexWorld(room)'))
end=s.index('  let turns=0;',start)
sub(s[start:end],Path(__file__).with_name('world-input.js').read_text('utf8').strip()+'\n')
sub('u.st.hp=u.hp=1000000000;', 'u.worldBaseHp=u.st.hp;u.st.hp=u.hp=1000000000;')
sub('  b.damageTotal=run.state.raid.damage;', """  const finalBoss=run.state.units.find(u=>u.immortalWorld);
  b.worldKills=run.state.raid.kills;boss.st.hp=finalBoss.max;boss.hp=finalBoss.hp;boss.immortalWorld=false;boss.types=[...finalBoss.types];boss.stab=[...finalBoss.stab];
  b.damageTotal=run.state.raid.damage;""")
sub('const score=Math.floor(r.battle.damageTotal/r.players.length/25);r.sharedScore=score;', 'const score=worldLabRules().worldScore(r.battle.damageTotal,r.battle.worldKills||0,r.players.length);r.sharedScore=score;')
sub('room.hexReplay={input,turns};',"room.hexReplay={rules:'world-lab-v1',input,turns};")
sub('while(run.state.winner===null&&turns<3000){run.step();turns++;}', 'while(run.state.winner===null&&turns<6000){run.step();turns++;}')
sub("if(run.state.winner!==1)throw Error('world boss simulation incomplete');","if(run.state.winner!==1&&!(run.state.winner===0&&run.state.raid.kills===run.state.raid.formLimit))throw Error('world boss simulation incomplete');")
sub("  b.allies.forEach(u=>u.hp=0);", """  b.worldCleared=run.state.winner===0;
  for(let seat=0;seat<room.players.length;seat++){
    const original=b.allies.filter(u=>u.owner===seat);
    original.forEach((unit,slot)=>{
      const fighter=run.state.units.find(u=>u.team===0&&u.partySlot?.seat===seat&&u.partySlot.slot===slot);
      unit.hp=b.worldCleared?(fighter?.hp||0):0;
      if(fighter&&b.worldCleared)unit.st={...unit.st,hp:fighter.max};
    });
  }""")
sub("function balancePartyReward(r,score,roll,choice){","""function balancePartyReward(r,score,roll,choice){
 if(r.hexReplay?.rules==='world-lab-v1'&&r.hexReplay.input.version>=3)
   return worldLabRules().worldFormReward(r.battle.worldKills,r.players,score,roll,choice,Math.random(),WORLD_LEGENDS,r.hexReplay.input.version>=5?3:8);
 """)
sub("blog('ทุกคนหมดสติ · จบการท้าทาย คะแนนต่อคน '+score)","blog((r.battle.worldCleared?'ชัยชนะ · โค่นครบ 3 ร่าง':'ทุกคนหมดสติ · จบการท้าทาย')+' คะแนนต่อคน '+score)")
sub("log:['เริ่มท้าทายอาซารอธ · บอสอมตะ']", "log:[r.hexVersion?'เริ่มท้าทายอาซารอธ · 3 ร่าง':'เริ่มท้าทายอาซารอธ · บอสอมตะ']")
subprocess.run([sys.executable,Path(__file__).with_name('build-lab.py'),p.with_name('duel-lab.mjs')],check=True)
p.write_bytes((s.replace('\n','\r\n') if b'\r\n' in data else s).encode())
