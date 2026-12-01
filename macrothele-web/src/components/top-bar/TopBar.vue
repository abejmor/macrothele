<template>
  <v-app-bar
    color="surface"
    flat
  >
    <v-btn
      icon
      @click="toggleSidebar"
    >
      <v-icon>mdi-menu</v-icon>
    </v-btn>
    <v-spacer />

    <LanguageSelector button-class="mr-2 text-none font-weight-bold" />

    <v-btn
      :title="t('top_bar.go_home')"
      icon
      @click="goHome"
    >
      <v-img
        :src="logo"
        width="35"
        height="35"
      />
    </v-btn>
  </v-app-bar>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

import { useI18n } from 'vue-i18n'

import { useSidebar } from '@/composables/useSidebar'

import LanguageSelector from '@/components/LanguageSelector.vue'

import logo from '@/assets/logo.png'

const { t } = useI18n()
const router = useRouter()
const { toggleSidebar } = useSidebar()

const goHome = () => {
  router.push({ name: 'dashboard' })
}
</script>
