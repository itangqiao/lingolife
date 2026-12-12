<script setup lang="ts">
import LoadingSkeleton from './components/LoadingSkeleton.vue';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router';
import AppSidebar from './layouts/AppSidebar.vue';
import { navigationError } from './routes/navigation-error';
import { routeLoadingTarget } from './routes/router';
import { pageFromName, readPracticeTask, readStoryContext, practiceTaskQuery, routeViewKey, storyLocation, shouldCheckLeave, needsSharedVocabulary, type Page } from './routes/route-state';
import { provideVocabulary } from './features/vocabulary/store/vocabulary-state';
import type { PersonalTask } from './features/learning/model/personal-daily';
import type { StoryDestination, StoryLevel } from './features/story/model/story-dashboard';

const route=useRoute(),router=useRouter();
const view=computed(()=>pageFromName(route.name));
const {banks,current,refresh,run,loaded,error:sharedError,busy:sharedBusy}=provideVocabulary();
const waitingForVocabulary=computed(()=>needsSharedVocabulary(route.name)&&!loaded.value);
const initialRoutePending=computed(()=>route.matched.length===0);
const skeletonPage=computed(()=>initialRoutePending.value
  ?pageFromName(routeLoadingTarget.value?.name??router.resolve(router.options.history.location).name??'home')
  :view.value);
const skeletonLayout=computed(()=>{
  switch(skeletonPage.value){
    case 'home':case 'progress':case 'growth':return 'dashboard';
    case 'words':case 'banks':case 'cms':return 'list';
    case 'sprint':case 'practice':case 'mission':return 'word';
    case 'story':case 'reading':case 'reading-lab':return 'reader';
    case 'chat':return 'chat';
    default:return 'cards';
  }
});
const activePanel=ref<{allowLeave?:(next:Page|'not-found')=>boolean;hasUnsavedWork?:()=>boolean}|null>(null);
const storyContext=computed(()=>readStoryContext(route.query,route.params.destination));
const reviewWordId=computed(()=>typeof route.query.word==='string'?route.query.word:null);
const personalTask=computed(()=>readPracticeTask(route.query));
const contextKey=computed(()=>routeViewKey(route.name,route.path,route.query));

const removeGuard=router.beforeEach((to,from)=>{
  if(shouldCheckLeave(from,to))return activePanel.value?.allowLeave?.(pageFromName(to.name))??true;
  return true;
});
function beforeUnload(event:BeforeUnloadEvent){
  if(activePanel.value?.hasUnsavedWork?.()){event.preventDefault();event.returnValue=''}
}
function retryVocabulary(){void run(refresh)}
onMounted(()=>{window.addEventListener('beforeunload',beforeUnload);retryVocabulary()});
onUnmounted(()=>{removeGuard();window.removeEventListener('beforeunload',beforeUnload)});

function navigate(page:Page,query:LocationQueryRaw={}){void router.push(page==='story'?storyLocation():{name:page,query}).catch(()=>{})}
function openPersonalTask(task:PersonalTask){navigate('practice',practiceTaskQuery(task))}
function openWordReview(word:string){navigate('practice',{word})}
function managePersonalGaps(){navigate('banks',{gaps:'1'})}
function openStory(destination:StoryDestination){void router.push(storyLocation(destination)).catch(()=>{})}
function openStoryContext(target:{chapterId:string;level:StoryLevel;destination:'reading'|'role';senseId?:string}){
  void router.push(storyLocation(target.destination,{chapter:target.chapterId,level:target.level,sense:target.senseId})).catch(()=>{});
}
const refreshSafely=()=>void run(refresh);
function reloadPage(){window.location.reload()}
const panelProps=computed<Record<string,unknown>>(()=>{
  const bankProps={banks:banks.value,current:current.value};
  switch(view.value){
    case 'home':case 'mission':case 'reading':case 'progress':case 'explore':return bankProps;
    case 'words':case 'sprint':return {banks:banks.value};
    case 'practice':return {...bankProps,reviewWordId:reviewWordId.value,initialSenseTask:personalTask.value};
    case 'story':return {banks:banks.value,initialDestination:storyContext.value.destination,initialChapterId:storyContext.value.chapterId,initialLevel:storyContext.value.level,initialSenseId:storyContext.value.senseId};
    case 'life':return {page:'life'};
    default:return {};
  }
});
const panelEvents=computed<Record<string,Function>>(():Record<string,Function>=>{
  switch(view.value){
    case 'home':return {go:navigate,storyGo:openStory,personalTask:openPersonalTask,personalManage:managePersonalGaps};
    case 'words':case 'sprint':return {refresh:refreshSafely,review:openWordReview};
    case 'reading-lab':return {refresh:refreshSafely};
    case 'mission':return {back:()=>navigate('practice'),refresh};
    case 'practice':return {refresh:refreshSafely};
    case 'reading':return {refresh};
    case 'story':return {saved:refreshSafely};
    case 'explore':return {review:openWordReview};
    case 'progress':return {go:navigate,task:openPersonalTask,story:openStoryContext};
    default:return {};
  }
});
</script>

<template>
  <div class="shell">
    <AppSidebar :active="skeletonPage" />
    <aside v-if="navigationError&&!initialRoutePending" class="route-error panel" role="alert"><h2>页面加载失败</h2><p>{{navigationError}}</p><div class="row"><button type="button" @click="reloadPage">重新加载</button><button type="button" class="quiet" @click="navigationError=''">关闭提示</button></div></aside>
    <main v-if="initialRoutePending" data-route-loading><section v-if="navigationError" class="panel" role="alert"><h2>页面加载失败</h2><p>{{navigationError}}</p><button type="button" @click="reloadPage">重新加载</button></section><LoadingSkeleton v-else :layout="skeletonLayout" page /></main>
    <main v-else-if="waitingForVocabulary" data-route-loading><section v-if="sharedError" class="panel" role="alert"><h2>学习数据加载失败</h2><p>{{sharedError}}</p><button type="button" :disabled="sharedBusy" @click="retryVocabulary">重新读取</button></section><LoadingSkeleton v-else :layout="skeletonLayout" page /></main>
    <div v-if="routeLoadingTarget&&!initialRoutePending&&!waitingForVocabulary" class="route-transition-skeleton"><LoadingSkeleton layout="lines" :rows="2" label="正在打开页面" /></div>
    <RouterView v-slot="{ Component }">
      <KeepAlive include="BanksPanel">
        <component v-if="Component&&!waitingForVocabulary&&!initialRoutePending" :is="Component" :key="contextKey" ref="activePanel" v-bind="panelProps" v-on="panelEvents" />
      </KeepAlive>
    </RouterView>
  </div>
</template>

<style scoped>
.route-transition-skeleton{position:fixed;right:20px;top:12px;width:clamp(120px,20vw,210px);padding:12px 16px;background:#fff;border:1px solid #e3e7ee;border-radius:10px;box-shadow:0 4px 18px #15223c16;z-index:70;pointer-events:none}
@media(max-width:800px){.route-transition-skeleton{top:72px;right:12px}}
.route-error{position:fixed;right:16px;bottom:16px;z-index:1000;max-width:min(420px,calc(100vw - 32px));box-shadow:0 8px 36px #15223c33;overflow-wrap:anywhere}
</style>
