<script setup lang="ts">
defineProps<{art:string;caption:string}>();
</script>
<template>
<figure class="story-illustration">
<svg viewBox="0 0 720 300" role="img" :aria-label="caption" xmlns="http://www.w3.org/2000/svg">
<rect width="720" height="300" fill="#eee8dc"/>
<template v-if="art==='arrival'">
<rect width="720" height="210" fill="#b5c7cc"/><path d="M0 135L100 81 174 132 250 70 350 145 443 91 560 150 650 92 720 130V230H0Z" fill="#8aa5a2"/>
<rect y="226" width="720" height="74" fill="#697f86"/><rect x="74" y="73" width="210" height="153" rx="4" fill="#d7e2de" stroke="#435964" stroke-width="5"/><path d="M54 73H304L281 54H77Z" fill="#415f6c"/><path d="M177 75V226M74 175H284" stroke="#435964" stroke-width="5"/>
<rect x="338" y="95" width="310" height="117" rx="22" fill="#f1e9cc" stroke="#435964" stroke-width="4"/><rect x="357" y="111" width="205" height="54" rx="6" fill="#7293a3"/><rect x="580" y="111" width="50" height="86" rx="5" fill="#7293a3"/><path d="M425 112V165M493 112V165" stroke="#f1e9cc" stroke-width="5"/><circle cx="400" cy="216" r="20" fill="#38444b"/><circle cx="594" cy="216" r="20" fill="#38444b"/>
<g stroke="#e2eeee" stroke-width="2" opacity=".7"><path v-for="n in 17" :key="n" :d="'M'+(n*44-25)+' 0l-22 55m14 22-22 55m14 22-22 55'"/></g>
<circle cx="194" cy="146" r="15" fill="#c49a78"/><path d="M175 166H211L222 221H165Z" fill="#455c70"/><path d="M182 221V252M204 221V252" stroke="#354751" stroke-width="10"/><rect x="227" y="204" width="36" height="48" rx="5" fill="#aa7049"/><path d="M241 204V186H251V204" stroke="#51473e" stroke-width="3" fill="none"/><path d="M112 117Q178 30 244 117Z" fill="#ac5047"/><path d="M178 117V165" stroke="#51473e" stroke-width="3"/>
</template>
<template v-else-if="art==='home'">
<rect width="720" height="300" fill="#c9d5cd"/><rect y="224" width="720" height="76" fill="#849a7e"/><path d="M128 115L360 25 592 115Z" fill="#75685d"/><rect x="151" y="112" width="418" height="145" fill="#f5e9d6"/><rect x="320" y="136" width="82" height="121" fill="#456f91"/><circle cx="384" cy="199" r="4" fill="#f2d78e"/><g fill="#9fbec1" stroke="#796e60" stroke-width="5"><rect x="192" y="145" width="86" height="65"/><rect x="448" y="145" width="86" height="65"/></g><path d="M235 145V210M192 178H278M491 145V210M448 178H534" stroke="#f5e9d6" stroke-width="4"/><path d="M320 257H402L449 300H275Z" fill="#c6b7a4"/><circle cx="92" cy="159" r="51" fill="#6d9279"/><path d="M92 185V263" stroke="#796e60" stroke-width="10"/><circle cx="626" cy="176" r="45" fill="#779b7b"/><path d="M626 194V263" stroke="#796e60" stroke-width="10"/>
</template>
<template v-else-if="art==='cafe'||art==='work'||art==='notice'">
<rect width="720" height="300" fill="#eadfc9"/><rect x="0" y="224" width="720" height="76" fill="#b7a38e"/><rect x="35" y="34" width="225" height="162" rx="5" fill="#a4c0bd" stroke="#77685a" stroke-width="7"/><path d="M147 35V196M35 115H260" stroke="#77685a" stroke-width="5"/><path d="M39 176Q120 118 196 167L255 130V192H39Z" fill="#769783"/><rect x="350" y="49" width="299" height="120" rx="4" fill="#53635e"/><path d="M375 78H493M375 97H468M375 116H500M540 78H625M540 97H615" stroke="#e7e3d3" stroke-width="4" stroke-linecap="round"/><rect x="306" y="191" width="380" height="18" fill="#7d5a42"/><rect x="317" y="209" width="357" height="73" fill="#ab7758"/>
<template v-if="art==='notice'"><rect x="264" y="41" width="76" height="119" fill="#ad8a5a"/><g fill="#f8efdc" stroke="#6e6658" stroke-width="1.5"><rect x="274" y="50" width="56" height="62" transform="rotate(-4 302 80)"/><rect x="279" y="116" width="46" height="35"/></g><path d="M282 63H321M282 74H319M282 85H319M282 96H307" stroke="#797364" stroke-width="2"/><circle cx="303" cy="50" r="3" fill="#ac5047"/></template>
<template v-else><circle cx="516" cy="145" r="17" fill="#bf977b"/><path d="M491 164H540L552 192H480Z" fill="#456f91"/><path d="M498 133Q514 115 531 132L534 143H498Z" fill="#51473e"/><rect x="415" y="144" width="54" height="42" rx="5" fill="#879b9c"/><circle cx="429" cy="153" r="4" fill="#e6c98b"/><path d="M448 153V165H460" stroke="#53635e" stroke-width="3" fill="none"/></template>
<ellipse cx="153" cy="232" rx="99" ry="15" fill="#88654b"/><path d="M153 244V289M125 289H181" stroke="#6b5141" stroke-width="8"/><rect x="133" y="209" width="28" height="19" rx="3" fill="#f5efdf"/><path d="M161 213Q177 210 171 222H161" fill="none" stroke="#f5efdf" stroke-width="4"/><path d="M144 201q-8-8 0-15m8 15q-8-8 0-15" stroke="#a9a49a" stroke-width="2" fill="none"/>
<template v-if="art==='work'"><circle cx="237" cy="157" r="16" fill="#b38b71"/><path d="M215 179H260L272 242H203Z" fill="#6d9279"/><path d="M222 184H253V237H218Z" fill="#d8c5a7"/><path d="M209 183L174 210M260 183L291 207" stroke="#b38b71" stroke-width="9" stroke-linecap="round"/><ellipse cx="302" cy="207" rx="29" ry="5" fill="#eee8dc"/></template>
</template>
<template v-else>
<rect width="720" height="300" fill="#d6bda1"/><rect x="32" y="27" width="312" height="188" rx="4" fill="#8b9fa8" stroke="#766656" stroke-width="7"/><circle cx="269" cy="80" r="31" fill="#f5d396"/><path d="M36 178L103 127 168 177 232 123 340 179V211H36Z" fill="#597781"/><path d="M188 30V214M35 121H342" stroke="#766656" stroke-width="5"/><rect y="244" width="720" height="56" fill="#9c826d"/><ellipse cx="478" cy="248" rx="135" ry="17" fill="#805c44"/><path d="M443 260V300M512 260V300" stroke="#634d40" stroke-width="8"/>
<g fill="#f6eed8"><rect x="398" y="220" width="35" height="22" rx="4"/><rect x="542" y="220" width="35" height="22" rx="4"/></g><path d="M445 232l52-7 29 13-55 9z" fill="#e9e0c7" stroke="#75695b" stroke-width="2"/><path d="M475 229l23 11" stroke="#75695b" stroke-width="1.5"/>
<circle cx="403" cy="161" r="19" fill="#c49a78"/><path d="M386 151Q400 126 422 150L424 166H385Z" fill="#654c3e"/><path d="M380 182H427L439 226H369Z" fill="#a96854"/><circle cx="566" cy="158" r="19" fill="#b38b71"/><path d="M546 148Q564 128 582 147L585 158H546Z" fill="#4f4b44"/><path d="M544 179H590L600 226H532Z" fill="#456f91"/>
</template>
</svg><figcaption>{{caption}}</figcaption></figure>
</template>
<style scoped>.story-illustration{margin:22px 0 16px}.story-illustration svg{display:block;width:100%;height:auto;border-radius:12px}.story-illustration figcaption{font-size:12px;color:#697484;margin-top:7px;font-style:italic}</style>
