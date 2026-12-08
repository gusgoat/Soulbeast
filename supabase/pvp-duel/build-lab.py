"""Bundle the same embedded rulebook used by the playable arena for the edge runtime."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[2]
arena = (root / 'battle-ui-v1/training-forest/arena.html').read_text(encoding='utf8')
rulebook, = re.findall(r'<script>(const hexBalanceData=[\s\S]*?)</script>', arena)
# The arena also supports a CommonJS development harness. The edge uses embedded data.
preamble = "function createRules(id){\nconst module=undefined,lab={id,damageScale:2};\n"
exports = """
return {H:HexBattle,applyFighterProfile,commonBeastScale};
}
const {H:duelLab,applyFighterProfile,commonBeastScale}=createRules('pvp');
let camp,guild,kingdom,kingdomBoss,world;
export function kingdomBossRules(){return kingdomBoss??=createRules('kingdomBoss').H;}
export function worldLabRules(){return world??=createRules('worldBoss').H;}
export function kingdomWarRules(){return kingdom??=createRules('kingdom').H;}
export function campRules(){return camp??=createRules('camp').H;}
export function guildWarRules(){return guild??=createRules('guild').H;}
export {duelLab,applyFighterProfile,commonBeastScale};
"""
if '--party' in sys.argv:
    exports = "\nreturn {H:HexBattle,applyFighterProfile,commonBeastScale};\n}\nexport const partyLab=createRules('dungeonParty');\nexport const createColosseumRules=()=>createRules('colosseum');\n"
Path(sys.argv[1]).write_bytes((preamble + rulebook + exports).encode('utf8'))
