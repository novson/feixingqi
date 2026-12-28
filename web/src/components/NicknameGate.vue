<script setup>
import { ref } from 'vue'
const emit=defineEmits(['done'])
const nickname=ref(''),error=ref('')
function submit(){
  const value=nickname.value.trim()
  if(!value){error.value='先起个昵称吧';return}
  if(value.length>16){error.value='昵称最多16个字';return}
  emit('done',value)
}
</script>
<template>
  <main class="gate">
    <section class="hero">
      <div class="hero-bg"></div>
      <div class="hero-kicker"><span>✦</span> FLIGHT CLUB · EST. 2026</div>
      <div class="hero-copy"><div class="eyebrow">A LITTLE RACE, A LOT OF FUN</div><h1>准备<br/>起飞<span>。</span></h1><p>从停机坪到终点，一场关于运气、策略和惊喜的航程。</p><div class="hero-tags"><span>2–8 人实时联机</span><span>AI 陪练</span><span>无需注册</span></div></div>
      <svg class="hero-plane" viewBox="0 0 400 330" aria-hidden="true"><defs><linearGradient id="hero-metal" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f9f7cf"/><stop offset="1" stop-color="#89d8b6"/></linearGradient><filter id="hero-shadow"><feDropShadow dx="10" dy="18" stdDeviation="9" flood-opacity=".25"/></filter></defs><g opacity=".35" stroke="#d6ead7" fill="none"><circle cx="200" cy="165" r="120" stroke-dasharray="3 10"/><circle cx="200" cy="165" r="158"/><path d="M20 165H380M200 0V330"/></g><path d="M35 245Q120 80 345 30" stroke="#e9f6dd" stroke-dasharray="6 11" fill="none" stroke-width="3" opacity=".65"/><g transform="translate(211 160) rotate(38)" filter="url(#hero-shadow)"><path d="M0 -106Q19 -101 20 -55L20 -18 105 32 105 49 20 22 20 65 47 86 47 105 0 88 -47 105 -47 86 -20 65 -20 22 -105 49 -105 32 -20 -18 -20 -55Q-19 -101 0 -106Z" fill="url(#hero-metal)" stroke="#fcfbdc" stroke-width="3"/><path d="M-8 -70Q0 -84 8 -70L11 -46 -11 -46Z" fill="#2b6672"/><path d="M-20 -3L-92 37M20 -3L92 37" stroke="#367864" stroke-width="5" opacity=".55"/></g></svg>
      <div class="hero-bottom"><span>航线 01 / FRIENDSHIP</span><span>✈︎ READY FOR TAKEOFF</span></div>
    </section>
    <section class="card gate-card"><span class="eyebrow">BOARDING PASS</span><h2>领取登机牌</h2><p class="muted">给自己取个飞行员昵称，直接进入大厅。</p><form @submit.prevent="submit"><label for="nickname">飞行员昵称</label><input id="nickname" v-model="nickname" maxlength="16" placeholder="输入你的昵称" autocomplete="off" /><p v-if="error" class="error">{{error}}</p><button class="primary" type="submit">进入飞行俱乐部 <span>↗</span></button></form><small class="muted">昵称只保存在当前浏览器，随时可换。</small></section>
  </main>
</template>
<style scoped>
.gate{min-height:calc(100vh - 70px);display:grid;grid-template-columns:minmax(0,1.45fr) minmax(290px,.8fr);align-items:center;gap:38px;padding:20px 0}
.hero{position:relative;min-height:600px;overflow:hidden;border-radius:32px;border:1px solid #4b736f;background:linear-gradient(130deg,#1e4c56,#17353f 65%);padding:34px;display:flex;flex-direction:column;justify-content:space-between}
.hero-bg{position:absolute;inset:0;background-image:linear-gradient(#c9eee314 1px,transparent 1px),linear-gradient(90deg,#c9eee314 1px,transparent 1px);background-size:36px 36px;mask-image:linear-gradient(135deg,black,transparent)}
.hero-kicker,.hero-bottom{font:700 11px/1.5 monospace;letter-spacing:2px;color:#aed4ce;z-index:1}.hero-kicker span{color:#e4efae;font-size:21px}.hero-copy{position:relative;z-index:2;max-width:370px}.hero-copy h1{font-size:clamp(63px,9vw,116px);line-height:.95;letter-spacing:-.07em;margin:18px 0;color:#f4f7df}.hero-copy h1 span{color:#a3e9bc}.hero-copy p{line-height:1.8;font-size:16px;color:#c7dfdb;max-width:290px}.hero-tags{display:flex;flex-wrap:wrap;gap:6px}.hero-tags span{background:#305b61;border:1px solid #50757a;border-radius:100px;padding:7px 11px;font-size:11px;color:#e0ece8}.hero-plane{position:absolute;right:-15px;top:24%;width:58%;opacity:.98}.hero-bottom{display:flex;justify-content:space-between;gap:12px}.gate-card{padding:34px;max-width:470px}.gate-card h2{font-size:35px;margin:9px 0}.gate-card p{line-height:1.65}.gate-card form{margin:26px 0 20px}.gate-card button{width:100%;margin-top:14px;display:flex;justify-content:space-between;padding:14px;font-size:16px}.gate-card input{font-size:17px}.gate-card small{font-size:11px}
@media(max-width:800px){.gate{grid-template-columns:1fr;gap:14px;padding:0;min-height:0}.hero{min-height:355px;padding:22px;border-radius:22px}.hero-copy h1{font-size:65px;margin:9px 0}.hero-copy p{font-size:13px;max-width:210px}.hero-plane{width:50%;right:-4px;top:25%}.hero-bottom{font-size:9px;margin-top:20px}.hero-kicker{font-size:9px}.hero-tags span{font-size:10px;padding:5px 7px}.gate-card{max-width:none;padding:23px}.gate-card h2{font-size:28px}.gate-card form{margin:17px 0}}
</style>
