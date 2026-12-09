export type Choice={line:string;zh:string;reaction:string;zhReaction:string;trust:number;resolve:number;expression:'guarded'|'soft'|'angry'};
export type Scene={place:string;time:string;name:string;age:number;role:string;theme:string;action:string;actionZh:string;dialogue:string;zh:string;word:string;meaning:string;choices:Choice[]};
export const scenes:Scene[]=[
 {place:'黑鸢酒馆',time:'22:10',name:'Vesper',age:29,role:'酒馆合伙人',theme:'吸引 / 利益',action:'She crosses her legs, sets down her glass and studies your face.',actionZh:'她翘起腿，放下酒杯，端详着你的脸。',dialogue:'You look like someone who can keep a secret. I need a partner, and I hate wasting time. Tell me what you really want.',zh:'你看起来像个能保守秘密的人。我需要一个合作伙伴，最讨厌浪费时间。告诉我你真正想要什么。',word:'partner',meaning:'n. 合作伙伴',choices:[
 {line:'I want your trust. The money can wait.',zh:'我想得到你的信任。钱可以等等。',reaction:'She gives a brief smile. “Careful. I might take you seriously.”',zhReaction:'她微微一笑：“小心，我可能会当真。”',trust:2,resolve:0,expression:'soft'},
 {line:'I want a fair deal. Don’t play games with me.',zh:'我想要公平交易。别跟我耍花招。',reaction:'She leans back. “Good. At least you have a spine.”',zhReaction:'她向后一靠：“很好，至少你有骨气。”',trust:1,resolve:2,expression:'guarded'},
 {line:'You’re charming, but I don’t owe you anything.',zh:'你很有魅力，但我不欠你什么。',reaction:'She raises an eyebrow. “Fair enough. Your choice.”',zhReaction:'她挑眉：“有道理。你自己决定。”',trust:0,resolve:2,expression:'guarded'}]},
 {place:'雨夜后巷',time:'23:05',name:'Silas',age:37,role:'前安保队长',theme:'威胁 / 忠诚',action:'He clenches his jaw. A bottle breaks somewhere behind him.',actionZh:'他咬紧牙关。身后某处传来玻璃瓶碎裂的声音。',dialogue:'Someone sold me out. Now the whole damn district wants my head. Vesper says you can help. Is she right?',zh:'有人出卖了我。现在整个该死的街区都想要我的命。维斯珀说你能帮忙。她说得对吗？',word:'sell out',meaning:'phr. v. 出卖',choices:[
 {line:'I’ll hear you out, but I won’t hurt anyone for you.',zh:'我会听你说完，但我不会为了你伤害任何人。',reaction:'He lowers his voice. “That’s more than most people offer.”',zhReaction:'他压低声音：“这已经比大多数人愿意做的多了。”',trust:2,resolve:1,expression:'soft'},
 {line:'Back off. I’m not part of your fight.',zh:'退后。我不参与这场争斗。',reaction:'He takes a step back. “Fine. I heard you.”',zhReaction:'他后退一步：“行，我听明白了。”',trust:0,resolve:2,expression:'guarded'},
 {line:'Stop threatening me and tell me what happened.',zh:'别威胁我，告诉我发生了什么。',reaction:'He exhales sharply. “All right. Someone lied.”',zhReaction:'他猛地呼出一口气：“好吧。有人撒谎了。”',trust:1,resolve:2,expression:'angry'}]},
 {place:'钟楼顶层',time:'00:20',name:'Vesper',age:29,role:'酒馆合伙人',theme:'吸引 / 边界 / 代价',action:'She takes off her coat, rests it on the chair and meets your eyes.',actionZh:'她脱下外套搭在椅背上，迎上你的目光。',dialogue:'I could leave this city tomorrow. Part of me wants you to come with me. But I need an honest answer, even if it hurts.',zh:'我明天就可以离开这座城市。我有点希望你和我一起走。但我需要一个诚实的回答，即使它会让我受伤。',word:'honest',meaning:'adj. 诚实的',choices:[
 {line:'I’d like to stay with you tonight. Is that what you want too?',zh:'今晚我想和你待在一起。你也愿意吗？',reaction:'She nods and offers her hand. “Yes. Let’s take our time.”',zhReaction:'她点头，伸出手：“愿意。我们慢慢来。”',trust:2,resolve:0,expression:'soft'},
 {line:'I care about you, but I need time to decide.',zh:'我在乎你，但我需要时间考虑。',reaction:'She looks away for a moment. “I can respect that.”',zhReaction:'她移开视线片刻：“我尊重你的决定。”',trust:2,resolve:1,expression:'guarded'},
 {line:'I’m staying. I have my own life to build.',zh:'我会留下。我有自己的人生要建立。',reaction:'She gives a tired smile. “Then make it a good one.”',zhReaction:'她疲惫地笑了笑：“那就好好过。”',trust:1,resolve:2,expression:'soft'}]}
];
export type NightSave={choices:number[]};
export function loadNight(raw:string|null):NightSave{
 try{const p=JSON.parse(raw??'null');if(!Array.isArray(p?.choices))return {choices:[]};const choices:number[]=[];for(const [i,v] of p.choices.entries()){if(!scenes[i]||!Number.isInteger(v)||v<0||v>=scenes[i].choices.length)break;choices.push(v)}return {choices}}catch{return {choices:[]}}
}
export function chooseNight(s:NightSave,index:number):NightSave{const scene=scenes[s.choices.length];if(!scene||!Number.isInteger(index)||index<0||index>=scene.choices.length)return s;return {choices:[...s.choices,index]}}
export function relationship(s:NightSave){return s.choices.reduce((a,c,i)=>{const v=scenes[i]?.choices[c];if(v){a.resolve+=v.resolve;if(scenes[i].name==='Vesper')a.vesper+=v.trust;else a.silas+=v.trust}return a},{vesper:0,silas:0,resolve:0})}
export function ending(s:NightSave){if(s.choices.length!==scenes.length)return null;return ['临时同盟：两人决定再相处一段时间。','保留距离：两人约定给彼此时间。','各自的道路：你选择留在灰港。'][s.choices[2]]}
