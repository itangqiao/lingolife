<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router';
import AppSidebar from './AppSidebar.vue';
import { pageFromName, readPracticeTask, readStoryContext, practiceTaskQuery, routeViewKey, type Page } from './route-state';
import { provideVocabulary } from './vocabulary-state';
import type { PersonalTask } from './personal-daily';
import type { StoryDestination, StoryLevel } from './story-dashboard';

const route=useRoute(),router=useRouter();
const view=computed(()=>pageFromName(route.name));
const {banks,current,refresh,run}=provideVocabulary();
const activePanel=ref<{allowLeave?:()=>boolean}|null>(null);
const storyContext=computed(()=>readStoryContext(route.query));
const reviewWordId=computed(()=>typeof route.query.word==='string'?route.query.word:null);
const personalTask=computed(()=>readPracticeTask(route.query));
const contextKey=computed(()=>routeViewKey(route.name,route.fullPath));

const removeGuard=router.beforeEach((to,from)=>{
  if(to.path===from.path&&JSON.stringify(to.query)===JSON.stringify(from.query))return true;
  if(from.name==='story'||from.name==='cms'||from.name==='breadth'||from.name==='words'||from.name==='chat')return activePanel.value?.allowLeave?.()??true;
  return true;
});
onUnmounted(removeGuard);
onMounted(()=>void run(refresh));

function navigate(page:Page,query:LocationQueryRaw={}){void router.push({name:page,query})}
function openPersonalTask(task:PersonalTask){navigate('practice',practiceTaskQuery(task))}
function openWordReview(word:string){navigate('practice',{word})}
function managePersonalGaps(){navigate('banks',{gaps:'1'})}
function openStory(destination:StoryDestination){navigate('story',{destination})}
function openStoryContext(target:{chapterId:string;level:StoryLevel;destination:'reading'|'role';senseId?:string}){
  navigate('story',{destination:target.destination,chapter:target.chapterId,level:target.level,sense:target.senseId});
}
const refreshSafely=()=>void run(refresh);
const panelProps=computed<Record<string,unknown>>(()=>{
  const bankProps={banks:banks.value,current:current.value};
  switch(view.value){
    case 'home':case 'mission':case 'reading':case 'progress':case 'explore':return bankProps;
    case 'words':case 'breadth':return {banks:banks.value,initialBreadth:view.value==='breadth'};
    case 'practice':return {...bankProps,reviewWordId:reviewWordId.value,initialSenseTask:personalTask.value};
    case 'story':return {banks:banks.value,initialDestination:storyContext.value.destination,initialChapterId:storyContext.value.chapterId,initialLevel:storyContext.value.level,initialSenseId:storyContext.value.senseId};
    case 'life':return {page:'life'};
    default:return {};
  }
});
const panelEvents=computed<Record<string,Function>>(():Record<string,Function>=>{
  switch(view.value){
    case 'home':return {go:navigate,storyGo:openStory,personalTask:openPersonalTask,personalManage:managePersonalGaps};
    case 'words':case 'breadth':return {refresh:refreshSafely,review:openWordReview};
    case 'mission':return {back:()=>navigate('home'),refresh};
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
    <AppSidebar :active="view" />
    <RouterView v-slot="{ Component }">
      <KeepAlive include="BanksPanel">
        <component :is="Component" :key="contextKey" ref="activePanel" v-bind="panelProps" v-on="panelEvents" />
      </KeepAlive>
    </RouterView>
  </div>
</template>
