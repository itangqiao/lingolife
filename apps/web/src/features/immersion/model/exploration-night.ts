import { Compiler, Story } from 'inkjs/full';
export type Choice={line:string;zh:string;reaction:string;zhReaction:string;trust:number;resolve:number;expression:'guarded'|'soft'|'angry'};
export const sceneIds=['black-kite','rain-alley','private-lounge','clocktower'] as const;
export type SceneId=typeof sceneIds[number];
export type Scene={id:SceneId;place:string;time:string;name:string;age:number;role:string;theme:string;action:string;actionZh:string;dialogue:string;zh:string;word:string;meaning:string;choices:Choice[]};
export const cast=[
 {id:'vesper',name:'Vesper Marlowe',age:29,role:'黑鸢酒馆合伙人',publicFace:'精明、优雅、擅长谈判',privateDrive:'想摆脱旧债与灰港的控制，渴望有人理解她的真实处境',voice:'语速从容，句子简短，讽刺中带着试探',boundary:'尊重坦诚与自主选择，拒绝被控制'},
 {id:'silas',name:'Silas Mercer',age:37,role:'前安保队长',publicFace:'沉默、警觉、行动果断',privateDrive:'试图查清出卖自己的内鬼，同时保护曾经的同事',voice:'低沉直接，压力越大越克制',boundary:'拒绝牵连无辜者'},
 {id:'dahlia',name:'Dahlia Cross',age:32,role:'俱乐部歌手与掮客',publicFace:'迷人、机敏、善于读懂他人',privateDrive:'曾资助 Vesper 离开灰港，如今想得到一个交代',voice:'轻声、犀利，善用反问',boundary:'拒绝被当作交易筹码'}
];
export const scenes:Scene[]=[
 {id:'black-kite',place:'黑鸢酒馆',time:'22:10',name:'Vesper',age:29,role:'酒馆合伙人',theme:'吸引 / 利益',action:'She crosses her legs, sets down her glass and studies your face.',actionZh:'她翘起腿，放下酒杯，端详着你的脸。',dialogue:'You look like someone who can keep a secret. I need a partner, and I hate wasting time. Tell me what you really want.',zh:'你看起来像个能保守秘密的人。我需要一个合作伙伴，最讨厌浪费时间。告诉我你真正想要什么。',word:'partner',meaning:'n. 合作伙伴',choices:[
 {line:'I want your trust. The money can wait.',zh:'我想得到你的信任。钱可以等等。',reaction:'She gives a brief smile. “Careful. I might take you seriously.”',zhReaction:'她微微一笑：“小心，我可能会当真。”',trust:2,resolve:0,expression:'soft'},
 {line:'I want a fair deal. Don’t play games with me.',zh:'我想要公平交易。别跟我耍花招。',reaction:'She leans back. “Good. At least you have a spine.”',zhReaction:'她向后一靠：“很好，至少你有骨气。”',trust:1,resolve:2,expression:'guarded'},
 {line:'You’re charming, but I don’t owe you anything.',zh:'你很有魅力，但我不欠你什么。',reaction:'She raises an eyebrow. “Fair enough. Your choice.”',zhReaction:'她挑眉：“有道理。你自己决定。”',trust:0,resolve:2,expression:'guarded'}]},
 {id:'rain-alley',place:'雨夜后巷',time:'23:05',name:'Silas',age:37,role:'前安保队长',theme:'威胁 / 忠诚',action:'He clenches his jaw. A bottle breaks somewhere behind him.',actionZh:'他咬紧牙关。身后某处传来玻璃瓶碎裂的声音。',dialogue:'Someone sold me out. Now the whole damn district wants my head. Vesper says you can help. Is she right?',zh:'有人出卖了我。现在整个该死的街区都想要我的命。维斯珀说你能帮忙。她说得对吗？',word:'district',meaning:'n. 地区',choices:[
 {line:'I’ll hear you out, but I won’t hurt anyone for you.',zh:'我会听你说完，但我不会为了你伤害任何人。',reaction:'He lowers his voice. “That’s more than most people offer.”',zhReaction:'他压低声音：“这已经比大多数人愿意做的多了。”',trust:2,resolve:1,expression:'soft'},
 {line:'Back off. I’m not part of your fight.',zh:'退后。我不参与这场争斗。',reaction:'He takes a step back. “Fine. I heard you.”',zhReaction:'他后退一步：“行，我听明白了。”',trust:0,resolve:2,expression:'guarded'},
 {line:'Stop threatening me and tell me what happened.',zh:'别威胁我，告诉我发生了什么。',reaction:'He exhales sharply. “All right. Someone lied.”',zhReaction:'他猛地呼出一口气：“好吧。有人撒谎了。”',trust:1,resolve:2,expression:'angry'}]},
 {id:'private-lounge',place:'黑鸢私人包厢',time:'23:48',name:'Dahlia',age:32,role:'俱乐部歌手与掮客',theme:'忠诚 / 背叛 / 代价',action:'She rests one hand on the piano and watches you in the mirror. Her smile fades before she turns around.',actionZh:'她一只手搭在钢琴上，从镜子里注视着你。转过身时，笑容已经消失。',dialogue:'Vesper tells people she wants a clean escape. She never tells them who paid for the ticket. I did. Three years ago. Now she wants to leave me holding the debt.',zh:'维斯珀告诉别人，她想干干净净地离开。她从来不说是谁付了那张船票的钱。是我，三年前。现在她想把债留给我。',word:'debt',meaning:'n. 债务',choices:[
 {line:'You deserve an honest answer from her.',zh:'你应该得到她坦诚的答复。',reaction:'Dahlia studies you, then gives a slow nod. “At least you understand the word deserve.”',zhReaction:'达莉娅打量着你，缓缓点头：“至少你懂得什么叫应得。”',trust:2,resolve:1,expression:'soft'},
 {line:'I won’t take sides until I hear both stories.',zh:'在听完双方的说法之前，我不会站队。',reaction:'She lets out a quiet laugh. “A rare habit in this city.”',zhReaction:'她轻声笑了：“在这座城市里，这种习惯很罕见。”',trust:1,resolve:2,expression:'guarded'},
 {line:'If you want leverage, tell me the price.',zh:'如果你想要筹码，就告诉我代价。',reaction:'Her smile returns, colder this time. “Now we’re speaking the same language.”',zhReaction:'她重新露出笑容，这次却冷了几分：“现在我们说的是同一种语言了。”',trust:0,resolve:2,expression:'angry'}]},
 {id:'clocktower',place:'钟楼顶层',time:'00:20',name:'Vesper',age:29,role:'酒馆合伙人',theme:'吸引 / 边界 / 代价',action:'She takes off her coat, rests it on the chair and meets your eyes.',actionZh:'她脱下外套搭在椅背上，迎上你的目光。',dialogue:'I could leave this city tomorrow. Part of me wants you to come with me. But I need an honest answer, even if it hurts.',zh:'我明天就可以离开这座城市。我有点希望你和我一起走。但我需要一个诚实的回答，即使它会让我受伤。',word:'honest',meaning:'adj. 诚实的',choices:[
 {line:'I’d like to stay with you tonight. Is that what you want too?',zh:'今晚我想和你待在一起。你也愿意吗？',reaction:'She nods and offers her hand. “Yes. Let’s take our time.”',zhReaction:'她点头，伸出手：“愿意。我们慢慢来。”',trust:2,resolve:0,expression:'soft'},
 {line:'I care about you, but I need time to decide.',zh:'我在乎你，但我需要时间考虑。',reaction:'She looks away for a moment. “I can respect that.”',zhReaction:'她移开视线片刻：“我尊重你的决定。”',trust:2,resolve:1,expression:'guarded'},
 {line:'I’m staying. I have my own life to build.',zh:'我会留下。我有自己的人生要建立。',reaction:'She gives a tired smile. “Then make it a good one.”',zhReaction:'她疲惫地笑了笑：“那就好好过。”',trust:1,resolve:2,expression:'soft'}]}
];
export type NightSave={choices:number[]};
export function loadNight(raw:string|null):NightSave{
 try{const p=JSON.parse(raw??'null');if(!Array.isArray(p?.choices))return {choices:[]};const choices:number[]=[];for(const [i,v] of p.choices.entries()){if(!scenes[i]||!Number.isInteger(v)||v<0||v>=scenes[i].choices.length)break;choices.push(v)}return {choices}}catch{return {choices:[]}}
}
// Versioned storage prevents an inserted scene from silently reinterpreting old choices.
export function encodeNight(s:NightSave):string{
 return JSON.stringify({version:2,history:s.choices.map((choice,i)=>({scene:scenes[i]?.id,choice}))});
}
export function restoreNight(current:string|null,legacy:string|null):{state:NightSave;ambiguous:boolean}{
 if(current!==null){
  try{
   const p=JSON.parse(current);const choices:number[]=[];
   if(p?.version!==2||!Array.isArray(p.history))return {state:{choices},ambiguous:false};
   for(const [i,item] of p.history.entries()){
    const scene=scenes[i];
    if(!scene||item?.scene!==scene.id||!Number.isInteger(item.choice)||item.choice<0||item.choice>=scene.choices.length)break;
    choices.push(item.choice);
   }
   return {state:{choices},ambiguous:false};
  }catch{return {state:{choices:[]},ambiguous:false}}
 }
 const state=loadNight(legacy);
 // Three entries could mean the old finale or the newly inserted lounge.
 // Preserve the original v1 key and replay the two unambiguous scenes.
 return state.choices.length===3?{state:{choices:state.choices.slice(0,2)},ambiguous:true}:{state,ambiguous:false};
}
// Ink owns branching, character variables and the narrative cursor. The compact
// choice history remains the stable save format, so existing v1 saves can replay.
const contexts = [
  ['Vesper folds the agreement and puts it away. “Trust, then. Let’s see what that costs.”','Vesper writes the terms on a napkin. “I respect a hard bargain.”','Vesper keeps the money on her side of the table. “Independence has a price.”'],
  ['Silas told you his side of the story. Vesper seems relieved.','Vesper heard that you refused to get involved. She respects the distance.','Silas reported the argument. Vesper watches you more carefully now.'],
  ['Dahlia expects you to ask Vesper about the debt.','Dahlia is willing to wait while you hear both sides.','Dahlia has made it clear that she expects a price.']
];
const endingLabels=['坦诚后的同行：Vesper 与你决定一起离开灰港。','未解的旧债：你选择靠近 Vesper，但 Dahlia 的事仍悬而未决。','克制的约定：你们决定给彼此时间。','各自的道路：你选择建立自己的生活。'];
const endingDetails=[
 'Vesper opens the balcony door. Dahlia has agreed to settle the old debt. For the first time, leaving Greyhaven feels possible.',
 'Vesper takes your hand, but the old debt remains between the two women. Tomorrow will demand another conversation.',
 'The clock strikes one. Vesper leaves a note with her number and walks down the stairs alone.',
 'You watch the lights across the harbor. Tomorrow you will decide what kind of life to build here.'
];
// Content is trusted, versioned source (not user input). A stable choice order
// is part of the versioned save contract.
export function nightInkSource():string{
 const lines=['VAR vesper = 0','VAR silas = 0','VAR dahlia = 0','VAR resolve = 0','VAR last_pick = -1','VAR outcome = -1','-> episode_0'];
 for(const [i,scene] of scenes.entries()){
  lines.push('=== episode_'+i+' ===');
  if(i>0)for(const [j,context] of contexts[i-1].entries())lines.push('{last_pick == '+j+': '+context+'}');
  for(const [j,choice] of scene.choices.entries()){
   const actor=scene.name==='Vesper'?'vesper':scene.name==='Dahlia'?'dahlia':'silas';
   lines.push('* ['+choice.line+']','  ~ '+actor+' += '+choice.trust,'  ~ resolve += '+choice.resolve,'  ~ last_pick = '+j);
   if(i===scenes.length-1){if(j===0)lines.push('  ~ outcome = 0','  {dahlia >= 2: -> ending_0}','  ~ outcome = 1','  -> ending_1');else if(j===1)lines.push('  ~ outcome = 2','  -> ending_2');else lines.push('  ~ outcome = 3','  -> ending_3');}
   else lines.push('  -> episode_'+(i+1));
  }
 }
 for(const [i,detail] of endingDetails.entries())lines.push('=== ending_'+i+' ===',detail,'-> END');
 return lines.join('\n');
}
let compiled:string|undefined;
function newStory():Story{
 if(!compiled){
  const json=new Compiler(nightInkSource()).Compile().ToJson();
  if(typeof json!=='string')throw new Error('Ink compilation did not produce JSON');
  compiled=json;
 }
 return new Story(compiled);
}
function replay(s:NightSave){
 const story=newStory();
 let context=story.ContinueMaximally().trim();
 for(const choice of s.choices){
  if(!Number.isInteger(choice)||choice<0||choice>=story.currentChoices.length)break;
  story.ChooseChoiceIndex(choice);context=story.ContinueMaximally().trim();
 }
 return {story,context};
}
export function availableNightChoices(s:NightSave):string[]{return replay(s).story.currentChoices.map(c=>c.text.trim())}
export function nightContext(s:NightSave):string{return replay(s).context}
export function chooseNight(s:NightSave,index:number):NightSave{
 const {story}=replay(s);
 if(!Number.isInteger(index)||index<0||index>=story.currentChoices.length)return s;
 story.ChooseChoiceIndex(index);story.ContinueMaximally();
 return {choices:[...s.choices,index]};
}
export function relationship(s:NightSave){
 const v=replay(s).story.variablesState;
 return {vesper:Number(v.$('vesper')),silas:Number(v.$('silas')),dahlia:Number(v.$('dahlia')),resolve:Number(v.$('resolve'))};
}
export function ending(s:NightSave){if(s.choices.length!==scenes.length)return null;const outcome=Number(replay(s).story.variablesState.$('outcome'));return endingLabels[outcome]??null}
