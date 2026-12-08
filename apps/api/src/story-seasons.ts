import { chapters, chapterRecall, type Chapter, type PublishedLevel } from './story-content';
import { b1Chapters, b2Chapters } from './story-advanced-content';
export const publishedLevels=['A2','B1','B2'] as const;
export const storySeasons:Record<PublishedLevel,{title:string;summary:string;art:string;volumes:{id:number;title:string}[];chapters:Chapter[]}>={
 A2:{title:'A New Beginning',summary:'初到奥克兰，从寻找住处和第一份工作开始，建立自己的生活。',art:'arrival',volumes:[{id:1,title:'第一卷 · The First Week'},{id:2,title:'第二卷 · A Place to Grow'},{id:3,title:'第三卷 · Finding My Voice'}],chapters},
 B1:{title:'Finding My Place',summary:'在奥克兰生活半年后，参与社区志愿服务，用英语帮助新居民，建立新的社会关系。',art:'community',volumes:[{id:1,title:'第一卷 · A City of Strangers'},{id:2,title:'第二卷 · Making Room'}],chapters:b1Chapters},
 B2:{title:'The Turning Point',summary:'进入职场数年后，面对公司重组、客户需求与职业前景的不确定性，在压力中做出选择。',art:'office',volumes:[{id:1,title:'第一卷 · Under Pressure'},{id:2,title:'第二卷 · The Next Step'}],chapters:b2Chapters}
};
export const levelRules:Record<PublishedLevel,{minWords:number;maxWords:number;minTargets:number;maxTargets:number;focus:[number,number,number];rate:number}>={
 A2:{minWords:250,maxWords:450,minTargets:5,maxTargets:8,focus:[3,5,6],rate:.83},
 B1:{minWords:450,maxWords:750,minTargets:8,maxTargets:12,focus:[5,8,10],rate:.92},
 B2:{minWords:750,maxWords:1200,minTargets:10,maxTargets:15,focus:[7,10,12],rate:1}
};
export function isPublishedLevel(level:unknown):level is PublishedLevel{return typeof level==='string'&&publishedLevels.some(l=>l===level)}
export function findStoryChapter(id:string){
 for(const level of publishedLevels){const index=storySeasons[level].chapters.findIndex(c=>c.id===id);if(index>=0)return {level,index,chapter:storySeasons[level].chapters[index]};}
 return null;
}
export function seasonOpening(level:PublishedLevel,index:number,previousChoice:number|null){return index>0&&previousChoice!==null?storySeasons[level].chapters[index-1]?.choices[previousChoice]?.nextOpening||'':''}
export function seasonRecall(level:PublishedLevel,index:number,history:{chapterIndex:number;choice:number}[]){
 if(level==='A2')return chapterRecall(index,history);
 const chosen=(i:number)=>history.find(h=>h.chapterIndex===i)?.choice;
 if(level==='B1'&&index===3){
  const choice=chosen(1);
  return choice===0?'You remember how nervous you were about leading the phone lesson. Now you feel ready to lead part of the final session.':choice===1?'You remember helping visitors in a small practice group. Today you use the same approach to give each person time to speak.':'';
 }
 if(level==='B2'&&index===3){
  const choice=chosen(0);
  const lead=choice===0?'When you agreed to lead the review, you knew you would be responsible for explaining both the good and the difficult results. Today you prepare the report with that promise in mind.':choice===1?'You remember choosing to gather evidence with Alex before accepting the full responsibility. You ask him to review the report with you once more, as agreed.':'';
  const trial=chosen(2);
  const result=trial===0?'Your choice to study one clinic gave you detailed examples of its daily routine. You have no direct comparison with other clinics yet.':trial===1?'The two clinics gave you a useful comparison. Staff in the busier clinic faced more interruptions, so you know that the average time alone cannot explain their experience.':'';
  return [lead,result].filter(Boolean).join(' ');
 }
 if(level==='B1'&&index===5){
  const choice=chosen(3);return choice===0?'You remember accepting a short training session at the café. You want to help Leo, but you also need time for your own learning.':choice===1?'You remember asking to learn from Mia before teaching Leo. Sharing the work has helped you understand how much time training takes.':'';
 }
 if(level==='B2'&&index===5){
  const choice=chosen(3);return choice===0?'You remember asking Claire for clear limits before accepting the new project. Those limits will also matter when you compare the two opportunities.':choice===1?'You remember asking Claire and Alex to include the course in your development plan. You want to know whether the other company can offer similar support.':'';
 }
 return '';
}
export function chapterVolume(level:PublishedLevel,index:number){return Math.floor(index/4)+1}
