import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { reportNavigationError } from './navigation-error';
import './style.css';
import './training-ui.css';
const app=createApp(App);
app.use(router);
void router.isReady().catch(reportNavigationError).then(()=>app.mount('#app'));
