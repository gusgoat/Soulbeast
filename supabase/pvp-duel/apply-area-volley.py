"""Bring the soulbeast-accounts server onto the seven-cell Fivefold Inferno rule (solar_pentadrake_s5), in place.

Usage: python3 supabase/pvp-duel/apply-area-volley.py <folder with index.ts, duel-lab.mjs and world-lab.mjs>
The deployed duel-lab.mjs carries edits that build-lab.py does not reproduce, so patch it instead of rebuilding it.
The rule text comes from the playable arena, which keeps every rulebook identical. Safe to run twice.
"""
from pathlib import Path
import re
import sys

arena = (Path(__file__).resolve().parents[2] / 'battle-ui-v1/training-forest/arena.html').read_text(encoding='utf8')
start = arena.index('  // The five-headed volley keeps its five strikes')
rule = arena[start:arena.index('  function* strikeTargets(', start)]
pin = 'H.areaVolleys?.(input.areaVolleys===true);'
patches = {
    # The rule, and the mark that tells the page which form a room uses.
    'duel-lab.mjs': [
        (r'  function\* strikeTargets\(', lambda m: rule + m[0]),
        (r"    state\.economyMode=typeof lab==='undefined'\?mode:lab\.id;\r?\n", lambda m: m[0] + '    state.areaVolleys=true;\n'),
        (r'const targets=multi\?strikeTargets\(s,actor,sk,v,redirect\):affected;',
         lambda m: 'const targets=multi?sk.shape?areaVolley(actor,sk,affected):strikeTargets(s,actor,sk,v,redirect):affected;'),
        (r'leapLanding,wallet,coinCost,', lambda m: 'leapLanding,areaVolleys,wallet,coinCost,'),
    ],
    # Players recalculate a world boss fight from its input, so the input records the rule.
    'world-lab.mjs': [
        (r'let seed=input\.seed>>>0;', lambda m: pin + '\n  ' + m[0]),
        (r'step:\(\)=>H\.withRandom\(random,play\)|step:\(\)=>\{H\.setBoardRows\?\.\(input\.boardRows===8\?8:6\);return H\.withRandom\(random,play\)\}',
         lambda m: 'step:()=>{H.setBoardRows?.(input.boardRows===8?8:6);' + pin + 'return H.withRandom(random,play)}'),
    ],
    'index.ts': [
        (r'ambushV2:true,ambushV3:true,version:8,', lambda m: 'ambushV2:true,ambushV3:true,areaVolleys:true,version:8,'),
        (r"(function kbHexSnapshot\(board\)\{[\s\S]{0,260}?'winner',)", lambda m: m[1] + "'areaVolleys',"),
    ],
}
folder = Path(sys.argv[1])
ready = []
for name, edits in patches.items():
    path = folder / name
    text = path.read_bytes().decode('utf8')
    if 'areaVolleys' in text:
        print('Already applied:', name)
        continue
    for pattern, new in edits:
        found = len(re.findall(pattern, text))
        if found != 1:
            raise SystemExit(f'{name}: expected one match, found {found}. Nothing was changed. Pattern: {pattern[:70]}')
        text = re.sub(pattern, new, text)
    ready.append((path, text))
for path, text in ready:
    path.write_bytes(text.encode('utf8'))
    print('Applied:', path.name)
