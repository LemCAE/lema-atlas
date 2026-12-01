import { createApp } from 'vue';
import { createRouter, createWebHashHistory } from 'vue-router';
import '@fontsource-variable/dm-sans';
import '@fontsource/instrument-serif';
import './style.css';
import App from './App.vue';
import HomeView from './views/HomeView.vue';
import CoursesView from './views/CoursesView.vue';

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/courses/:course?', name: 'courses', component: CoursesView },
    { path: '/knowledge/:id', name: 'knowledge', component: () => import('./views/KnowledgeView.vue') },
    { path: '/graph', name: 'graph', component: () => import('./views/GraphView.vue') },
    { path: '/review', name: 'review', component: () => import('./views/ReviewView.vue') },
    { path: '/:pathMatch(.*)*', name: 'missing', component: () => import('./views/MissingView.vue') },
  ],
});

createApp(App).use(router).mount('#app');
