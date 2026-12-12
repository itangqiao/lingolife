export const levels = ['A2','B1','B2'] as const;
export type Level = typeof levels[number];
type Clue = { text:string; question:string; options:[string,string,string]; correct:number; hint:string; word:string; meaning:string };
export const sites = [
  {id:'station',name:'旧车站',en:'Old Station',x:20,y:68,icon:'I'},
  {id:'cafe',name:'钟楼咖啡馆',en:'Clocktower Café',x:49,y:28,icon:'II'},
  {id:'archive',name:'市政档案馆',en:'City Archive',x:80,y:65,icon:'III'}
] as const;
export const clues:Record<Level,Clue[]> = {
 A2:[
 {text:'The last train left at six. A woman in a blue coat gave me a letter. She asked me to take it to the café near the clock tower.',question:'Where should the letter go?',options:['The station','The café','The library'],correct:1,hint:'take it to 表示把它带到某处。',word:'near',meaning:'prep. 在……附近'},
 {text:'The woman came here yesterday. She left a small key under the clock. The key opens a box at the city archive.',question:'What did she leave under the clock?',options:['A key','A letter','A ticket'],correct:0,hint:'left 是 leave 的过去式，此处表示留下。',word:'under',meaning:'prep. 在……下方'},
 {text:'The box is almost empty. There is only a note inside. It says: “Meet me by the river at eight. Bring the letter.”',question:'When is the meeting?',options:['At six','At seven','At eight'],correct:2,hint:'at + 时间表示具体时刻。',word:'empty',meaning:'adj. 空的'}
 ],
 B1:[
 {text:'I was about to close the ticket office when a woman handed me a sealed envelope. She insisted that it be delivered to the café beside the clock tower before anyone opened it.',question:'What did the woman ask the clerk to do?',options:['Open the envelope immediately','Deliver it unopened to the café','Leave it at the ticket office'],correct:1,hint:'sealed 与 before anyone opened it 表示保持信封密封。',word:'deliver',meaning:'v. 递送'},
 {text:'The café owner remembers her well. Instead of collecting the envelope herself, the visitor left a key beneath the clock and said that it belonged to a locked box in the city archive.',question:'What connects the café to the archive?',options:['A key to a box','The café owner’s ticket','An unopened window'],correct:0,hint:'belong to 在这里说明钥匙的归属。',word:'beneath',meaning:'prep. 在……下方'},
 {text:'The box contains no documents, only a brief message asking the person carrying the envelope to meet the sender by the river at eight. She wants the exchange to remain private.',question:'When should the person meet the sender?',options:['At six','At seven','At eight'],correct:2,hint:'asking ... to meet 指示下一步行动。',word:'exchange',meaning:'n. 交换'}
 ],
 B2:[
 {text:'Shortly before the ticket office closed, a woman entrusted a sealed envelope to the clerk, requesting that it reach the café adjacent to the clock tower intact. Her instructions ruled out any inspection of its contents en route.',question:'Which instruction is essential?',options:['Inspect the contents en route','Keep the envelope sealed until delivery at the café','Retain the envelope at the station'],correct:1,hint:'intact 与 ruled out any inspection 共同限定了递送条件。',word:'entrust',meaning:'v. 委托'},
 {text:'The café proprietor recalled that the visitor had deliberately concealed a key beneath the clock. The visitor explained that it provided access to a deposit box in the municipal archive, but declined to disclose why.',question:'What can be established from this account?',options:['The key opens an archive box','The proprietor knows the visitor’s motive','The visitor destroyed the box'],correct:0,hint:'declined to disclose 表示动机仍未知。',word:'conceal',meaning:'v. 隐藏'},
 {text:'Rather than the anticipated documents, the deposit box contained a discreet invitation: the bearer of the envelope was to rendezvous by the river at eight. The wording suggested that confidentiality was a priority.',question:'Which detail is explicitly stated?',options:['The sender’s identity','The contents of the envelope','The meeting time is eight'],correct:2,hint:'区分文本直接陈述的信息与推断。',word:'confidentiality',meaning:'n. 保密性'}
 ]
};
export type Save={solved:number[];attempts:number;finished:boolean};
export function fresh():Save{return {solved:[],attempts:0,finished:false}}
export function loadSave(raw:string|null):Save{
 try{const s=JSON.parse(raw??'null');if(!s||!Array.isArray(s.solved)||!Number.isSafeInteger(s.attempts)||s.attempts<0)return fresh();
 const solved=[...new Set<number>(s.solved.filter((n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<3))];
 return {solved,attempts:Math.max(s.attempts,solved.length),finished:s.finished===true&&solved.length===3}}catch{return fresh()}
}
export function answer(s:Save,level:Level,index:number,choice:number):Save{
 const clue=clues[level][index];if(!clue||s.finished||s.solved.includes(index)||!Number.isInteger(choice)||choice<0||choice>=clue.options.length)return s;
 return {...s,attempts:s.attempts+1,solved:choice===clue.correct?[...s.solved,index]:s.solved}
}
export function finish(s:Save,choice:number):Save{return s.solved.length===3&&!s.finished&&choice===1?{...s,finished:true}:s}
