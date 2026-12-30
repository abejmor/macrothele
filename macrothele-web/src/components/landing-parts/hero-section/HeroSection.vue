<template>
  <v-sheet
    class="hero-section"
    color="surface"
  >
    <v-container
      class="py-16 position-relative hero-z-index"
      fluid
    >
      <v-row
        align="center"
      >
        <v-col
          cols="12"
          md="6"
          class="d-flex flex-column justify-center pa-md-16 pa-6 hero-content"
        >
          <div class="d-flex align-center mb-4 hero-brand flex-column flex-sm-row">
            <div class="logo-container me-0 me-sm-4 mb-3 mb-sm-0">
              <v-img
                :src="logo"
                alt="logo"
                width="48"
                height="48"
                class="logo-glow"
              />
            </div>
            <h1 class="text-h4 text-sm-h2 text-white font-weight-bold hero-title text-center text-sm-left">
              {{ t('landing.hero_section.heading_prefix') }} <span class="text-primary hero-highlight">{{ t('landing.hero_section.heading_highlight') }}</span> {{ t('landing.hero_section.heading_suffix') }}
            </h1>
          </div>
          <p class="text-body-1 text-white mb-8 hero-description">
            {{ t('landing.hero_section.description') }}
          </p>
          <div class="d-flex flex-wrap hero-buttons">
            <v-btn
              color="primary"
              size="large"
              class="me-4 hero-btn-primary font-weight-bold text-none"
              rounded="pill"
              elevation="4"
              to="/login"
            >
              {{ t('landing.hero_section.login_button') }}
              <v-icon end>
                mdi-login
              </v-icon>
            </v-btn>
            <v-btn
              variant="outlined"
              color="secondary"
              size="large"
              class="mb-2 hero-btn-secondary font-weight-bold text-none"
              rounded="pill"
              to="/register"
            >
              {{ t('landing.hero_section.register_button') }}
              <v-icon end>
                mdi-account-plus
              </v-icon>
            </v-btn>
          </div>
          <div class="mt-12 d-none d-md-flex hero-features">
            <div
              class="d-flex align-center me-6 hero-feature-item glass-card pointer"
              @click="navigateToRegister"
            >
              <v-avatar
                color="surface-variant"
                class="me-2 hero-avatar"
              >
                <v-icon color="white">
                  mdi-radar
                </v-icon>
              </v-avatar>
              <span class="text-subtitle-2 text-white">{{ t('landing.hero_section.nmap_engine') }}</span>
            </div>
            <div
              class="d-flex align-center hero-feature-item glass-card pointer"
              @click="navigateToRegister"
            >
              <v-avatar
                color="surface-variant"
                class="me-2 hero-avatar"
              >
                <v-icon color="white">
                  mdi-shield-check
                </v-icon>
              </v-avatar>
              <span class="text-subtitle-2 text-white">{{ t('landing.hero_section.owasp_hardening') }}</span>
            </div>
          </div>
        </v-col>

        <v-col
          cols="12"
          md="6"
          class="d-none d-md-block hero-right-interactive"
        >
          <div class="mock-report-card glass-card-large pa-6">
            <div class="d-flex align-center justify-space-between mb-4 border-b border-opacity-25 pb-3">
              <div class="d-flex align-center gap-2">
                <v-btn
                  :variant="activeTab === 'report' ? 'flat' : 'text'"
                  :color="activeTab === 'report' ? 'primary' : 'white'"
                  size="small"
                  class="font-weight-bold text-none rounded-pill"
                  @click.stop="activeTab = 'report'"
                >
                  <v-icon
                    size="16"
                    start
                  >
                    mdi-shield-search
                  </v-icon>
                  {{ t('landing.hero_section.mockup.tab_report') }}
                </v-btn>
                <v-btn
                  :variant="activeTab === 'terminal' ? 'flat' : 'text'"
                  :color="activeTab === 'terminal' ? 'primary' : 'white'"
                  size="small"
                  class="font-weight-bold text-none rounded-pill"
                  @click.stop="activeTab = 'terminal'"
                >
                  <v-icon
                    size="16"
                    start
                  >
                    mdi-console
                  </v-icon>
                  {{ t('landing.hero_section.mockup.tab_terminal') }}
                </v-btn>
              </div>

              <v-chip
                color="success"
                size="small"
                variant="flat"
                class="font-weight-bold"
              >
                <v-icon
                  size="12"
                  class="mr-1"
                  start
                >
                  mdi-circle
                </v-icon>
                {{ t('landing.hero_section.mockup.live_demo') }}
              </v-chip>
            </div>

            <div v-if="activeTab === 'report'">
              <div class="d-flex align-center justify-space-between pa-4 rounded-lg glass-subcard mb-4 border border-opacity-25">
                <div>
                  <div class="text-caption text-uppercase text-white opacity-75 font-weight-medium">
                    {{ t('landing.hero_section.mockup.target_label') }}
                  </div>
                  <div class="text-h4 font-weight-black text-info">
                    B <span class="text-subtitle-1 font-weight-bold text-white">(80/100 {{ t('landing.hero_section.mockup.points') }})</span>
                  </div>
                </div>
                <v-progress-circular
                  :model-value="80"
                  color="info"
                  size="52"
                  width="6"
                >
                  <span class="text-caption font-weight-bold text-white">80%</span>
                </v-progress-circular>
              </div>

              <div class="mb-4">
                <div class="text-caption font-weight-bold text-uppercase text-white opacity-75 mb-2">
                  {{ t('landing.hero_section.mockup.detected_ports') }}
                </div>
                <div class="d-flex flex-column gap-2">
                  <div class="d-flex justify-space-between align-center pa-2 px-3 rounded-lg glass-subcard border border-opacity-10">
                    <div class="d-flex align-center">
                      <v-icon
                        size="18"
                        color="success"
                        class="mr-2"
                      >
                        mdi-check-circle
                      </v-icon>
                      <span class="text-body-2 font-weight-bold text-white">22/tcp (ssh)</span>
                    </div>
                    <v-chip
                      size="x-small"
                      color="success"
                      variant="tonal"
                      class="font-weight-bold"
                    >
                      OpenSSH 8.9p1
                    </v-chip>
                  </div>

                  <div class="d-flex justify-space-between align-center pa-2 px-3 rounded-lg glass-subcard border border-opacity-10">
                    <div class="d-flex align-center">
                      <v-icon
                        size="18"
                        color="success"
                        class="mr-2"
                      >
                        mdi-check-circle
                      </v-icon>
                      <span class="text-body-2 font-weight-bold text-white">80/tcp (http)</span>
                    </div>
                    <v-chip
                      size="x-small"
                      color="success"
                      variant="tonal"
                      class="font-weight-bold"
                    >
                      Apache 2.4.52
                    </v-chip>
                  </div>

                  <div class="d-flex justify-space-between align-center pa-2 px-3 rounded-lg glass-subcard border border-opacity-10">
                    <div class="d-flex align-center">
                      <v-icon
                        size="18"
                        color="warning"
                        class="mr-2"
                      >
                        mdi-alert-circle
                      </v-icon>
                      <span class="text-body-2 font-weight-bold text-white">3306/tcp (mysql)</span>
                    </div>
                    <v-chip
                      size="x-small"
                      color="warning"
                      variant="flat"
                      class="font-weight-bold"
                    >
                      {{ t('landing.hero_section.mockup.exposed_port') }}
                    </v-chip>
                  </div>
                </div>
              </div>

              <div>
                <div class="text-caption font-weight-bold text-uppercase text-white opacity-75 mb-2">
                  {{ t('landing.hero_section.mockup.http_headers') }}
                </div>
                <div class="d-flex justify-space-around align-center pa-3 rounded-lg glass-subcard border border-opacity-10">
                  <div class="d-flex align-center">
                    <v-icon
                      color="success"
                      size="18"
                      class="mr-1"
                    >
                      mdi-check-circle
                    </v-icon>
                    <span class="text-caption text-white font-weight-bold">HSTS</span>
                  </div>
                  <div class="d-flex align-center">
                    <v-icon
                      color="success"
                      size="18"
                      class="mr-1"
                    >
                      mdi-check-circle
                    </v-icon>
                    <span class="text-caption text-white font-weight-bold">X-Frame</span>
                  </div>
                  <div class="d-flex align-center">
                    <v-icon
                      color="error"
                      size="18"
                      class="mr-1"
                    >
                      mdi-close-circle
                    </v-icon>
                    <span class="text-caption text-error font-weight-bold">X-Content-Type</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              v-else
              class="terminal-container font-mono pa-4 rounded-lg bg-black border border-primary-opacity-50"
            >
              <div class="d-flex align-center mb-3 border-b border-opacity-25 pb-2">
                <span class="dot red mr-1" />
                <span class="dot yellow mr-1" />
                <span class="dot green mr-2" />
                <span class="text-caption text-grey font-mono">{{ t('landing.hero_section.mockup.terminal_title') }}</span>
              </div>

              <div class="terminal-body font-mono text-body-2">
                <div class="text-cyan mb-1">
                  {{ t('landing.hero_section.mockup.terminal_log_scan') }}
                </div>
                <div class="text-grey mb-1">
                  {{ t('landing.hero_section.mockup.terminal_log_init') }}
                </div>
                <div class="text-green mb-1">
                  [+] 22/tcp OPEN - OpenSSH 8.9p1
                </div>
                <div class="text-green mb-1">
                  [+] 80/tcp OPEN - Apache 2.4.52
                </div>
                <div class="text-warning mb-1">
                  {{ t('landing.hero_section.mockup.terminal_log_port_mysql') }}
                </div>
                <div class="text-grey mb-1">
                  {{ t('landing.hero_section.mockup.terminal_log_headers') }}
                </div>
                <div class="text-green mb-1">
                  {{ t('landing.hero_section.mockup.terminal_log_headers_ok') }}
                </div>
                <div class="text-error mb-1">
                  {{ t('landing.hero_section.mockup.terminal_log_header_missing') }}
                </div>
                <div class="text-info font-weight-bold mt-2">
                  {{ t('landing.hero_section.mockup.terminal_log_complete') }}
                </div>
                <div class="text-cyan mt-1 cursor-blink">
                  $ _
                </div>
              </div>
            </div>
          </div>
        </v-col>
      </v-row>
    </v-container>
  </v-sheet>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { useRouter } from 'vue-router'

import { useI18n } from 'vue-i18n'

import logo from '@/assets/logo.png'

const { t } = useI18n()
const router = useRouter()

const activeTab = ref<'report' | 'terminal'>('report')

const navigateToRegister = () => {
  router.push({ name: 'register' })
}
</script>

<style lang="scss" src="./HeroSection.scss" scoped />
