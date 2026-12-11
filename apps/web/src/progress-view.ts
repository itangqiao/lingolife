import {growthViewForHash,type GrowthView} from './growth-view.ts';
export const progressTabs=[{id:'overview',label:'概览'},{id:'growth',label:'词汇成长'},{id:'reading',label:'阅读能力'},{id:'memory',label:'记忆复习'},{id:'diagnostics',label:'学习诊断'},{id:'review',label:'学习复盘'}] as const;
export type ProgressTab=typeof progressTabs[number]['id']|'backup';
export type GrowthSection='overview'|'map'|'trend'|'recurrence';
const growthHashes=['#growth-overview','#growth-map','#growth-trend','#growth-reading','#growth-review','#learning-roadmap','#vocabulary-ability','#daily-learning-review','#weekly-learning-review'];
export function progressTabFor(query:Record<string,unknown>,hash:string):ProgressTab{
 if(hash==='#vocabulary-transfer')return 'growth';
 if(growthHashes.includes(hash)){const view=growthViewForHash(hash);return view==='reading'?'reading':view==='review'?'review':'growth'}
 const tab=query.tab;
 if(tab==='activity')return 'review';
 if(tab==='recurrence')return 'growth';
 if(tab==='backup')return 'backup';
 return progressTabs.find(item=>item.id===tab)?.id??'overview';
}
export function growthSectionFor(query:Record<string,unknown>,hash:string):GrowthSection{
 if(hash==='#vocabulary-transfer'||query.tab==='recurrence')return 'recurrence';
 if(growthHashes.includes(hash)){const view=growthViewForHash(hash);return view==='map'||view==='trend'?view:'overview'}
 return query.section==='map'||query.section==='trend'||query.section==='recurrence'?query.section:'overview';
}
export function embeddedGrowthView(tab:ProgressTab,section:GrowthSection):GrowthView|null{
 if(tab==='reading'||tab==='review')return tab;
 if(tab==='growth'&&section!=='recurrence')return section;
 return null;
}
export function legacyGrowthLocation(query:Record<string,unknown>,hash:string){
 const view=growthViewForHash(hash);
 return {tab:view==='reading'?'reading':view==='review'?'review':'growth',section:view==='map'||view==='trend'?view:undefined};
}
