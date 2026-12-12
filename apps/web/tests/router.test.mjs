import { test } from 'node:test';
import { readBankFilters, bankFilterQuery } from '../src/features/wordbooks/model/bank-filter-route.ts';
import { homeQuickLinks } from '../src/features/home/model/home-quick-links.ts';
import assert from 'node:assert/strict';
import { createRouter, createMemoryHistory } from 'vue-router';
import { pagePaths, pageFromName, pageMetadata, navigationGroups, vocabularyTabs, readingTabs, legacyReadingTrainingLocation, readVocabularyBankSource, activeNavPage, routeDocumentTitle, routeBreadcrumbs, practiceTaskQuery, readPracticeTask, readStoryContext, buildRouteRecords, routeViewKey, storyLocation, requiresLeaveCheck, needsSharedVocabulary, shouldCheckLeave } from '../src/routes/route-state.ts';

test('module paths are unique and resolve from direct URLs',async()=>{
  const component={render:()=>null};
  const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,component]));
  const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
  assert.equal(new Set(Object.values(pagePaths)).size,Object.keys(pagePaths).length);
  await router.push('/?source=test#entry');
  assert.equal(router.currentRoute.value.name,'home');
  assert.equal(router.currentRoute.value.query.source,'test');
  assert.equal(router.currentRoute.value.hash,'#entry');
  for(const [name,path] of Object.entries(pagePaths)){
    assert.equal(router.resolve(path).name,name);
    assert.equal(pageFromName(name),name);
  }
  assert.equal(router.resolve('/unknown').name,'not-found');
  assert.equal(pageFromName('toString'),'not-found');
});
test('personal practice context survives URL serialization',()=>{
  const task={kind:'quiz',limit:10,senseId:'sense-1',bankId:null,mode:'mixed'};
  assert.deepEqual(readPracticeTask(practiceTaskQuery(task)),task);
  assert.equal(readPracticeTask({kind:'quiz',limit:'0'}),null);
  assert.equal(readPracticeTask({kind:'quiz',limit:['10']}),null);
});
test('story links validate level and destination',()=>{
  assert.deepEqual(readStoryContext({destination:'role',chapter:'c1',level:'B2',sense:'s1'}),{destination:'role',chapterId:'c1',level:'B2',senseId:'s1'});
  assert.deepEqual(readStoryContext({destination:'invalid',level:'C2'}),{destination:'overview',chapterId:null,level:null,senseId:null});
});

test('route keys preserve bank filters and distinguish practice/story contexts',()=>{
  assert.equal(routeViewKey('banks','/wordbooks?gaps=1'),'banks');
  assert.equal(routeViewKey('banks','/wordbooks#bank-management'),'banks');
  assert.equal(routeViewKey('story','/story',{chapter:'1'}),routeViewKey('story','/story',{chapter:'1'}));
  assert.notEqual(routeViewKey('practice','/practice',{word:'a'}),routeViewKey('practice','/practice',{word:'b'}));
});

test('story children resolve and reject unknown destinations',async()=>{
  const component={render:()=>null};
  const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,component]));
  const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
  for(const destination of ['reading','review','listening','topics','usage','role','world','missions']){
    const location=storyLocation(destination,{level:'B2',chapter:'ch-2',sense:'s-1'});
    await router.push(location);
    assert.equal(router.currentRoute.value.path,'/story/'+destination);
    assert.equal(router.currentRoute.value.name,'story');
    const hasContext=destination==='reading'||destination==='role';
    assert.deepEqual(readStoryContext(router.currentRoute.value.query,router.currentRoute.value.params.destination),{destination,level:'B2',chapterId:hasContext?'ch-2':null,senseId:hasContext?'s-1':null});
  }
  await router.push(storyLocation());
  assert.equal(router.currentRoute.value.path,'/story');
  assert.equal(router.resolve('/story/invalid').name,'not-found');
  assert.equal(readStoryContext({destination:'review'}).destination,'review');
  assert.equal(readStoryContext({destination:'review'},'reading').destination,'reading');
  assert.equal(readStoryContext({chapter:'ch-1'}).destination,'reading');
});
test('bank filter query round trips and rejects malformed values',()=>{
  const filters=readBankFilters({scope:'exam:雅思',mastery:'NEW',q:'take off',part:'v.',missing:'1',pos:'verb',quality:'meaning',page:'3'});
  assert.deepEqual(filters,{scope:'exam:雅思',mastery:'NEW',search:'take off',part:'v.',missing:true,pos:'verb',quality:'meaning',page:3});
  assert.deepEqual(readBankFilters(bankFilterQuery(filters)),filters);
  assert.deepEqual(readBankFilters({scope:'unknown',mastery:['NEW'],q:['a','b'],pos:'x',quality:'x',page:'-1'}),readBankFilters({}));
  assert.deepEqual(Object.values(bankFilterQuery(readBankFilters({}))),Array(8).fill(undefined));
  assert.equal(readBankFilters({scope:'bank:abc',page:'2'}).scope,'bank:abc');
  assert.equal(readBankFilters({page:'999999999999999999'}).page,1);
});

test('new vocabulary and information acquisition modules have direct links',async()=>{
  const component={render:()=>null};
  const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,component]));
  const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
  for(const [name,path] of [['sprint','/vocabulary/sprint'],['reading-lab','/stories/lab'],['growth','/progress/growth']]){
    await router.push(path);
    assert.equal(router.currentRoute.value.name,name==='growth'?'progress':name);
    if(name==='growth')assert.equal(router.currentRoute.value.query.tab,'growth');
    assert.equal(pageFromName(name),name);
  }
  assert.equal(routeViewKey('words','/vocabulary'),routeViewKey('sprint','/vocabulary/sprint'));
  for(const name of ['words','sprint','reading-lab','story','cms','chat'])assert.equal(requiresLeaveCheck(name),true);
  assert.equal(requiresLeaveCheck('growth'),false);
});
test('unrelated chapter parameters and malformed task limits are ignored',()=>{
  assert.deepEqual(readStoryContext({chapter:'c',sense:'s'},'review'),{destination:'review',chapterId:null,senseId:null,level:null});
  assert.equal(readPracticeTask({kind:'review',limit:'1e1'}),null);
  assert.equal(readPracticeTask({kind:'review',limit:' 10'}),null);
});

test('shared data is required before mounting practice and vocabulary panels',()=>{
  for(const page of ['home','practice','banks','words','sprint','reading','story','progress','mission','explore'])assert.equal(needsSharedVocabulary(page),true);
  for(const page of ['cms','chat','not-found','reading-lab'])assert.equal(needsSharedVocabulary(page),false);
});
test('guard protects practice context changes without blocking local bank filters',()=>{
  const path=(name,path,query={})=>({name,path,query});
  assert.equal(shouldCheckLeave(path('banks','/wordbooks',{q:'x'}),path('banks','/wordbooks',{q:'y'})),false);
  assert.equal(shouldCheckLeave(path('practice','/practice',{word:'a'}),path('practice','/practice',{word:'b'})),true);
  assert.equal(shouldCheckLeave(path('story','/story/reading',{chapter:'a'}),path('story','/story/reading',{chapter:'a'})),false);
  for(const name of ['practice','banks','reading','reading-lab'])assert.equal(shouldCheckLeave(path(name,'/a'),path('home','/dashboard')),true);
});

test('equivalent query URLs retain the mounted session and skip exit confirmation',async()=>{
  const component={render:()=>null};
  const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,component]));
  const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
  const key=route=>routeViewKey(route.name,route.path,route.query);
  const first=router.resolve('/practice?word=take+off&kind=review&limit=10');
  const reordered=router.resolve('/practice?limit=10&kind=review&word=take%20off#answer');
  assert.equal(key(first),key(reordered));
  assert.equal(shouldCheckLeave(first,reordered),false);
  const changed=router.resolve('/practice?word=take+off&kind=review&limit=20');
  assert.notEqual(key(first),key(changed));
  assert.equal(shouldCheckLeave(first,changed),true);
  const chapter=router.resolve('/story/reading?chapter=a&level=B1');
  const other=router.resolve('/story/reading?level=B1&chapter=b');
  assert.notEqual(key(chapter),key(other));
  assert.equal(shouldCheckLeave(chapter,other),true);
  const absent=router.resolve('/practice?bank');
  const empty=router.resolve('/practice?bank=');
  assert.notEqual(key(absent),key(empty));
  assert.equal(shouldCheckLeave(absent,empty),true);
  const a=router.resolve('/practice?word=a&word=b');
  const b=router.resolve('/practice?word=b&word=a');
  assert.notEqual(key(a),key(b));
  assert.equal(shouldCheckLeave(a,b),true);
});


test('legacy breadth path redirects to the canonical sprint route and preserves query and hash',async()=>{
 const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,{render:()=>null}]));
 const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
 await router.push('/vocabulary/breadth?source=test#details');
 assert.equal(router.currentRoute.value.name,'sprint');
 assert.equal(router.currentRoute.value.fullPath,'/vocabulary/sprint?source=test#details');
 assert.equal(routeViewKey('words','/vocabulary'),routeViewKey(router.currentRoute.value.name,router.currentRoute.value.path));
});


test('navigation metadata covers all routes and displays each visible page once',async()=>{
 const pages=Object.keys(pagePaths);
 assert.deepEqual(Object.keys(pageMetadata).sort(),pages.sort());
 const visible=navigationGroups.flatMap(group=>group.items.map(item=>item.page));
 assert.equal(new Set(visible).size,visible.length);
 assert.deepEqual([...visible,'mission','growth','sprint','banks','reading-lab','story','reading','chat','spatial','life','events','explore'].sort(),pages);
 assert.equal(visible.includes('growth'),false);
 assert.equal(visible.filter(page=>page==='progress').length,1);
 assert.equal(activeNavPage('mission'),'practice');
 assert.equal(activeNavPage('sprint'),'words');
 assert.equal(activeNavPage('banks'),'words');
 assert.deepEqual(vocabularyTabs.map(item=>item.page),['words','sprint','banks']);
 assert.equal(activeNavPage('unknown'),'not-found');
 const components=Object.fromEntries([...pages,'not-found'].map(name=>[name,{render:()=>null}]));
 const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
 for(const page of pages){const route=router.resolve(pagePaths[page]);assert.equal(route.meta.title,pageMetadata[page].title);assert.equal(!!route.meta.guard,requiresLeaveCheck(page));assert.equal(!!route.meta.shared,needsSharedVocabulary(page));}
 assert.equal(router.resolve('/unavailable').meta.title,'页面未找到');
});

test('document titles resolve story destinations and exclude arbitrary query text',()=>{
 assert.equal(routeDocumentTitle('sprint',{q:'secret'}),'万词速览 · LingoLife');
 assert.equal(routeDocumentTitle('story',{level:'B1',chapter:'chapter-1'},'reading'),'英语人生工作台 · 主线故事 · B1 · LingoLife');
 assert.equal(routeDocumentTitle('story',{destination:'missions',level:'C2'}),'英语人生工作台 · 任务成就 · LingoLife');
 assert.equal(routeDocumentTitle('unknown'),'页面未找到 · LingoLife');
});


test('breadcrumbs keep independent navigation highlights and safe parent context',async()=>{
 const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,{render:()=>null}]));
 const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
 for(const [page,parent] of [['growth','progress'],['reading-lab','immersion'],['sprint','words'],['mission','practice']]){
  const items=routeBreadcrumbs(page);
  assert.equal(router.resolve(items[0].to).name,parent);
  assert.equal(items.at(-1).to,undefined);
 }
 const chapter=routeBreadcrumbs('story',{chapter:'private-id',sense:'private-sense',level:'B1'},'reading');
 assert.deepEqual(chapter.map(item=>item.label),['沉浸学习','英语人生工作台','主线故事','当前章节']);
 assert.equal(router.resolve(chapter[0].to).fullPath,'/immersion');
 assert.equal(router.resolve(chapter[1].to).fullPath,'/story?level=B1');
 assert.equal(router.resolve(chapter[2].to).fullPath,'/story/reading?level=B1');
 assert.deepEqual(routeBreadcrumbs('home'),[]);
 assert.deepEqual(routeBreadcrumbs('not-found'),[]);
 assert.equal(activeNavPage('growth'),'progress');
 assert.equal(activeNavPage('story'),'immersion');
 assert.equal(activeNavPage('reading'),'immersion');
 assert.equal(activeNavPage('reading-lab'),'immersion');
 assert.equal(activeNavPage('chat'),'immersion');
 assert.equal(activeNavPage('life'),'immersion');
 assert.equal(activeNavPage('events'),'immersion');
 assert.equal(activeNavPage('spatial'),'immersion');
 assert.equal(activeNavPage('explore'),'immersion');
 assert.equal(requiresLeaveCheck('mission'),true);
 assert.equal(requiresLeaveCheck('events'),true);
 assert.equal(requiresLeaveCheck('spatial'),true);
 assert.equal(shouldCheckLeave({name:'events',path:'/events',query:{}},{name:'practice',path:'/practice',query:{}}),true);
 assert.equal(shouldCheckLeave({name:'spatial',path:'/directions',query:{}},{name:'practice',path:'/practice',query:{}}),true);
});

test('legacy growth URLs and named links retain query, anchor and canonical progress context',async()=>{
 const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,{render:()=>null}]));
 const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
 for(const [hash,tab,section] of [['#growth-overview','growth',undefined],['#growth-map','growth','map'],['#vocabulary-ability','growth','map'],['#growth-trend','growth','trend'],['#learning-roadmap','growth',undefined],['#growth-reading','reading',undefined],['#daily-learning-review','review',undefined],['#weekly-learning-review','review',undefined],['#growth-review','review',undefined]]){
  await router.push({name:'growth',query:{source:'legacy'},hash});
  const route=router.currentRoute.value;
  assert.equal(route.path,'/progress');assert.equal(route.name,'progress');assert.equal(route.hash,hash);
  assert.equal(route.query.tab,tab);assert.equal(route.query.section,section);assert.equal(route.query.source,'legacy');
  assert.equal(activeNavPage(route.name),'progress');assert.equal(routeViewKey(route.name,route.path,route.query),'progress');
 }
});

test('vocabulary tabs share a navigation parent while keeping direct routes and live batch identity',()=>{
 assert.equal(navigationGroups.find(g=>g.title==='词汇与训练').items.find(i=>i.page==='words').label,'词汇中心');
 assert.equal(routeViewKey('words','/vocabulary'),routeViewKey('sprint','/vocabulary/sprint'));
 assert.equal(readVocabularyBankSource('bank:a',[{id:'a'}]),'bank:a');
 assert.equal(readVocabularyBankSource('bank:missing',[{id:'a'}]),null);
 assert.equal(readVocabularyBankSource(['bank:a'],[{id:'a'}]),null);
 assert.equal(shouldCheckLeave({name:'sprint',path:'/vocabulary/sprint',query:{}},{name:'banks',path:'/wordbooks',query:{}}),true);
});

test('immersive learning consolidates navigation while preserving direct routes and breadcrumbs',async()=>{
 const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,{render:()=>null}]));
 const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
 assert.deepEqual(navigationGroups.find(group=>group.title==='沉浸学习').items.map(item=>item.page),['immersion']);
 assert.deepEqual(routeBreadcrumbs('mission').map(item=>item.label),['练习中心','自由造句']);
 assert.deepEqual(routeBreadcrumbs('events').map(item=>item.label),['沉浸学习','情境应对']);
 assert.deepEqual(routeBreadcrumbs('reading-lab').map(item=>item.label),['沉浸学习','阅读中心','信息获取训练']);
 assert.deepEqual(routeBreadcrumbs('story',{},'world').map(item=>item.label),['沉浸学习','英语人生工作台','开放世界']);
 for(const [path,name] of [['/immersion','immersion'],['/simulation','life'],['/events','events'],['/directions','spatial'],['/explore','explore'],['/conversation','chat'],['/stories','reading'],['/story/world','story']]){
  await router.push(path);assert.equal(router.currentRoute.value.name,name,path);
  assert.equal(activeNavPage(router.currentRoute.value.name),'immersion',path);
 }
 await router.push('/mission');assert.equal(router.currentRoute.value.name,'mission');assert.equal(activeNavPage('mission'),'practice');
});
test('reading center shares one sidebar entry and preserves canonical training links',async()=>{
 const components=Object.fromEntries([...Object.keys(pagePaths),'not-found'].map(name=>[name,{render:()=>null}]));
 const router=createRouter({history:createMemoryHistory(),routes:buildRouteRecords(components)});
 router.beforeEach(to=>legacyReadingTrainingLocation(to)??undefined);
 assert.equal(activeNavPage('reading-lab'),'immersion');
 assert.deepEqual(readingTabs.map(item=>item.page),['reading','reading-lab']);
 const visible=navigationGroups.flatMap(group=>group.items.map(item=>item.page));
 assert.deepEqual(navigationGroups.find(group=>group.title==='沉浸学习').items.map(item=>item.page),['immersion']);
 assert.equal(visible.includes('reading'),false);
 assert.equal(visible.includes('reading-lab'),false);
 await router.push('/stories?targets=alpha&level=A2&unopened=1#reading-lab');
 assert.equal(router.currentRoute.value.fullPath,'/stories/lab?targets=alpha&level=A2&unopened=1#reading-lab');
 await router.push('/stories?document=doc-a#reading-preview');
 assert.equal(router.currentRoute.value.fullPath,'/stories?document=doc-a#reading-preview');
 await router.push('/stories/lab?targets=beta');
 assert.equal(router.currentRoute.value.fullPath,'/stories/lab?targets=beta');
 assert.equal(shouldCheckLeave({name:'reading',path:'/stories',query:{}},{name:'reading-lab',path:'/stories/lab',query:{}}),true);
});

test('home shortcuts point to primary learning modules and keep legacy simulation out of the main path',()=>{
 const byLabel=new Map(homeQuickLinks.map(item=>[item.label,item]));
 assert.equal(byLabel.get('英语人生')?.page,'story');
 assert.equal(byLabel.get('情境应对')?.page,'events');
 assert.equal(byLabel.get('阅读中心')?.page,'reading');
 assert.equal(byLabel.get('英语对话')?.page,'chat');
 assert.equal(byLabel.get('自由造句')?.page,'mission');
 assert.equal(byLabel.has('人生模拟'),false);
 assert.equal(byLabel.has('人生事件'),false);
 assert.deepEqual(homeQuickLinks.map(item=>item.page),['reading','chat','mission','story','events','progress']);
});
