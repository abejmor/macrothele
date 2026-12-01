import type { NavigationGuardNext, RouteLocationNormalized } from 'vue-router'

import { useAuthStore } from '@/shared/stores/authStore'

import { isTokenExpired } from '@/shared/helpers/tokenStorage'

export default (to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext) => {
  const authStore = useAuthStore()

  if (
    (authStore.token && isTokenExpired(authStore.token)) ||
    (authStore.authorized && !authStore.token)
  ) {
    authStore.removeSession(false)
  }

  if (authStore.authorized && (to.name === 'register' || to.name === 'login')) {
    return next({ name: 'dashboard' })
  }

  if (!authStore.authorized && to.meta?.requiresAuth) {
    return next({ name: 'login' })
  }

  return next()
}
