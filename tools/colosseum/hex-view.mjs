const audit=new URLSearchParams(location.search).has('fightTiming')?(await import('./fight-timing.mjs?v=console-1')).fightTiming():null;
export function createArenaHexView(sound){
 let frame,room,viewer,ready=false,last='',current,stageUrl;
 function close(){
   if(frame)audit?.close(current);
   frame?.remove();frame=null;room=null;ready=false;last='';
 }
 function push(){
   if(!ready||!current||!frame)return;
   const b=current,stamp=[b.id,b.hex.turns,b.finished].join(':');if(last===stamp)return;
   frame.contentWindow.postMessage({type:last?'hex-arena-update':'hex-world-room',activity:'colosseum',stream:true,
     id:b.id,replay:b.hex,title:'โคลอสเซียม',result:[],stageUrl,viewerTeam:b.teams[1].includes(viewer)?1:0,finished:b.finished},location.origin);
   last=stamp;
 }
 window.addEventListener('message',e=>{
   if(e.origin!==location.origin||!frame||e.source!==frame.contentWindow||e.data?.type!=='hex-world-ready')return;
   const child=e.source;
   if(audit)child.colosseumPainted=(...args)=>{if(child===frame?.contentWindow)audit.painted(...args);};
   child.worldRaidEffectsBus=()=>frame?.contentWindow===child&&!document.hidden?sound.effectsBus():null;
   const button=frame.contentDocument.getElementById(current?.hex.rules==='colosseum-lab-v1'?'labSound':'raidSound');
   if(button){
     const refresh=()=>button.textContent=sound.enabled?'ปิดเสียง':'เปิดเสียง';
     button.onclick=()=>{sound.toggle();if(!sound.enabled)child.stopWorldRaidAudio?.();refresh();};
     refresh();
   }
   ready=true;push();
 });
 return {close,get active(){return !!frame;},show(b,who,spectator,background){
   if(!b.hex){close();return false;}
   if(room!==b.id||viewer!==who.id){close();room=b.id;viewer=who.id;stageUrl=background;
     frame=document.createElement('iframe');frame.title=spectator?'ชมสนามหกเหลี่ยม':'โคลอสเซียม · สนามหกเหลี่ยม';frame.allow='autoplay';
     Object.assign(frame.style,{position:'fixed',inset:'0',width:'100%',height:spectator?'calc(100% - 60px - env(safe-area-inset-bottom,0px))':'100%',border:'0',zIndex:'10000',background:'#101b25'});
     frame.src=new URL(b.hex.rules==='colosseum-lab-v1'?'../../battle-ui-v1/training-forest/arena.html?field=128&tactics=3&mode=colosseum&arenaStream=1&v=cap-5':'../../battle-ui-v1/hex-trial.html?field=128&tactics=3&liveWorld=1&arena=1&v=arena-hex-1',import.meta.url);document.body.append(frame);audit?.open(b);
   }
   current=b;push();return true;
 }};
}
