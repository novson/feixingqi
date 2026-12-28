import { FINISH, HANGAR, TRACK, absoluteCell, isOnTrack } from './rules.js'

// Casual pilots favour progress; tactical pilots estimate all legal opponent dice outcomes,
// including jumps and flights, rather than only checking the next six cells.
export function chooseMove(game, seat, legal, random = Math.random) {
  if (!legal?.length) return null
  if (game.aiLevel === 'CASUAL' && random() < .33) return legal[Math.floor(random()*legal.length)].plane
  let best = null, bestScore = -Infinity
  const threats = game.aiLevel === 'CASUAL' ? new Map() : threatMap(game, seat)
  for (const move of legal) {
    const score = scoreMove(game, seat, move, threats) + random()*4
    if (score > bestScore) { bestScore = score; best = move }
  }
  return best.plane
}

export function threatMap(game, seat) {
  const threats = new Map()
  for (const opponent of game.players) {
    if (opponent.seat === seat || opponent.rank !== null) continue
    for (let die=1;die<=6;die++) {
      const reachable = new Set(game.legalPlanes(opponent.seat, die)
        .filter(m=>isOnTrack(m.to)).map(m=>absoluteCell(opponent.seat,m.to,game.seatCount)))
      for (const cell of reachable) {
        if (!threats.has(cell)) threats.set(cell,new Set())
        threats.get(cell).add(`${opponent.seat}:${die}`)
      }
    }
  }
  return threats
}

function scoreMove(game, seat, m, threats) {
  const from = Math.max(0,m.from)
  let score=(m.to-from)*3 + m.crashed.length*170
  if(m.finishes) score+=1100
  if(m.takeoff) score+=game.players[seat].planes.every(p=>p===HANGAR)?135:65
  if(m.effects.includes('FLY'))score+=70
  if(m.effects.includes('JUMP'))score+=25
  if(m.to>=TRACK)score+=70
  else score-=(threats.get(absoluteCell(seat,m.to,game.seatCount))?.size||0)*45
  if(isOnTrack(m.from))score+=(threats.get(absoluteCell(seat,m.from,game.seatCount))?.size||0)*22
  if(m.crashed.length && game.mode==='DOGFIGHT')score+=80
  return score
}
