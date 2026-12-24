import {catalog} from './world-raid-sounds.mjs';
import {startDodgeRetreat} from './dodge-response.mjs';

// Select by the acting unit's identity, never by its (possibly shared) name.
export function groupFor(actor,id,critical=false) {
  const profile=catalog.profiles[catalog.actorProfile[actor.characterId]];
  const key=critical?id+':crit':id;
  if(id==='shadow_clone')return 'shadowClone';
  return profile?.[key]||catalog.defaults[key]||profile?.[id]||catalog.defaults[id];
}

catalog.groups.shadowClone=['a58'];
export function createRaidAudio(output) {
  const cache=new Map(), counters=new Map(), voices=new Set();
  function prepare(key) {
    const bus=output(),url=catalog.urls[key];
    if(!bus||!url)return;
    if(!cache.has(key)){
      const clip={};
      clip.ready=fetch(catalog.base+url).then(r=>{
        if(!r.ok)throw Error('Audio '+r.status);
        return r.arrayBuffer();
      }).then(bytes=>bus.context.decodeAudioData(bytes)).then(buffer=>{clip.buffer=buffer;})
        .catch(()=>{cache.delete(key);});
      cache.set(key,clip);
    }
    return cache.get(key).ready;
  }
  function warm(group) {
    return Promise.all((catalog.groups[group]||[]).map(prepare));
  }
  function play(group) {
    const bus=output(),list=catalog.groups[group];
    if(!bus||bus.context.state!=='running'||!list?.length)return;
    const index=counters.get(group)||0,key=list[index%list.length],buffer=cache.get(key)?.buffer;
    if(!buffer){void prepare(key);return;}
    const voice=bus.context.createBufferSource();
    voice.buffer=buffer;voice.connect(bus);
    if(voices.size>=6)voices.values().next().value.stop();
    voices.add(voice);voice.onended=()=>{voices.delete(voice);voice.disconnect();};
    // Same clips, started so the loudest moment lands on the visual contact.
    const [wait,skip]=globalThis.GrandFX?.strike(key)||[0,0];
    voice.start(wait?bus.context.currentTime+wait:0,skip,Math.min(buffer.duration-skip,group.startsWith('dagger')?1:key==='a76'?3:4));
    counters.set(group,index+1);
  }
  function stop(){for(const v of voices)v.stop();voices.clear();}
  return {warm,play,stop};
}

export function dodgeAt(node,from,to,reduced) {
  const x=to.x-from.x,y=to.y-from.y,length=Math.hypot(x,y)||1;
  return startDodgeRetreat(node,{dx:30*x/length,dy:Math.max(-18,Math.min(18,30*y/length)),reduced});
}
