(function(scope){'use strict';
const PREF='sealbeast_audio_v1',F=.64;
const clamp=v=>Math.max(0,Math.min(1,v));
function settings(){let p={};try{p=JSON.parse(localStorage.getItem(PREF)||'{}')||{}}catch{}return {...p,enabled:p.enabled===true,volume:Number.isFinite(p.volume)?clamp(p.volume):.35,musicVolume:Number.isFinite(p.musicVolume)?clamp(p.musicVolume):1,effectsVolume:Number.isFinite(p.effectsVolume)?clamp(p.effectsVolume):1};}
function segment(p,a,b){const dx=b.x-a.x,dy=(b.y-a.y)*F,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*F*dy)/(dx*dx+dy*dy||1));return Math.hypot(p.x-a.x-dx*t,(p.y-a.y)*F-dy*t);}
function distance(p,sources){let nearest=Infinity;for(const s of sources||[]){if(s.points){for(let i=1;i<s.points.length;i++)nearest=Math.min(nearest,segment(p,s.points[i-1],s.points[i])-(s.width||0)/2);if(s.closed){nearest=Math.min(nearest,segment(p,s.points.at(-1),s.points[0]));let hit=false;for(let i=0,j=s.points.length-1;i<s.points.length;j=i++){const a=s.points[i],b=s.points[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit}if(hit)return 0;}}else nearest=Math.min(nearest,Math.hypot(p.x-s.x,(p.y-s.y)*F)-(s.radius||0));}return Math.max(0,nearest);}
let currentEffectsOutput=null;
function create(config){
 const dungeon=config.kind==='dungeon',weather=dungeon?scope.WalkClimate?.create():null;
 const rejected=new Set();
 const levels={mine:.56,deepMine:.49,snow:.51,jungle:.45,desert:.46,castle:.45,lava:.78,chase:.93};
 let silentFor=0;
 const stepFiles={...scope.walkAudioCatalog.steps,...config.steps};
 const catalog=scope.walkAudioCatalog,music=new Map(),steps=new Map(),voices=new Set();let prefs=settings(),unlocked=false,blocked=false,previous=null,clock=0,refreshAt=0,waterAt=0,waterDistance=Infinity,current='',foot=null,waterLevel=0,fallLevel=0,fallDistance=Infinity,failedFalls=false,ctx=null,water=null,lastChase=-Infinity,doorAt=-Infinity,pendingVoice=null,disposed=false;
 const beastAudio=config.beastSources&&scope.BeastProximityAudio?scope.BeastProximityAudio.create({catalog:scope.BeastVoiceCatalog,makeAudio:beastTrack}):null;
 const button=config.kind==='country'?null:document.createElement('button');
 if(button){button.type='button';button.className='walk-audio-toggle';if(!config.toggleHost)button.style.cssText='position:fixed;right:14px;bottom:'+(config.kind==='dungeon'?'18px':'110px')+';z-index:4;width:34px;height:34px;border:1px solid #c6b78188;border-radius:50%;background:#143445ed;color:#f1dfaf;font:17px Tahoma;cursor:pointer';(config.toggleHost||document.body).append(button);}
 function beastTrack(src){const a=new Audio(src),bridge=scope.SoulbeastAudioBridge;if(bridge?.enabled&&ctx&&bridge.owns(ctx)){const gain=ctx.createGain();gain.connect(ctx.destination);if(bridge.attach(a,ctx,gain)){let level=0;Object.defineProperty(a,'volume',{configurable:true,get:()=>level,set:v=>{level=clamp(v);gain.gain.value=level;}});a.beastDispose=()=>gain.disconnect();}else gain.disconnect();}return a;}
 function status(){
  if(button){button.textContent=config.toggleHost?(prefs.enabled?'เสียง เปิด':'เสียง ปิด'):(prefs.enabled?'🔊':'🔇');button.setAttribute('aria-label',prefs.enabled?'ปิดเสียงฉากเดิน':'เปิดเสียงฉากเดิน');button.setAttribute('aria-pressed',String(prefs.enabled));button.title=prefs.enabled?'ปิดเสียง · ปรับระดับเสียงได้ในตั้งค่า':'เปิดเสียงเพลงและบรรยากาศ';}
  document.documentElement.dataset.walkAudio=prefs.enabled?(unlocked?'enabled':'touch-to-start'):'muted';
 }
 function audio(src,loop,kind){const a=new Audio(src);a.preload='none';a.loop=loop;a.volume=0;a.hidden=true;a.dataset.walkAudioTrack=kind;const ready=!config.iosAudio||!scope.SoulbeastAudioBridge?.enabled;if(ready&&kind==='music')scope.SoulbeastMusicChannel?.register(a,document);document.body.append(a);return {audio:a,level:0,kind,ready};}
 const trapBuffers=new Map(),trapVoices=new Map();
 const waterTrack=config.waterSrc?audio(config.waterSrc,true,'water'):null;
 function play(track){
  const a=track.audio;
  if(!track.ready){
   const bridge=scope.SoulbeastAudioBridge;
   if(config.iosAudio&&ctx&&bridge?.enabled&&bridge.owns(ctx)){
    const gain=ctx.createGain();gain.connect(ctx.destination);
    if(bridge.attach(a,ctx,gain)){
     gain.gain.value=a.volume;
     Object.defineProperty(a,'volume',{configurable:true,get:()=>gain.gain.value,set:v=>{gain.gain.value=clamp(v);}});
     track.gain=gain;
    }else gain.disconnect();
   }
   if(track.kind==='music')scope.SoulbeastMusicChannel?.register(a,document);
   track.ready=true;
  }
  if(!a.paused)return;
  const p=a.play();if(p)p.catch(()=>{});
 }
 function stop(track){track.audio.pause();track.level=0;track.audio.volume=0;}
 function stopAll(includeTraps=true){weather?.silence();beastAudio?.stop();if(includeTraps)for(const [source,node]of trapVoices){source.onended=null;try{source.stop();source.disconnect();node.gain.disconnect()}catch{}trapVoices.delete(source);}if(waterTrack)stop(waterTrack);for(const t of music.values())stop(t);for(const t of steps.values())stop(t);for(const a of voices){a.pause();a.remove();}voices.clear();if(water)water.gain.gain.setTargetAtTime(0,ctx.currentTime,.08);waterLevel=0;fallLevel=0;waterAt=0;}
 function enableWater(){if(ctx)return;const C=scope.AudioContext||scope.webkitAudioContext;if(!C)return;try{ctx=scope.SoulbeastAudioBridge?.getContext()||new C();if(!waterTrack&&config.waterSources)startWaterLoop();}catch{ctx=null;}}
 function startWaterLoop(){try{const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),data=buffer.getChannelData(0);let seed=9173,low=0;for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/4294967296*2-1;low=(low+.02*white)/1.02;data[i]=low*4+white*.1;}const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=1800;gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);source.start();water={source,filter,gain};}catch{failedFalls=true;}}
 let battleGain;
 function battleEffects(){
  if(disposed||document.hidden||!ctx)return null;
  const p=settings();
  if(!battleGain){battleGain=ctx.createGain();battleGain.connect(ctx.destination);}
  battleGain.gain.value=p.enabled?clamp(p.volume*p.effectsVolume):0;
  return battleGain;
 }
 currentEffectsOutput=battleEffects;
 function unlock(){unlocked=true;prefs=settings();if(prefs.enabled&&!document.hidden){enableWater();if(ctx?.state==='suspended')ctx.resume().catch(()=>{});if((config.kind==='dungeon'||config.trapSounds)&&prefs.effectsVolume>0)for(const kind of ['blast','other'])void loadTrap(kind);const t=music.get(current);if(t&&!blocked)play(t);}status();}
 if(button)button.onclick=()=>{const p=settings();p.enabled=!p.enabled;try{localStorage.setItem(PREF,JSON.stringify(p))}catch{}prefs=p;if(!prefs.enabled)stopAll();else unlock();status();};
 const gesture=e=>{if(e.type==='keydown'&&(e.ctrlKey||e.metaKey||e.altKey))return;unlock();};
 const audioGestures=config.iosAudio?['pointerdown','touchend','click','keydown']:['pointerdown','keydown'];
 for(const event of audioGestures)document.addEventListener(event,gesture,{capture:true,passive:true});
 function reload(){prefs=settings();for(const node of trapVoices.values())node.gain.gain.value=clamp(prefs.volume*prefs.effectsVolume*node.level);if(!prefs.enabled)stopAll();status();}
 const storage=e=>{if(e.key===PREF)reload();};scope.addEventListener('storage',storage);
 const visibility=()=>{if(document.hidden){stopAll();if(ctx?.state==='running')ctx.suspend().catch(()=>{});}else if(unlocked&&prefs.enabled&&ctx?.state==='suspended')ctx.resume().catch(()=>{});};document.addEventListener('visibilitychange',visibility);
 function oneShot(src,level){if(!src||!unlocked||!prefs.enabled||blocked||document.hidden)return;const a=new Audio(src);a.volume=clamp(prefs.volume*prefs.effectsVolume*level);if(!a.volume)return;a.hidden=true;a.dataset.walkAudioTrack='boss';document.body.append(a);voices.add(a);const done=()=>{voices.delete(a);a.remove();};a.onended=done;a.onerror=done;a.play().catch(done);}
 function loadTrap(kind){
  if(trapBuffers.has(kind))return trapBuffers.get(kind);
  const context=ctx,src=catalog.traps?.[kind];if(!context||!src)return Promise.resolve(null);
  const promise=fetch(src).then(r=>{if(!r.ok)throw Error('trap_audio_unavailable');return r.arrayBuffer();}).then(bytes=>new Promise((resolve,reject)=>{const p=context.decodeAudioData(bytes,resolve,reject);p?.catch(reject);})).catch(()=>{trapBuffers.delete(kind);return null;});
  trapBuffers.set(kind,promise);return promise;
 }
 function trap(type){
  prefs=settings();if(disposed||!unlocked||!prefs.enabled||prefs.effectsVolume<=0||prefs.volume<=0||document.hidden||ctx?.state!=='running')return;
  const requested=Date.now(),kind=type==='blast'?'blast':'other';
  return loadTrap(kind).then(buffer=>{
   prefs=settings();if(!buffer||disposed||document.hidden||!prefs.enabled||ctx?.state!=='running'||Date.now()-requested>500)return;
   const level=.85,gain=ctx.createGain(),source=ctx.createBufferSource();gain.gain.value=clamp(prefs.volume*prefs.effectsVolume*level);if(!gain.gain.value)return;
   source.buffer=buffer;source.connect(gain);gain.connect(ctx.destination);trapVoices.set(source,{gain,level});
   source.onended=()=>{trapVoices.delete(source);source.disconnect();gain.disconnect();};source.start();
  });
 }
 function boss(event,id){if(event==='door'){doorAt=clock;oneShot(catalog.voices[id]||catalog.door,.6);}else if(event==='chase'&&clock-lastChase>8){lastChase=clock;pendingVoice={at:Math.max(clock,doorAt+1.4),src:catalog.voices[id]};}}
 function tick(dt,state){if(disposed)return;clock+=dt;if(clock>=refreshAt){refreshAt=clock+.25;reload();}const wasBlocked=blocked;blocked=!!state.blocked;if(blocked&&!wasBlocked)stopAll(false);const allowed=prefs.enabled&&unlocked&&!document.hidden&&!blocked,delta=previous?Math.hypot(state.position.x-previous.x,(state.position.y-previous.y)*F):0;previous={x:state.position.x,y:state.position.y};
  const primary=state.music||config.music;
  if(weather&&config.weather!==false){
   if(blocked)weather.silence();
   else weather.draw(document.getElementById('world'),state.climate??scope.WalkClimate.themes[primary],performance.now(),allowed);
  }
  const previousMusic=current;
  current=state.chasing?'chase':primary;
  if(dungeon)current=[current,primary,'mine','peace'].find(k=>catalog.music[k]&&!rejected.has(k))||primary;
  if(previousMusic!==current)silentFor=0;
  const src=catalog.music[current];
  if(src&&!music.has(current)){
   const track=audio(src,true,'music');music.set(current,track);
   const currentKey=current;
   if(dungeon)track.audio.addEventListener('error',()=>rejected.add(currentKey),{once:true});
  }
  const selectedMusic=music.get(current);
  if(dungeon&&selectedMusic){
   silentFor=allowed&&prefs.musicVolume*prefs.volume>0&&selectedMusic.audio.readyState<2?silentFor+dt:0;
   if(silentFor>9){rejected.add(current);silentFor=0;}
  }
  for(const [key,t]of music){if(key!==current){stop(t);continue}const target=allowed?(dungeon?(levels[current]??.46):.38):0;t.level+=(target-t.level)*Math.min(1,dt*3);t.audio.volume=clamp(t.level*prefs.volume*prefs.musicVolume);if(allowed&&key===current&&t.audio.volume>.001)play(t);else if(t.level<.002||!allowed)stop(t);}
  const step=state.surface||config.surface||'stone',walking=allowed&&state.moving&&delta>.02&&delta<120&&prefs.effectsVolume>0;if(!steps.has(step)&&stepFiles[step])steps.set(step,audio(stepFiles[step],true,'steps'));const selected=steps.get(step);
  if(foot&&(!walking||foot!==selected)){stop(foot);foot.audio.currentTime=0;foot=null;}if(walking&&selected){foot=selected;foot.audio.volume=clamp(prefs.volume*prefs.effectsVolume*.48);foot.audio.playbackRate=state.running&&!(waterTrack&&step==='water')?1.4:1;play(foot);}
  if(clock>=waterAt){
   waterAt=clock+.15;
   waterDistance=state.waterDistance??distance(state.position,typeof config.waterSources==='function'?config.waterSources():config.waterSources);
   const falls=typeof config.waterfallSources==='function'?config.waterfallSources():config.waterfallSources;
   fallDistance=state.waterfallDistance??(falls?distance(state.position,falls):Infinity);
  }
  const preview=state.waterPreview&&prefs.enabled&&unlocked&&!document.hidden;
  const target=preview?1:allowed?clamp(1-waterDistance/440)**2:0;
  const fade=Math.min(1,dt*3);
  waterLevel+=(target-waterLevel)*fade;
  // A waterfall has its own shorter reach, independent of streams and wells.
  const nearFalls=allowed?clamp(1-fallDistance/300)**2:0;
  if(nearFalls>0&&ctx&&!water&&!failedFalls)startWaterLoop();
  const blend=water&&ctx.state==='running'?nearFalls:0;
  fallLevel+=(blend-fallLevel)*fade;
  if(water){
   const level=waterTrack?fallLevel:Math.max(fallLevel,waterLevel);
   water.gain.gain.setTargetAtTime(level*prefs.volume*prefs.effectsVolume*.2,ctx.currentTime,.15);
   water.filter.frequency.setTargetAtTime(1300+Math.sin(clock*.8)*220,ctx.currentTime,.2);
  }
  if(waterTrack){
   waterTrack.audio.volume=clamp(waterLevel*(1-fallLevel)*prefs.volume*prefs.effectsVolume*.55);
   if((allowed||preview)&&waterTrack.audio.volume>.001)play(waterTrack);else stop(waterTrack);
  }
  if(pendingVoice&&clock>=pendingVoice.at){if(!state.chasing||blocked||!prefs.enabled)pendingVoice=null;else if(unlocked&&!document.hidden){oneShot(pendingVoice.src,.75);pendingVoice=null;}}
 if(beastAudio)beastAudio.tick(dt,{position:state.position,actors:config.beastSources(),enabled:allowed&&!state.beastsBlocked&&(!scope.SoulbeastAudioBridge?.enabled||ctx?.state==='running'),volume:prefs.volume*prefs.effectsVolume});
 const dom=document.documentElement.dataset;dom.walkAudioMusic=current;dom.walkAudioSteps=walking?step:'idle';dom.walkAudioWater=waterLevel.toFixed(2);dom.walkAudioWaterfall=fallLevel.toFixed(2);dom.walkAudioWaterSrc=config.waterSrc||'procedural';dom.walkAudioBlocked=String(blocked);dom.walkAudioContext=ctx?.state||'locked';
 }
 function dispose(){if(disposed)return;disposed=true;weather?.dispose();if(currentEffectsOutput===battleEffects)currentEffectsOutput=null;battleGain?.disconnect();stopAll();beastAudio?.dispose();for(const t of [...music.values(),...steps.values(),waterTrack].filter(Boolean)){t.gain?.disconnect();t.audio.remove();}if(water){try{water.source.stop();water.source.disconnect();water.filter.disconnect();water.gain.disconnect()}catch{}water=null}if(ctx&&!scope.SoulbeastAudioBridge?.owns(ctx))ctx.close().catch(()=>{});scope.removeEventListener('storage',storage);for(const event of audioGestures)document.removeEventListener(event,gesture,true);document.removeEventListener('visibilitychange',visibility);button?.remove();}
 scope.addEventListener('pagehide',e=>{if(e.persisted){stopAll();if(ctx)ctx.suspend().catch(()=>{});}else dispose();});scope.addEventListener('pageshow',e=>{if(e.persisted)visibility();});status();return {tick,boss,trap,dispose,beastStats:()=>beastAudio?.stats()};
}
const api={create,distance,settings,effectsBus:()=>currentEffectsOutput?.()};scope.WalkAudio=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
