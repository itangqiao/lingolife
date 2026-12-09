import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { buildRouteRecords, type Page } from './route-state';
import { navigationError, reportNavigationError } from './navigation-error';

const loaders={
  home:()=>import('./HomePanel.vue'),
  words:()=>import('./WordsPanel.vue'),
  sprint:()=>import('./WordsPanel.vue'),
  banks:()=>import('./BanksPanel.vue'),
  practice:()=>import('./PracticePanel.vue'),
  story:()=>import('./StoryPanel.vue'),
  reading:()=>import('./ReadingPanel.vue'),
  'reading-lab':()=>import('./ReadingLabPage.vue'),
  chat:()=>import('./ChatPanel.vue'),
  spatial:()=>import('./ChallengePanel.vue'),
  life:()=>import('./JourneyPanel.vue'),
  events:()=>import('./LifeEventPanel.vue'),
  explore:()=>import('./GreyhavenNightPanel.vue'),
  progress:()=>import('./ProgressPanel.vue'),
  growth:()=>import('./VocabularyGrowthPage.vue'),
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
    if(to.name==='banks'&&from.name==='banks'&&to.hash===from.hash)return;
    if(to.hash){
      const el=document.getElementById(to.hash.slice(1));
      if(el)return {el};
    }
    if(to.fullPath!==from.fullPath)return {top:0};
  },
});

router.onError(reportNavigationError);
router.afterEach((_to,_from,failure)=>{if(!failure)navigationError.value=''});
