import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import { i18n } from './i18n';
import { settleInApp } from './lib/in-app';
import { countMalkaClicks } from './lib/malka';
import { router } from './router';
import './style.css';

settleInApp();
createApp(App).use(createPinia()).use(router).use(i18n).mount('#app');
countMalkaClicks();
