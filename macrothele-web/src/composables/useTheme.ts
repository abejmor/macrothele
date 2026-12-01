import { ref, computed, readonly } from 'vue'

import { useTheme as useVuetifyTheme } from 'vuetify'

import { useAuthStore } from '@/shared/stores/authStore'

import { profileService } from '@/modules/profile/services/profileService'
import i18n from '@/plugins/i18n'

const currentTheme = ref<string>('macrotheleDark')

export const useTheme = () => {
  const vuetifyTheme = useVuetifyTheme()

  const availableThemes = computed(() => [
    {
      key:  'macrotheleDark',
      name: i18n.global.t('profile.theme.options.macrotheleDark'),
      icon: 'mdi-weather-night'
    },
    {
      key:  'macrotheleLight',
      name: i18n.global.t('profile.theme.options.macrotheleLight'),
      icon: 'mdi-weather-sunny'
    }
  ])

  const isDark = computed(() => currentTheme.value === 'macrotheleDark')

  const setTheme = async (themeName: string, syncBackend = true) => {
    if (!availableThemes.value.some(theme => theme.key === themeName)) {
      return
    }

    currentTheme.value = themeName
    vuetifyTheme.global.name.value = themeName
    localStorage.setItem('macrothele-theme', themeName)

    if (!syncBackend) {
      return
    }

    const authStore = useAuthStore()
    if (authStore.isAuthenticated) {
      try {
        authStore.user = await profileService.updateProfile({ theme: themeName })
      } catch {
        return
      }
    }
  }

  const toggleTheme = () => {
    setTheme(isDark.value ? 'macrotheleLight' : 'macrotheleDark')
  }

  const initializeTheme = () => {
    let savedTheme = 'macrotheleDark'
    const authStore = useAuthStore()

    if (authStore.isAuthenticated && authStore.user?.theme && availableThemes.value.some(theme => theme.key === authStore.user?.theme)) {
      savedTheme = authStore.user.theme
    } else {
      const localTheme = localStorage.getItem('macrothele-theme')
      if (localTheme && availableThemes.value.some(theme => theme.key === localTheme)) {
        savedTheme = localTheme
      }
    }

    currentTheme.value = savedTheme
    vuetifyTheme.global.name.value = savedTheme
  }

  const resetToDefaultTheme = () => {
    currentTheme.value = 'macrotheleDark'
    vuetifyTheme.global.name.value = 'macrotheleDark'
  }

  return {
    currentTheme: readonly(currentTheme),
    availableThemes,
    isDark,
    setTheme,
    toggleTheme,
    initializeTheme,
    resetToDefaultTheme
  }
}
