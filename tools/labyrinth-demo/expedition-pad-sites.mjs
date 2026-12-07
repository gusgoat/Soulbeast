// Six ordinary path junctions, computed once per floor from the original maze.
export function expeditionPadSites(map,nav){
 const candidates=map.cells.filter(p=>!map.roomAt(p)&&nav.walkable(p.x,p.y)&&
  map.chests.every(c=>nav.distance(c,p)>160)&&map.river.every(w=>nav.distance(w,p)>90));
 const spots=[];
 for(const y of [.32,.72])for(const x of [.16,.5,.84]){
  const anchor={x:map.width*x,y:map.height*y};
  const closest=candidates.reduce((best,p)=>spots.includes(p)?best:
   !best||nav.distance(p,anchor)<nav.distance(best,anchor)?p:best,null);
  if(closest)spots.push(closest);
 }
 return spots.map(({x,y},id)=>({x,y,id}));
}
