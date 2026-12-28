import {describe,expect,it} from 'vitest'
import {CELL,CENTER,GOAL_RADIUS,VIEW,boardMetrics,ringFor,cellCenter,airportLines,hangarInfo,homeLaneSlots,homeSlot,goalWedges} from './board.js'
import {TRACK,startCell,airportCell,FLY_DISTANCE} from './rules.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const center={x:CENTER,y:CENTER}
describe('可连续行走的棋盘',()=>{
  for(let n=2;n<=8;n++){
    it(`${n}队：56个独立且连续轨道格、可见机库及终点`,()=>{
      const ring=ringFor(n),metrics=boardMetrics(n)
      expect(ring).toHaveLength(TRACK)
      expect(new Set(ring.map(p=>JSON.stringify(p))).size).toBe(TRACK)
      ring.forEach((p,i)=>{
        expect(distance(p,ring[(i+1)%TRACK])).toBeLessThanOrEqual(CELL+.01)
        expect(distance(p,ring[(i+1)%TRACK])).toBeGreaterThanOrEqual(metrics.track)
        expect(p.x).toBeGreaterThan(0);expect(p.x).toBeLessThan(VIEW)
        expect(p.y).toBeGreaterThan(0);expect(p.y).toBeLessThan(VIEW)
      })
      const docks=[]
      for(let seat=0;seat<n;seat++){
        const hangar=hangarInfo(seat,n,6)
        docks.push(hangar.rect)
        expect(hangar.slots).toHaveLength(6)
        for(const p of hangar.slots){
          expect(p.x).toBeGreaterThan(hangar.rect.x)
          expect(p.x).toBeLessThan(hangar.rect.x+hangar.rect.size)
          expect(p.y).toBeGreaterThan(hangar.rect.y)
          expect(p.y).toBeLessThan(hangar.rect.y+hangar.rect.size)
        }
        expect(hangar.rect.x).toBeGreaterThanOrEqual(0)
        expect(hangar.rect.y).toBeGreaterThanOrEqual(0)
        expect(hangar.rect.x+hangar.rect.size).toBeLessThanOrEqual(VIEW)
        expect(hangar.rect.y+hangar.rect.size).toBeLessThanOrEqual(VIEW)
        const lane=homeLaneSlots(seat,n)
        expect(lane).toHaveLength(6)
        lane.slice(1).forEach((p,i)=>expect(distance(p,center)).toBeLessThan(distance(lane[i],center)))
        expect(distance(lane[5],center)).toBeGreaterThan(GOAL_RADIUS)
        for(let i=0;i<6;i++)expect(distance(homeSlot(seat,n,i),center)).toBeLessThan(GOAL_RADIUS)
        const flight=airportLines(n)[seat]
        expect(flight.from).toEqual(cellCenter(airportCell(seat,n),n))
        expect(flight.to).toEqual(cellCenter(airportCell(seat,n)+FLY_DISTANCE,n))
      }
      for(let i=0;i<docks.length;i++)for(let j=i+1;j<docks.length;j++){
        const a=docks[i],b=docks[j]
        expect(a.x+a.size<=b.x||b.x+b.size<=a.x||a.y+a.size<=b.y||b.y+b.size<=a.y).toBe(true)
      }
      expect(goalWedges(n)).toHaveLength(n)
    })
  }
  it('经典四队从四个臂尖起飞',()=>{
    expect(cellCenter(startCell(0,4))).toEqual({x:CENTER,y:58})
    expect(cellCenter(startCell(1,4))).toEqual({x:842,y:CENTER})
    expect(cellCenter(startCell(2,4))).toEqual({x:CENTER,y:842})
    expect(cellCenter(startCell(3,4))).toEqual({x:58,y:CENTER})
  })
})
