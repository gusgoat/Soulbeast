// Regenerate with node tools/colosseum/build-field-meteor.cjs when the
// hex skill changes. The standalone Colosseum server serves only its own art.
const fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../../battle-ui-v1/skill-fx');
const source=fs.readFileSync(path.join(base,'stage.html'),'utf8').replaceAll('\r','');
const start=source.indexOf('const meteorVfx=(()=>{');
const stop=source.indexOf('return {prepare,draw,drawGround,paintStaff',start);
if(start<0||stop<start)throw Error('Cannot find HexBattle.meteorVfx');
const original=source.slice(start,stop);
const images=Object.fromEntries(Array.from(original.matchAll(/(\w+)\.src='([a-f0-9]+\.(?:png|webp))'/g),m=>[m[1],m[2]]));
const files={};
for(const key of ['rock','atlas','projectile','fracture']){
 const filename=images[key];
 if(!filename)throw Error('Missing texture '+key);
 files[key]='meteor_'+key+path.extname(filename);
 fs.copyFileSync(path.join(base,filename),path.join(__dirname,'art/field-fx',files[key]));
}
const constants=original.match(/const hit=[^;]+;/)?.[0];
const noise=original.match(/const clamp=[^\n]+\n +const noise=[^\n]+/)?.[0];
const draw=original.slice(original.indexOf('function drawGround(')).trimEnd();
if(!constants||!noise||!draw.includes('function draw(ctx,'))throw Error('Unexpected meteor code');
const generated=`// Generated from HexBattle.meteorVfx in battle-ui-v1/skill-fx/stage.html.
// Do not edit by hand. Run build-field-meteor.cjs.
export const meteorFiles=${JSON.stringify(files)};
export function createMeteorVfx({rock,atlas,projectile,fracture}){
    ${constants}
    ${noise}
    ${draw}
    return {drawGround,draw,hit,release,end};
}
`;
fs.writeFileSync(path.join(__dirname,'meteor-vfx.generated.mjs'),generated);
