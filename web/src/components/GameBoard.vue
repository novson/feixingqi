<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VIEW,CENTER,GOAL_RADIUS,airportLines,boardMetrics,cellCenter,goalWedges,hangarInfo,homeLaneSlots,homeSlot,ringFor } from '../services/board.js'
import { FINISH,HANGAR,TRACK,absoluteCell,airportCell,cellColor,colorOf,startCell } from '../services/rules.js'

const props=defineProps({room:{type:Object,required:true},myPlayerId:{type:String,default:''},interactive:Boolean,previewPlane:{type:Number,default:null}})
const emit=defineEmits(['pick','preview'])
const count=computed(()=>Math.max(2,props.room.players.length))
const metrics=computed(()=>boardMetrics(count.value))
const myPlayer=computed(()=>props.room.players.find(p=>p.id===props.myPlayerId))
const starts=computed(()=>new Map(props.room.players.map(p=>[startCell(p.seat,count.value),p.seat])))
const airports=computed(()=>new Map(props.room.players.map(p=>[airportCell(p.seat,count.value),p.seat])))
const cells=computed(()=>ringFor(count.value).map((p,i)=>({...p,index:i,hex:colorOf(cellColor(i,count.value)).hex,start:starts.value.get(i),airport:airports.value.get(i)})))
const lanes=computed(()=>props.room.players.map(p=>({seat:p.seat,hex:colorOf(p.seat).hex,slots:homeLaneSlots(p.seat,count.value)})))
const hangars=computed(()=>props.room.players.map(p=>({...hangarInfo(p.seat,count.value,props.room.planesPerPlayer),seat:p.seat,hex:colorOf(p.seat).hex,name:colorOf(p.seat).name+'队',active:props.room.phase==='PLAYING'&&props.room.turnSeat===p.seat})))
const wedges=computed(()=>goalWedges(count.value))
const flights=computed(()=>props.room.flyEnabled?airportLines(count.value).filter(f=>f.seat<props.room.players.length):[])
const legal=computed(()=>props.interactive&&myPlayer.value?(props.room.legal||[]):[])
const animated=ref({})
const motion=ref('')
let timer
function point(player,index,pos){
  if(pos===HANGAR)return hangarInfo(player.seat,count.value,props.room.planesPerPlayer).slots[index]
  if(pos===FINISH)return homeSlot(player.seat,count.value,player.planes.slice(0,index).filter(v=>v===FINISH).length)
  if(pos>=TRACK)return homeLaneSlots(player.seat,count.value)[pos-TRACK]
  return cellCenter(absoluteCell(player.seat,pos,count.value),count.value)
}
function key(seat,index){return seat+'-'+index}
watch(()=>props.room.lastMove?.id,(id,previous)=>{
  clearTimeout(timer)
  animated.value={};motion.value=''
  if(!id||!previous&&props.room.phase==='LOBBY')return
  const m=props.room.lastMove
  const player=props.room.players[m.seat]
  if(!player||!m.path?.length||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const k=key(m.seat,m.plane)
  const path=m.path
  animated.value={[k]:m.from}
  let i=0
  function step(){
    if(i>=path.length){animated.value={};motion.value='';return}
    const next=path[i++]
    motion.value=next.kind
    animated.value={[k]:next.position}
    timer=setTimeout(step,next.kind==='STEP'?65:next.kind==='TAKEOFF'?170:250)
  }
  timer=setTimeout(step,32)
})
watch(()=>props.room.round,()=>{clearTimeout(timer);animated.value={};motion.value=''})
onBeforeUnmount(()=>clearTimeout(timer))
const planes=computed(()=>{
  const all=props.room.players.flatMap(p=>p.planes.map((pos,i)=>{
    const k=key(p.seat,i)
    const displayed=animated.value[k]??pos
    return {key:k,seat:p.seat,index:i,hex:colorOf(p.seat).hex,pos:displayed,point:point(p,i,displayed),moving:k in animated.value,clickable:p.id===props.myPlayerId&&legal.value.some(m=>m.plane===i)}
  }))
  const groups=new Map()
  all.forEach(p=>{const k=`${p.point.x.toFixed(1)}:${p.point.y.toFixed(1)}`;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)})
  groups.forEach(group=>group.forEach((p,i)=>{
    const r=group.length>1?Math.min(14,metrics.value.token*.9):0
    const theta=i*2*Math.PI/group.length
    p.x=p.point.x+Math.cos(theta)*r;p.y=p.point.y+Math.sin(theta)*r
    p.radius=p.pos===FINISH?Math.min(metrics.value.token,8):group.length>1?metrics.value.token*.76:metrics.value.token
  }))
  return all.sort((a,b)=>Number(a.clickable||a.moving)-Number(b.clickable||b.moving))
})
const targets=computed(()=>legal.value.map(m=>({...point(myPlayer.value,m.plane,m.to),plane:m.plane,hex:colorOf(myPlayer.value.seat).hex})))
const preview=computed(()=>{
  const m=legal.value.find(v=>v.plane===props.previewPlane)|| (legal.value.length===1?legal.value[0]:null)
  if(!m)return null
  const path=[{position:m.from,kind:'START'},...(m.path||[{position:m.to,kind:'STEP'}])]
  return path.slice(1).map((p,i)=>({from:point(myPlayer.value,m.plane,path[i].position),to:point(myPlayer.value,m.plane,p.position),kind:p.kind}))
})
function pick(p){if(p.clickable)emit('pick',p.index)}
function direction(index){const a=cellCenter(index,count.value),b=cellCenter(index+1,count.value);return Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+90}
const outline=computed(()=>cells.value.map(p=>`${p.x},${p.y}`).join(' ')+' '+cells.value[0].x+','+cells.value[0].y)
</script>

<template>
  <div class="board-wrap">
    <svg :viewBox="`0 0 ${VIEW} ${VIEW}`" class="board" aria-label="飞行棋棋盘，选择高亮飞机行动">
      <defs>
        <radialGradient id="atlas"><stop stop-color="#f9fcf5"/><stop offset="1" stop-color="#dbe9e7"/></radialGradient>
        <linearGradient id="token-shine" x1="0" y1="0" x2=".2" y2="1"><stop stop-color="#fff" stop-opacity=".56"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#102434" stop-opacity=".35"/></linearGradient>
        <pattern id="map-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#31545c" stroke-opacity=".065"/></pattern>
        <filter id="lift" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#18313c" flood-opacity=".28"/></filter>
        <path id="craft" d="M0 -14 Q3 -13 3 -8 V-3 L13 3 V6 L3 3 V9 L7 12 V14 L0 12 -7 14 V12 L-3 9 V3 L-13 6 V3 L-3 -3 V-8 Q-3 -13 0 -14Z"/>
      </defs>

      <rect x="1" y="1" width="898" height="898" rx="34" fill="url(#atlas)"/>
      <rect x="1" y="1" width="898" height="898" rx="34" fill="url(#map-grid)"/>
      <circle :cx="CENTER" :cy="CENTER" r="225" fill="none" stroke="#65868a" stroke-dasharray="3 10" opacity=".32"/>
      <circle :cx="CENTER" :cy="CENTER" r="360" fill="none" stroke="#65868a" stroke-dasharray="3 10" opacity=".25"/>
      <g fill="#466e75" font-size="12" font-weight="800" letter-spacing="2">
        <text x="26" y="32">ATLAS / 56</text><text x="874" y="879" text-anchor="end">FLIGHT CONTROL</text>
      </g>

      <path v-if="count===4" :d="'M'+outline.replaceAll(' ',' L')+' Z'" fill="none" stroke="#79969a" stroke-width="63" stroke-linejoin="round" opacity=".17"/>
      <polyline :points="outline" fill="none" stroke="#f8fff7" :stroke-width="metrics.track+8" stroke-linejoin="round" opacity=".9"/>
      <g v-for="f in flights" :key="'f'+f.seat" opacity=".48">
        <path :d="`M${f.from.x},${f.from.y} Q${CENTER},${CENTER} ${f.to.x},${f.to.y}`" fill="none" :stroke="colorOf(f.seat).hex" stroke-width="3" stroke-dasharray="7 10"/>
      </g>
      <g v-for="lane in lanes" :key="lane.seat">
        <path :d="`M${lane.slots[0].x},${lane.slots[0].y} L${CENTER},${CENTER}`" :stroke="lane.hex" stroke-width="4" opacity=".24"/>
        <rect v-for="(slot,i) in lane.slots" :key="i" :x="slot.x-metrics.lane/2" :y="slot.y-metrics.lane/2" :width="metrics.lane" :height="metrics.lane" :rx="metrics.lane*.24" :fill="lane.hex" fill-opacity=".86" stroke="#fff" stroke-width="1.5"/>
        <text v-for="(slot,i) in lane.slots" :key="'n'+i" :x="slot.x" :y="slot.y+4" text-anchor="middle" fill="#fff" :font-size="count===4?12:9" font-weight="800">{{6-i}}</text>
      </g>
      <g v-for="c in cells" :key="c.index" class="track-cell">
        <rect :x="c.x-metrics.track/2" :y="c.y-metrics.track/2" :width="metrics.track" :height="metrics.track" :rx="metrics.track*.25" :fill="c.hex" fill-opacity=".24" :stroke="c.hex" stroke-width="1.5"/>
        <rect :x="c.x-metrics.track*.42" :y="c.y-metrics.track*.42" :width="metrics.track*.84" :height="metrics.track*.84" :rx="metrics.track*.19" :fill="c.hex" opacity=".62"/>
        <g v-if="c.start!==undefined" :transform="`translate(${c.x} ${c.y}) rotate(${direction(c.index)})`">
          <circle :r="metrics.track*.35" :fill="colorOf(c.start).hex" stroke="#fff" stroke-width="2"/>
          <use href="#craft" fill="#fff" :transform="`scale(${metrics.track/48})`"/>
        </g>
        <g v-else-if="c.airport!==undefined&&room.flyEnabled" :transform="`translate(${c.x} ${c.y})`">
          <circle :r="metrics.track*.34" :fill="colorOf(c.airport).hex" stroke="#fff" stroke-width="2"/>
          <text text-anchor="middle" y="4.5" fill="#fff" font-weight="800" :font-size="metrics.track*.32">↗</text>
        </g>
        <g v-else :transform="`translate(${c.x} ${c.y}) rotate(${direction(c.index)})`"><path d="M-3 2 L0 -2 L3 2" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" opacity=".85"/></g>
      </g>
      <g v-for="h in hangars" :key="h.seat" :class="{ 'active-hangar':h.active }">
        <rect :x="h.rect.x" :y="h.rect.y" :width="h.rect.size" :height="h.rect.size" :rx="h.big?25:17" :fill="h.hex" stroke="#fff" stroke-width="3" filter="url(#lift)"/>
        <rect :x="h.rect.x+7" :y="h.rect.y+7" :width="h.rect.size-14" :height="h.rect.size-14" :rx="h.big?19:12" fill="#132b43" fill-opacity=".16" stroke="#fff" stroke-opacity=".54" stroke-dasharray="4 6"/>
        <text :x="h.label.x" :y="h.label.y" text-anchor="middle" :font-size="h.labelSize" font-weight="900" fill="#fff" letter-spacing="1">{{h.name}} · {{ String(h.seat+1).padStart(2,'0') }}</text>
        <g v-for="(slot,i) in h.slots" :key="i">
          <circle :cx="slot.x" :cy="slot.y" :r="h.circleR" fill="#0c1b2b" fill-opacity=".20" stroke="#fff" stroke-opacity=".62" stroke-width="1.5" stroke-dasharray="3 3"/>
          <text :x="slot.x" :y="slot.y+4" text-anchor="middle" fill="#fff" opacity=".75" :font-size="h.big?12:9">{{i+1}}</text>
        </g>
      </g>
      <circle :cx="CENTER" :cy="CENTER" :r="GOAL_RADIUS+6" fill="#f6faf2" filter="url(#lift)"/>
      <path v-for="w in wedges" :key="w.seat" :d="w.path" :fill="colorOf(w.seat).hex" :opacity="w.seat<room.players.length?.9:.18" stroke="#fff" stroke-width="2"/>
      <circle :cx="CENTER" :cy="CENTER" r="22" fill="#17333f" stroke="#fff" stroke-width="2"/>
      <path d="M438 450h24m-12-12v24" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
      <g v-if="preview" class="preview-route" pointer-events="none">
        <line v-for="(p,i) in preview" :key="i" :x1="p.from.x" :y1="p.from.y" :x2="p.to.x" :y2="p.to.y" stroke="#172e3b" stroke-width="4" :stroke-dasharray="p.kind==='STEP'?'2 5':'9 5'" stroke-linecap="round"/>
      </g>
      <g v-for="t in targets" :key="t.plane" pointer-events="none">
        <circle :cx="t.x" :cy="t.y" :r="metrics.token+8" fill="#fff" fill-opacity=".32" :stroke="t.hex" stroke-width="3" stroke-dasharray="5 4" class="target-pulse"/>
      </g>
      <g v-for="p in planes" :key="p.key" :style="{transform:`translate(${p.x}px, ${p.y}px)`, '--speed':p.moving&&motion!=='STEP'?'235ms':'65ms'}" :class="['plane',{'is-movable':p.clickable,'is-flying':p.moving&&motion==='FLY'}]" :role="p.clickable?'button':undefined" :tabindex="p.clickable?0:undefined" :aria-label="colorOf(p.seat).name+'队'+(p.index+1)+'号飞机'" :data-plane="p.key" @click="pick(p)" @keydown.enter.prevent="pick(p)" @keydown.space.prevent="pick(p)" @mouseenter="p.clickable&&emit('preview',p.index)" @mouseleave="emit('preview',null)">
        <circle v-if="p.clickable" :r="p.radius+8" fill="#fff" fill-opacity=".4" :stroke="p.hex" stroke-width="3" class="target-pulse"/>
        <g filter="url(#lift)">
          <circle :r="p.radius+2" :fill="p.hex" stroke="#fff" stroke-width="2.5"/>
          <circle :r="p.radius+1" fill="url(#token-shine)"/>
          <use href="#craft" fill="#fff" :transform="`scale(${p.radius/19})`"/>
          <circle :cx="p.radius*.72" :cy="-p.radius*.72" :r="p.radius*.38" fill="#17333f" stroke="#fff" stroke-width="1"/>
          <text :x="p.radius*.72" :y="-p.radius*.72+p.radius*.16" fill="#fff" text-anchor="middle" :font-size="p.radius*.45" font-weight="900">{{p.index+1}}</text>
        </g>
        <circle v-if="p.clickable" :r="Math.max(22,p.radius+10)" fill="transparent"/>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.board-wrap{width:100%;aspect-ratio:1;max-width:760px;margin:auto;isolation:isolate}
.board{width:100%;height:100%;display:block;border-radius:28px;box-shadow:0 18px 36px #06192242,0 0 0 2px #dceae04c}
.plane{transition:transform var(--speed,95ms) cubic-bezier(.19,.8,.35,1);transform-origin:0 0}
.is-movable{cursor:pointer;outline:none}
.is-movable:hover,.is-movable:focus-visible{filter:brightness(1.2) drop-shadow(0 0 5px #fff)}
.is-flying{filter:drop-shadow(0 0 12px #fff)}
.target-pulse{animation:pulse 1s ease-in-out infinite}
.active-hangar{filter:drop-shadow(0 0 7px #fff)}
@keyframes pulse{0%,100%{opacity:.55}50%{opacity:1}}
@media(min-width:801px){.board-wrap{max-width:min(760px,calc(100dvh - 260px))}}
@media(prefers-reduced-motion:reduce){.plane{transition:none}.target-pulse{animation:none}}
</style>
