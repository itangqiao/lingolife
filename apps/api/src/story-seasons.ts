import { chapters, chapterRecall, type Chapter, type PublishedLevel } from './story-content';
import { b1Chapters, b2Chapters } from './story-advanced-content';
export const publishedLevels=['A2','B1','B2'] as const;
export const storySeasons:Record<PublishedLevel,{title:string;summary:string;art:string;volumes:{id:number;title:string}[];chapters:Chapter[]}>={
 A2:{title:'A New Beginning',summary:'初到奥克兰，从寻找住处和第一份工作开始，建立自己的生活。',art:'arrival',volumes:[{id:1,title:'第一卷 · The First Week'},{id:2,title:'第二卷 · A Place to Grow'}],chapters},
 B1:{title:'Finding My Place',summary:'在奥克兰生活半年后，参与社区志愿服务，用英语帮助新居民，建立新的社会关系。',art:'community',volumes:[{id:1,title:'第一卷 · A City of Strangers'}],chapters:b1Chapters},
 B2:{title:'The Turning Point',summary:'进入职场数年后，面对公司重组、客户需求与职业前景的不确定性，在压力中做出选择。',art:'office',volumes:[{id:1,title:'第一卷 · Under Pressure'}],chapters:b2Chapters}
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
export function seasonRecall(level:PublishedLevel,index:number,history:{chapterIndex:number;choice:number}[]){return level==='A2'?chapterRecall(index,history):''}
export function chapterVolume(level:PublishedLevel,index:number){return level==='A2'&&index>=4?2:1}
