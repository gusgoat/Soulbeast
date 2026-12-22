const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function fixture(options=[],mode='1v1'){
 const dir=path.resolve('supabase/functions/soulbeast-accounts'),{openEncounter}=await import(require('url').pathToFileURL(path.join(dir,'live-encounter.mjs'))),{raidActors,makeRaidRules}=await import(require('url').pathToFileURL(path.join(dir,'world-raid-v1.mjs')));
 const castle=await import(require('url').pathToFileURL(path.join(dir,'guild-siege.mjs')));
 const siege=await import(require('url').pathToFileURL(path.join(dir,'guild-siege-service.mjs')));
 const rules=await import(require('url').pathToFileURL(path.join(dir,'duel-lab.mjs')));
 let now=mode==='guild'?Date.UTC(2026,11,5,8):Date.now();class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
 const digest=v=>crypto.createHash('sha256').update(v).digest(),ctx=vm.createContext({...rules,...castle,...siege,openWorldLab:(await import(require('url').pathToFileURL(path.join(dir,'world-lab.mjs')))).openWorldLab,Set,makeRaidRules,openEncounter,raidActors,Math,console,TextEncoder,TextDecoder,Uint8Array,Date:Clock,structuredClone,crypto:crypto.webcrypto,btoa,atob,sha256:digest});
 vm.runInContext(fs.readFileSync(path.join(dir,'beast-names.js'),'utf8'),ctx);
 vm.runInContext(fs.readFileSync(path.join(dir,'index.ts'),'utf8').split('const accountCors=')[0].replace(/^import .*\r?\n/gm,''),ctx);
 const book=ctx.createWorkbook({}),utils=ctx.createUtilities(digest,()=>crypto.randomUUID()),engine=ctx.accountEngineFactory(ctx.createEngine,v=>digest(v).toString('hex'))(book,utils);
 const size=mode==='world'||mode==='country'?2:mode==='3v3'?3:mode==='2v2'?2:1,seats=size*2;
 const code=Array.from({length:seats},(_,i)=>'PVPHEXQA0000000'+(i+1)),pin='hex-fixture',profiles=[];
 for(let i=0;i<seats;i++){
  const {job='swordsman',gender=i?'female':'male',lv=i?14:30}=options[i]||{};
  const base=rules.duelLab.legacy.actors[job+'-'+gender].base;
  const key=base==='summoner'?'summoner|mandrake,wisp':base+'|mandrake';
  const data=structuredClone(vm.runInContext('accountTemplates['+JSON.stringify(key)+']',ctx));
  Object.assign(data.P,{code:code[i],name:'Duel QA '+i,lv,cls:job,gender,gold:500,hexFormations:{1:{hero:{row:2,depth:2},[data.P.pets[0].uid]:{row:3,depth:1}}}});
  if(options[i]?.petSpecies){
   const starter=data.P.pets[0];
   data.P.pets=options[i].petSpecies.map((sp,j)=>({...starter,uid:j+1,sp,lv,pts:{}}));
   data.P.carried=data.P.pets.map(p=>p.uid);
   data.P.party=data.P.carried.slice();
   data.P.cleared=1;
  }
  if(size>1){
   const rows=6/size;
   data.P.hexFormations[size]={hero:{row:i%rows,depth:(i+1)%3}};
   data.P.party.forEach((uid,slot)=>{data.P.hexFormations[size][uid]={row:(i+slot+1)%rows,depth:slot%3};});
  }
  profiles.push(data.P);assert(engine.dispatch({action:'save',code:code[i],pin,data:JSON.stringify(data)}).ok);
 }
 const tokens=[],send=(seat,op,extra={})=>engine.dispatch({code:code[seat],pin,action:'pvp_'+op,room:id,token:tokens[seat],...extra});
 if(mode==='world'||mode==='country'||mode==='guild')return {book,profiles,tick:ms=>now+=ms,send:(i,action,data={})=>engine.dispatch({code:code[i],pin,action,...data})};
 if(mode==='camp')return {book,profiles,campRules:rules.campRules,send:(i,op,data={})=>engine.dispatch({action:'camp_'+op,code:code[i],pin,...data})};
 let id;const created=send(0,'create',{mode,pets:profiles[0].party});assert(created.ok,created.error);id=created.room.id;tokens[0]=created.token;
 for(let i=1;i<seats;i++){
  if(mode==='3v3'){
   const room=send(0,'poll').room;
   assert.equal(room.status,'waiting');
   const full=[0,1].find(side=>room.players.filter(p=>p.side===side).length===size);
   if(full!==undefined)assert.equal(send(i,'join',{team:full,pets:profiles[i].party}).error,'pvp team full');
  }
  const joined=send(i,'join',{pets:profiles[i].party,team:options[i]?.team});
  assert(joined.ok,joined.error);tokens[i]=joined.token;
 }
 return {ctx,book,send,id,tokens,profiles,duelLab:rules.duelLab,makeRaidRules,tick:ms=>now+=ms};
};
