<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
type Card = {id:string;text:string;meaning:string;example:string;reviewCount:number};
type Queue = {due:number;words:Card[];completed:number};
const queue = ref<Card[]>([]), due = ref(0), completed = ref(0), sessionTotal = ref(0);
const revealed = ref(false), busy = ref(false), error = ref(''), started = ref(false);
const card = computed(() => queue.value[0]);
async function request<T>(path:string, init?:RequestInit):Promise<T> {
  const response = await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json'}});
  if(!response.ok) {
    const data = await response.json().catch(()=>({}));
    throw new Error(typeof data.message==='string'?data.message:'请求失败，请检查本地服务');
  }
  return response.json() as Promise<T>;
}
async function load(start = false) {
  if(busy.value) return;
  busy.value=true; error.value='';
  try {
    const data=await request<Queue>('/reviews');
    due.value=data.due; completed.value=data.completed; queue.value=data.words;
    sessionTotal.value=data.words.length; revealed.value=false; started.value=start;
  } catch(e) { error.value=e instanceof Error?e.message:'无法加载复习队列'; }
  finally { busy.value=false; }
}
async function grade(value:'again'|'remember') {
  const current=card.value;
  if(!current||!revealed.value||busy.value) return;
  busy.value=true;error.value='';
  try {
    await request('/words/'+encodeURIComponent(current.id)+'/review',{method:'POST',body:JSON.stringify({grade:value,expectedCount:current.reviewCount})});
    queue.value.shift(); revealed.value=false;due.value=Math.max(0,due.value-1);completed.value++;
  } catch(e) { error.value=e instanceof Error?e.message:'保存失败，请重试'; }
  finally { busy.value=false; }
}
onMounted(()=>void load());
</script>
<template>
<main>
  <header><div><p class="eyebrow">SPACED REVIEW</p><h1>到期复习</h1><p>使用当前目标词库；没有目标时复习全部词汇。复习安排与掌握星级独立。</p></div></header>
  <div v-if="error" class="notice error" role="alert">{{error}} <button class="quiet" :disabled="busy" @click="load(started)">刷新队列</button></div>
  <section class="panel summary"><div class="metrics"><span>待复习 <b>{{due}}</b></span><span>已记录复习次数 <b>{{completed}}</b></span></div></section>
  <section v-if="!started" class="panel"><h2>先回忆，再查看答案</h2><p class="sub">每轮最多 20 词；没记住安排到 1 天后，记住逐步延长至 3、7、14、30 天。</p><button :disabled="busy||!due" @click="load(true)">开始复习</button><button class="quiet" :disabled="busy" @click="load()">刷新</button><p v-if="!busy&&!due&&!error" class="sub">当前没有到期词汇。</p></section>
  <section v-else-if="card" class="panel"><div class="section-title"><h2>回忆词义</h2><span>{{sessionTotal-queue.length+1}} / {{sessionTotal}}</span></div>
    <h1>{{card.text}}</h1><template v-if="revealed"><p>{{card.meaning||'暂无释义'}}</p><p class="sub">{{card.example||'暂无例句'}}</p><div class="row"><button class="quiet" :disabled="busy" @click="grade('again')">没记住 · 1 天后</button><button :disabled="busy" @click="grade('remember')">记住了</button></div></template><template v-else><p class="sub">在心中回忆词义，然后查看答案。</p><button @click="revealed=true">查看释义</button></template><p><button class="quiet" :disabled="busy" @click="load()">退出本轮</button></p>
  </section>
  <section v-else class="panel"><h2>本轮复习完成</h2><p class="sub">已保存 {{sessionTotal}} 张卡的复习安排。</p><button :disabled="busy" @click="load(due>0)">{{due>0?'继续下一轮':'返回复习首页'}}</button></section>
</main>
</template>
