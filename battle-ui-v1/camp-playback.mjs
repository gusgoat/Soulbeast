import {hydrateHexState} from './dungeon-field.mjs?v=camp-field-1';

function applyFields(target,changes){
 for(const entry of changes){
  if(entry.length===1)delete target[entry[0]];
  else target[entry[0]]=entry[1];
 }
}
export function applyCampFrame(state,frame){
 for(const [i,patch] of frame.units){
  if(Array.isArray(patch))applyFields(state.units[i],patch);
  else state.units[i]=patch;
 }
 state.units.length=frame.count;
 applyFields(state,frame.state);
}
export function attachCampReplay(ui){
 let room,skipped=false;
 const post=(type,data={})=>parent.postMessage({type,...data},location.origin);
 async function play(packet){
  room=packet.id;
  const replay=packet.replay,state=structuredClone(replay.initial);
  function refresh(){
   const view=hydrateHexState(state);
   if(packet.side===1){
    for(const u of view.units)u.team=1-u.team;
    if(view.winner===0||view.winner===1)view.winner=1-view.winner;
   }
   ui.state(view);ui.refresh();
  }
  ui.open();refresh();
  for(const frame of replay.frames){
   if(!skipped){
    try{await ui.play(frame.event);}catch(e){console.warn('Camp battle animation',e);}
   }
   applyCampFrame(state,frame);
   if(!skipped){refresh();await new Promise(r=>setTimeout(r,110));}
  }
  refresh();
  ui.result(packet.over,()=>post('hex-world-done',{id:room}));
 }
 addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin||room||e.data?.type!=='camp-lab-room')return;
  if(['camp-lab-v1','guild-lab-v1','kingdom-lab-v1'].includes(e.data.replay?.rules))void play(e.data).catch(error=>{
   console.error(error);ui.result(e.data.over,()=>post('hex-world-done',{id:room}));
  });
 });
 post('camp-lab-ready');
 return {manual:()=>false,auto:()=>true,petAuto:()=>true,clock(){},toggle(){skipped=true;},act:()=>false};
}
