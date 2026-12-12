import { shallowRef } from 'vue';
import { createRouter, createWebHistory, isNavigationFailure, NavigationFailureType, type RouteLocationNormalized, type RouteRecordRaw, type Router } from 'vue-router';
import { createDelayedPending } from './route-loading';
import { buildRouteRecords, routeViewKey, routeDocumentTitle, legacyReadingTrainingLocation, type Page } from './route-state';
import { navigationError, reportNavigationError } from './navigation-error';
import { resolveScroll, scrollIntent, setExplicitScroll, navigationScrollRequest } from './router-scroll';

const loaders={
  home:()=>import('./HomePanel.vue'),
  immersion:()=>import('./ImmersionHubPanel.vue'),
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
