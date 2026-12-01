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
  >
    <template #header>
      <v-row class="mb-4 align-center">
        <v-col
          cols="12"
          md="8"
        >
          <div class="d-flex align-center gap-3 flex-wrap">
            <h1 class="text-h4 font-weight-bold">
              {{ report.target }}
            </h1>
            <v-chip
              :color="report.isPublic ? 'success' : 'grey'"
              size="small"
              variant="tonal"
              class="font-weight-bold"
            >
              {{ report.isPublic ? t('history.public') : t('history.private') }}
            </v-chip>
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
        </v-col>
        <v-col
          cols="12"
          md="4"
          class="d-flex justify-end align-center"
        >
          <div class="text-center print-hide d-flex gap-2 flex-wrap">
            <template v-if="report.isPublic">
              <v-btn
                color="success"
                variant="tonal"
                prepend-icon="mdi-content-copy"
                @click="copyPublicLink"
              >
                {{ t('report.copy_link') }}
              </v-btn>
              <v-btn
                color="warning"
                variant="tonal"
                prepend-icon="mdi-lock"
                data-testid="make-private-btn"
                @click="setShareStatus(false)"
              >
                {{ t('report.make_private') }}
              </v-btn>
            </template>
            <template v-else>
              <v-btn
                color="primary"
                variant="tonal"
                prepend-icon="mdi-share-variant"
                data-testid="make-public-btn"
                @click="showShareConfirmDialog = true"
              >
                {{ t('report.make_public') }}
              </v-btn>
            </template>
            <v-btn
              color="info"
              variant="tonal"
              prepend-icon="mdi-refresh"
              @click="reanalyze"
            >
              {{ t('report.reanalyze') }}
            </v-btn>
            <v-btn
              color="primary"
              variant="tonal"
              prepend-icon="mdi-printer"
              @click="printReport"
            >
              {{ t('report.export_pdf') }}
            </v-btn>
            <v-btn
              color="error"
              variant="tonal"
              prepend-icon="mdi-delete"
              @click="showDeleteDialog = true"
            >
              {{ t('report.delete') }}
            </v-btn>
          </div>
        </v-col>
      </v-row>
    </template>

    <template #dialogs>
      <v-dialog
        v-model="showShareConfirmDialog"
        max-width="460"
      >
        <v-card class="rounded-xl pa-4">
          <v-card-title class="text-h6 font-weight-bold text-primary">
            <v-icon
              icon="mdi-share-variant"
              class="mr-2"
            />
            {{ t('report.share_confirm_title') }}
          </v-card-title>
          <v-card-text class="pt-2">
            {{ t('report.share_confirm_text') }}
          </v-card-text>
          <v-card-actions class="justify-end">
            <v-btn
              variant="text"
              @click="showShareConfirmDialog = false"
            >
              {{ t('history.cancel') }}
            </v-btn>
            <v-btn
              color="primary"
              variant="flat"
              class="font-weight-bold"
              data-testid="confirm-share-btn"
              @click="confirmMakePublic"
            >
              {{ t('report.share_confirm_button') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>

      <v-dialog
        v-model="showDeleteDialog"
        max-width="400"
      >
        <v-card class="rounded-xl pa-4">
          <v-card-title class="text-h6 font-weight-bold text-error">
            <v-icon
              icon="mdi-alert-circle"
              class="mr-2"
            />
            {{ t('history.delete_confirm_title') }}
          </v-card-title>
          <v-card-text class="pt-2">
            {{ t('history.delete_confirm_text') }}
          </v-card-text>
          <v-card-actions class="justify-end">
            <v-btn
              variant="text"
              @click="showDeleteDialog = false"
            >
              {{ t('history.cancel') }}
            </v-btn>
            <v-btn
              color="error"
              variant="flat"
              class="font-weight-bold"
              @click="confirmDelete"
            >
              {{ t('history.delete') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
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
    class="py-12 text-center"
  >
    <v-alert
      type="error"
      variant="tonal"
      class="my-6 mx-auto"
      max-width="600"
    >
      {{ t('report.load_error_text') }}
    </v-alert>
    <v-btn
      to="/history"
      color="primary"
      prepend-icon="mdi-arrow-left"
    >
      {{ t('report.back_to_history') }}
    </v-btn>
  </v-container>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { useRoute, useRouter } from 'vue-router'

import { useReportDetails } from '@/modules/report/composables/useReportDetails'

import ReportContent from '@/modules/report/components/ReportContent.vue'

import { reportService } from '@/modules/report/services/reportService'

const route = useRoute()
const router = useRouter()
const reportId = route.params.id as string

const showDeleteDialog = ref(false)
const showShareConfirmDialog = ref(false)

const {
  t,
  locale,
  showAlert,
  report,
  isLoading,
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
} = useReportDetails(() => reportService.getReportDetails(reportId))

const copyPublicLink = async () => {
  if (!report.value) return
  const publicUrl = `${window.location.origin}/public-report/${report.value.id}`
  try {
    await navigator.clipboard.writeText(publicUrl)
    showAlert(t('history.share_success'), 'success')
  } catch {
    showAlert(`${t('history.public_link_prefix')}: ${publicUrl}`, 'info')
  }
}

const setShareStatus = async (targetPublicState: boolean) => {
  if (!report.value) return
  try {
    const updated = await reportService.setShareStatus(report.value.id, targetPublicState)
    report.value.isPublic = updated.isPublic
    if (updated.isPublic) {
      await copyPublicLink()
    } else {
      showAlert(t('history.make_private'), 'info')
    }
  } catch {
    showAlert(t('history.share_error'), 'error')
  }
}

const confirmMakePublic = async () => {
  showShareConfirmDialog.value = false
  await setShareStatus(true)
}

const reanalyze = () => {
  if (report.value?.target) {
    router.push({ name: 'dashboard', query: { ip: report.value.target } })
  }
}

const confirmDelete = async () => {
  showDeleteDialog.value = false
  if (!report.value) return
  try {
    await reportService.deleteReport(report.value.id)
    showAlert(t('history.delete_success'), 'success')
    router.push('/history')
  } catch {
    showAlert(t('history.delete_error'), 'error')
  }
}
</script>
