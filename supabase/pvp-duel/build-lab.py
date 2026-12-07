"""Bundle the same embedded rulebook used by the playable arena for the edge runtime."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[2]
arena = (root / 'battle-ui-v1/training-forest/arena.html').read_text(encoding='utf8')
rulebook, = re.findall(r'<script>(const hexBalanceData=[\s\S]*?)</script>', arena)
# The arena also supports a CommonJS development harness. The edge uses embedded data.
preamble = "const module=undefined;\nconst lab={id:'pvp',damageScale:2};\n"
exports = "\nexport {HexBattle as duelLab,applyFighterProfile,commonBeastScale};\n"
Path(sys.argv[1]).write_text(preamble + rulebook + exports, encoding='utf8')
