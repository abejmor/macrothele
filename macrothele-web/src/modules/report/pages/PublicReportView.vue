<template>
  <ReportContent
    v-if="report && !isLoading"
    :report="report"
    :score-color="scoreColor"
    :animated-score-value="animatedScoreValue"
    :has-numeric-score="hasNumericScore"
    :is-partial-report="isPartialReport"
    :is-web-unreachable="isWebUnreachable"
    :has-unverified-cves="hasUnverifiedCves"
    :score-deductions="scoreDeductions"
    :total-deductions="totalDeductions"
    :get-deduction-category-label="getDeductionCategoryLabel"
    :copy-snippet="copySnippet"
    public-mode
  >
    <template #header>
      <v-row>
        <v-col
          cols="12"
          class="d-flex justify-space-between align-center"
        >
          <div>
            <v-chip
              color="primary"
              class="mb-2"
              size="small"
            >
              {{ t('report.public_badge') }}
            </v-chip>
            <div class="d-flex align-center gap-2 mb-2">
              <h1 class="text-h3 font-weight-bold">
                {{ report.target }}
              </h1>
              <v-chip
                v-if="report.data?.headers?.serverBanner"
                color="info"
                size="small"
                variant="tonal"
                class="font-weight-bold"
              >
                <v-icon
                  icon="mdi-server"
                  size="x-small"
                  class="mr-1"
                />
                {{ report.data.headers.serverBanner }}
              </v-chip>
              <v-chip
                v-if="report.data?.headers?.responseTimeMs !== undefined && report.data.headers.responseTimeMs > 0"
                color="info"
                size="small"
                variant="tonal"
                class="font-weight-bold"
              >
                <v-icon
                  icon="mdi-timer-outline"
                  size="x-small"
                  class="mr-1"
                />
                {{ t('report.http_latency') }}: {{ report.data.headers.responseTimeMs }} ms
              </v-chip>
            </div>
            <p class="text-subtitle-1 text-medium-emphasis">
              {{ t('report.analyzed_on') }} {{ new Date(report.createdAt).toLocaleString(locale) }}
            </p>
          </div>
          <div class="text-center print-hide d-flex align-center gap-2">
            <LanguageSelector class="mr-2" />
            <v-btn
              color="primary"
              variant="tonal"
              prepend-icon="mdi-printer"
              @click="printReport"
            >
              {{ t('report.export_pdf') }}
            </v-btn>
          </div>
        </v-col>
      </v-row>
    </template>
  </ReportContent>

  <v-container
    v-else-if="isLoading"
    class="fill-height d-flex justify-center align-center"
  >
    <v-progress-circular
      color="primary"
      size="64"
      indeterminate
    />
  </v-container>

  <v-container
    v-else
    class="fill-height d-flex justify-center align-center py-12"
  >
    <v-card
      class="elevation-4 rounded-xl pa-8 text-center"
      max-width="500"
      data-testid="public-error-card"
    >
      <v-icon
        :icon="errorStatus === 403 ? 'mdi-lock-off-outline' : 'mdi-file-remove-outline'"
        :color="errorStatus === 403 ? 'warning' : 'error'"
        size="64"
        class="mb-4"
      />
      <h2
        class="text-h5 font-weight-bold mb-2"
        data-testid="public-error-title"
      >
        {{ t(publicErrorMeta.titleKey) }}
      </h2>
      <p
        class="text-medium-emphasis mb-6"
        data-testid="public-error-text"
      >
        {{ t(publicErrorMeta.textKey) }}
      </p>
      <v-btn
        color="primary"
        to="/"
        prepend-icon="mdi-home"
      >
        {{ t('report.back_to_home') }}
      </v-btn>
    </v-card>
  </v-container>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useRoute } from 'vue-router'

import { useReportDetails } from '@/modules/report/composables/useReportDetails'

import LanguageSelector from '@/components/LanguageSelector.vue'
import ReportContent from '@/modules/report/components/ReportContent.vue'

import { reportService } from '@/modules/report/services/reportService'

const route = useRoute()
const reportId = route.params.id as string

const getPublicErrorMeta = (status: number | null) => {
  if (status === 403) {
    return { titleKey: 'report.revoked_title', textKey: 'report.revoked_text', alertColor: 'warning' as const }
  }
  if (status === 404 || status === 400) {
    return { titleKey: 'report.not_found_title', textKey: 'report.not_found_text', alertColor: 'error' as const }
  }
  return { titleKey: 'report.not_available_title', textKey: 'report.not_available_text', alertColor: 'error' as const }
}

const {
  t,
  locale,
  showAlert,
  report,
  isLoading,
  errorStatus,
  animatedScoreValue,
  hasNumericScore,
  isPartialReport,
  isWebUnreachable,
  hasUnverifiedCves,
  scoreColor,
  scoreDeductions,
  totalDeductions,
  getDeductionCategoryLabel,
  printReport,
  copySnippet
} = useReportDetails(
  () => reportService.getPublicReport(reportId),
  (status) => {
    const meta = getPublicErrorMeta(status)
    showAlert(t(meta.titleKey), meta.alertColor)
  }
)

const publicErrorMeta = computed(() => getPublicErrorMeta(errorStatus.value))
</script>
