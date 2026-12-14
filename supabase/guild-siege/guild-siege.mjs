const hour = 3600000;
const day = 24 * hour;
const bangkok = 7 * hour;

export const castleTypes = {
 small: {hp: 4000, points: 1, defense: 300},
 medium: {hp: 7000, points: 2, defense: 300},
 large: {hp: 10000, points: 3, defense: 300},
};

export function siegeSchedule(now) {
 const local = new Date(now + bangkok);
 const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - bangkok;
 const start = midnight - (local.getUTCDay() + 6) % 7 * day;
 const week = new Date(start + bangkok).toISOString().slice(0, 10);
 const opens = [5, 6].flatMap(offset => [12, 17, 20, 22].map(time => start + offset * day + time * hour));
 return {week, start, closes: start + 5 * day, opens, ends: start + 7 * day};
}

export function pairGuilds(guilds, random = Math.random) {
 const available = guilds.map(g => ({id: g.id, name: g.name, flag: g.flag, score: g.score, order: random()}))
  .sort((a,b) => b.score - a.score || a.order - b.order || a.id.localeCompare(b.id));
 const pairs = [];
 for (let i = 0; i + 1 < available.length; i += 2) {
  pairs.push(available.slice(i, i + 2).map(({order, ...guild}) => guild));
 }
 const idle = available.length % 2 ? available.at(-1).id : null;
 return {pairs, idle};
}

export function makeSiege(teams) {
 const castles = {};
 const edges = [];
 for (const side of [0,1]) {
  const id = (type, number = '') => `${side}-${type}${number}`;
  function add(type,number='') {
   const key = id(type,number);
   castles[key] = {id:key, side, type, owner:side};
   return key;
  }
  const keep = add('large');
  for (let i = 0; i < 2; i++) {
   const middle = add('medium',i);
   edges.push([keep,middle]);
   for (let j = 0; j < 2; j++) edges.push([middle,add('small',i*2+j)]);
  }
 }
 for (let i = 0; i < 4; i++) edges.unshift([`0-small${3-i}`,`1-small${3-i}`]);
 return {teams, castles, edges, registrations:{}, round:0, fronts:[], result:null};
}

export function registerSiege(match, code, side, castle, player) {
 const node = match.castles[castle];
 if (!node || node.side !== side) throw Error('siege_bad_castle');
 if (Object.entries(match.registrations).filter(([key,member]) => key !== code && member.castle === castle).length >= 3) throw Error('siege_castle_full');
 match.registrations[code] = {side, castle, ...player};
}

export function canRelocateSiegeGuard(match, code, side) {
 const guard=match.registrations[code];
 return !!guard&&guard.side===side&&!guard.eliminated&&match.round>0&&match.round<8&&
  !match.result&&match.fronts.every(front=>front.winner!==null);
}

export function relocateSiegeGuard(match,code,side,castle) {
 if(!canRelocateSiegeGuard(match,code,side))throw Error('siege_relocation_closed');
 if(match.castles[castle]?.owner!==side)throw Error('siege_bad_castle');
 const guard=match.registrations[code];
 if(guard.castle===castle)return;
 if(Object.values(match.registrations).filter(p=>p.castle===castle&&!p.eliminated).length>=3)throw Error('siege_castle_full');
 guard.castle=castle;
}

export function startSiegeRound(match, round) {
 if (match.result || round !== match.round + 1 || match.fronts.some(f => f.winner === null)) throw Error('siege_round_pending');
 match.round = round;
 const fielded = new Set();
 match.fronts = [];
 const defenders = castle => Object.entries(match.registrations)
  .filter(([,p]) => p.castle === castle.id && p.side === castle.owner && !p.eliminated).slice(0,3).map(([code]) => code);
 // A castle defends once per round. Empty castles can be captured, but cannot advance into another empty castle.
 for (const edge of match.edges) {
  const nodes = edge.map(id => match.castles[id]).sort((a,b)=>a.owner-b.owner);
  if (nodes[0].owner === nodes[1].owner || nodes.some(n => fielded.has(n.id))) continue;
  const players = nodes.map(defenders);
  if (!players.some(team => team.length)) continue;
  nodes.forEach(n => fielded.add(n.id));
  match.fronts.push({id:`${round}-${match.fronts.length+1}`, castles:nodes.map(n=>n.id), players, winner:null});
 }
}

export function finishSiegeFront(match, front, winner, vitals = {}) {
 if (front.winner !== null) return;
 if (![-1,0,1].includes(winner)) throw Error('siege_bad_winner');
 front.winner = winner;
 front.players.flat().forEach(code => {
  const member = match.registrations[code];
  if (vitals[code]) {
   member.vitals = vitals[code];
   member.eliminated ||= vitals[code].hero.hp <= 0;
  }
 });
 if (winner < 0) return;
 const captured = match.castles[front.castles[1-winner]];
 captured.owner = winner;
 const retreat = match.edges.filter(e=>e.includes(captured.id)).map(e=>match.castles[e.find(id=>id!==captured.id)])
  .filter(n=>n.owner===1-winner).sort((a,b)=>castleTypes[b.type].points-castleTypes[a.type].points);
 const rally=retreat[0]||Object.values(match.castles).find(n=>n.owner===1-winner&&n.type==='large')||Object.values(match.castles).find(n=>n.owner===1-winner);
 for (const code of front.players[1-winner]) {
  const member=match.registrations[code];
  const node=retreat.find(n=>Object.values(match.registrations).filter(p=>!p.eliminated&&p.castle===n.id).length<3);
  member.castle=node?.id||rally?.id||null;
 }
 const survivors=front.players[winner].filter(code=>!match.registrations[code].eliminated);
 for (const code of survivors) match.registrations[code].castle=captured.id;
}

export function settleSiegeRound(match) {
 if (match.fronts.some(f=>f.winner===null)) return false;
 const points=[0,0];
 for (const castle of Object.values(match.castles)) {
  if (castle.side!==castle.owner) points[castle.owner]+=castleTypes[castle.type].points;
 }
 const keepChanged=[0,1].map(side=>match.castles[`${side}-large`].owner!==side);
 const decided=keepChanged[0]!==keepChanged[1];
 if (decided || match.round===8) {
  const winner=decided?Number(keepChanged[0]):points[0]===points[1]?-1:Number(points[1]>points[0]);
  match.result={winner, points, reason:decided?'keep':'points'};
 }
 return true;
}
