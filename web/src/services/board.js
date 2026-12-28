// Continuous 56-cell classic cross for four pilots; radial airspace for other counts.
// Geometry is derived from actual server position encoding, never from a decorative image.
import { FLY_DISTANCE, HOME_LANE, TRACK, startCell, airportCell } from './rules.js'

export const VIEW = 900
export const CENTER = VIEW / 2
export const GRID = 15
export const CELL = 56
export const MARGIN = (VIEW - GRID * CELL) / 2
export const TRACK_CELL = CELL - 5
export const GOAL_RADIUS = 84
export const LANE_CELL = 40
export const HANGAR_SIZE = 212
const RADIAL_RADIUS = 290

export function gridPoint(col, row) {
  return { x: MARGIN + (col + .5) * CELL, y: MARGIN + (row + .5) * CELL }
}

function rotate([x, y], turns) {
  for (let i = 0; i < turns; i++) [x, y] = [GRID - 1 - y, x]
  return [x,y]
}

// A quarter of the cross, ending one cell before the next arm's tip.
const quarter = [[7,0],[8,0],[9,0],[10,0],[10,1],[10,2],[10,3],[10,4],[11,4],[12,4],[13,4],[14,4],[14,5],[14,6]]
export const RING = Array.from({length:4}, (_, turn) => quarter.map(p => gridPoint(...rotate(p,turn)))).flat()
function polar(angle, radius) {
  return { x: CENTER + Math.cos(angle)*radius, y: CENTER + Math.sin(angle)*radius }
}
export function ringFor(players) {
  return players === 4 ? RING : Array.from({length: TRACK}, (_, i) => polar(-Math.PI/2 + i*2*Math.PI/TRACK,RADIAL_RADIUS))
}
export function cellCenter(index, players = 4) {
  return ringFor(players)[((index % TRACK)+TRACK)%TRACK]
}
export function sectorAngle(seat, players) {
  return -Math.PI/2 + startCell(seat, players)*2*Math.PI/TRACK
}
export function boardMetrics(players) {
  return players === 4 ? {track:TRACK_CELL,lane:LANE_CELL,token:17} : {track:28,lane:23,token:12}
}
export function hangarInfo(seat, players, planesPerPlayer) {
  const classic = players === 4
  const angle = sectorAngle(seat, players)
  const center = classic ? polar(angle-Math.PI/4, 435) : polar(angle, 382)
  const size = classic ? HANGAR_SIZE : 106
  const rect = {x:center.x-size/2,y:center.y-size/2,size}
  const cols = planesPerPlayer > 4 ? 3 : 2
  const rows = Math.ceil(planesPerPlayer/cols)
  const gap = classic ? 60 : 29
  const slots=Array.from({length:planesPerPlayer},(_,i)=>({
    x:center.x+(i%cols-(cols-1)/2)*gap,
    y:center.y+(Math.floor(i/cols)-(rows-1)/2)*gap+(classic?19:12)
  }))
  return {rect,plate:rect,slots,circleR:classic?24:13,label:{x:center.x,y:rect.y+(classic?32:20)},labelSize:classic?22:15,big:classic}
}
export function homeLaneSlots(seat, players) {
  const classic=players===4
  const angle=sectorAngle(seat,players)
  const outer=classic?318:222
  const inner=classic?111:101
  return Array.from({length:HOME_LANE},(_,i)=>polar(angle,outer+(inner-outer)*i/(HOME_LANE-1)))
}
export function homeSlot(seat, players, index) {
  // All six slots stay inside their sector, independent of other pilots.
  const angle=sectorAngle(seat,players)
  const half=Math.PI/players
  const col=index%2
  const row=Math.floor(index/2)
  return polar(angle+(col===0?-1:1)*half*.46, 34+row*17)
}
export function goalWedges(players) {
  return Array.from({length:players},(_,seat)=>{
    const mid=sectorAngle(seat,players)
    // Midpoints between actual adjacent sector angles; 3/5/6/7 need uneven start spacing.
    const prev=seat===0?sectorAngle(players-1,players)-2*Math.PI:sectorAngle(seat-1,players)
    const next=seat===players-1?sectorAngle(0,players)+2*Math.PI:sectorAngle(seat+1,players)
    const a=polar((prev+mid)/2,GOAL_RADIUS)
    const b=polar((next+mid)/2,GOAL_RADIUS)
    return {seat,path:`M ${CENTER} ${CENTER} L ${a.x} ${a.y} A ${GOAL_RADIUS} ${GOAL_RADIUS} 0 0 1 ${b.x} ${b.y} Z`}
  })
}
export function airportLines(players) {
  return Array.from({length:players},(_,seat)=>{
    const from=airportCell(seat,players)
    return {seat,from:cellCenter(from,players),to:cellCenter(from+FLY_DISTANCE,players)}
  })
}
