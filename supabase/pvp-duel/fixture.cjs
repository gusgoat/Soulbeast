const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function fixture(options=[]){
 const dir=path.resolve('supabase/functions/soulbeast-accounts'),{openEncounter}=await import(require('url').pathToFileURL(path.join(dir,'live-encounter.mjs'))),{raidActors,makeRaidRules}=await import(require('url').pathToFileURL(path.join(dir,'world-raid-v1.mjs')));
 const rules=await import(require('url').pathToFileURL(path.join(dir,'duel-lab.mjs')));
 let now=Date.now();class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
 const digest=v=>crypto.createHash('sha256').update(v).digest(),ctx=vm.createContext({...rules,Set,makeRaidRules,openEncounter,raidActors,Math,console,TextEncoder,TextDecoder,Uint8Array,Date:Clock,structuredClone,crypto:crypto.webcrypto,btoa,atob,sha256:digest});
 vm.runInContext(fs.readFileSync(path.join(dir,'beast-names.js'),'utf8'),ctx);
 vm.runInContext(fs.readFileSync(path.join(dir,'index.ts'),'utf8').split('const accountCors=')[0].replace(/^import .*\r?\n/gm,''),ctx);
 const book=ctx.createWorkbook({}),utils=ctx.createUtilities(digest,()=>crypto.randomUUID()),engine=ctx.accountEngineFactory(ctx.createEngine,v=>digest(v).toString('hex'))(book,utils);
 const code=['PVPHEXQA00000001','PVPHEXQA00000002'],pin='hex-fixture',profiles=[];
 for(let i=0;i<2;i++){
  const {job='swordsman',gender=i?'female':'male',lv=i?14:30}=options[i]||{};
  const base=rules.duelLab.legacy.actors[job+'-'+gender].base;
  const key=base==='summoner'?'summoner|mandrake,wisp':base+'|mandrake';
  const data=structuredClone(vm.runInContext('accountTemplates['+JSON.stringify(key)+']',ctx));
  Object.assign(data.P,{code:code[i],name:'Duel QA '+i,lv,cls:job,gender,gold:500,hexFormations:{1:{hero:{row:2,depth:2},[data.P.pets[0].uid]:{row:3,depth:1}}}});
  profiles.push(data.P);assert(engine.dispatch({action:'save',code:code[i],pin,data:JSON.stringify(data)}).ok);
 }
 const tokens=[],send=(seat,op,extra={})=>engine.dispatch({code:code[seat],pin,action:'pvp_'+op,room:id,token:tokens[seat],...extra});
 let id;const created=send(0,'create',{mode:'1v1',pets:profiles[0].party});assert(created.ok,created.error);id=created.room.id;tokens[0]=created.token;
 const joined=send(1,'join',{pets:profiles[1].party});assert(joined.ok,joined.error);tokens[1]=joined.token;
 return {ctx,book,send,id,tokens,profiles,duelLab:rules.duelLab,makeRaidRules,tick:ms=>now+=ms};
};
