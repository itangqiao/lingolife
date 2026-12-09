<script setup lang="ts">
defineProps<{site:number;inspected:boolean;talking:boolean}>();
const emit=defineEmits<{inspect:[];talk:[]}>();
const locations=[
 {name:'旧车站',subtitle:'06:15 · 平台 02',witness:'Edwin Vale',role:'夜班售票员',object:'查看站台时刻表'},
 {name:'钟楼咖啡馆',subtitle:'17:40 · 钟楼街',witness:'Mara Finch',role:'咖啡馆老板',object:'查看墙上的钟'},
 {name:'市政档案馆',subtitle:'18:20 · 西翼',witness:'Rowan Bell',role:'档案管理员',object:'查看档案柜'}
];
</script>
<template>
 <div class="scene">
  <div class="canvas">
   <svg viewBox="0 0 640 250" role="img" :aria-label="locations[site]?.name+'原创场景插画'" preserveAspectRatio="xMidYMid meet">
    <defs>
     <linearGradient id="gh-wall" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#182b30"/><stop offset="1" stop-color="#50625c"/></linearGradient>
     <linearGradient id="gh-floor" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#344343"/><stop offset="1" stop-color="#152529"/></linearGradient>
     <radialGradient id="gh-lamp"><stop stop-color="#f8df9a" stop-opacity=".85"/><stop offset="1" stop-color="#e9ba69" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="640" height="250" fill="url(#gh-wall)"/>
    <path d="M0 170H640V250H0Z" fill="url(#gh-floor)"/>
    <g stroke="#b8ab81" stroke-opacity=".18"><path d="M320 170 0 250M320 170 160 250M320 170 320 250M320 170 480 250M320 170 640 250M0 200H640M0 225H640"/></g>
    <g fill="none" stroke="#c7af75" opacity=".55"><path d="M12 12H628V174H12ZM22 22H618V164H22Z"/><path d="M0 174H640M0 179H640"/></g>
    <g v-if="site===0">
     <path d="M70 165V75Q70 31 125 31T180 75V165M205 165V75Q205 31 260 31T315 75V165" fill="#16292e" stroke="#b29e69" stroke-width="4"/>
     <path d="M125 35V165M260 35V165M70 89H180M205 89H315" stroke="#887d5e" stroke-width="3"/>
     <g fill="#a39b75" opacity=".5"><path d="M80 144 105 108 131 144 156 111 176 144Z"/><path d="M211 144 240 117 272 144 291 124 310 144Z"/></g>
     <rect x="350" y="40" width="176" height="88" rx="3" fill="#16282c" stroke="#cbb37a" stroke-width="2"/><text x="438" y="58" fill="#eed8a1" font-size="11" text-anchor="middle" letter-spacing="3">DEPARTURES</text>
     <g fill="#ddc896" font-size="10" font-family="monospace"><text x="366" y="78">06:00  NORTH</text><text x="366" y="94">06:25  EAST</text><text x="366" y="110">07:10  HARBOR</text></g>
     <path d="M338 158H553V204H338Z" fill="#604e37" stroke="#c0a571"/><path d="M348 164H543M348 171H543" stroke="#dcc18a" opacity=".45"/>
    </g>
    <g v-else-if="site===1">
     <path d="M42 170V53Q42 26 70 26H226Q254 26 254 53V170" fill="#244c50" stroke="#bba472" stroke-width="4"/><path d="M148 28V170M42 86H254" stroke="#bba472" stroke-width="3"/>
     <g fill="#e7bd6b" opacity=".5"><circle cx="86" cy="106" r="2"/><circle cx="173" cy="123" r="3"/><circle cx="214" cy="68" r="2"/></g>
     <circle cx="359" cy="70" r="37" fill="#d5be88" stroke="#433d32" stroke-width="5"/><circle cx="359" cy="70" r="30" fill="#f2dfaf"/><path d="M359 45V70L377 80" stroke="#403a30" stroke-width="3" stroke-linecap="round"/>
     <rect x="290" y="115" width="251" height="75" fill="#65513a" stroke="#bf9f65"/><path d="M290 115H541V126H290Z" fill="#c8b17c"/><g fill="#e5d4aa"><rect x="408" y="101" width="17" height="14" rx="3"/><rect x="444" y="103" width="18" height="12" rx="3"/></g>
     <path d="M62 196h143m-71 0v38" stroke="#a9956c" stroke-width="7"/><ellipse cx="134" cy="195" rx="72" ry="9" fill="#7c6646"/>
    </g>
    <g v-else>
     <g v-for="x in [35,218,401]" :key="x"><rect :x="x" y="29" width="160" height="155" fill="#293b3b" stroke="#b3a173" stroke-width="3"/><g v-for="y in [42,82,122]" :key="y"><rect :x="x+10" :y="y" width="140" height="31" fill="#655c45" stroke="#aa966d"/><rect :x="x+68" :y="y+10" width="25" height="7" rx="2" fill="#d8c495"/></g></g>
     <path d="M174 194H463L480 233H155Z" fill="#65513c" stroke="#c8aa72"/><path d="M246 204L307 193L351 207L291 219Z" fill="#e4d7b7"/>
    </g>
    <g><ellipse cx="568" cy="60" rx="66" ry="68" fill="url(#gh-lamp)"/><path d="M568 0V34M548 34H588L599 52H537Z" fill="#d5bb80" stroke="#b8a16d"/><path d="M545 52H591" stroke="#fff1bf" stroke-width="3"/></g>
    <path d="M0 0H640V250H0Z" fill="none" stroke="#171d20" stroke-width="12" opacity=".5"/>
   </svg>
   <div class="scene-caption"><strong>{{locations[site]?.name}}</strong><small>{{locations[site]?.subtitle}}</small></div>
  </div>
  <div class="actions">
   <div class="witness"><span aria-hidden="true" class="portrait">{{locations[site]?.witness.charAt(0)}}</span><span><strong>{{locations[site]?.witness}}</strong><small>{{locations[site]?.role}}</small></span></div>
   <div class="buttons"><button type="button" :aria-pressed="inspected" @click="emit('inspect')">{{inspected?'收起观察':locations[site]?.object}}</button><button type="button" :aria-pressed="talking" @click="emit('talk')">{{talking?'收起证词':'与目击者交谈'}}</button></div>
  </div>
 </div>
</template>
<style scoped>
.scene{overflow:hidden;border:1px solid #887b5c;border-radius:6px;background:#14292c;margin-bottom:18px}.canvas{position:relative;background:#17292d}.canvas svg{display:block;width:100%;height:auto;max-height:280px}.scene-caption{position:absolute;left:12px;bottom:12px;padding:7px 12px;background:#14292ce8;border-left:2px solid #d1b477;color:#f1dfb4}.scene-caption small,.witness small{display:block;font-size:12px;color:#b9c7b9}.actions{display:flex;gap:12px;justify-content:space-between;align-items:center;padding:12px;flex-wrap:wrap}.witness{display:flex;align-items:center;gap:10px;color:#f3e7cb}.portrait{width:38px;height:38px;display:grid;place-items:center;font:23px Georgia,serif;border:1px solid #b19b6b;border-radius:50%;color:#e4c98f;background:#293d3b}.buttons{display:flex;gap:8px;flex-wrap:wrap}.buttons button{padding:8px 12px;background:#294548;color:#f1dfb4;border:1px solid #8e896e;border-radius:4px}.buttons button[aria-pressed=true]{background:#cbb27a;color:#172c2f}.buttons button:focus-visible{outline:2px solid #f2d395;outline-offset:2px}
</style>
