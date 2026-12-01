import { setActivePinia, createPinia } from 'pinia'
import { describe, it, expect, vi, beforeEach } from 'vitest'

import { useAuthStore } from '@/shared/stores/authStore'

import { getToken } from '@/shared/helpers/tokenStorage'

vi.mock('@/modules/auth/services/authService', () => ({
  authService: {
    login:       vi.fn(),
    register:    vi.fn(),
    getUserInfo: vi.fn()
  }
}))

describe('authStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    localStorage.clear()
  })

  describe('initial state', () => {
    it('should have correct default state', () => {
      const store = useAuthStore()

      expect(store.user).toBeNull()
      expect(store.token).toBe('')
      expect(store.authorized).toBe(false)
      expect(store.isAuthenticated).toBe(false)
    })
  })

  describe('login action', () => {
    it('should update user, token, and storage on successful login', async () => {
      const { authService } = await import('@/modules/auth/services/authService')
      const mockResponse = {
        accessToken: 'mock-jwt-token-123',
        user:        {
          id:    'user-1',
          name:  'Macrothele Tester',
          email: 'test@macrothele.local',
          theme: 'macrotheleDark'
        }
      }

      vi.mocked(authService.login).mockResolvedValue(mockResponse)

      const store = useAuthStore()
      await store.login('test@macrothele.local', 'Password123!')

      expect(authService.login).toHaveBeenCalledWith('test@macrothele.local', 'Password123!')
      expect(store.token).toBe('mock-jwt-token-123')
      expect(store.user).toEqual(mockResponse.user)
      expect(store.isAuthenticated).toBe(true)
      expect(getToken()).toBe('mock-jwt-token-123')
    })

  })

  describe('register action', () => {
    it('should register new account, store token, and authenticate user', async () => {
      const { authService } = await import('@/modules/auth/services/authService')
      const mockRegisterResponse = {
        accessToken: 'mock-jwt-token-register',
        user:        {
          id:    'user-2',
          name:  'New User',
          email: 'newuser@macrothele.local',
          theme: 'macrotheleDark'
        }
      }

      vi.mocked(authService.register).mockResolvedValue(mockRegisterResponse)

      const store = useAuthStore()
      await store.register('newuser@macrothele.local', 'Password123!', 'New User')

      expect(authService.register).toHaveBeenCalledWith({
        email:    'newuser@macrothele.local',
        password: 'Password123!',
        name:     'New User'
      })
      expect(store.token).toBe('mock-jwt-token-register')
      expect(store.user).toEqual(mockRegisterResponse.user)
      expect(store.isAuthenticated).toBe(true)
      expect(getToken()).toBe('mock-jwt-token-register')
    })
  })

  describe('authenticate action', () => {
    it('should fetch user profile and set authorized status to true', async () => {
      const { authService } = await import('@/modules/auth/services/authService')
      const mockUser = {
        id:    'user-1',
        name:  'Session User',
        email: 'session@macrothele.local',
        theme: 'macrotheleDark'
      }

      vi.mocked(authService.getUserInfo).mockResolvedValue(mockUser)

      const store = useAuthStore()
      await store.authenticate()

      expect(authService.getUserInfo).toHaveBeenCalled()
      expect(store.authorized).toBe(true)
      expect(store.user).toEqual(mockUser)
    })
  })

  describe('removeSession action', () => {
    it('should clear token, user state, and tokenStorage on session removal', () => {
      const store = useAuthStore()
      store.token = 'existing-token'
      store.user = { id: '1', name: 'Test', email: 'test@local.com', theme: 'macrotheleDark' }
      store.authorized = true

      store.removeSession(false)

      expect(store.token).toBe('')
      expect(store.user).toBeNull()
      expect(store.authorized).toBe(false)
      expect(store.isAuthenticated).toBe(false)
      expect(getToken()).toBeNull()
    })
  })
})
