<script setup>
import PlaneIcon from './PlaneIcon.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GameBoard from './GameBoard.vue'
import { api, seatCommand } from '../services/api.js'
import { connectRoom } from '../services/socket.js'
import { FINISH, HANGAR, TRACK, colorOf } from '../services/rules.js'

const props = defineProps({
  roomId: { type: String, required: true },
  session: { type: Object, required: true }
})

const emit = defineEmits(['left', 'failed'])

const room = ref(null)
const status = ref('connecting')
const error = ref('')
const busy = ref(false)
const now = ref(Date.now())
const socket = ref(null)
let ticker = null

const PIP_LAYOUT = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72]
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72]
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72]
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72]
  ],
  6: [
    [28, 28],
    [72, 28],
    [28, 50],
    [72, 50],
    [28, 72],
    [72, 72]
  ]
}

const me = computed(() => room.value?.players.find((player) => player.id === props.session.playerId) || null)
const isSpectator = computed(() => !me.value)
const isHost = computed(() => !!me.value && room.value?.hostId === me.value.id)
const isMyTurn = computed(() => !!me.value && !me.value.ai && room.value?.phase === 'PLAYING' && room.value.turnSeat === me.value.seat)
const canRoll = computed(() => isMyTurn.value && room.value.turnState === 'ROLL')
const canMove = computed(() => isMyTurn.value && room.value.turnState === 'MOVE' && room.value.legal.length > 0)
const interactive = computed(() => canMove.value)
const currentPlayer = computed(() => room.value?.players.find((player) => player.seat === room.value.turnSeat) || null)
const pips = computed(() => PIP_LAYOUT[room.value?.lastRoll?.die ?? room.value?.die] || [])
const logs = computed(() => (room.value?.log || []).slice(-12).reverse())
const aiCount = computed(() => room.value?.players.filter((player) => player.ai).length || 0)
const humans = computed(() => room.value?.players.filter((player) => !player.ai).length || 0)

const countdown = computed(() => {
  if (!room.value?.turnDeadline || room.value.phase !== 'PLAYING') return null
  return Math.max(0, Math.ceil((room.value.turnDeadline - now.value) / 1000))
})

function command(extra = {}) {
  return seatCommand(props.session.playerId, props.session.reconnectToken, extra)
}

async function run(action) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await action()
    if (result?.room) applySnapshot(result.room)
  } catch (failure) {
    error.value = failure.message
    if (/房间不存在|座位/.test(failure.message)) emit('failed', failure.message)
  } finally {
    busy.value = false
  }
}

function applySnapshot(snapshot) {
  if (!room.value) {
    seenRoll=snapshot.lastRoll?.id;seenMove=snapshot.lastMove?.id;seenReaction=snapshot.lastReaction?.id
  }
  if (!room.value || snapshot.version >= room.value.version) room.value = snapshot
}

const previewPlane = ref(null)
const sound = ref(localStorage.getItem('flight-sound') === 'on')
const rolling = ref(false)
const event = ref(null)
const copied = ref(false)
let rollTimer, eventTimer, copyTimer, reactionTimer, cooldownTimer
let seenRoll,seenMove,seenReaction
const reactions = { NICE:'👏 漂亮！', CLOSE:'😅 差一点', TAKEOFF:'✈ 起飞！', AGAIN:'🔥 再来！' }
const reactionBubble = ref(null),reacting=ref(false)
watch(()=>room.value?.lastReaction?.id,(id)=>{
  if(!id||id===seenReaction)return
  seenReaction=id
  const r=room.value.lastReaction
  reactionBubble.value={seat:r.seat,text:reactions[r.reaction],name:room.value.players[r.seat]?.nickname}
  clearTimeout(reactionTimer);reactionTimer=setTimeout(()=>reactionBubble.value=null,2400)
})
async function sendReaction(reaction){
  if(!me.value||me.value.ai||reacting.value)return
  reacting.value=true
  clearTimeout(cooldownTimer);cooldownTimer=setTimeout(()=>reacting.value=false,2500)
  try{const result=await api.react(props.roomId,command({reaction}));applySnapshot(result.room)}
  catch(failure){error.value=failure.message}
}
let audio
const modeLabel = computed(() => ({ CLASSIC: '经典航线', SPRINT: '极速起飞', DOGFIGHT: '空战狂欢' })[room.value?.mode] || '经典航线')
const latestPilot = computed(()=>room.value?.players.find(p=>p.seat===room.value?.lastRoll?.seat))
const turnAccent = computed(()=>colorOf(currentPlayer.value?.seat||0).hex)
const winner = computed(()=>room.value?.players.find(p=>p.rank===1))
const turnTitle = computed(()=>canRoll.value?'轮到你起飞！':canMove.value?'选择你的飞机':isSpectator.value?'航线观战中':(currentPlayer.value?.nickname||'对手')+' 的回合')
function tone(freq=440) {
  if(!sound.value||!audio)return
  try {
    const osc=audio.createOscillator(),gain=audio.createGain()
    osc.type='sine'; osc.frequency.setValueAtTime(freq,audio.currentTime)
    osc.frequency.exponentialRampToValueAtTime(freq*1.13,audio.currentTime+.10)
    gain.gain.setValueAtTime(.055,audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.19)
    osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.2)
  } catch {}
}
async function toggleSound() {
  sound.value=!sound.value
  localStorage.setItem('flight-sound',sound.value?'on':'off')
  if(sound.value) {
    try { audio ||= new (window.AudioContext||window.webkitAudioContext)();await audio.resume();tone(480) } catch {}
  }
}
function unlockSound(){if(sound.value){try{audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}catch{}}}
watch(()=>room.value?.lastRoll?.id,(id)=>{
  if(!id||id===seenRoll)return
  seenRoll=id
  rolling.value=true;clearTimeout(rollTimer);rollTimer=setTimeout(()=>rolling.value=false,420)
  tone(330)
})
watch(()=>room.value?.lastMove?.id,(id)=>{
  if(!id||id===seenMove)return
  seenMove=id
  const m=room.value.lastMove
  const title=m.finishes?'完美着陆！':m.crashed.length?'漂亮撞击！':m.effects.includes('FLY')?'超级飞跃！':m.effects.length?'同色跳跃！':m.takeoff?'成功起飞！':''
  if(!title)return
  event.value={title,subtitle:room.value.players[m.seat]?.nickname,hex:colorOf(m.seat).hex,detail:m.crashed.length?`击落 ${m.crashed.length} 架`:''}
  clearTimeout(eventTimer);eventTimer=setTimeout(()=>event.value=null,1150)
  tone(m.finishes?720:m.crashed.length?210:520)
})
watch(()=>room.value?.round,()=>{event.value=null;previewPlane.value=null})
function moveText(move) {
  const tags=[]
  if(move.takeoff) tags.push('起飞')
  if(move.effects.includes('FLY')) tags.push('飞跃')
  if(move.effects.includes('JUMP')) tags.push('跳格')
  if(move.crashed.length) tags.push(`撞回 ${move.crashed.length} 架`)
  if(move.finishes) tags.push('着陆')
  if(!tags.length) tags.push(move.to>=TRACK?'进终点通道':`前进 ${move.to-move.from} 格`)
  return tags.join(' · ')
}
function progress(player){return Math.round(player.planes.reduce((sum,p)=>sum+Math.max(0,p),0)/(FINISH*room.value.planesPerPlayer)*100)}
function eventIcon(kind){return ({ROLL:'🎲',CRASH:'✴',HOME:'⚑',WIN:'★',EFFECT:'↗',SYSTEM:'·'})[kind]||'·'}
async function copyCode(){
  const code=room.value?.code
  if(!code)return
  try{await navigator.clipboard.writeText(code)}
  catch{ const el=document.createElement('textarea');el.value=code;el.style.position='fixed';el.style.opacity='0';document.body.append(el);el.select();const ok=document.execCommand('copy');el.remove();if(!ok)return }
  copied.value=true;clearTimeout(copyTimer);copyTimer=setTimeout(()=>copied.value=false,1700)
}
function rematch(){run(()=>api.rematch(props.roomId,command()))}

function startGame() {
  run(() => api.start(props.roomId, command()))
}

function rollDice() {
  unlockSound()
  run(() => api.roll(props.roomId, command()))
}

function pickPlane(plane) {
  unlockSound()
  if (!canMove.value) return
  run(() => api.move(props.roomId, command({ plane })))
}

function setAi(count) {
  run(() => api.setAi(props.roomId, command({ count })))
}

async function leaveRoom() {
  if (me.value) {
    try {
      await api.leave(props.roomId, command())
    } catch (failure) {
      error.value = failure.message
    }
  }
  emit('left')
}

function homeCount(player) {
  return player.planes.filter((position) => position === FINISH).length
}

function phaseLabel(phase) {
  if (phase === 'PLAYING') return '进行中'
  if (phase === 'FINISHED') return '已结束'
  return '等待开始'
}

function statusLabel() {
  if (status.value === 'online') return '实时同步中'
  if (status.value === 'connecting') return '连接中…'
  return '连接断开，正在重连'
}

onMounted(async () => {
  try {
    const { room: snapshot } = await api.getRoom(props.roomId)
    applySnapshot(snapshot)
  } catch (failure) {
    emit('failed', failure.message)
    return
  }
  socket.value = connectRoom({
    roomId: props.roomId,
    playerId: props.session.playerId || null,
    reconnectToken: props.session.reconnectToken || null,
    onState: (snapshot) => {
      applySnapshot(snapshot)
    },
    onStatus: (value) => {
      status.value = value
    }
  })
  ticker = setInterval(() => {
    now.value = Date.now()
  }, 500)
})

onBeforeUnmount(() => {
  clearInterval(ticker)
  clearTimeout(rollTimer); clearTimeout(eventTimer); clearTimeout(copyTimer); clearTimeout(reactionTimer); clearTimeout(cooldownTimer)
  audio?.close().catch(()=>{})
  socket.value?.close()
})
</script>

<template>
  <main v-if="room" class="mission" :style="{'--turn-color':turnAccent}">
    <header class="mission-header">
      <div class="mission-name"><div class="eyebrow"><span :class="['connection',status==='online'?'connected':'']"></span>{{ statusLabel() }} · {{modeLabel}}</div><h1>{{room.name}} <span class="round-label" v-if="room.round">R{{String(room.round).padStart(2,'0')}}</span></h1></div>
      <div class="mission-tools">
        <button class="ghost code-button" @click="copyCode" :aria-label="'复制房间码 '+room.code"><span>房间码</span> <strong>{{room.code||'—'}}</strong><small>{{copied?'已复制':'复制'}}</small></button>
        <button class="ghost icon-button" @click="toggleSound" :aria-label="sound?'关闭音效':'开启音效'">{{sound?'♪':'♩'}}<span>{{sound?'音效开':'音效关'}}</span></button>
        <button class="ghost" @click="leaveRoom">离开</button>
      </div>
    </header>
    <p v-if="error" class="error">{{error}}</p>
    <div class="mission-grid">
      <section class="stage">
        <div class="stage-heading"><div><span class="eyebrow">AIRSPACE / {{String(room.players.length).padStart(2,'0')}}</span><h2>{{room.phase==='LOBBY'?'停机坪 · 准备出发':'实时航线图'}}</h2></div><div class="stage-label"><i :style="{background:turnAccent}"></i>{{phaseLabel(room.phase)}}</div></div>
        <div class="board-stage">
          <GameBoard :room="room" :my-player-id="session.playerId" :interactive="interactive&&!busy" :preview-plane="previewPlane" @preview="previewPlane=$event" @pick="pickPlane" />
          <Transition><div v-if="reactionBubble" class="reaction-bubble" role="status" :style="{'--bubble':colorOf(reactionBubble.seat).hex}"><strong>{{reactionBubble.name}}</strong> {{reactionBubble.text}}</div></Transition>
          <Transition><div v-if="event" class="event-banner" :style="{'--event':event.hex}" role="status"><div class="event-spark">✦</div><div><strong>{{event.title}}</strong><small>{{event.subtitle}} {{event.detail}}</small></div></div></Transition>
        </div>
        <div class="board-legend"><span><i class="legend-stroke"></i>起飞点</span><span><i class="legend-flight">↗</i>飞跃机场</span><span><i class="legend-ring"></i>可选落点</span><span class="legend-note">按顺序沿轨道移动 · 精确点数着陆</span></div>
      </section>

      <section :class="['control card',{playing:room.phase==='PLAYING',choosing:canMove}]">
        <div class="eyebrow">FLIGHT DECK / 操作台</div>
        <template v-if="room.phase==='LOBBY'">
          <h2>准备起飞</h2><p class="muted small">邀请好友或补充 AI，一起开启航程。</p>
          <div class="load"><strong>{{room.players.length}} / {{room.maxPlayers}}</strong><span>飞行员就位</span></div>
          <div v-if="isHost" class="ai-row"><label for="ai-count">AI 飞行员</label><select id="ai-count" :value="aiCount" :disabled="busy" @change="setAi(Number($event.target.value))"><option v-for="n in room.maxPlayers-humans+1" :key="n" :value="n-1">{{n-1}} 位</option></select></div>
          <button v-if="isHost" class="primary big-action" :disabled="busy||room.players.length<2" @click="startGame">开始航程 <span>↗</span></button>
          <p v-else class="waiting">等待房主出发…</p>
        </template>
        <template v-else-if="room.phase==='PLAYING'">
          <div class="turn-header" aria-live="polite"><h2>{{turnTitle}}</h2><span v-if="countdown!==null" :class="['timer',countdown<=5?'urgent':'']">{{countdown}}<small>s</small></span></div>
          <div class="dice-panel">
            <svg viewBox="0 0 100 100" :class="['dice',{rolling}]" aria-label="骰子">
              <defs><linearGradient id="die-face" x2=".3" y2="1"><stop stop-color="#fffdf7"/><stop offset="1" stop-color="#b9d2cc"/></linearGradient></defs>
              <rect x="8" y="10" width="86" height="86" rx="18" fill="#98b3b2"/><rect x="4" y="4" width="86" height="86" rx="18" fill="url(#die-face)" stroke="#fff" stroke-width="2"/>
              <circle v-for="(pip,index) in pips" :key="index" :cx="pip[0]*.86+4" :cy="pip[1]*.86+4" r="7.3" :fill="pips.length===1||pips.length===6?'#e95150':'#17303f'"/>
              <text v-if="!pips.length" x="47" y="58" text-anchor="middle" font-size="36" fill="#718b8f">?</text>
            </svg>
            <div><span class="eyebrow">{{latestPilot?latestPilot.nickname+' · 最近掷骰':'骰子待命'}}</span><div class="dice-value">{{room.lastRoll?.die??room.die??'—'}}<small>点</small></div><small class="muted">{{room.lastRoll?.noMove?'没有可走飞机':room.streak>0?`连续 ${room.streak} 次六点`:'好运正在飞来'}}</small></div>
          </div>
          <button v-if="canRoll" class="primary big-action" :disabled="busy" @click="rollDice">掷骰子 <span>🎲</span></button>
          <div v-else-if="canMove" class="moves"><p class="muted small">点棋盘高亮飞机，或在下面选择走法</p><button v-for="m in room.legal" :key="m.plane" class="move-button" :disabled="busy" @pointerenter="previewPlane=m.plane" @pointerleave="previewPlane=null" @focus="previewPlane=m.plane" @blur="previewPlane=null" @click="pickPlane(m.plane)"><span class="move-number" :style="{background:colorOf(me.seat).hex}">{{m.plane+1}}</span><span><strong>{{m.plane+1}}号飞机</strong><small>{{moveText(m)}}</small></span><b>↗</b></button></div>
          <p v-else class="waiting"><span class="waiting-dot"></span>{{isSpectator?'实时观战':'等待对手行动'}}</p>
        </template>
        <template v-else>
          <div class="winner-banner"><div>🏆</div><h2>{{winner?.nickname}} 夺冠</h2><p>航程圆满完成</p></div>
          <ol class="results"><li v-for="p in [...room.players].sort((a,b)=>a.rank-b.rank)" :key="p.id"><span class="result-rank">{{p.rank}}</span><div><strong>{{p.nickname}}</strong><small>撞击 {{p.stats.crashes}} · 飞跃 {{p.stats.flies}} · 到家 {{homeCount(p)}}</small></div><b :style="{color:colorOf(p.seat).hex}">{{homeCount(p)}}/{{room.planesPerPlayer}}</b></li></ol>
          <button v-if="isHost" class="primary big-action" :disabled="busy" @click="rematch">再飞一局 <span>↻</span></button>
          <p v-else class="muted small">等待房主发起下一局</p>
          <button class="ghost full" @click="leaveRoom">返回大厅</button>
        </template>
      </section>

      <section class="crew card">
        <div class="section-head"><div><span class="eyebrow">CREW</span><h3>飞行员</h3></div><small class="muted">{{humans}} 人 + {{aiCount}} AI</small></div>
        <ul class="seats">
          <li v-for="p in room.players" :key="p.id" :class="{active:room.phase==='PLAYING'&&currentPlayer?.id===p.id}" :style="{'--pilot':colorOf(p.seat).hex}">
            <span class="pilot-icon"><PlaneIcon/></span><div class="seat-main"><div class="pilot-name"><strong>{{p.nickname}}</strong><span v-if="p.ai" class="tag">AI</span><span v-if="p.id===session.playerId" class="tag me">我</span><span v-if="!p.connected&&!p.ai" class="tag off">离线</span><span v-if="p.rank" class="tag rank">#{{p.rank}}</span></div><div class="pilot-progress"><span v-for="(pos,i) in p.planes" :key="i" :class="{landed:pos===FINISH,airborne:pos!==HANGAR&&pos!==FINISH}">✦</span><small>{{homeCount(p)}}/{{room.planesPerPlayer}} 着陆</small></div><div class="progress-track"><i :style="{width:progress(p)+'%'}"></i></div></div>
            <span v-if="room.phase==='PLAYING'&&currentPlayer?.id===p.id" class="turn-dot"></span>
          </li>
        </ul>
        <div v-if="me&&!me.ai" class="quick-reactions" aria-label="快捷互动"><button v-for="(label,id) in reactions" :key="id" class="ghost" :disabled="reacting" @click="sendReaction(id)">{{label}}</button></div>
      </section>
      <section class="flight-log card"><div class="section-head"><div><span class="eyebrow">LIVE FEED</span><h3>航程播报</h3></div><span class="live-dot"></span></div>
        <ul class="log"><li v-for="entry in logs" :key="entry.id"><span class="log-icon" :style="{color:entry.seat===null?'var(--muted)':colorOf(entry.seat).hex}">{{eventIcon(entry.kind)}}</span><div>{{entry.text}}<small>{{new Date(entry.at).toLocaleTimeString('zh-CN',{hour12:false})}}</small></div></li><li v-if="!logs.length" class="muted">航程还未开始</li></ul>
      </section>
    </div>
  </main>
  <div v-else class="card loading">正在连接航线…</div>
</template>

<style scoped>
.mission-header{display:flex;align-items:center;justify-content:space-between;gap:15px;margin:4px 0 18px}
.mission-name h1{font-size:clamp(23px,3vw,33px);line-height:1.2;overflow-wrap:anywhere}
.round-label{font-size:12px;letter-spacing:2px;vertical-align:middle;color:var(--muted)}
.mission-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.code-button{display:flex;align-items:center;gap:8px}.code-button strong{letter-spacing:3px;color:#fff}.code-button small{color:var(--accent)}.code-button span{color:var(--muted);font-size:12px}
.icon-button{display:flex;align-items:center;gap:4px}.icon-button span{font-size:12px}
.connection,.live-dot,.turn-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#be6e6d}.connection.connected,.live-dot{background:#5be2ad;box-shadow:0 0 9px #5be2ad}
.mission-grid{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(290px,1fr);grid-template-areas:"stage control" "stage crew" "stage log";gap:14px;align-items:start}
.stage{grid-area:stage;background:#122d3b;border:1px solid #294a54;border-radius:26px;padding:18px;min-width:0;box-shadow:0 25px 80px #071c274d}
.stage-heading,.section-head,.turn-header{display:flex;align-items:center;justify-content:space-between;gap:8px}
.stage-heading{margin-bottom:14px}.stage-heading h2{font-size:21px}.stage-label{padding:8px 12px;background:#0e2331;border-radius:30px;font-size:12px;white-space:nowrap;display:flex;align-items:center;gap:7px}.stage-label i{width:9px;height:9px;border-radius:50%}
.board-stage{position:relative}.board-legend{display:flex;align-items:center;gap:15px;flex-wrap:wrap;margin:14px 0 0;font-size:11px;color:#b1c8cc}.board-legend span{display:flex;align-items:center;gap:5px}.legend-stroke,.legend-ring{width:11px;height:11px;border:2px solid #d9e8e5;border-radius:50%}.legend-ring{border-style:dashed}.legend-flight{font-size:17px;color:var(--accent);font-style:normal}.legend-note{margin-left:auto}
.control{grid-area:control;position:relative;border-top:3px solid var(--turn-color);overflow:hidden}.control h2{font-size:23px;margin:5px 0}.crew{grid-area:crew}.flight-log{grid-area:log}
.eyebrow{font-size:10px;letter-spacing:1.8px}.timer{padding:7px 10px;border-radius:12px;border:1px solid #35535c;background:#102631;font:800 25px/1 monospace;color:#d4efe9}.timer small{font:11px/1 sans-serif;margin-left:2px}.timer.urgent{color:#ff946b;border-color:#ff946b}
.dice-panel{display:flex;align-items:center;gap:22px;margin:16px 0;padding:16px;background:radial-gradient(ellipse at 25% 45%,#36545f,#132b39 75%);border:1px solid #34525a;border-radius:18px}
.dice{width:90px;height:90px;filter:drop-shadow(0 8px 5px #081d2a55);flex-shrink:0}.dice.rolling{animation:dice-spin .42s cubic-bezier(.15,.75,.25,1)}
@keyframes dice-spin{0%{transform:rotate(-55deg) scale(.75)}45%{transform:rotate(30deg) scale(1.14)}100%{transform:rotate(0) scale(1)}}
.dice-value{font-size:42px;line-height:1.15;font-weight:900;letter-spacing:-3px}.dice-value small{font-size:14px;letter-spacing:0;margin-left:5px;color:var(--muted)}
.big-action{width:100%;min-height:49px;display:flex;justify-content:space-between;align-items:center;font-size:17px;font-weight:800}.big-action span{font-size:19px}
.moves{display:grid;gap:7px}.moves p{margin:0 0 3px}.move-button{background:#102a39;border:1px solid #355565;text-align:left;display:flex;gap:10px;align-items:center;color:#e6f2ee;padding:9px 11px}.move-button:hover,.move-button:focus-visible{border-color:var(--accent);background:#193a47}.move-number{display:grid;place-items:center;border-radius:9px;width:34px;height:34px;color:white;font-weight:900;flex-shrink:0}.move-button strong,.move-button small{display:block}.move-button small{font-size:11px;color:#a8c0c8}.move-button b{margin-left:auto;color:var(--accent)}.waiting{font-size:13px;padding:13px;background:#102733;border-radius:12px;color:#abc3ca;margin:8px 0 0}.waiting-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#84adb7;margin-right:7px}
.load{display:flex;align-items:end;gap:10px;margin:18px 0}.load strong{font-size:38px;line-height:1;color:var(--accent);letter-spacing:-2px}.load span{color:var(--muted);font-size:12px}.ai-row{display:flex;gap:12px;align-items:center;margin-bottom:14px}.ai-row label{flex:1;margin:0}.ai-row select{width:112px}
.seats,.log,.results{list-style:none;padding:0;margin:12px 0 0;display:grid;gap:7px}.seats li{display:flex;gap:11px;align-items:center;border:1px solid #294653;padding:10px;border-radius:13px;background:#102a38}.seats li.active{border-color:var(--pilot);box-shadow:inset 3px 0 var(--pilot);background:#1a3443}
.pilot-icon{flex:0 0 35px;height:35px;border-radius:11px;display:grid;place-items:center;background:var(--pilot);box-shadow:inset 0 -5px 0 #0002;font-size:21px;color:white}.seat-main{min-width:0;flex:1}.pilot-name{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:14px}.pilot-name strong{overflow-wrap:anywhere}.pilot-progress{display:flex;align-items:center;gap:3px;color:#55707d;margin:4px 0}.pilot-progress span.landed{color:#7be2b5}.pilot-progress span.airborne{color:var(--pilot)}.pilot-progress small{margin-left:auto;color:var(--muted);font-size:10px}.progress-track{height:3px;background:#2b4651;border-radius:4px;overflow:hidden}.progress-track i{display:block;height:100%;background:var(--pilot);transition:width .4s}
.turn-dot{background:var(--pilot);box-shadow:0 0 8px var(--pilot)}.tag{font-size:10px;padding:2px 5px}.tag.me{background:#3a655a;color:#a5f4d2}.tag.off{color:#ffad99}.tag.rank{color:#ffd17b}
.log{max-height:180px;overflow:auto;scrollbar-color:#3f6269 #102733}.log li{display:flex;gap:8px;align-items:flex-start;font-size:12px;padding:5px 1px;border-bottom:1px solid #294550}.log-icon{font-size:17px;font-weight:900;flex:0 0 22px;text-align:center}.log small{display:block;color:var(--muted);font-size:10px}
.winner-banner{text-align:center;padding:12px 0;background:radial-gradient(ellipse at center,#5d563a66,transparent)}.winner-banner div{font-size:44px}.winner-banner h2{color:#ffdc83}.winner-banner p{color:var(--muted);margin:0;font-size:12px}.results{margin:12px 0 16px}.results li{display:flex;gap:10px;align-items:center;padding:9px 8px;border-bottom:1px solid #34515c}.result-rank{font:800 22px/1 monospace;color:#ffdb84}.results li>div{flex:1}.results small{display:block;font-size:10px;color:var(--muted)}.full{margin-top:8px;width:100%}
.quick-reactions{display:flex;gap:5px;justify-content:space-between;flex-wrap:wrap;margin-top:11px}.quick-reactions button{font-size:11px;padding:6px 8px;flex:1;white-space:nowrap}.reaction-bubble{position:absolute;left:50%;top:8%;z-index:6;transform:translateX(-50%);background:#152f3fee;color:white;box-shadow:0 6px 18px #12283480;border:2px solid var(--bubble);padding:9px 14px;border-radius:30px;white-space:nowrap;pointer-events:none;font-size:13px}.reaction-bubble strong{color:#b5d8d6;margin-right:4px}
.event-banner{position:absolute;z-index:5;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-3deg);pointer-events:none;display:flex;align-items:center;gap:12px;padding:15px 25px;border:2px solid var(--event);border-radius:22px;background:#0d2736ed;box-shadow:0 14px 44px #0c203b88;white-space:nowrap}.event-banner strong{font-size:clamp(19px,4vw,34px);color:#fff;letter-spacing:1px}.event-banner small{display:block;color:#b5d4d2}.event-spark{font-size:38px;color:var(--event)}.v-enter-active,.v-leave-active{transition:opacity .2s,transform .3s}.v-enter-from,.v-leave-to{opacity:0;transform:translate(-50%,-40%) scale(.7)}
@media(min-width:1050px){.stage{padding:18px 20px}.mission-grid{grid-template-rows:auto auto 1fr}}
@media(max-width:800px){.mission-header{flex-wrap:wrap;margin-bottom:10px}.mission-grid{grid-template-columns:1fr;grid-template-areas:"control" "stage" "crew" "log";gap:10px}.stage{padding:10px;border-radius:19px}.stage-heading{margin-bottom:9px}.stage-heading h2{font-size:16px}.board-legend{gap:9px;font-size:10px;margin-top:9px}.legend-note{display:none!important}.control{position:relative}.dice-panel{padding:10px;margin:10px 0;gap:12px}.dice{width:66px;height:66px}.dice-value{font-size:35px}.mission-tools button{font-size:12px;padding:7px 10px}.crew .seats{grid-template-columns:repeat(2,minmax(0,1fr))}.seats li{padding:7px;gap:6px}.pilot-icon{flex-basis:27px;height:27px;font-size:17px}.pilot-name{font-size:12px}.pilot-progress{gap:1px}.pilot-progress small{font-size:9px}.event-banner{padding:10px 17px}}
@media(max-width:800px){
  .control{padding:11px}.control>.eyebrow{display:none}.control.playing{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px;align-items:center}.control.playing .turn-header{grid-column:1/-1}.control.playing .dice-panel{margin:0;min-width:0}.control.playing .dice-panel .eyebrow{display:none}.control.playing .dice-panel>div>small{display:none}.control.playing .big-action,.control.playing .waiting{margin:0;height:100%}.control.playing.choosing .dice-panel{grid-column:1/-1}.control.playing .moves{grid-column:1/-1}.control.playing .move-button{min-height:40px}.stage-heading .eyebrow{display:none}.control h2{font-size:19px;margin:3px 0}.timer{font-size:20px;padding:6px 8px}.dice-panel{padding:7px;margin:7px 0;gap:10px}.dice{width:52px;height:52px}.dice-value{font-size:28px}.dice-panel .eyebrow{font-size:9px}.dice-panel small{font-size:10px}.big-action{min-height:42px;font-size:15px;padding:8px 12px}.moves{grid-template-columns:repeat(2,minmax(0,1fr))}.moves p{grid-column:1/-1;font-size:10px}.move-button{padding:7px 6px;gap:6px;font-size:12px}.move-number{width:26px;height:26px}.move-button small{font-size:9px}
}
@media(prefers-reduced-motion:reduce){.dice.rolling,.target-pulse{animation:none}.v-enter-active,.v-leave-active{transition:none}}
</style>
