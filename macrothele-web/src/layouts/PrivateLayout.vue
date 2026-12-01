<template>
  <v-app>
    <TopBar />
    <SidebarMain />
    <v-main class="container hstack">
      <div class="content-container w-100 scroll">
        <router-view v-slot="{ Component }">
          <transition
            name="fade"
            mode="out-in"
          >
            <component
              :is="Component"
              v-if="Component"
            />
          </transition>
        </router-view>
      </div>
    </v-main>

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
  </v-app>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import { useAlert } from '@/composables/useAlert'
import { useTheme } from '@/composables/useTheme'

const { t } = useI18n()
const { initializeTheme } = useTheme()
const { show, message, color } = useAlert()

onMounted(() => {
  initializeTheme()
})
</script>
