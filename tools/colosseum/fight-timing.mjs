// Local, opt-in timing report for comparing two real screens after a match.
export function fightTiming(){
 let entry,lastPaint;
 return {
  open(battle){
   entry={id:battle.id,start:performance.now(),teams:battle.teams.map(t=>t.length).join('–'),initial:battle.hex.turns};
   lastPaint=null;
  },
  painted(turn,n,id){lastPaint={turn,n,id,time:performance.now()};},
  close(battle){
   if(!entry||!battle)return;
   const end=performance.now(),last=battle.last;
   const painted=lastPaint&&last&&lastPaint.n===last.n&&lastPaint.id===last.skillId;
   console.debug('[Colosseum] ไฟต์ '+entry.id+' · ผู้ผนึก '+entry.teams+' · '+((end-entry.start)/1000).toFixed(2)+' วินาที · เทิร์น '+entry.initial+'–'+battle.hex.turns+' · '+(last?.skill||'ไม่มีท่า')+' · '+(battle.finished?'จบ':'ขาดช่วง')+' · '+(painted?'แสดงจบก่อนปิด '+Math.round(end-lastPaint.time)+' ms':'ยังไม่ยืนยันภาพท่าสุดท้าย'));
   entry=null;
  }
 };
}
