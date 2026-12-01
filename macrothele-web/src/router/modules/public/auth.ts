import type { RouteRecordRaw } from 'vue-router'

export const authRoutes: RouteRecordRaw[] = [
  {
    path:      '/login',
    name:      'login',
    component: () => import('@/modules/auth/pages/LoginView.vue'),
    meta:      { requiresAuth: false }
  },
  {
    path:      '/register',
    name:      'register',
    component: () => import('@/modules/auth/pages/RegisterView.vue'),
    meta:      { requiresAuth: false }
  }
]
