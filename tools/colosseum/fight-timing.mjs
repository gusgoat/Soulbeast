// Local, opt-in timing report for comparing two real screens after a match.
export function fightTiming(){
 const panel=document.createElement('details'),summary=document.createElement('summary'),report=document.createElement('pre');
 summary.textContent='ผลจับเวลาไฟต์';
 Object.assign(panel.style,{position:'fixed',bottom:'0',right:'0',zIndex:'11000',background:'#102332',color:'white',maxWidth:'95vw',maxHeight:'32vh',overflow:'auto',font:'12px sans-serif',padding:'3px'});
 report.style.whiteSpace='pre-wrap';panel.append(summary,report);document.body.append(panel);
 let entry,lastPaint;
 const rows=[];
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
   rows.push('ไฟต์ '+entry.id+' · ผู้ผนึก '+entry.teams+' · '+((end-entry.start)/1000).toFixed(2)+' วินาที · เทิร์น '+entry.initial+'–'+battle.hex.turns+' · '+(last?.skill||'ไม่มีท่า')+' · '+(battle.finished?'จบ':'ขาดช่วง')+' · '+(painted?'แสดงจบก่อนปิด '+Math.round(end-lastPaint.time)+' ms':'ยังไม่ยืนยันภาพท่าสุดท้าย'));
   report.textContent=rows.join('\n');summary.textContent='ผลจับเวลาไฟต์ ('+rows.length+')';entry=null;
  }
 };
}
