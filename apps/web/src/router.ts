import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { buildRouteRecords, type Page } from './route-state';

const loaders={
  home:()=>import('./HomePanel.vue'),
  words:()=>import('./WordsPanel.vue'),
  breadth:()=>import('./WordsPanel.vue'),
  banks:()=>import('./BanksPanel.vue'),
  practice:()=>import('./PracticePanel.vue'),
  story:()=>import('./StoryPanel.vue'),
  reading:()=>import('./ReadingPanel.vue'),
  chat:()=>import('./ChatPanel.vue'),
  spatial:()=>import('./ChallengePanel.vue'),
  life:()=>import('./JourneyPanel.vue'),
  events:()=>import('./LifeEventPanel.vue'),
  explore:()=>import('./GreyhavenNightPanel.vue'),
  progress:()=>import('./ProgressPanel.vue'),
  mission:()=>import('./MissionPanel.vue'),
  cms:()=>import('./StoryCmsPanel.vue'),
  'not-found':()=>import('./NotFoundPanel.vue'),
} satisfies Record<Page|'not-found',()=>Promise<unknown>>;
const routes:RouteRecordRaw[]=buildRouteRecords<(typeof loaders)[keyof typeof loaders]>(loaders);

export const router=createRouter({
  history:createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to,from,savedPosition){
    if(savedPosition)return savedPosition;
    if(to.hash){
      const el=document.getElementById(to.hash.slice(1));
      if(el)return {el};
    }
    if(to.fullPath!==from.fullPath)return {top:0};
  },
});
