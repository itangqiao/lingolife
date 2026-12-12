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
<g class="motion-rain" stroke="#e2eeee" stroke-width="2" opacity=".7"><path v-for="n in 17" :key="n" :d="'M'+(n*44-25)+' 0l-22 55m14 22-22 55m14 22-22 55'"/></g>
<circle cx="194" cy="146" r="15" fill="#c49a78"/><path d="M175 166H211L222 221H165Z" fill="#455c70"/><path d="M182 221V252M204 221V252" stroke="#354751" stroke-width="10"/><rect x="227" y="204" width="36" height="48" rx="5" fill="#aa7049"/><path d="M241 204V186H251V204" stroke="#51473e" stroke-width="3" fill="none"/><path d="M112 117Q178 30 244 117Z" fill="#ac5047"/><path d="M178 117V165" stroke="#51473e" stroke-width="3"/>
</template>
<template v-else-if="art==='home'">
<rect width="720" height="300" fill="#c9d5cd"/><rect y="224" width="720" height="76" fill="#849a7e"/><path d="M128 115L360 25 592 115Z" fill="#75685d"/><rect x="151" y="112" width="418" height="145" fill="#f5e9d6"/><rect x="320" y="136" width="82" height="121" fill="#456f91"/><circle cx="384" cy="199" r="4" fill="#f2d78e"/><g fill="#9fbec1" stroke="#796e60" stroke-width="5"><rect x="192" y="145" width="86" height="65"/><rect x="448" y="145" width="86" height="65"/></g><path d="M235 145V210M192 178H278M491 145V210M448 178H534" stroke="#f5e9d6" stroke-width="4"/><path d="M320 257H402L449 300H275Z" fill="#c6b7a4"/><circle class="motion-canopy" cx="92" cy="159" r="51" fill="#6d9279"/><path d="M92 185V263" stroke="#796e60" stroke-width="10"/><circle class="motion-canopy secondary" cx="626" cy="176" r="45" fill="#779b7b"/><path d="M626 194V263" stroke="#796e60" stroke-width="10"/>
</template>
<template v-else-if="art==='cafe'||art==='work'||art==='notice'">
<rect width="720" height="300" fill="#eadfc9"/><rect x="0" y="224" width="720" height="76" fill="#b7a38e"/><rect x="35" y="34" width="225" height="162" rx="5" fill="#a4c0bd" stroke="#77685a" stroke-width="7"/><path d="M147 35V196M35 115H260" stroke="#77685a" stroke-width="5"/><path d="M39 176Q120 118 196 167L255 130V192H39Z" fill="#769783"/><rect x="350" y="49" width="299" height="120" rx="4" fill="#53635e"/><path d="M375 78H493M375 97H468M375 116H500M540 78H625M540 97H615" stroke="#e7e3d3" stroke-width="4" stroke-linecap="round"/><rect x="306" y="191" width="380" height="18" fill="#7d5a42"/><rect x="317" y="209" width="357" height="73" fill="#ab7758"/>
<template v-if="art==='notice'"><rect x="264" y="41" width="76" height="119" fill="#ad8a5a"/><g fill="#f8efdc" stroke="#6e6658" stroke-width="1.5"><rect x="274" y="50" width="56" height="62" transform="rotate(-4 302 80)"/><rect x="279" y="116" width="46" height="35"/></g><path d="M282 63H321M282 74H319M282 85H319M282 96H307" stroke="#797364" stroke-width="2"/><circle cx="303" cy="50" r="3" fill="#ac5047"/></template>
<template v-else><circle cx="516" cy="145" r="17" fill="#bf977b"/><path d="M491 164H540L552 192H480Z" fill="#456f91"/><path d="M498 133Q514 115 531 132L534 143H498Z" fill="#51473e"/><rect x="415" y="144" width="54" height="42" rx="5" fill="#879b9c"/><circle cx="429" cy="153" r="4" fill="#e6c98b"/><path d="M448 153V165H460" stroke="#53635e" stroke-width="3" fill="none"/></template>
<ellipse cx="153" cy="232" rx="99" ry="15" fill="#88654b"/><path d="M153 244V289M125 289H181" stroke="#6b5141" stroke-width="8"/><rect x="133" y="209" width="28" height="19" rx="3" fill="#f5efdf"/><path d="M161 213Q177 210 171 222H161" fill="none" stroke="#f5efdf" stroke-width="4"/><path class="motion-steam" d="M144 201q-8-8 0-15m8 15q-8-8 0-15" stroke="#a9a49a" stroke-width="2" fill="none"/>
<template v-if="art==='work'"><circle cx="237" cy="157" r="16" fill="#b38b71"/><path d="M215 179H260L272 242H203Z" fill="#6d9279"/><path d="M222 184H253V237H218Z" fill="#d8c5a7"/><path d="M209 183L174 210M260 183L291 207" stroke="#b38b71" stroke-width="9" stroke-linecap="round"/><ellipse cx="302" cy="207" rx="29" ry="5" fill="#eee8dc"/></template>
</template>
<template v-else-if="art==='kitchen'||art==='repair'">
<rect width="720" height="300" fill="#eadfc9"/><rect y="220" width="720" height="80" fill="#b7a38e"/><rect x="34" y="32" width="216" height="125" fill="#a4c0bd" stroke="#77685a" stroke-width="6"/><path d="M142 32V157M34 94H250" stroke="#77685a" stroke-width="5"/>
<rect x="350" y="116" width="340" height="105" fill="#8ca699"/><path d="M350 166H690M515 122V220" stroke="#5c796a" stroke-width="4"/><rect x="341" y="103" width="358" height="16" rx="4" fill="#77685a"/><ellipse cx="571" cy="109" rx="61" ry="10" fill="#aab7b5"/><path d="M569 105V74Q569 57 590 65L602 79" fill="none" stroke="#84918e" stroke-width="8" stroke-linecap="round"/>
<template v-if="art==='repair'"><rect x="521" y="125" width="158" height="91" fill="#4c6158"/><path d="M570 119V160Q570 176 589 176H615V190" fill="none" stroke="#c6c9bd" stroke-width="12"/><path class="motion-water" d="M615 192V210" stroke="#7293a3" stroke-width="3" stroke-dasharray="4 6"/><ellipse cx="615" cy="224" rx="49" ry="9" fill="#7293a3"/><path d="M581 209H649L639 232H590Z" fill="#d4b789"/><ellipse cx="550" cy="251" rx="94" ry="9" fill="#8baeb6" opacity=".7"/></template>
<template v-else><ellipse cx="330" cy="222" rx="220" ry="24" fill="#88654b"/><path d="M190 240V294M465 240V294" stroke="#6b5141" stroke-width="10"/><g v-for="(x,i) in [210,320,430]" :key="x"><ellipse :cx="x" cy="220" rx="33" ry="9" fill="#e9deca"/><rect :x="x-14" y="186" width="28" height="29" rx="4" :fill="['#456f91','#a96854','#6d9279'][i]"/><path :d="'M'+(x+14)+' 192q19 0 10 14h-10'" fill="none" :stroke="['#456f91','#a96854','#6d9279'][i]" stroke-width="4"/></g><circle cx="185" cy="114" r="17" fill="#bf977b"/><path d="M165 108Q185 78 205 108V121H165Z" fill="#654c3e"/><path d="M162 134H206L225 194H145Z" fill="#456f91"/><circle cx="442" cy="108" r="17" fill="#c49a78"/><path d="M421 102Q442 73 463 101L469 131H415Z" fill="#7d5a42"/><path d="M420 131H466L485 194H400Z" fill="#a96854"/></template>
</template>
<template v-else-if="art==='budget'">
<rect width="720" height="300" fill="#b7a38e"/><path d="M0 58H720M0 145H720M0 232H720" stroke="#a48f79" stroke-width="3"/>
<rect x="166" y="35" width="350" height="224" rx="8" fill="#456f91" transform="rotate(-4 341 147)"/><path d="M179 45Q270 33 340 55Q421 33 504 45V247Q423 234 340 254Q262 234 179 247Z" fill="#f6eed8" stroke="#a79b83" stroke-width="2"/><path d="M340 55V254" stroke="#b7a38e" stroke-width="3"/>
<g stroke="#9caaac" stroke-width="2"><path v-for="n in 7" :key="n" :d="'M201 '+(72+n*19)+'H315M365 '+(72+n*19)+'H481'"/></g><g fill="#53635e" font-family="monospace" font-size="16"><text x="205" y="82">RENT</text><text x="205" y="120">FOOD</text><text x="205" y="158">BUS</text><text x="369" y="82">SAVE</text><text x="369" y="120">LESSON</text></g><path d="M530 49L554 46 579 209 568 232 551 210Z" fill="#ac5047"/><ellipse cx="96" cy="201" rx="32" ry="11" fill="#e1c893"/><circle cx="95" cy="178" r="28" fill="#d2b375" stroke="#a58a50" stroke-width="3"/>
</template>
<template v-else-if="art==='classroom'">
<rect width="720" height="300" fill="#e5e2d8"/><rect y="216" width="720" height="84" fill="#b5a18e"/><rect x="210" y="20" width="300" height="99" rx="4" fill="#d6e1da" stroke="#53635e" stroke-width="5"/><text x="360" y="61" text-anchor="middle" font-family="Georgia,serif" font-size="20" fill="#53635e">Tell us about your week.</text><path d="M264 81H456" stroke="#8aa5a2" stroke-width="3"/>
<ellipse cx="360" cy="232" rx="245" ry="53" fill="#c6b7a4"/><g v-for="(person,i) in [{x:110,y:141,c:'#456f91'},{x:215,y:173,c:'#a96854'},{x:360,y:185,c:'#6d9279'},{x:505,y:173,c:'#456f91'},{x:610,y:141,c:'#a96854'}]" :key="i"><rect :x="person.x-29" :y="person.y+34" width="58" height="50" rx="4" fill="#77685a"/><path :d="'M'+(person.x-22)+' '+(person.y+83)+'v25m44-25v25'" stroke="#77685a" stroke-width="5"/><circle :cx="person.x" :cy="person.y" r="17" :fill="i%2?'#bf977b':'#c49a78'"/><path :d="'M'+(person.x-23)+' '+(person.y+19)+'h46l11 45h-68z'" :fill="person.c"/></g><circle cx="360" cy="126" r="16" fill="#bf977b"/><path d="M336 146H383L390 181H329Z" fill="#53635e"/><path d="M343 146L306 111" stroke="#bf977b" stroke-width="8" stroke-linecap="round"/>
</template>
<template v-else-if="art==='community'">
<rect width="720" height="300" fill="#e3e4d8"/><rect y="220" width="720" height="80" fill="#b4a18b"/>
<rect x="40" y="28" width="180" height="132" fill="#a4c0bd" stroke="#77685a" stroke-width="5"/><path d="M130 28V160M40 93H220" stroke="#77685a" stroke-width="4"/>
<rect x="425" y="28" width="240" height="116" fill="#ad8a5a"/><g fill="#f5ecd7"><rect x="445" y="45" width="78" height="79" transform="rotate(-4 484 84)"/><rect x="544" y="46" width="100" height="76"/></g><path d="M455 62H510M455 75H510M555 63H632M555 78H632M555 93H616" stroke="#8b9487" stroke-width="3"/>
<ellipse cx="360" cy="216" rx="195" ry="46" fill="#88654b"/><path d="M238 244V298M481 244V298" stroke="#6b5141" stroke-width="10"/>
<g v-for="(x,i) in [178,290,431,548]" :key="x"><circle :cx="x" cy="143" r="18" :fill="i%2?'#bf977b':'#c49a78'"/><path :d="'M'+(x-24)+' 163h48l16 44h-80z'" :fill="['#456f91','#6d9279','#a96854','#53635e'][i]"/></g>
<rect x="302" y="193" width="112" height="40" rx="2" fill="#f6eed8" transform="rotate(-4 358 213)"/><path d="M315 220L346 203 373 224 401 205" fill="none" stroke="#456f91" stroke-width="3"/>
</template>
<template v-else-if="art==='station'">
<rect width="720" height="300" fill="#b5c7cc"/><rect y="220" width="720" height="80" fill="#80949a"/><path d="M0 220H720" stroke="#e9d8a8" stroke-width="7"/>
<rect x="45" y="35" width="275" height="180" fill="#e3e9e1" stroke="#53635e" stroke-width="6"/><rect x="62" y="50" width="241" height="36" fill="#456f91"/><text x="182" y="75" text-anchor="middle" font-size="18" fill="#fff" font-family="sans-serif">BUS ROUTES</text><path d="M80 178L140 126 186 152 260 104M80 120L155 171 215 134 280 181" fill="none" stroke="#6d9279" stroke-width="5"/><g fill="#f6eed8" stroke="#53635e" stroke-width="2"><circle cx="140" cy="126" r="6"/><circle cx="186" cy="152" r="6"/><circle cx="215" cy="134" r="6"/><circle cx="260" cy="104" r="6"/></g>
<g class="motion-bus"><rect x="390" y="93" width="300" height="120" rx="18" fill="#f1e9cc" stroke="#435964" stroke-width="4"/><rect x="410" y="110" width="205" height="54" fill="#7293a3"/><path d="M479 110V164M548 110V164" stroke="#f1e9cc" stroke-width="5"/><circle cx="450" cy="216" r="18" fill="#38444b"/><circle cx="632" cy="216" r="18" fill="#38444b"/></g><circle cx="345" cy="157" r="15" fill="#c49a78"/><path d="M326 177H363L371 240H318Z" fill="#456f91"/><rect x="310" y="191" width="35" height="24" fill="#f6eed8" transform="rotate(-12 327 203)"/>
</template>
<template v-else-if="art==='office'||art==='meeting'||art==='report'">
<rect width="720" height="300" fill="#dce3e1"/><rect y="228" width="720" height="72" fill="#a49f94"/>
<rect x="24" y="18" width="672" height="167" fill="#a4bbc1" stroke="#53635e" stroke-width="6"/><path d="M192 18V185M360 18V185M528 18V185" stroke="#53635e" stroke-width="5"/><path d="M28 160H100V104H142V160H220V78H270V160H376V116H442V160H560V94H625V160H692" fill="#7a929a"/><path d="M0 186H720" stroke="#53635e" stroke-width="6"/>
<template v-if="art==='office'"><path d="M55 213H666V240H55Z" fill="#88654b"/><path d="M84 240V300M634 240V300" stroke="#6b5141" stroke-width="9"/><rect x="248" y="93" width="214" height="127" rx="7" fill="#53635e"/><rect x="259" y="104" width="192" height="103" fill="#f4efdf"/><path d="M275 127H437M275 147H400M275 165H427" stroke="#8a9a9c" stroke-width="4"/><rect x="275" y="181" width="82" height="12" fill="#a96854"/><path d="M355 220V235H322M355 235H389" stroke="#53635e" stroke-width="6"/><rect x="488" y="201" width="29" height="23" rx="4" fill="#456f91"/><path d="M517 205q16 0 8 13h-8" stroke="#456f91" stroke-width="4" fill="none"/></template>
<template v-else-if="art==='meeting'"><ellipse cx="360" cy="224" rx="250" ry="48" fill="#88654b"/><path d="M190 253V300M530 253V300" stroke="#6b5141" stroke-width="10"/><g v-for="(x,i) in [140,270,451,580]" :key="x"><circle :cx="x" cy="143" r="19" :fill="i%2?'#bf977b':'#c49a78'"/><path :d="'M'+(x-27)+' 164h54l13 48h-80z'" :fill="['#456f91','#53635e','#a96854','#6d9279'][i]"/></g><rect x="300" y="186" width="120" height="45" rx="4" fill="#f6eed8"/><path d="M318 219V201M337 219V193M356 219V205M375 219V198M394 219V190" stroke="#6d9279" stroke-width="10"/></template>
<template v-else><path d="M0 200H720V300H0Z" fill="#88654b"/><rect x="164" y="46" width="390" height="230" rx="5" fill="#f6eed8" transform="rotate(-3 359 161)"/><text x="195" y="85" font-family="sans-serif" font-size="18" fill="#53635e">EVIDENCE / ASSUMPTIONS</text><path d="M195 101H522M359 112V253" stroke="#a4b0a5" stroke-width="3"/><path d="M205 224V171M232 224V144M259 224V190M286 224V159M313 224V177" stroke="#6d9279" stroke-width="14"/><path d="M382 133H507M382 154H492M382 175H510M382 197H479M382 218H503" stroke="#8a9a9c" stroke-width="4"/><path d="M584 90L609 87 632 220 621 239 606 220Z" fill="#a96854"/></template>
</template>
<template v-else-if="art==='notebook'">
<rect width="720" height="300" fill="#b7a38e"/><path d="M0 60H720M0 145H720M0 230H720" stroke="#a48f79" stroke-width="3"/>
<rect x="132" y="30" width="440" height="242" rx="9" fill="#456f91" transform="rotate(-3 352 151)"/><path d="M150 43Q244 26 355 51Q448 29 553 43V254Q448 236 355 264Q244 239 150 254Z" fill="#f6eed8" stroke="#a79b83" stroke-width="2"/><path d="M355 51V264" stroke="#b7a38e" stroke-width="3"/>
<text x="175" y="80" font-family="Georgia,serif" font-size="18" fill="#456f91">My first day</text><g stroke="#9caaac" stroke-width="2"><path v-for="n in 7" :key="n" :d="'M175 '+(84+n*20)+'H326M380 '+(60+n*20)+'H526'"/></g>
<path d="M585 64L611 59 638 229 625 251 609 228Z" fill="#a96854"/><rect x="34" y="46" width="90" height="71" rx="4" fill="#eee8dc" transform="rotate(7 79 82)"/><path d="M48 93L73 67 108 95Z" fill="#8aa5a2"/><circle cx="95" cy="64" r="9" fill="#e1c893"/>
</template>
<template v-else-if="art==='empty-chair'">
<rect width="720" height="300" fill="#e5e2d8"/><rect y="218" width="720" height="82" fill="#b5a18e"/><rect x="36" y="24" width="260" height="164" fill="#a4bbc1" stroke="#53635e" stroke-width="6"/><path d="M166 24V188M36 106H296" stroke="#53635e" stroke-width="4"/><path d="M40 177L125 132 203 169 292 115V184H40Z" fill="#809a91"/>
<rect x="345" y="35" width="328" height="102" rx="4" fill="#d6e1da" stroke="#53635e" stroke-width="5"/><path d="M385 72L448 96 514 67 603 96" fill="none" stroke="#456f91" stroke-width="5"/><g fill="#f6eed8" stroke="#53635e" stroke-width="2"><circle cx="448" cy="96" r="6"/><circle cx="514" cy="67" r="6"/></g>
<rect x="104" y="189" width="480" height="21" rx="5" fill="#88654b"/><path d="M129 210V294M557 210V294" stroke="#6b5141" stroke-width="9"/><rect x="319" y="174" width="104" height="24" fill="#f6eed8" transform="rotate(-5 371 186)"/><rect x="186" y="167" width="90" height="30" rx="3" fill="#456f91"/>
<path d="M447 158H519V235H447Z" fill="#d5bf9a" stroke="#77685a" stroke-width="5"/><path d="M443 235H523V254H443Z" fill="#77685a"/><path d="M449 253V293M516 253V293" stroke="#77685a" stroke-width="7"/>
<circle cx="236" cy="133" r="18" fill="#c49a78"/><path d="M211 153H261L275 189H199Z" fill="#6d9279"/>
</template>
<template v-else-if="art==='training'">
<rect width="720" height="300" fill="#e5d9c4"/><rect y="214" width="720" height="86" fill="#8c6a50"/>
<rect x="25" y="32" width="235" height="133" fill="#9db7b9" stroke="#53635e" stroke-width="5"/><path d="M142 32V165M25 97H260" stroke="#53635e" stroke-width="4"/>
<rect x="393" y="34" width="292" height="126" rx="5" fill="#53635e"/><text x="417" y="62" font-family="Georgia,serif" font-size="18" fill="#f6eed8">Morning routine</text><g stroke="#e2ddd0" stroke-width="3"><path d="M421 79H654M421 99H619M421 119H639M421 139H610"/></g>
<path d="M75 193H268V222H75Z" fill="#77685a"/><rect x="97" y="113" width="143" height="81" rx="8" fill="#586b70"/><rect x="114" y="129" width="109" height="38" rx="3" fill="#c5cec8"/><path d="M132 166V184M201 166V184" stroke="#2f454c" stroke-width="8"/>
<g fill="#f6eed8" stroke="#77685a" stroke-width="3"><path d="M290 178H345V216H290Z M345 183Q370 183 362 205H345" fill="#f6eed8"/><path d="M374 181H427V216H374Z M427 187Q448 187 443 204H427" fill="#f6eed8"/></g>
<rect x="467" y="187" width="145" height="93" rx="4" fill="#f6eed8" transform="rotate(-7 539 233)"/><g stroke="#8c9e9c" stroke-width="2"><path d="M489 207H586M486 224H583M484 241H580M482 258H558"/></g><path d="M625 188L636 182 670 263 663 279 650 268Z" fill="#a96854"/>
</template>
<template v-else-if="art==='interview'">
<rect width="720" height="300" fill="#d9dfd8"/><rect y="205" width="720" height="95" fill="#9e826d"/><rect x="32" y="25" width="265" height="142" fill="#a8bfc0" stroke="#53635e" stroke-width="5"/><path d="M164 25V167M32 97H297" stroke="#53635e" stroke-width="4"/>
<rect x="73" y="94" width="302" height="136" rx="9" fill="#53635e"/><rect x="84" y="106" width="280" height="111" fill="#c7d3d0"/><rect x="111" y="123" width="227" height="20" fill="#456f91"/><text x="126" y="138" font-family="Arial,sans-serif" font-size="12" fill="#f6eed8">Career questions</text><g stroke="#849b9b" stroke-width="3"><path d="M116 157H324M116 173H304M116 189H314"/></g><path d="M62 230H386L413 244H40Z" fill="#6d7877"/>
<rect x="440" y="73" width="216" height="190" rx="6" fill="#456f91" transform="rotate(5 548 168)"/><rect x="455" y="83" width="189" height="171" rx="4" fill="#f6eed8"/><text x="470" y="106" font-family="Georgia,serif" font-size="17" fill="#456f91">Work and study</text><g stroke="#9caaac" stroke-width="2"><path d="M470 127H625M470 145H625M470 163H625M470 181H625M470 199H625M470 217H625M548 118V238"/></g><path d="M668 108L680 105 695 231 687 247 677 233Z" fill="#a96854"/>
</template>
<template v-else>
<rect width="720" height="300" fill="#d6bda1"/><rect x="32" y="27" width="312" height="188" rx="4" fill="#8b9fa8" stroke="#766656" stroke-width="7"/><circle cx="269" cy="80" r="31" fill="#f5d396"/><path d="M36 178L103 127 168 177 232 123 340 179V211H36Z" fill="#597781"/><path d="M188 30V214M35 121H342" stroke="#766656" stroke-width="5"/><rect y="244" width="720" height="56" fill="#9c826d"/><ellipse cx="478" cy="248" rx="135" ry="17" fill="#805c44"/><path d="M443 260V300M512 260V300" stroke="#634d40" stroke-width="8"/>
<g fill="#f6eed8"><rect x="398" y="220" width="35" height="22" rx="4"/><rect x="542" y="220" width="35" height="22" rx="4"/></g><path d="M445 232l52-7 29 13-55 9z" fill="#e9e0c7" stroke="#75695b" stroke-width="2"/><path d="M475 229l23 11" stroke="#75695b" stroke-width="1.5"/>
<circle cx="403" cy="161" r="19" fill="#c49a78"/><path d="M386 151Q400 126 422 150L424 166H385Z" fill="#654c3e"/><path d="M380 182H427L439 226H369Z" fill="#a96854"/><circle cx="566" cy="158" r="19" fill="#b38b71"/><path d="M546 148Q564 128 582 147L585 158H546Z" fill="#4f4b44"/><path d="M544 179H590L600 226H532Z" fill="#456f91"/>
</template>
</svg><figcaption>{{caption}}</figcaption></figure>
</template>
<style scoped>
.story-illustration{margin:22px 0 16px}
.story-illustration svg{display:block;width:100%;height:auto;border-radius:12px}
.story-illustration figcaption{font-size:12px;color:#697484;margin-top:7px;font-style:italic}
.motion-rain{animation:rain-fall 2.1s linear infinite}
.motion-canopy{transform-box:fill-box;transform-origin:50% 100%;animation:canopy-sway 6.5s ease-in-out infinite alternate}
.motion-canopy.secondary{animation-delay:-2.8s}
.motion-steam{transform-box:fill-box;transform-origin:50% 100%;animation:steam-rise 3.2s ease-in-out infinite}
.motion-water{animation:water-flow 1.2s linear infinite}
.motion-bus{transform-box:fill-box;transform-origin:center;animation:bus-arrive 7s ease-in-out infinite}
@keyframes rain-fall{from{transform:translateY(-4px)}to{transform:translateY(10px)}}
@keyframes canopy-sway{from{transform:rotate(-1.1deg)}to{transform:rotate(1.1deg)}}
@keyframes steam-rise{0%{opacity:.25;transform:translateY(2px) scaleY(.86)}55%{opacity:.8}100%{opacity:.1;transform:translateY(-8px) scaleY(1.08)}}
@keyframes water-flow{to{stroke-dashoffset:-26}}
@keyframes bus-arrive{0%,100%{transform:translateX(0)}45%,60%{transform:translateX(5px)}}
@media(prefers-reduced-motion:reduce){.motion-rain,.motion-canopy,.motion-steam,.motion-water,.motion-bus{animation:none!important}}
</style>
