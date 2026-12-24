"""Add the seven-cell Fivefold Inferno (solar_pentadrake_s5) rule to an existing server rulebook in place.

Usage: python3 supabase/pvp-duel/apply-area-volley.py path/to/duel-lab.mjs
The deployed duel-lab.mjs carries edits that build-lab.py does not reproduce, so patch it instead of rebuilding it.
The rule text comes from the playable arena, which keeps every rulebook identical. Safe to run twice.
"""
from pathlib import Path
import sys

arena = (Path(__file__).resolve().parents[2] / 'battle-ui-v1/training-forest/arena.html').read_text(encoding='utf8')
start = arena.index('  // The five-headed volley keeps its five strikes')
rule = arena[start:arena.index('  function* strikeTargets(', start)]
edits = [
    ('  function* strikeTargets(', rule + '  function* strikeTargets('),
    ("    state.economyMode=typeof lab==='undefined'?mode:lab.id;\n",
     "    state.economyMode=typeof lab==='undefined'?mode:lab.id;\n    state.areaVolleys=true;\n"),
    ('const targets=multi?strikeTargets(s,actor,sk,v,redirect):affected;',
     'const targets=multi?sk.shape?areaVolley(actor,sk,affected):strikeTargets(s,actor,sk,v,redirect):affected;'),
    ('leapLanding,wallet,coinCost,', 'leapLanding,areaVolleys,wallet,coinCost,'),
]
path = Path(sys.argv[1])
text = path.read_text(encoding='utf8')
if 'state.areaVolleys=true' in text:
    print('Already applied:', path)
    raise SystemExit
for old, new in edits:
    if text.count(old) != 1:
        raise SystemExit(f'Expected one match, found {text.count(old)}: {old[:70]}')
    text = text.replace(old, new)
path.write_bytes(text.encode('utf8'))
print('Applied:', path)
