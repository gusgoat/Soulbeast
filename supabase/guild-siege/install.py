from pathlib import Path
root=Path(__file__).resolve().parent
src=Path(__import__('sys').argv[1]).resolve()
out=Path(__import__('sys').argv[2]).resolve()
out.mkdir(parents=True,exist_ok=True)
for p in src.iterdir():
    if p.is_file():
        (out/p.name).write_bytes(p.read_bytes())
index=out/'index.ts'
base=index.read_text('utf8')
assert "from './guild-siege.mjs'" not in base
imports="import {castleTypes} from './guild-siege.mjs';\nimport {makeGuildSiegeService} from './guild-siege-service.mjs';\n"
start=base.index('function guildWarAttack_(')
adapter=(root/'guild-siege-account.inc').read_text('utf-8-sig')
base=base[:start]+adapter+'\n'+base[start:]
job=(root/'guild-siege-job.inc').read_text('utf-8-sig')
position=base.index(" const job=req.headers.get('x-country-war-job');")
base=base[:position]+job+'\n'+base[position:]
dispatch="    if(String(d.action||'').startsWith('guild_'))return json_(guildDispatch_(d));"
assert base.count(dispatch)==1
base=base.replace(dispatch,"    if(d.action==='guild_siege_job'&&d._internalGuildSiegeJob===true)return json_(guildSiegeService_.tick());\n"+dispatch)
auth="function guildDispatch_(d){const auth=pvpSaveAuth_(d),code=auth.code;communityAllowed_(code);guildTick_();guildPulse_(code);"
assert base.count(auth)==1
base=base.replace(auth,auth.replace("guildTick_();","if(d.action==='guild_siege_notice')return guildSiegeService_(code,d);guildTick_();"))
# Account requests cannot set the server's internal flag by passing a social operation.
execute=" const execute=packet=>engine(kbConfig?{...packet,_kbTesting:kbConfig.testing===true}:packet);"
assert base.count(execute)==1
base=base.replace(execute," const execute=packet=>{const {_internalGuildSiegeJob,...safePacket}=packet;return engine(kbConfig?{...safePacket,_kbTesting:kbConfig.testing===true}:safePacket);};")
line="else if(d.action==='guild_war_attack')return guildWarAttack_(auth,d);"
assert base.count(line)==1
index.write_text(imports+base.replace(line,"else if(d.action.startsWith('guild_siege_'))return guildSiegeService_(code,d);\nelse if(d.action==='guild_war_attack')pvpFail_('siege_use_new_menu');"),'utf8')
for name in ('guild-siege.mjs','guild-siege-service.mjs'):
    (out/name).write_bytes((root/name).read_bytes())
