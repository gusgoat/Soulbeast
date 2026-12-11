export function hydrateHexState(state){
 const s=structuredClone(state),sets=u=>{for(const k of ['usedOnce','attackers','previousAttackers'])if(u[k])u[k]=new Set(u[k]);(u.reserve||[]).forEach(sets);};
 s.units.forEach(sets);s.blocked=new Map();
 for(const prop of s.props)for(const p of prop.parts)s.blocked.set(p.q+','+p.r,prop);
 return s;
}

export function attachDungeonField(ui){
 let latest=null,channel,request=0,battle,revision=-1,pending=false,playing=false,visible=false,sequence,timer;
 const post=(type,data={})=>parent.postMessage({type,channel,battle,...data},location.origin);
 function clock(){
  clearTimeout(timer);
  if(!latest)return;
  const seconds=Math.max(0,Math.ceil((latest.endsAt-Date.now())/1000));
  const showClock=latest.partyClock??!!latest.canChoose;
  ui.clock(seconds,showClock,latest.partyWait||'');
  if(seconds&&showClock)timer=setTimeout(clock,250);
 }
 const send=(command,extra={})=>{
  if(!latest||pending||playing||command==='hex'&&!latest.canChoose)return false;
  pending=true;
  post('ordinary-command',{command,request:++request,revision:latest.revision,...extra});
  ui.refresh();return true;
 };
 async function update(v){
  const first=battle!==v.battle;
  if(first){battle=v.battle;revision=-1;sequence=null;pending=false;visible=false;ui.open(v.floor);}
  const before=revision;latest=v;
  if(revision!==v.hex.revision){
   revision=v.hex.revision;pending=false;
   const next=hydrateHexState(v.hex.state);
   if(!first&&v.presenting&&v.hex.event&&before===revision-1){
    playing=true;
    try{await ui.play(v.hex.event,next);}
    catch(error){console.warn('Dungeon presentation',error);}
    finally{playing=false;}
   }
   ui.state(next);
  }else if(!v.locked)pending=false;
  ui.refresh();clock();
  if(!visible){visible=true;post('ordinary-field-ready');}
  if(v.presenting&&v.sequence!==sequence){
   sequence=v.sequence;post('ordinary-presented',{sequence});
  }
  if(v.over)ui.result(v.over,()=>post('ordinary-command',{command:'done',request:++request,revision:v.revision}));
 }
 let queue=Promise.resolve(),newestDuelRevision=-1;
 addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent)return;
  const m=e.data;
  if(m?.type==='ordinary-state'&&m.view?.hex){
   if(channel&&channel!==m.channel)return;
   channel=m.channel;
   const duel=m.view.hex.rules==='lab-v1';
   if(duel)newestDuelRevision=Math.max(newestDuelRevision,m.view.revision);
   queue=queue.then(()=>{
    // While one animation plays, later polls may already have resolved several turns.
    // Show the latest authoritative position and keep the manual turn clock current.
    if(!duel||m.view.revision===newestDuelRevision)return update(m.view);
   }).catch(err=>{console.error(err);post('ordinary-render-error');});
  }
  if(m?.type==='ordinary-notice'&&m.channel===channel){pending=false;ui.refresh();ui.notice(m.message);}
 });
 post('ordinary-ready');
 return {manual:()=>!!latest?.canChoose&&!pending&&!playing,auto:()=>!!latest?.auto,clock,
  act:(op,target,friend)=>send('hex',{id:op,target,friend}),petAuto:()=>!!latest?.autoPet,
  toggle:(id='auto')=>send(id)};
}
