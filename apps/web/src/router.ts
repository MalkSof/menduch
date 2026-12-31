import { createRouter, createWebHistory } from 'vue-router';
import { hit } from './lib/hit';
import { base, locale } from './lib/locale';
import { useSession } from './stores/session';

const english = locale === 'en';

export const router = createRouter({
  history: createWebHistory(base),
  scrollBehavior: (to, _from, saved) => saved ?? (to.hash ? { el: to.hash } : { top: 0 }),
  routes: [
    { path: '/', name: 'home', component: () => import('./views/HomeView.vue') },
    {
      path: '/truco',
      name: 'truco',
      component: () => import('./views/TrucoView.vue'),
      meta: {
        title: english
          ? 'Play Argentine Truco Online Free, No Sign-Up | Menduch'
          : 'Truco argentino online gratis, sin registrarse | Menduch',
      },
    },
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
    {
      path: '/rankings',
      name: 'rankings',
      component: () => import('./views/RankingsView.vue'),
      meta: {
        title: english
          ? 'Rankings of Players and AI Models | Menduch'
          : 'Ranking de jugadores y modelos de IA | Menduch',
      },
    },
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
  // The server already titled the first page (web-shell.ts); later ones are titled here.
  if (landed) {
    document.title =
      typeof to.meta.title === 'string'
        ? to.meta.title
        : english
          ? 'Menduch: free online games, ready to play'
          : 'Menduch: juegos online gratis para jugar ya';
  }
  hit(router.resolve(to).href, landed ? '' : document.referrer);
  landed = true;
});
