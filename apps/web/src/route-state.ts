import type { LocationQuery } from 'vue-router';
import type { PersonalTask } from './personal-daily';
import type { StoryDestination, StoryLevel } from './story-dashboard';

export const pagePaths = {
  home: '/dashboard',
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
    ...Object.entries(pagePaths).filter(([name])=>name!=='story').map(([name,path])=>({name,path,component:components[name as Page]})),
    {path:pagePaths.story,children:[
      {path:':destination('+storyRouteDestinations.join('|')+')?',name:'story',component:components.story},
    ]},
    {path:'/vocabulary/breadth',redirect:(to:{query:LocationQuery;hash:string})=>({name:'sprint',query:to.query,hash:to.hash})},
    {path:'/:pathMatch(.*)*',name:'not-found',component:components['not-found']},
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
  return page==='practice'||page==='story'?JSON.stringify([path,queryIdentity(query)]):page;
}

export function requiresLeaveCheck(name:unknown){
  const page=pageFromName(name);
  return page==='story'||page==='cms'||page==='words'||page==='sprint'||page==='reading-lab'||page==='practice'||page==='banks'||page==='reading';
}

export function needsSharedVocabulary(name:unknown){
  return ['home','words','sprint','banks','practice','story','reading','mission','progress','explore'].includes(pageFromName(name));
}
export function shouldCheckLeave(from:{name?:unknown;path:string;query:Query},to:{name?:unknown;path:string;query:Query}){
  if(!requiresLeaveCheck(from.name))return false;
  if(from.name==='banks'&&to.name==='banks')return false;
  return from.path!==to.path||queryIdentity(from.query)!==queryIdentity(to.query);
}
