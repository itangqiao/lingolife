import type { LocationQuery } from 'vue-router';
import type { PersonalTask } from './personal-daily';
import type { StoryDestination, StoryLevel } from './story-dashboard';

export const pagePaths = {
  home: '/dashboard',
  words: '/vocabulary',
  banks: '/wordbooks',
  practice: '/practice',
  story: '/story',
  reading: '/stories',
  chat: '/conversation',
  spatial: '/directions',
  life: '/simulation',
  events: '/events',
  explore: '/explore',
  progress: '/progress',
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
  const destination=text(pathDestination)??text(query.destination), level=text(query.level);
  return {
    destination: storyRouteDestinations.includes(destination as StoryDestination)?destination as StoryDestination:!destination&&text(query.chapter)?'reading' as const:'overview' as const,
    level: levels.includes(level as StoryLevel)?level as StoryLevel:null,
    chapterId: text(query.chapter),
    senseId: text(query.sense),
  };
}
export function storyLocation(destination:StoryDestination='overview', context:{level?:StoryLevel|null;chapter?:string|null;sense?:string|null}={}){
  return {
    name:'story' as const,
    params:{destination:destination==='overview'?'':destination},
    query:{level:context.level??undefined,chapter:context.chapter??undefined,sense:context.sense??undefined},
  };
}
export function practiceTaskQuery(task: PersonalTask) {
  return {kind:task.kind,limit:String(task.limit),sense:task.senseId,bank:task.bankId,mode:task.mode};
}
export function readPracticeTask(query: Query): PersonalTask | null {
  const kind=query.kind, limit=typeof query.limit==='string'?Number(query.limit):NaN;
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
    {path:'/:pathMatch(.*)*',name:'not-found',component:components['not-found']},
  ];
}
// Only practice/story depend on mount-time query parameters. A hash jump never resets a panel.
export function routeViewKey(name:unknown,fullPath:string){
  const page=pageFromName(name);
  return page==='practice'||page==='story'?fullPath.split('#')[0]:page;
}
