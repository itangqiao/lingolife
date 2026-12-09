import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import App from './App.vue';
import { pagePaths } from './route-state';

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: to=>({ name: 'home', query:to.query, hash:to.hash }) },
  ...Object.entries(pagePaths).map(([name,path])=>({name,path,component:App})),
  { path: '/:pathMatch(.*)*', name: 'not-found', component: App },
];

// The existing shell owns shared vocabulary state; route names select its panels.
export const router=createRouter({
  history:createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to,from,savedPosition){
    if(savedPosition)return savedPosition;
    if(to.hash)return {el:to.hash};
    if(to.fullPath!==from.fullPath)return {top:0};
  },
});
