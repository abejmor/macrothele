<template>
  <v-menu location="bottom end">
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        :variant="variant"
        :color="color"
        :size="size"
        :class="buttonClass"
      >
        <v-icon
          icon="mdi-translate"
          class="mr-1"
        />
        {{ currentLocaleUpper }}
      </v-btn>
    </template>
    <v-list
      density="compact"
      class="rounded-lg"
    >
      <v-list-item
        v-for="lang in LANGUAGES"
        :key="lang.code"
        :active="locale === lang.code"
        color="primary"
        @click="changeLanguage(lang.code)"
      >
        <template #prepend>
          <span class="mr-2 font-weight-bold text-caption">{{ lang.code.toUpperCase() }}</span>
        </template>
        <v-list-item-title>{{ lang.label }}</v-list-item-title>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useI18n } from 'vue-i18n'

withDefaults(defineProps<{
  variant?:     'text' | 'flat' | 'elevated' | 'tonal' | 'outlined' | 'plain'
  color?:       string
  size?:        string
  buttonClass?: string
}>(), {
  variant:     'text',
  color:       undefined,
  size:        undefined,
  buttonClass: 'text-none font-weight-bold'
})

const LANGUAGES = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'English' }
] as const

const { locale } = useI18n()

const currentLocaleUpper = computed(() => locale.value.toUpperCase())

const changeLanguage = (lang: string) => {
  locale.value = lang
  localStorage.setItem('macrothele-locale', lang)
}
</script>
