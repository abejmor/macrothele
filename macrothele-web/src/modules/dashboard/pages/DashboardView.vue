<template>
  <v-container class="fill-height">
    <v-row
      justify="center"
      align="center"
    >
      <v-col
        cols="12"
        md="8"
        lg="6"
      >
        <v-card
          :loading="isLoading"
          class="elevation-12 rounded-xl pa-6"
        >
          <v-card-title class="text-h4 font-weight-bold text-center mb-4 text-primary">
            <v-icon
              icon="mdi-shield-search"
              size="large"
              class="mr-2"
            />
            {{ t('dashboard.title') }}
          </v-card-title>

          <v-card-text>
            <p class="text-body-1 text-center mb-6 text-medium-emphasis">
              {{ t('dashboard.description') }}
            </p>

            <v-form
              data-testid="dashboard-form"
              @submit.prevent="startScan"
            >
              <v-text-field
                v-model="target"
                :label="t('dashboard.input_label')"
                :placeholder="t('dashboard.input_placeholder')"
                :disabled="isLoading"
                :rules="ipRules"
                data-testid="target-input"
                variant="outlined"
                color="primary"
                prepend-inner-icon="mdi-server-network"
                class="mb-4"
                required
              />

              <v-checkbox
                v-model="legalAccepted"
                :disabled="isLoading"
                data-testid="legal-checkbox"
                color="primary"
              >
                <template #label>
                  <span class="text-caption">
                    {{ t('dashboard.legal_notice') }}
                  </span>
                </template>
              </v-checkbox>

              <v-btn
                :disabled="!isValidIp || !legalAccepted"
                :loading="isLoading"
                data-testid="scan-button"
                type="submit"
                color="primary"
                size="x-large"
                class="mt-4 text-none font-weight-bold rounded-lg"
                block
              >
                {{ t('dashboard.start_button') }}
                <v-icon
                  icon="mdi-rocket-launch"
                  class="ml-2"
                />
              </v-btn>
            </v-form>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

import { useRouter, useRoute } from 'vue-router'

import { useI18n } from 'vue-i18n'

import { useAlert } from '@/composables/useAlert'

import { scannerService } from '@/modules/dashboard/services/scannerService'
import { required, ipv4 } from '@/validators'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const { showAlert } = useAlert()

const target = ref((route.query.ip as string) || '')
const legalAccepted = ref(false)
const isLoading = ref(false)

const ipRules = [required, ipv4]

const SCAN_ERROR_ALERTS: Record<number, { key: string; color: 'error' | 'warning' }> = {
  403: { key: 'dashboard.error_403_ssrf', color: 'error' },
  503: { key: 'dashboard.error_503_concurrency', color: 'warning' },
  504: { key: 'dashboard.error_504_timeout', color: 'error' }
}

const isValidIp = computed(() => ipv4(target.value.trim()) === true)

const startScan = async () => {
  const trimmedTarget = target.value.trim()
  if (!isValidIp.value || !legalAccepted.value) return

  isLoading.value = true
  try {
    const response = await scannerService.launchScan({
      target:  trimmedTarget,
      consent: true
    })
    showAlert(t('dashboard.scan_success'), 'success')
    router.push({ name: 'reportDetails', params: { id: response.reportId } })
  } catch (error: unknown) {
    const axiosErr = error as { response?: { status?: number; data?: { message?: string } } }
    const status = axiosErr.response?.status
    const mapped = status ? SCAN_ERROR_ALERTS[status] : undefined

    if (mapped) {
      showAlert(t(mapped.key), mapped.color)
    } else {
      showAlert(axiosErr.response?.data?.message || t('dashboard.scan_error'), 'error')
    }
  } finally {
    isLoading.value = false
  }
}
</script>
