 const siegeJob=req.headers.get('x-guild-siege-job');
 if(siegeJob){
  const secret=globalThis.Deno?.env?.get('SB_GUILD_SIEGE_JOB_SECRET');
  if(!secret||!sbEqual(siegeJob,secret))return accountReply({ok:false,error:'unauthorized'},401);
  try{
   const body=await req.json(),env=body.environment;
   if(!['test','live'].includes(env))return accountReply({ok:false,error:'bad_environment'},400);
   const minute=new Date().toISOString().slice(0,16);
   for(let attempt=0;attempt<5;attempt++){
    const request='guild-siege-'+env+'-'+minute;
    const snap=await ctx.supabaseAdmin.rpc('sb_engine_snapshot',{p_env:env,p_request:request,p_code:''});
    if(snap.error||snap.data?.mode!==env)throw Error('database unavailable');
    if(snap.data.receipt)return accountReply(snap.data.receipt.result);
    const book=createWorkbook(snap.data.tables);
    const engine=createEngine(book,createUtilities(s=>sha256(new TextEncoder().encode(s)),()=>crypto.randomUUID()));
    const result=engine.dispatch({action:'guild_siege_job',_internalGuildSiegeJob:true});
    if(!result.ok)throw Error(result.error);
    const saved=await ctx.supabaseAdmin.rpc('sb_engine_commit',{p_env:env,p_expected:snap.data.revision,p_request:request,p_digest:sbHash(request),p_changes:book.changes(),p_result:result});
    if(saved.error)throw Error('database unavailable');
    if(saved.data.conflict)continue;
    if(saved.data.error)throw Error(saved.data.error);
    return accountReply(result);
   }
   throw Error('busy');
  }catch{return accountReply({ok:false,error:'guild_siege_job_failed'},503);}
 }
