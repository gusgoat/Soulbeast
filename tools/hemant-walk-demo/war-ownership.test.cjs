const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(require.resolve('./war-state.js'),'utf8');
const village='red-village-15',city='red-city-1';
function screen(country){
 const win=new EventTarget(),doc=new EventTarget(),tasks=new Map(),menu={},storage=new Map();
 const stale={map:{locations:[{id:village,owner:country}]}};
 storage.set('soulbeast-walk-preview-player-v1',JSON.stringify({country}));
 storage.set('soulbeast-walk-war-view-v1',JSON.stringify(stale));
 doc.hidden=false;doc.querySelector=()=>({contentWindow:menu});
 let sequence=0,calls=0,fail=false;
 const scope={window:win,document:doc,location:{origin:'https://game.test'},sessionStorage:{getItem:k=>storage.get(k)},
  setTimeout:(fn,delay)=>{tasks.set(++sequence,{fn,delay});return sequence;},clearTimeout:id=>tasks.delete(id)};
 vm.runInNewContext(source,scope);
 const api=win.walkWar;win.walkWarTopology={attackRequirement:({locations},side,id)=>locations[id]?.owner!==side};
 return {api,get calls(){return calls;},doc,win,menu,run:async(delay)=>{
  const task=[...tasks.values()].find(t=>t.delay===delay);assert(task,'scheduled '+delay);await task.fn();},
  start:load=>api.watchOwners(async()=>{calls++;if(fail)throw Error('offline');return await load();}),
  fail:value=>{fail=value;}};
}
(async()=>{
 const a=screen('green'),b=screen('red'),initial={};let server=initial;
 assert.notEqual(a.api.owner(village),b.api.owner(village));
 a.start(()=>server);b.start(()=>server);
 await new Promise(setImmediate);
 assert.equal(a.api.owner(village),'red');assert.equal(b.api.owner(village),'red');
 server={[village]:'green',[city]:'blue'};
 a.win.dispatchEvent(Object.assign(new Event('message'),{source:a.menu,origin:'https://game.test',data:{type:'walk-war-updated'}}));
 await new Promise(setImmediate);await b.run(8000);
 for(const s of [a,b]){assert.equal(s.api.owner(village),'green');assert.equal(s.api.owner(city),'blue');}
 assert(a.api.canEnter(village));assert(!b.api.canEnter(village));assert(b.api.requirement(village));
 b.fail(true);await b.run(8000);assert.equal(b.api.owner(city),'blue');
 b.doc.hidden=true;await b.run(16000);const count=b.calls;
 b.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(b.calls,count);
 b.doc.hidden=false;b.fail(false);server={};b.doc.dispatchEvent(new Event('visibilitychange'));await new Promise(setImmediate);
 assert.equal(b.api.owner(village),'red');assert.equal(b.api.owner(city),'red');
 const waiting=screen('green');let resolve;waiting.start(()=>new Promise(r=>{resolve=r;}));
 assert.equal(waiting.api.owner(village),null);waiting.api.refreshOwners();resolve({[village]:'green'});await new Promise(setImmediate);
 assert.equal(waiting.api.owner(village),null);const fresh=waiting.run(0);resolve({[village]:'blue'});await fresh;
 assert.equal(waiting.api.owner(village),'blue');
 console.log('Two isolated screens converged for a village and city; capture, entry, retry, resume, reset and stale response passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
