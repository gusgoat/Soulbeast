// The dungeon or country map receives the gesture before an automatic encounter opens.
if(typeof window!=='undefined'&&!window.soulbeastMapBattleAudio){
 let gain,context;
 function settings(){
  try{return JSON.parse(localStorage.getItem('sealbeast_audio_v1')||'{}')||{};}catch{return {};}
 }
 function output(){
  if(document.hidden)return null;
  const walking=window.WalkAudio?.effectsBus?.();
  if(walking)return walking;
  const prefs=settings();
  if(!prefs.enabled)return null;
  if(!context){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)return null;
   context=window.SoulbeastAudioBridge?.getContext()||new Context();
   gain=context.createGain();gain.connect(context.destination);
  }
  gain.gain.value=Math.max(0,Math.min(1,prefs.volume??.35))*Math.max(0,Math.min(1,prefs.effectsVolume??1));
  return gain;
 }
 function unlock(){
  const bus=output();
  if(bus&&bus.context.state!=='running')void bus.context.resume().catch(()=>{});
 }
 for(const type of ['pointerup','click','keydown'])document.addEventListener(type,unlock,{capture:true,passive:true});
 window.soulbeastMapBattleAudio=output;
}
