(function(scope){
 const grid={width:600,height:338};
 const left={large:[96,169],medium:[[164,70],[164,246]],small:[[248,44],[248,116],[248,204],[248,289]]};
 const types={small:'เล็ก',medium:'กลาง',large:'ใหญ่'};
 const points={small:1,medium:2,large:3};
 function position(c){
  const [x,y]=c.type==='large'?left.large:left[c.type][Number(c.id.at(-1))];
  return [c.side?grid.width-x:x,y];
 }
 function render(match,{base,flags=['',''],side=null,assignment=null,preview=false}){
  const entries=Object.values(match.castles);
  const coordinates=Object.fromEntries(entries.map(c=>[c.id,position(c)]));
  const lines=match.edges.map(([a,b])=>{
   const [x1,y1]=coordinates[a],[x2,y2]=coordinates[b];
   return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${match.castles[a].owner===match.castles[b].owner?'friendly':'front'}"/>`;
  }).join('');
  const pins=entries.map(c=>{
   const [x,y]=coordinates[c.id],count=match.occupancy?.[c.id]||0,label='ปราสาท'+types[c.type];
   const enabled=preview||(assignment==='register'&&c.side===side)||(assignment==='relocate'&&c.owner===side);
   return `<button type="button" class="siege-node side-${c.owner} ${c.type}" style="--x:${100*x/grid.width}%;--y:${100*y/grid.height}%" data-a="siegeRegister" data-v="${c.id}" title="${label} · ${points[c.type]} คะแนน" aria-label="${label} · ฝั่ง ${c.owner+1}" ${enabled?'':'disabled'}><span class="siege-node-image"><img src="${base}castle-${c.type}.png" alt=""><span class="siege-flag">${flags[c.owner]}</span></span><small>${match.registration===c.id?'✓ ':''}${preview?label:count+'/3'}</small></button>`;
  }).join('');
  return `<div class="siege-pan"><div class="siege-map" style="--siege-map:url('${base}siege-map-terrain.png')"><svg viewBox="0 0 ${grid.width} ${grid.height}" aria-hidden="true">${lines}</svg>${pins}</div></div>`;
 }
 const style=document.createElement('style');
 style.textContent='.siege-pan{overflow:auto;border:1px solid #8c7546;border-radius:10px;background:#101c20}.siege-map{position:relative;min-width:385px;width:100%;aspect-ratio:600/338;background:var(--siege-map) center/100% 100% no-repeat}.siege-map>svg{position:absolute;width:100%;height:100%;inset:0;overflow:visible;stroke:#e3bb76;stroke-width:2;filter:drop-shadow(0 1px 1px #150d02);opacity:.88}.siege-map .front{stroke:#fff0af;stroke-dasharray:4 5}.siege-node{position:absolute;left:var(--x);top:var(--y);width:12%;height:19%;transform:translate(-50%,-60%);border:0;background:transparent;color:#fff2d0;display:grid;grid-template-rows:1fr auto;place-items:center;cursor:pointer;padding:0;--side:#63cbff}.siege-node.side-1{--side:#fa967d}.siege-node.large{width:16%;height:25%}.siege-node.medium{width:13%;height:22%}.siege-node:disabled{opacity:1;cursor:default}.siege-node:focus-visible{outline:2px solid var(--side);border-radius:8px}.siege-node-image{position:relative;display:block;width:100%;height:100%;min-height:0}.siege-node-image>img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 2px #091111)}.siege-node small{background:#0b151e;color:#fff1d4;border:1px solid var(--side);border-radius:4px;padding:0 4px;font-size:clamp(9px,1.6vw,14px);white-space:nowrap}.siege-flag{position:absolute;left:50%;top:55%;transform:translateX(-50%);width:23%;height:28%;display:grid;place-items:center;color:#07101a;background:var(--side);clip-path:polygon(0 0,100% 0,100% 80%,50% 100%,0 80%);font-size:10px;font-weight:bold;overflow:hidden}.siege-flag img,.siege-flag svg{width:100%;height:100%;object-fit:cover}';
 document.head.append(style);
 scope.renderGuildSiegeMap=render;
})(window);
