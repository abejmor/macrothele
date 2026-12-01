<template>
  <div class="public-layout-root position-relative">
    <div
      v-if="route.name !== 'publicReportDetails'"
      class="public-lang-float print-hide"
    >
      <LanguageSelector
        variant="tonal"
        color="primary"
        size="small"
        button-class="font-weight-bold text-none rounded-pill elevation-2"
      />
    </div>

    <router-view v-slot="{ Component }">
      <component :is="Component" />
    </router-view>

    <v-snackbar
      v-model="show"
      :color="color"
      location="bottom right"
      timeout="4000"
      elevation="8"
      rounded="lg"
    >
      {{ message }}
      <template #actions>
        <v-btn
          variant="text"
          color="white"
          @click="show = false"
        >
          {{ t('common.close') }}
        </v-btn>
      </template>
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'

import { useRoute } from 'vue-router'

import { useI18n } from 'vue-i18n'

import { useAlert } from '@/composables/useAlert'
import { useTheme } from '@/composables/useTheme'

import LanguageSelector from '@/components/LanguageSelector.vue'

const route = useRoute()
const { t } = useI18n()
const { resetToDefaultTheme } = useTheme()
const { show, message, color } = useAlert()

onMounted(() => {
  resetToDefaultTheme()
})
</script>

<style scoped>
.public-lang-float {
  position: fixed;
  top: 1.25rem;
  right: 1.5rem;
  z-index: 1000;
}
</style>
