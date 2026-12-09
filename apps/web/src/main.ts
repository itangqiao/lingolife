import { createApp, h } from 'vue';
import { RouterView } from 'vue-router';
import { router } from './router';
import './style.css';
import './training-ui.css';
const app=createApp({render:()=>h(RouterView)});
app.use(router);
void router.isReady().then(()=>app.mount('#app'));
