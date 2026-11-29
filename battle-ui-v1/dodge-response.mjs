export const isDodgeEvent=e=>!!e&&(e.k==='miss'||e.miss)&&!e.immune&&!e.blocked&&e.motionLanded!==false;
// Hold the retreat through the contact moment, then return without moving the battle mount.
export function startDodgeRetreat(node,{dx,dy,speed=1,reduced=false,onClear=()=>{}}){
 const timers=new Set(),animations=new Set();let live=true,finished=false,resolveReady;
 const later=(fn,ms)=>{const timer=setTimeout(()=>{timers.delete(timer);if(live)fn()},ms/speed);timers.add(timer);};
 const animate=(frames,ms)=>{if(reduced||!node.animate)return;const a=node.animate(frames,{duration:ms/speed,easing:'cubic-bezier(.16,.8,.2,1)',fill:'forwards'});animations.add(a);return a;};
 const ready=new Promise(resolve=>resolveReady=resolve),offset=`${dx}px ${dy}px`;
 const clear=()=>{if(!live)return;live=false;for(const timer of timers)clearTimeout(timer);for(const a of animations)a.cancel();timers.clear();animations.clear();delete node.dataset.dodgePhase;resolveReady(false);onClear();};
 node.dataset.dodgePhase='retreat';node.dataset.dodgeStarted=String(performance.now());node.dataset.dodgeOffset=offset;
 animate([{translate:'0px 0px'},{translate:offset}],110);
 later(()=>{node.dataset.dodgePhase='evading';node.dataset.dodgeReady=String(performance.now());resolveReady(true)},130);
 const finish=()=>{if(!live||finished)return;finished=true;node.dataset.dodgeImpact=String(performance.now());later(()=>{node.dataset.dodgePhase='return';for(const a of animations)a.cancel();animations.clear();animate([{translate:offset},{translate:'0px 0px'}],180);later(clear,180)},100);};
 return {ready,finish,clear};
}
