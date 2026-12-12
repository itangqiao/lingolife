import { shallowRef } from 'vue';
import { createRouter, createWebHistory, isNavigationFailure, NavigationFailureType, type RouteLocationNormalized, type RouteRecordRaw, type Router } from 'vue-router';
import { createDelayedPending } from './route-loading';
import { buildRouteRecords, routeViewKey, routeDocumentTitle, legacyReadingTrainingLocation, type Page } from './route-state';
import { navigationError, reportNavigationError } from './navigation-error';
import { resolveScroll, scrollIntent, setExplicitScroll, navigationScrollRequest } from './router-scroll';

const loaders={
  home:()=>import('../features/home/pages/HomePanel.vue'),
  immersion:()=>import('../features/immersion/pages/ImmersionHubPanel.vue'),
  words:()=>import('../features/vocabulary/pages/WordsPanel.vue'),
  sprint:()=>import('../features/vocabulary/pages/WordsPanel.vue'),
  banks:()=>import('../features/wordbooks/pages/BanksPanel.vue'),
  practice:()=>import('../features/training/pages/PracticePanel.vue'),
  story:()=>import('../features/story/pages/StoryPanel.vue'),
  reading:()=>import('../features/reading/pages/ReadingPanel.vue'),
  'reading-lab':()=>import('../features/reading/pages/ReadingLabPage.vue'),
  chat:()=>import('../features/immersion/pages/ChatPanel.vue'),
  spatial:()=>import('../features/immersion/pages/ChallengePanel.vue'),
  life:()=>import('../features/immersion/pages/JourneyPanel.vue'),
  events:()=>import('../features/immersion/pages/LifeEventPanel.vue'),
  explore:()=>import('../features/immersion/pages/GreyhavenNightPanel.vue'),
  progress:()=>import('../features/progress/pages/ProgressPanel.vue'),
  growth:()=>import('../features/progress/pages/VocabularyGrowthPage.vue'),
  mission:()=>import('../features/immersion/pages/MissionPanel.vue'),
  cms:()=>import('../features/studio/pages/StoryCmsPanel.vue'),
  'not-found':()=>import('./NotFoundPanel.vue'),
} satisfies Record<Page|'not-found',()=>Promise<unknown>>;
const routes:RouteRecordRaw[]=buildRouteRecords<(typeof loaders)[keyof typeof loaders]>(loaders);

export const routeLoadingTarget=shallowRef<RouteLocationNormalized|null>(null);
const routeLoading=createDelayedPending<RouteLocationNormalized>(target=>{routeLoadingTarget.value=target});

let scrollGeneration=0;
let cancelPendingScroll: (()=>void)|undefined;
export const router:Router=createRouter({
  history:createWebHistory(import.meta.env.BASE_URL),
  routes,
  async scrollBehavior(to,from,savedPosition){
    cancelPendingScroll?.();
    const generation=++scrollGeneration;
    const contextChanged=routeViewKey(to.name,to.path,to.query)!==routeViewKey(from.name,from.path,from.query);
    const requested=navigationScrollRequest.take(to.fullPath);
    const intent=scrollIntent(to,from,savedPosition??requested,contextChanged);
    let cancelled=false;
    const cancel=()=>{cancelled=true};
    cancelPendingScroll=cancel;
    setExplicitScroll(intent.kind==='anchor'||intent.kind==='history'?to.fullPath:null,
      to.name==='story'&&intent.kind==='history'?cancel:undefined);
    const events=['wheel','touchstart','pointerdown','keydown'] as const;
    for(const event of events)window.addEventListener(event,cancel,{capture:true,passive:true});
    try{
      const position=await resolveScroll(intent,{
        anchor:id=>document.getElementById(id),
        ready:()=>!!document.querySelector('.shell main')&&!document.querySelector('[data-route-loading]'),
        reachable:point=>{
          const root=document.scrollingElement;
          return !!root&&point.top<=Math.max(0,root.scrollHeight-root.clientHeight)+1&&point.left<=Math.max(0,root.scrollWidth-root.clientWidth)+1;
        },
        cancelled:()=>cancelled||generation!==scrollGeneration||router.currentRoute.value.fullPath!==to.fullPath,
        pause:()=>new Promise<void>(resolve=>window.setTimeout(resolve,50)),
      });
      if(cancelled||generation!==scrollGeneration||router.currentRoute.value.fullPath!==to.fullPath)return false;
      if(position&&'el' in position){
        const top=Number.parseFloat(getComputedStyle(position.el).scrollMarginTop)||0;
        return {el:position.el,top};
      }
      return position;
    }finally{
      for(const event of events)window.removeEventListener(event,cancel,true);
      if(cancelPendingScroll===cancel)cancelPendingScroll=undefined;
    }
  },
});

router.beforeEach((to,from)=>{
  cancelPendingScroll?.();
  const legacyTraining=legacyReadingTrainingLocation(to);
  if(legacyTraining)return legacyTraining;
  if(to.name!==from.name||!from.matched.length)routeLoading.start(to);
  else routeLoading.clear();
});
router.onError((error,to)=>{routeLoading.finish(to);reportNavigationError(error)});
router.afterEach((to,_from,failure)=>{
  routeLoading.finish(to,isNavigationFailure(failure,NavigationFailureType.duplicated)&&router.currentRoute.value.fullPath===to.fullPath);
  if(failure)return;
  navigationError.value='';
  document.title=routeDocumentTitle(to.name,to.query,to.params.destination);
});
