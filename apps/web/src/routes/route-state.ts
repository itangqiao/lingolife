import type { LocationQuery, RouteLocationRaw } from 'vue-router';
import type { PersonalTask } from '../features/learning/model/personal-daily';
import {legacyGrowthLocation} from '../features/progress/model/progress-view.ts';
import { storyDestinations, type StoryDestination, type StoryLevel } from '../features/story/model/story-dashboard.ts';

export const pagePaths = {
  home: '/dashboard',
  immersion: '/immersion',
  words: '/vocabulary',
  sprint: '/vocabulary/sprint',
  banks: '/wordbooks',
  practice: '/practice',
  story: '/story',
  reading: '/stories',
  'reading-lab': '/stories/lab',
  chat: '/conversation',
  spatial: '/directions',
  life: '/simulation',
  events: '/events',
  explore: '/explore',
  progress: '/progress',
  growth: '/progress/growth',
  mission: '/mission',
  cms: '/cms',
} as const;
export type Page = keyof typeof pagePaths;
const navGroupTitles=['学习概览','词汇与训练','沉浸学习','内容管理'] as const;
type NavGroup=typeof navGroupTitles[number];
type NavIcon='home'|'chart'|'words'|'bank'|'practice'|'book'|'chat'|'compass'|'life';
type PageMetadata={title:string;group?:NavGroup;icon?:NavIcon;navParent?:Page;breadcrumbParent?:Page;guard?:boolean;shared?:boolean};
export const pageMetadata:Record<Page,PageMetadata>={
  home:{title:'学习首页',group:'学习概览',icon:'home',shared:true},
  immersion:{title:'沉浸学习',group:'沉浸学习',icon:'book'},
  story:{title:'英语人生工作台',navParent:'immersion',breadcrumbParent:'immersion',guard:true,shared:true},
  progress:{title:'学习进度',group:'学习概览',icon:'chart',shared:true},
  growth:{title:'词汇成长',navParent:'progress',breadcrumbParent:'progress'},
  words:{title:'词汇中心',group:'词汇与训练',icon:'words',guard:true,shared:true},
  sprint:{title:'万词速览',navParent:'words',breadcrumbParent:'words',guard:true,shared:true},
  banks:{title:'目标词库',navParent:'words',breadcrumbParent:'words',guard:true,shared:true},
  practice:{title:'练习中心',group:'词汇与训练',icon:'practice',guard:true,shared:true},
  reading:{title:'阅读中心',navParent:'immersion',breadcrumbParent:'immersion',guard:true,shared:true},
  'reading-lab':{title:'信息获取训练',navParent:'reading',breadcrumbParent:'reading',guard:true},
  chat:{title:'英语对话',navParent:'immersion',breadcrumbParent:'immersion',guard:true},
  spatial:{title:'闯关挑战',navParent:'immersion',breadcrumbParent:'immersion',guard:true},
  life:{title:'经典人生模拟',navParent:'immersion',breadcrumbParent:'immersion'},
  events:{title:'情境应对',navParent:'immersion',breadcrumbParent:'immersion',guard:true},
  explore:{title:'灰港夜话 · 实验',navParent:'immersion',breadcrumbParent:'immersion',shared:true},
  cms:{title:'内容工作台',group:'内容管理',icon:'practice',guard:true},
  mission:{title:'自由造句',navParent:'practice',breadcrumbParent:'practice',guard:true,shared:true},
};
export const vocabularyTabs = [
  {page:'words',label:'词汇总表'},
  {page:'sprint',label:'万词速览'},
  {page:'banks',label:'目标词库'},
] as const;
export const readingTabs = [
  {page:'reading',label:'分级阅读'},
  {page:'reading-lab',label:'信息获取训练'},
] as const;
// Old in-page training links converge on the standalone training route.
// Keep query (including assessment/target filters) and anchor intact.
export function legacyReadingTrainingLocation(to:{name?:unknown;query:LocationQuery;hash:string}):RouteLocationRaw|null{
  return to.name==='reading'&&to.hash==='#reading-lab'?{name:'reading-lab',query:to.query,hash:to.hash}:null;
}
export function readVocabularyBankSource(source:unknown,banks:readonly {id:string}[]){
  return typeof source==='string'&&banks.some(bank=>'bank:'+bank.id===source)?source:null;
}
const notFoundMetadata:PageMetadata={title:'页面未找到'};
export function getPageMetadata(name:unknown):PageMetadata{
  const page=pageFromName(name);
  return page==='not-found'?notFoundMetadata:pageMetadata[page];
}
export function activeNavPage(name:unknown):Page|'not-found'{
  let page=pageFromName(name);
  while(page!=='not-found'){
    const parent=getPageMetadata(page).navParent;
    if(!parent)break;
    page=parent;
  }
  return page;
}
export const navigationGroups=navGroupTitles.map(title=>({
  title,
  items:(Object.keys(pageMetadata) as Page[]).flatMap(page=>{
    const meta=pageMetadata[page];
    return meta.group===title&&meta.icon?[{page,label:meta.title,icon:meta.icon}]:[];
  }),
}));
export function pageFromName(name: unknown): Page | 'not-found' {
  return typeof name==='string'&&Object.hasOwn(pagePaths,name)?name as Page:'not-found';
}
type Query = Record<string, unknown>;
const text = (value:unknown) => typeof value==='string'&&value.length>0?value:null;
export const storyRouteDestinations: readonly StoryDestination[]=['overview','reading','review','listening','topics','usage','role','world','missions'];
const levels: readonly StoryLevel[]=['A2','B1','B2'];
export function readStoryContext(query: Query, pathDestination?:unknown) {
  const requested=text(pathDestination)??text(query.destination), level=text(query.level);
  const destination:StoryDestination=storyRouteDestinations.includes(requested as StoryDestination)?requested as StoryDestination:!requested&&text(query.chapter)?'reading':'overview';
  const hasChapterContext=destination==='reading'||destination==='role';
  return {
    destination,
    level: levels.includes(level as StoryLevel)?level as StoryLevel:null,
    chapterId: hasChapterContext?text(query.chapter):null,
    senseId: hasChapterContext?text(query.sense):null,
  };
}
type Breadcrumb={label:string;to?:RouteLocationRaw};
export function routeBreadcrumbs(name:unknown,query:Query={},destination?:unknown):Breadcrumb[]{
  const page=pageFromName(name);
  const meta=getPageMetadata(page);
  const ancestors:Page[]=[];
  let parent=meta.breadcrumbParent??meta.navParent;
  while(parent){
    ancestors.unshift(parent);
    const parentMeta=getPageMetadata(parent);
    parent=parentMeta.breadcrumbParent??parentMeta.navParent;
  }
  const prefix=ancestors.map(ancestor=>({label:getPageMetadata(ancestor).title,to:{name:ancestor} as RouteLocationRaw}));
  if(page==='story'){
    const context=readStoryContext(query,destination);
    if(context.destination!=='overview'){
      const section=storyDestinations.find(item=>item.id===context.destination)!.title;
      const overview=storyLocation('overview',{level:context.level});
      if(context.destination==='reading'&&context.chapterId){
        return [...prefix,{label:meta.title,to:overview},{label:section,to:storyLocation('reading',{level:context.level})},{label:'当前章节'}];
      }
      return [...prefix,{label:meta.title,to:overview},{label:section}];
    }
  }
  return ancestors.length?[...prefix,{label:meta.title}]:[];
}
export function routeDocumentTitle(name:unknown,query:Query={},destination?:unknown){
  const meta=getPageMetadata(name);
  if(name==='story'){
    const context=readStoryContext(query,destination);
    const section=storyDestinations.find(item=>item.id===context.destination)?.title;
    return [meta.title,section,context.level,'LingoLife'].filter(Boolean).join(' · ');
  }
  return meta.title+' · LingoLife';
}
export function storyLocation(destination:StoryDestination='overview', context:{level?:StoryLevel|null;chapter?:string|null;sense?:string|null}={}){
  const hasChapterContext=destination==='reading'||destination==='role';
  return {
    name:'story' as const,
    params:{destination:destination==='overview'?'':destination},
    query:{level:context.level??undefined,chapter:hasChapterContext?context.chapter??undefined:undefined,sense:hasChapterContext?context.sense??undefined:undefined},
  };
}
export function practiceTaskQuery(task: PersonalTask) {
  return {kind:task.kind,limit:String(task.limit),sense:task.senseId,bank:task.bankId,mode:task.mode};
}
export function readPracticeTask(query: Query): PersonalTask | null {
  const kind=query.kind, limit=typeof query.limit==='string'&&/^[1-9]\d{0,2}$/.test(query.limit)?Number(query.limit):NaN;
  if((kind!=='review'&&kind!=='quiz')||!Number.isSafeInteger(limit)||limit<1||limit>100)return null;
  const task:PersonalTask={kind,limit};
  const sense=text(query.sense),bank=text(query.bank),mode=query.mode;
  if(sense)task.senseId=sense;
  if(bank||query.bank===null)task.bankId=bank;
  if(mode==='meaning'||mode==='blank'||mode==='mixed')task.mode=mode;
  return task;
}

export function buildRouteRecords<T>(components:Record<Page|'not-found',T>){
  return [
    {path:'/',redirect:(to:{query:LocationQuery;hash:string})=>({name:'home',query:to.query,hash:to.hash})},
    ...Object.entries(pagePaths).filter(([name])=>name!=='story'&&name!=='growth').map(([name,path])=>({name,path,component:components[name as Page],meta:pageMetadata[name as Page]})),
    {name:'growth',path:pagePaths.growth,meta:pageMetadata.growth,redirect:(to:{query:LocationQuery;hash:string})=>({name:'progress',query:{...to.query,...legacyGrowthLocation(to.query,to.hash)},hash:to.hash})},
    {path:pagePaths.story,children:[
      {path:':destination('+storyRouteDestinations.join('|')+')?',name:'story',component:components.story,meta:pageMetadata.story},
    ]},
    {path:'/vocabulary/breadth',redirect:(to:{query:LocationQuery;hash:string})=>({name:'sprint',query:to.query,hash:to.hash})},
    {path:'/:pathMatch(.*)*',name:'not-found',component:components['not-found'],meta:notFoundMetadata},
  ];
}
// Use the decoded query for both the component identity and navigation guard.
// Reordering query keys or changing their URL encoding must not destroy a live session.
// Array value order and null vs empty string remain significant.
function queryIdentity(query:Query){
  return JSON.stringify(Object.keys(query).sort().map(key=>[key,query[key]]));
}
export function routeViewKey(name:unknown,path:string,query:Query={}){
  const page=pageFromName(name);
  if(page==='words'||page==='sprint')return 'words';
  return page==='practice'||page==='story'||page==='reading-lab'?JSON.stringify([path,queryIdentity(query)]):page;
}

export function requiresLeaveCheck(name:unknown){
  return !!getPageMetadata(name).guard;
}

export function needsSharedVocabulary(name:unknown){
  return !!getPageMetadata(name).shared;
}
export function shouldCheckLeave(from:{name?:unknown;path:string;query:Query},to:{name?:unknown;path:string;query:Query}){
  if(!requiresLeaveCheck(from.name))return false;
  if(from.name==='banks'&&to.name==='banks')return false;
  return from.path!==to.path||queryIdentity(from.query)!==queryIdentity(to.query);
}
