import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { title: '登录', requiresAuth: false },
  },
  {
    path: '/',
    name: 'Nodes',
    component: () => import('@/views/ServerManagement.vue'),
    meta: { title: '节点', requiresAuth: true },
  },
  {
    path: '/deploy',
    name: 'DeployWizard',
    component: () => import('@/views/DeployWizard.vue'),
    meta: { title: '新建部署', requiresAuth: true },
  },
  {
    path: '/history',
    name: 'DeployList',
    component: () => import('@/views/DeployList.vue'),
    meta: { title: '历史', requiresAuth: true },
  },
  {
    path: '/nodes/:id',
    name: 'NodeConfig',
    component: () => import('@/views/ConfigDownload.vue'),
    meta: { title: '配置', requiresAuth: true },
  },
  {
    path: '/management',
    redirect: '/',
  },
  {
    path: '/config',
    redirect: (to) => {
      const raw = to.query.id;
      const id = Array.isArray(raw) ? raw[0] : raw;
      if (typeof id === 'string' && id.length > 0) {
        return { path: `/nodes/${id}`, query: {} };
      }
      return { path: '/', query: {} };
    },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    redirect: '/',
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore();

  if (!authStore.user && authStore.token) {
    authStore.loadUserFromStorage();
  }

  const requiresAuth = to.meta.requiresAuth !== false;

  if (requiresAuth && !authStore.isAuthenticated) {
    next({
      name: 'Login',
      query: { redirect: to.fullPath },
    });
  } else if (to.name === 'Login' && authStore.isAuthenticated) {
    next({ name: 'Nodes' });
  } else {
    next();
  }
});

router.afterEach((to) => {
  const title = to.meta.title as string;
  if (title) {
    document.title = `${title} - VPN 一键部署平台`;
  }
});

router.onError((error) => {
  console.error('Router error:', error);
});

export default router;
