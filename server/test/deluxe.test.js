import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, PHASE, TURN_STATE } from '../src/game.js'
import { RoomManager } from '../src/rooms.js'
import { FINISH,HANGAR,absoluteCell } from '../src/rules.js'
import { threatMap, chooseMove } from '../src/ai.js'

function gameFor(mode,dice=1,players=4){
  const g=new Game({mode,maxPlayers:players,planesPerPlayer:2,rng:()=>dice})
  for(let i=0;i<players;i++)g.addPlayer({nickname:'P'+i})
  g.start()
  return g
}
test('极速/空战允许1点起飞，经典保持6点；掷骰结果在交接回合后保留',()=>{
  for(const mode of ['CLASSIC','SPRINT','DOGFIGHT']){
    const g=gameFor(mode)
    g.roll(g.players[0].id)
    assert.equal(g.lastRoll.die,1)
    if(mode==='CLASSIC'){assert.equal(g.turnSeat,1);assert.equal(g.lastRoll.noMove,true)}
    else {
      assert.equal(g.turnState,'MOVE')
      g.move(g.players[0].id,0)
      assert.equal(g.lastMove.path[0].kind,'TAKEOFF')
      assert.equal(g.lastMove.path.at(-1).position,g.players[0].planes[0])
      assert.equal(g.turnSeat,1)
    }
  }
})
test('空战撞击奖励，经典不会因撞击获得额外骰子，连击不能无限',()=>{
  for(const mode of ['CLASSIC','DOGFIGHT']){
    const g=gameFor(mode,4)
    g.players[0].planes=[10,20]
    g.players[1].planes[0]=0
    g.roll(g.players[0].id);g.move(g.players[0].id,0)
    assert.equal(g.players[1].planes[0],HANGAR)
    assert.equal(g.lastMove.crashed.length,1)
    assert.equal(g.turnSeat,mode==='DOGFIGHT'?0:1)
  }
  const g=gameFor('DOGFIGHT',4)
  g.bonusChain=2;g.players[0].planes=[10,20];g.players[1].planes[0]=0
  g.roll(g.players[0].id);g.move(g.players[0].id,0)
  assert.equal(g.turnSeat,1)
})
test('战术 AI 识别飞跃与跳格威胁，并且只选择合法走法',()=>{
  const g=gameFor('CLASSIC',4)
  g.players[1].planes=[4,30]
  const map=threatMap(g,0)
  for(let d=1;d<=6;d++)for(const m of g.legalPlanes(1,d))if(m.to<56)assert.ok(map.get(absoluteCell(1,m.to,4)).has('1:'+d))
  g.players[0].planes=[10,20]
  const legal=g.legalPlanes(0,4)
  assert.ok(legal.some(m=>m.plane===chooseMove(g,0,legal,()=>.5)))
})
test('房间码可见、好友可替换AI，不能未经授权续局，续局轮换先手',()=>{
  const r=new RoomManager({turnSeconds:0,aiThinkMs:0})
  const {game:g,player:h}=r.createRoom({name:'重赛',maxPlayers:2,planesPerPlayer:1,aiPlayers:1,hostNickname:'房主'})
  assert.equal(g.snapshot().code,g.code)
  const {player:guest}=r.joinRoom(g.id,{nickname:'好友'})
  assert.equal(g.seatCount,2);assert.equal(g.players.filter(p=>p.ai).length,0)
  r.startRoom(g.id,h.id,h.reconnectToken)
  assert.throws(()=>r.rematch(g.id,h.id,h.reconnectToken))
  g.endGame()
  assert.throws(()=>r.rematch(g.id,guest.id,guest.reconnectToken))
  r.rematch(g.id,h.id,h.reconnectToken)
  assert.equal(g.round,2);assert.equal(g.turnSeat,1);assert.equal(g.lastMove,null)
  assert.deepEqual(g.players.map(p=>p.planes),[[-1],[-1]])
  g.endGame()
  r.leaveRoom(g.id,h.id,h.reconnectToken)
  assert.equal(r.getRoom(g.id).hostId,guest.id)
  r.rematch(g.id,guest.id,guest.reconnectToken)
  assert.equal(g.phase,PHASE.PLAYING)
})
for (const mode of ['CLASSIC','SPRINT','DOGFIGHT']) test(`2-8人完整对局模拟：${mode}`,()=>{
  for(let n=2;n<=8;n++){
    const g=gameFor(mode,1,n)
    let state=1945+n
    g.rng=()=>1+((state=(Math.imul(state,1664525)+1013904223)>>>0)%6)
    let ticks=0
    while(g.phase!==PHASE.FINISHED&&ticks++<15000){
      const p=g.currentPlayer()
      if(g.turnState===TURN_STATE.ROLL)g.roll(p.id)
      else g.move(p.id,chooseMove(g,p.seat,g.legal,()=>.3))
    }
    assert.equal(g.phase,PHASE.FINISHED,`${n}人没能结束`)
    assert.equal(new Set(g.ranking).size,n)
    assert.ok(g.players.every(p=>p.planes.every(x=>x>=HANGAR&&x<=FINISH)))
  }
})

test('所有队伍起飞获得一致的基础跳格待遇',()=>{
  for(let n=2;n<=8;n++){
    const g=gameFor('CLASSIC',6,n)
    for(let i=0;i<n;i++){
      const m=g.previewMove(i,0,6)
      assert.equal(m.path[0].position,0)
      assert.equal(m.path[1].position,n)
      assert.equal(m.path[1].kind,'JUMP')
    }
  }
})

test('快捷互动必须有本桌真人凭证、表情白名单，并在2.5秒内防刷屏',()=>{
  const r=new RoomManager()
  const {game:g,player:p}=r.createRoom({hostNickname:'玩家',aiPlayers:1})
  assert.throws(()=>r.react(g.id,p.id,'bad','NICE'))
  assert.throws(()=>r.react(g.id,p.id,p.reconnectToken,'自定义'))
  r.react(g.id,p.id,p.reconnectToken,'NICE')
  const first=g.lastReaction
  assert.equal(first.reaction,'NICE')
  r.react(g.id,p.id,p.reconnectToken,'CLOSE')
  assert.equal(g.snapshot().lastReaction.id,first.id)
})
