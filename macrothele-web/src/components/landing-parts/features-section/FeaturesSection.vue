<template>
  <v-sheet
    class="py-16"
    color="background"
  >
    <v-container>
      <v-row
        justify="center"
        class="mb-10"
      >
        <v-col
          cols="12"
          md="8"
          class="text-center"
        >
          <h2 class="text-h3 font-weight-bold mb-3 text-white">
            {{ t('landing.features_section.title') }}
          </h2>
          <p class="text-body-1 text-white">
            {{ t('landing.features_section.description') }}
          </p>
        </v-col>
      </v-row>

      <v-row>
        <v-col
          v-for="(feature, index) in features"
          :key="index"
          cols="12"
          md="4"
          class="mb-6"
        >
          <v-card
            height="100%"
            class="pa-6 d-flex flex-column rounded-xl"
            elevation="4"
            color="surface"
          >
            <div class="d-flex align-center mb-4">
              <v-avatar
                :color="feature.color"
                size="48"
                class="me-4"
              >
                <v-icon
                  size="24"
                  color="white"
                >
                  {{ feature.icon }}
                </v-icon>
              </v-avatar>
              <h3 class="text-h6 font-weight-bold text-white">
                {{ t(`landing.features_section.${feature.key}.title`) }}
              </h3>
            </div>
            <p class="text-body-1 mb-4 flex-grow-1 text-medium-emphasis">
              {{ t(`landing.features_section.${feature.key}.description`) }}
            </p>
          </v-card>
        </v-col>
      </v-row>
    </v-container>
  </v-sheet>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const features = [
  {
    key:   'nmap',
    icon:  'mdi-shield-search',
    color: 'primary'
  },
  {
    key:   'owasp',
    icon:  'mdi-web-check',
    color: 'info'
  },
  {
    key:   'scoring',
    icon:  'mdi-chart-line',
    color: 'success'
  }
]
</script>
