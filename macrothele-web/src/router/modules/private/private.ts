import type { RouteRecordRaw } from 'vue-router'

export const privateRoutes: RouteRecordRaw = {
  path:      '/',
  name:      'app',
  redirect:  '/dashboard',
  component: () => import('@/layouts/PrivateLayout.vue'),
  meta:      { requiresAuth: true },
  children:  [
    {
      path:      '/dashboard',
      name:      'dashboard',
      component: () => import('@/modules/dashboard/pages/DashboardView.vue')
    },
    {
      path:     '/home',
      redirect: '/dashboard'
    },
    {
      path:      '/report/:id',
      name:      'reportDetails',
      component: () => import('@/modules/report/pages/ReportView.vue')
    },
    {
      path:      '/profile',
      name:      'profile',
      component: () => import('@/modules/profile/pages/ProfileView.vue')
    },
    {
      path:      '/history',
      name:      'history',
      component: () => import('@/modules/history/pages/HistoryView.vue')
    }
  ]
}
