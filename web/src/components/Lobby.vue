<script setup>
import PlaneIcon from './PlaneIcon.vue'
import {computed,reactive,ref,watch} from 'vue'
import {MAX_PLAYERS,MIN_PLAYERS} from '../services/rules.js'
const props=defineProps({rooms:{type:Array,default:()=>[]},resumable:{type:Object,default:null},busy:Boolean})
const emit=defineEmits(['refresh','create','enter','join-code'])
const modes=[
  {id:'CLASSIC',title:'经典航线',subtitle:'六点起飞 · 原汁原味',icon:'✈',color:'#99dbbc'},
  {id:'SPRINT',title:'极速起飞',subtitle:'1 或 6 点就能起飞',icon:'↗',color:'#edc77f'},
  {id:'DOGFIGHT',title:'空战狂欢',subtitle:'1/6 起飞 · 撞击奖励',icon:'✴',color:'#ef8c7d'}
]
const form=reactive({name:'',maxPlayers:4,planesPerPlayer:4,aiPlayers:1,jumpMode:'AUTO',flyEnabled:true,endOnFirst:true,mode:'CLASSIC',aiLevel:'TACTICAL'})
const code=ref(''),advanced=ref(false)
const aiOptions=computed(()=>Array.from({length:form.maxPlayers},(_,i)=>i))
watch(()=>form.maxPlayers,()=>form.aiPlayers=Math.min(form.aiPlayers,form.maxPlayers-1))
function selectMode(mode){form.mode=mode;form.planesPerPlayer=mode==='SPRINT'?2:4}
function create(){emit('create',{...form})}
function quick(){emit('create',{...form,name:'极速飞行 · AI 练习',mode:'SPRINT',flyEnabled:true,endOnFirst:true,jumpMode:'AUTO',maxPlayers:4,planesPerPlayer:2,aiPlayers:3,aiLevel:'TACTICAL',autoStart:true})}
function joinByCode(){const v=code.value.toUpperCase().trim();if(v)emit('join-code',v)}
function phaseLabel(phase){return ({PLAYING:'进行中',FINISHED:'已结束'})[phase]||'等待起飞'}
function modeName(id){return modes.find(m=>m.id===id)?.title||'经典航线'}
</script>
<template>
  <main class="lobby">
    <section class="lobby-hero">
      <div><span class="eyebrow">FLIGHT OPERATIONS / 01</span><h1>下一站，<br class="mobile-break"/>蓝天。</h1><p>和朋友一起开一局，或与 AI 飞行员较量。</p><button class="primary quick" :disabled="busy" @click="quick">⚡ 立即练习 <span>极速 2 架 · 3 位 AI ↗</span></button></div>
      <div class="hero-art" aria-hidden="true"><div class="orbit orbit-a"></div><div class="orbit orbit-b"></div><div class="hero-token hero-one"><PlaneIcon/></div><div class="hero-token hero-two"><PlaneIcon/></div><div class="hero-token hero-three"><PlaneIcon/></div><div class="hero-token hero-four"><PlaneIcon/></div><div class="hero-center">✦</div></div>
    </section>
    <div v-if="resumable" class="card row resume"><strong>继续「{{resumable.roomName||'未命名房间'}}」</strong><span class="spacer"></span><button class="primary" @click="emit('enter',resumable.roomId)">返回机舱 ↗</button></div>
    <div class="lobby-grid">
      <section class="card create-card">
        <div class="section-heading"><div><span class="eyebrow">CREATE ROOM</span><h2>创建航程</h2></div><span class="tag">自定义规则</span></div>
        <div class="mode-list"><button v-for="m in modes" :key="m.id" class="mode-card" :class="{selected:form.mode===m.id}" :style="{'--mode':m.color}" @click="selectMode(m.id)"><span class="mode-icon"><PlaneIcon v-if="m.id==='CLASSIC'"/><template v-else>{{m.icon}}</template></span><strong>{{m.title}}</strong><small>{{m.subtitle}}</small></button></div>
        <div class="form-grid">
          <div class="wide"><label for="room-name">房间名称</label><input id="room-name" v-model="form.name" maxlength="30" placeholder="周末飞行俱乐部"/></div>
          <div><label for="max-players">人数上限</label><select id="max-players" v-model.number="form.maxPlayers"><option v-for="n in MAX_PLAYERS-MIN_PLAYERS+1" :key="n" :value="n+MIN_PLAYERS-1">{{n+MIN_PLAYERS-1}} 人</option></select></div>
          <div><label for="planes">飞机数量</label><select id="planes" v-model.number="form.planesPerPlayer"><option v-for="n in [1,2,3,4,5,6]" :key="n" :value="n">{{n}} 架/人{{n===2?'（快）':n===4?'（经典）':''}}</option></select></div>
          <div><label for="ai">AI 飞行员</label><select id="ai" v-model.number="form.aiPlayers"><option v-for="n in aiOptions" :key="n" :value="n">{{n}} 位</option></select></div>
          <div><label for="ai-level">AI 强度</label><select id="ai-level" v-model="form.aiLevel"><option value="TACTICAL">战术型</option><option value="CASUAL">休闲型</option></select></div>
        </div>
        <button class="ghost advanced" @click="advanced=!advanced" :aria-expanded="advanced">{{advanced?'收起':'展开'}}进阶规则 <span>{{advanced?'−':'+'}}</span></button>
        <div v-if="advanced" class="form-grid advanced-form">
          <div><label for="jump">同色跳格</label><select id="jump" v-model="form.jumpMode"><option value="AUTO">按人数</option><option value="CLASSIC4">固定 4 格</option></select></div>
          <div><label for="finish">结束方式</label><select id="finish" v-model="form.endOnFirst"><option :value="true">首位到家获胜</option><option :value="false">排出完整名次</option></select></div>
          <label class="switch wide"><input v-model="form.flyEnabled" type="checkbox"/>允许机场飞跃</label>
        </div>
        <button class="primary create" :disabled="busy" @click="create">创建房间 <span>↗</span></button>
      </section>
      <section class="card rooms-card">
        <div class="section-heading"><div><span class="eyebrow">OPEN AIRSPACE</span><h2>航程大厅</h2></div><button class="ghost" @click="emit('refresh')">↻ 刷新</button></div>
        <form class="join" @submit.prevent="joinByCode"><input v-model="code" maxlength="4" placeholder="输入 4 位房间码" aria-label="房间码"/><button class="subtle" :disabled="busy||code.trim().length!==4">加入</button></form>
        <div class="room-list-head"><span>公开房间</span><span>{{rooms.length}} 个航程</span></div>
        <ul class="rooms">
          <li v-for="r in rooms" :key="r.id"><div class="room-icon"><PlaneIcon/></div><div class="room-details"><div class="room-title"><strong>{{r.name}}</strong><span class="tag">{{phaseLabel(r.phase)}}</span></div><small>{{modeName(r.mode)}} · {{r.humans}} 人 + {{r.ais}} AI · {{r.planesPerPlayer}} 架</small><div class="seat-dots"><i v-for="n in r.maxPlayers" :key="n" :class="{filled:n<=r.humans+r.ais}"></i><span>{{r.code}}</span></div></div><button class="ghost" :disabled="busy||(r.phase==='LOBBY'&&r.humans>=r.maxPlayers)" @click="emit('enter',r.id)">{{r.phase==='LOBBY'?'进入':'观战'}} ↗</button></li>
          <li v-if="!rooms.length" class="empty"><div>☁</div><strong>天空很安静</strong><small>创建第一个航程，邀请朋友一起玩。</small></li>
        </ul>
      </section>
    </div>
  </main>
</template>
<style scoped>
.lobby{display:grid;gap:18px}.lobby-hero{min-height:247px;border:1px solid #446b70;background:linear-gradient(115deg,#28535a,#183b49 58%,#274956);border-radius:25px;display:flex;justify-content:space-between;align-items:center;position:relative;overflow:hidden;padding:26px 34px}.lobby-hero>div:first-child{z-index:1}.lobby-hero h1{font-weight:900;font-size:clamp(37px,5vw,64px);line-height:1.1;letter-spacing:-.055em;color:#f3f7df;margin:8px 0}.lobby-hero p{color:#c3ded9;margin:10px 0 20px}.quick{display:flex;align-items:center;gap:12px;font-size:17px}.quick span{font-size:12px;font-weight:650;opacity:.8}.mobile-break{display:none}
.hero-art{position:absolute;width:400px;height:250px;right:45px;top:50%;transform:translateY(-50%)}.orbit{position:absolute;border:1px dashed #cde8df66;border-radius:50%;inset:-30px 40px}.orbit-b{inset:8px 82px;border-style:solid;opacity:.45}.hero-token{width:84px;height:84px;border-radius:27px;display:grid;place-items:center;position:absolute;font-size:51px;color:white;border:4px solid #ffffffb0;box-shadow:0 14px 24px #092a3d65,inset 0 -11px #0002;transform:rotate(-16deg)}.hero-one{top:10px;left:86px;background:#db5d68}.hero-two{top:26px;right:25px;background:#598ada;transform:rotate(15deg)}.hero-three{bottom:5px;left:215px;background:#d9ac4d;transform:rotate(24deg)}.hero-four{bottom:18px;left:20px;background:#3e9c7e;transform:rotate(-12deg)}.hero-center{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:70px;color:#d7f6d8;text-shadow:0 0 30px #dbf2bc}
.lobby-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}.section-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:8px}.section-heading h2{font-size:24px;margin:3px 0}.mode-list{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.mode-card{display:flex;flex-direction:column;align-items:start;gap:7px;padding:12px 10px;border:1px solid #41616a;background:#102a38;color:var(--ink);text-align:left;min-width:0}.mode-card.selected{border:2px solid var(--mode);padding:11px 9px;box-shadow:0 0 15px color-mix(in srgb,var(--mode) 20%,transparent)}.mode-icon{font-size:27px;line-height:1;color:var(--mode)}.mode-card strong{font-size:14px;white-space:nowrap}.mode-card small{font-size:10px;font-weight:500;color:#b3cbd0;line-height:1.5}.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:18px 0}.wide{grid-column:1/-1}.advanced{width:100%;display:flex;justify-content:space-between;font-size:12px}.advanced-form{margin:10px 0}.switch{display:flex;align-items:center;gap:8px;margin:0}.switch input{width:auto;min-height:0;accent-color:var(--accent)}.create{width:100%;margin-top:12px;display:flex;justify-content:space-between;font-size:16px;padding:13px}
.join{display:flex;gap:10px;margin-bottom:20px}.join input{text-transform:uppercase}.join button{white-space:nowrap}.room-list-head{display:flex;justify-content:space-between;color:var(--muted);font-size:12px}.rooms{padding:0;list-style:none;display:grid;gap:10px;margin:10px 0 0}.rooms li{display:flex;align-items:center;gap:12px;background:#102a38;border:1px solid #31535d;padding:12px;border-radius:14px}.room-icon{width:42px;height:42px;flex:0 0 42px;border-radius:12px;background:#32565f;color:#b9e5d7;display:grid;place-items:center;font-size:25px}.room-details{min-width:0;flex:1}.room-title{display:flex;gap:7px;flex-wrap:wrap;align-items:center;overflow-wrap:anywhere}.room-details small{color:var(--muted);font-size:11px;display:block;margin-top:4px}.seat-dots{display:flex;gap:3px;align-items:center;margin-top:7px}.seat-dots i{width:6px;height:6px;border-radius:50%;background:#36525f}.seat-dots i.filled{background:var(--accent)}.seat-dots span{font:600 10px monospace;letter-spacing:2px;color:#a9c1c4;margin-left:7px}.rooms button{white-space:nowrap;font-size:12px;padding:8px 10px}.rooms .empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:36px 16px;border-style:dashed;color:#d6e6e3}.empty div{font-size:46px;opacity:.65}.empty small{color:var(--muted)}.resume{border-color:#72bb9f}
@media(max-width:800px){.lobby-grid{grid-template-columns:1fr;gap:12px}.lobby{gap:12px}.lobby-hero{min-height:220px;padding:19px}.lobby-hero h1{font-size:42px}.lobby-hero p{font-size:12px;max-width:220px}.hero-art{width:300px;height:300px;right:-100px;opacity:.75}.hero-token{width:54px;height:54px;font-size:33px;border-width:3px;border-radius:17px}.hero-one{top:35px;left:83px}.hero-two{top:88px;right:28px}.hero-three{bottom:25px;left:90px}.hero-four{bottom:75px;left:10px}.orbit{inset:35px}.orbit-b{inset:60px}.hero-center{font-size:46px}.quick{font-size:14px;padding:10px;gap:8px}.quick span{font-size:10px}.section-heading{margin-bottom:12px}.mode-card{padding:9px}.mode-card.selected{padding:8px}.mode-card strong{font-size:12px}.mode-card small{font-size:10px}.mode-icon{font-size:23px}.form-grid{gap:9px;margin:13px 0}.mobile-break{display:block}}
</style>
