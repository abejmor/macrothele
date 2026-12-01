import { ref, computed } from 'vue'

import { defineStore } from 'pinia'
import 'pinia-plugin-persistedstate'

import { authService } from '@/modules/auth/services/authService'
import { setToken as saveTokenToStorage, clearAllTokenStorage } from '@/shared/helpers/tokenStorage'

export interface User {
  id: string
  name?: string
  email: string
  theme?: string
}

export const useAuthStore = defineStore('auth', () => {
  const authorized = ref<boolean>(false)
  const token = ref<string>('')
  const user = ref<User | null>(null)

  const isAuthenticated = computed(() => authorized.value && !!token.value)

  const applySession = (accessToken: string, sessionUser: User) => {
    authorized.value = true
    token.value = accessToken
    user.value = sessionUser
    saveTokenToStorage(accessToken)
  }

  const login = async (email: string, password: string) => {
    const response = await authService.login(email, password)
    applySession(response.accessToken, response.user)
  }

  const register = async (email: string, password: string, name: string) => {
    const response = await authService.register({ email, password, name })
    applySession(response.accessToken, response.user)
  }

  const authenticate = async () => {
    user.value = await authService.getUserInfo()
    authorized.value = true
  }

  const removeSession = (reload: boolean = false) => {
    authorized.value = false
    token.value = ''
    user.value = null
    clearAllTokenStorage()
    if (reload && typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  return {
    authorized,
    token,
    user,
    isAuthenticated,
    login,
    register,
    authenticate,
    removeSession
  }
}, {
  persist: {
    pick: ['authorized', 'token', 'user']
  }
})
