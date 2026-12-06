import { createRouter, createWebHistory } from 'vue-router';
import { hit } from './lib/hit';
import { useSession } from './stores/session';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'lobby', component: () => import('./views/LobbyView.vue') },
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue') },
    { path: '/consent', name: 'consent', component: () => import('./views/ConsentView.vue') },
    { path: '/r/:id', name: 'room', component: () => import('./views/RoomView.vue'), props: true },
    {
      path: '/i/:code',
      name: 'invite',
      component: () => import('./views/InviteView.vue'),
      props: true,
    },
    {
      path: '/m/:id/replay',
      name: 'replay',
      component: () => import('./views/ReplayView.vue'),
      props: true,
    },
    {
      path: '/agents',
      name: 'agents',
      component: () => import('./views/AgentsView.vue'),
      meta: { auth: true },
    },
    { path: '/rankings', name: 'rankings', component: () => import('./views/RankingsView.vue') },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('./views/AdminView.vue'),
      meta: { auth: true },
    },
    // Keep this list in step with apps/server/src/http/web-shell.ts, which decides what each
    // path tells search engines (and answers 404 for anything that lands here).
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('./views/NotFoundView.vue'),
    },
  ],
});

router.beforeEach(async (to) => {
  const session = useSession();
  if (!session.ready) await session.refresh().catch(() => undefined);
  if (to.meta.auth === true && !session.loggedIn) {
    return { name: 'login', query: { next: to.fullPath } };
  }
  return true;
});

// One page view per screen opened. Only the first one says where the visitor came from.
let landed = false;
router.afterEach((to) => {
  hit(to.path, landed ? '' : document.referrer);
  landed = true;
});
