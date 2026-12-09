<script setup lang="ts">
import { ref } from 'vue';
import { storyLocation, type Page } from './route-state';
const props=defineProps<{active:Page|'not-found'}>();
const open=ref(false);
const groups=[
{title:'学习概览',items:[{page:'home',label:'学习首页',icon:'home'},{page:'story',label:'英语人生工作台',icon:'book'},{page:'progress',label:'学习进度',icon:'chart'},{page:'growth',label:'万词成长',icon:'chart'}]},
{title:'词汇与训练',items:[{page:'words',label:'我的词汇',icon:'words'},{page:'sprint',label:'万词速览',icon:'words'},{page:'banks',label:'目标词库',icon:'bank'},{page:'practice',label:'练习中心',icon:'practice'}]},
{title:'沉浸学习',items:[{page:'reading',label:'故事阅读',icon:'book'},{page:'reading-lab',label:'信息获取训练',icon:'practice'},{page:'chat',label:'英语对话',icon:'chat'},{page:'spatial',label:'闯关挑战',icon:'compass'},{page:'life',label:'人生模拟',icon:'life'},{page:'events',label:'人生事件',icon:'compass'},{page:'explore',label:'灰港夜话 · 实验',icon:'compass'}]},
{title:'内容管理',items:[{page:'cms',label:'内容工作台',icon:'practice'}]}
] as const;
const paths:Record<string,string[]>={home:['M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'],chart:['M4 4v16h16','M8 15l4-4 4 2 4-6'],words:['M3 5h7','M6.5 5v2c0 4-1.5 6-4 8','M5 9c1 2 2.5 3.5 5 5','M12 20l5-12 5 12','M14 16h6'],bank:['M3 5h5v15H3z','M10 5h5v15h-5z','m17 6 3-.8 4 14.5-3 .8z'],practice:['M9 5H5a2 2 0 0 0-2 2v13a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V7a2 2 0 0 0-2-2h-4','M9 3h6v5H9z','m8 15 3 3 5-6'],book:['M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-2-1-6-2-10 1z','M12 5v15'],chat:['M20 10a8 8 0 0 1-8 8H7l-4 3 1-6a8 8 0 1 1 16-5z','M8 10h8','M8 13h5'],compass:['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z','m16 8-2.5 5.5L8 16l2.5-5.5z'],life:['M12 20c-4-3-9-6.5-9-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 4.5-5 8-9 11z']};
</script>
<template>
<aside class="app-sidebar"><div class="sidebar-top">
<RouterLink :to="{name:'home'}" class="brand brand-button" aria-label="LingoLife · 学习首页" @click="open=false">
<svg viewBox="0 0 48 48" width="36" height="36" fill="none" aria-hidden="true"><rect x="1" y="1" width="46" height="46" rx="14" fill="#5268D8"/><path d="M10 13.5c5-1.6 10 .3 14 4.8 4-4.5 9-6.4 14-4.8V31c-5.6-.8-10.3 1-14 5-3.7-4-8.4-5.8-14-5V13.5Z" fill="#fff"/><path d="M24 19v16M15 20c3 .4 5 1.7 6 3M15 25c3 .4 5 1.7 6 3" stroke="#5268D8" stroke-width="1.6" stroke-linecap="round"/><path d="M28 10h9a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4h-4l-4 3v-3h-1a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4Z" fill="#F6C47D" stroke="#5268D8" stroke-width="1.5"/><path d="M29 16h7m-3.5-3v6" stroke="#384B9B" stroke-width="1.7" stroke-linecap="round"/></svg>
<span class="brand-word">Lingo<span>Life</span></span></RouterLink>
<button type="button" class="mobile-menu quiet" aria-label="切换导航菜单" :aria-expanded="open" aria-controls="app-navigation" @click="open=!open"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path :d="open?'M5 5l14 14M19 5 5 19':'M4 6h16M4 12h16M4 18h16'"/></svg></button></div>
<nav id="app-navigation" class="sidebar-content" :class="{open}" aria-label="主要导航"><section v-for="group in groups" :key="group.title" class="nav-group"><h2 class="nav-heading">{{group.title}}</h2><RouterLink v-for="item in group.items" :key="item.page" :to="item.page==='story'?storyLocation():{name:item.page}" class="nav-link" :class="{active:props.active===item.page||(item.page==='home'&&props.active==='mission')}" @click="open=false"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="path in paths[item.icon]" :key="path" :d="path"/></svg><span>{{item.label}}</span></RouterLink></section></nav></aside>
</template>
<style scoped>
.app-sidebar{width:210px;padding:23px 14px;gap:0;min-height:100vh;position:sticky;top:0;align-self:flex-start;height:100vh;overflow:auto;border-right:1px solid #e5e8ef;background:#fff;display:flex;flex-direction:column}
.sidebar-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:28px;padding:0 7px}
.brand-button{display:flex;align-items:center;gap:9px;background:none;color:#1d293b;padding:0;font-size:22px;letter-spacing:-.8px;text-align:left}
.brand-button,.app-sidebar .nav-link{text-decoration:none}.brand-button svg{flex:none}.brand .brand-word{color:#1d293b}.brand-word span{color:#5268d8}
.nav-group+.nav-group{margin-top:22px}.nav-heading{font-size:11px;letter-spacing:.035em;color:#747e90;font-weight:600;margin:0 0 7px;padding-left:11px}
.app-sidebar .nav-link{display:flex;align-items:center;gap:11px;width:100%;min-height:40px;padding:9px 11px;margin:2px 0;border-radius:8px;font-size:14px;font-weight:500;color:#536174;background:transparent;text-align:left}
.app-sidebar .nav-link svg{flex:none;color:#7e899a}.app-sidebar .nav-link:hover{background:#f5f6fa}.app-sidebar .nav-link.active{background:#eef0ff;color:#4056bd;font-weight:650}.app-sidebar .nav-link.active svg{color:#5268d8}
.mobile-menu{display:none}
@media(max-width:800px){.app-sidebar{position:relative;top:auto;width:100%;height:auto;min-height:0;padding:14px 18px;border-right:0;border-bottom:1px solid #e5e8ef;overflow:visible}.sidebar-top{margin:0;padding:0}.mobile-menu{display:grid;place-items:center;padding:8px}.sidebar-content{display:none}.sidebar-content.open{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:22px}.nav-group+.nav-group{margin-top:0}.nav-group:last-child{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 10px}.nav-group:last-child .nav-heading{grid-column:1/-1}}
</style>