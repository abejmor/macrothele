<template>
  <v-container class="history-view py-8">
    <div class="d-flex align-center justify-space-between mb-6">
      <div>
        <h1 class="text-h4 font-weight-bold">
          {{ t('history.title') }}
        </h1>
        <p class="text-subtitle-1 text-medium-emphasis">
          {{ t('history.subtitle') }}
        </p>
      </div>

      <v-btn
        :disabled="reports.length < 2"
        :title="reports.length < 2 ? t('history.compare_disabled_hint') : t('report.compare_reports')"
        color="primary"
        variant="elevated"
        prepend-icon="mdi-compare-horizontal"
        class="font-weight-bold rounded-lg"
        data-testid="compare-reports-btn"
        @click="openCompareDialog"
      >
        {{ t('report.compare_reports') }}
      </v-btn>
    </div>

    <v-card
      v-if="isLoading"
      class="text-center pa-12 rounded-xl border"
      elevation="0"
    >
      <v-progress-circular
        color="primary"
        size="54"
        indeterminate
      />
      <p class="text-subtitle-1 text-medium-emphasis mt-4">
        {{ t('history.loading') }}
      </p>
    </v-card>

    <v-card
      v-else-if="!isLoading && reports.length === 0"
      class="text-center pa-12 rounded-xl border border-dashed"
      elevation="0"
    >
      <v-icon
        icon="mdi-shield-search"
        size="64"
        color="grey"
        class="mb-4"
      />
      <h2 class="text-h6 font-weight-bold mb-2">
        {{ t('history.empty_title') }}
      </h2>
      <p class="text-medium-emphasis mb-6">
        {{ t('history.empty_subtitle') }}
      </p>
      <v-btn
        color="primary"
        to="/dashboard"
        prepend-icon="mdi-plus"
      >
        {{ t('history.start_scan') }}
      </v-btn>
    </v-card>

    <v-card
      v-if="!isLoading && reports.length > 0"
      class="rounded-xl border pa-4 mb-6 bg-surface"
      elevation="0"
    >
      <v-row class="align-center">
        <v-col
          cols="12"
          sm="5"
          md="4"
        >
          <v-text-field
            v-model="searchQuery"
            :placeholder="t('history.search_placeholder')"
            prepend-inner-icon="mdi-magnify"
            variant="outlined"
            density="compact"
            hide-details
            clearable
          />
        </v-col>

        <v-col
          cols="12"
          sm="4"
          md="3"
        >
          <v-select
            v-model="selectedScoreFilter"
            :items="scoreFilterItems"
            :label="t('history.filter_score')"
            item-title="title"
            item-value="value"
            variant="outlined"
            density="compact"
            hide-details
          />
        </v-col>

        <v-spacer />

        <v-col
          cols="12"
          sm="3"
          md="5"
          class="d-flex justify-end gap-2"
        >
          <v-btn
            color="primary"
            variant="tonal"
            prepend-icon="mdi-file-delimited"
            size="small"
            class="font-weight-bold rounded-lg"
            @click="exportToCsv"
          >
            {{ t('history.export_csv') }}
          </v-btn>
          <v-btn
            color="primary"
            variant="tonal"
            prepend-icon="mdi-code-json"
            size="small"
            class="font-weight-bold rounded-lg"
            @click="exportToJson"
          >
            {{ t('history.export_json') }}
          </v-btn>
        </v-col>
      </v-row>
    </v-card>

    <v-card
      v-if="!isLoading && reports.length > 0"
      class="rounded-xl border"
      elevation="2"
    >
      <v-table hover>
        <thead>
          <tr>
            <th class="text-left font-weight-bold">
              {{ t('history.table.target') }}
            </th>
            <th class="text-center font-weight-bold">
              {{ t('history.table.score') }}
            </th>
            <th class="text-center font-weight-bold">
              {{ t('history.table.status') }}
            </th>
            <th class="text-center font-weight-bold">
              {{ t('history.table.date') }}
            </th>
            <th class="text-center font-weight-bold">
              {{ t('history.table.visibility') }}
            </th>
            <th class="text-right font-weight-bold">
              {{ t('history.table.actions') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="report in filteredReports"
            :key="report.id"
            class="pointer"
            @click="navigateToReport(report.id)"
          >
            <td class="font-weight-medium">
              <v-icon
                icon="mdi-server"
                size="small"
                color="primary"
                class="mr-2"
              />
              {{ report.target }}
            </td>
            <td class="text-center">
              <v-chip
                :color="getScoreColor(report.score)"
                size="small"
                variant="flat"
                class="font-weight-bold"
              >
                {{ report.score }}
              </v-chip>
            </td>
            <td class="text-center">
              <v-chip
                :color="getStatusColor(report.status)"
                size="small"
                variant="tonal"
                class="font-weight-bold"
              >
                {{ getStatusLabel(report.status) }}
              </v-chip>
            </td>
            <td class="text-center text-body-2 text-medium-emphasis">
              {{ new Date(report.createdAt).toLocaleDateString(locale) }}
            </td>
            <td class="text-center">
              <v-chip
                :color="report.isPublic ? 'success' : 'grey'"
                size="x-small"
                variant="tonal"
              >
                {{ report.isPublic ? t('history.public') : t('history.private') }}
              </v-chip>
            </td>
            <td class="text-right">
              <div class="d-flex align-center justify-end gap-1">
                <v-btn
                  :title="t('history.view_report')"
                  variant="text"
                  color="primary"
                  icon="mdi-eye"
                  size="small"
                  @click.stop="navigateToReport(report.id)"
                />
                <v-btn
                  :color="report.isPublic ? 'success' : 'grey'"
                  :icon="report.isPublic ? 'mdi-content-copy' : 'mdi-share-variant'"
                  :title="report.isPublic ? t('history.copy_public_link') : t('history.make_public_share')"
                  variant="text"
                  size="small"
                  @click.stop="handleShareAction(report)"
                />
                <v-btn
                  :title="t('history.delete')"
                  variant="text"
                  color="error"
                  icon="mdi-delete"
                  size="small"
                  @click.stop="openDeleteDialog(report.id)"
                />
              </div>
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card>

    <CompareScansDialog
      v-model="showCompareDialog"
      :reports="reports"
      :compare-report1="compareReport1"
      :compare-report2="compareReport2"
      :full-report1="fullReport1"
      :full-report2="fullReport2"
      :is-diff-loading="isDiffLoading"
      :is-same-target="isSameTarget"
      :score-delta="scoreDelta"
      :has-unknown-score="hasUnknownScore"
      :has-partial-report="hasPartialReport"
      :diff-ports="diffPorts"
      :diff-headers="diffHeaders"
      @update:compare-report1="compareReport1 = $event"
      @update:compare-report2="compareReport2 = $event"
      @swap-reports="swapReports"
    />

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
  </v-container>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'

import { useRouter } from 'vue-router'

import { useI18n } from 'vue-i18n'

import { useAlert } from '@/composables/useAlert'
import { useCompareScans } from '@/modules/history/composables/useCompareScans'

import CompareScansDialog from '@/modules/history/components/CompareScansDialog.vue'

import { getScoreColor } from '@/modules/report/helpers/reportDisplay'
import { reportService, type ReportItem } from '@/modules/report/services/reportService'

const router = useRouter()
const { t, locale } = useI18n()
const { showAlert } = useAlert()
const reports = ref<ReportItem[]>([])
const isLoading = ref(true)
const showDeleteDialog = ref(false)
const showCompareDialog = ref(false)
const reportToDeleteId = ref<string | null>(null)

const searchQuery = ref('')
const selectedScoreFilter = ref('ALL')

const {
  compareReport1,
  compareReport2,
  fullReport1,
  fullReport2,
  isDiffLoading,
  isSameTarget,
  scoreDelta,
  hasUnknownScore,
  hasPartialReport,
  diffPorts,
  diffHeaders,
  swapReports
} = useCompareScans()

const scoreFilterItems = computed(() => [
  { title: t('common.all'), value: 'ALL' },
  { title: `${t('history.grade')} A`, value: 'A' },
  { title: `${t('history.grade')} B`, value: 'B' },
  { title: `${t('history.grade')} C`, value: 'C' },
  { title: `${t('history.grade')} D`, value: 'D' },
  { title: `${t('history.grade')} F`, value: 'F' }
])

const filteredReports = computed(() => {
  return reports.value.filter((rep) => {
    const query = searchQuery.value.toLowerCase().trim()
    const matchesQuery = !query || rep.target.toLowerCase().includes(query)
    const matchesScore = selectedScoreFilter.value === 'ALL' || rep.score === selectedScoreFilter.value
    return matchesQuery && matchesScore
  })
})

const downloadFile = (content: string, mimeType: string, extension: string) => {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', `macrothele_scan_history_${new Date().toISOString().slice(0, 10)}.${extension}`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const exportToCsv = () => {
  if (!filteredReports.value.length) return
  const headers = ['ID', 'Target', 'Score', 'Status', 'IsPublic', 'CreatedAt']
  const rows = filteredReports.value.map(r => [
    r.id,
    `"${r.target}"`,
    r.score,
    r.status,
    r.isPublic ? 'Public' : 'Private',
    `"${new Date(r.createdAt).toISOString()}"`
  ])
  const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n')
  downloadFile(csvContent, 'text/csv;charset=utf-8;', 'csv')
  showAlert(t('history.export_csv_success'), 'success')
}

const exportToJson = () => {
  if (!filteredReports.value.length) return
  downloadFile(JSON.stringify(filteredReports.value, null, 2), 'application/json', 'json')
  showAlert(t('history.export_json_success'), 'success')
}

const navigateToReport = (id: string) => {
  router.push({ name: 'reportDetails', params: { id } })
}

const handleShareAction = async (report: ReportItem) => {
  if (report.isPublic) {
    await copyPublicLink(report.id)
  } else {
    await toggleShare(report)
  }
}

const fetchHistory = async () => {
  try {
    reports.value = await reportService.getUserReports()
  } catch {
    showAlert(t('history.load_error'), 'error')
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchHistory()
})

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: 'success',
  PARTIAL:   'warning',
  FAILED:    'error',
  RUNNING:   'grey'
}

const getStatusColor = (status?: string) => (status ? STATUS_COLORS[status.toUpperCase()] || 'info' : 'info')

const STATUS_LABEL_KEYS: Record<string, string> = {
  COMPLETED: 'history.status_completed',
  PARTIAL:   'history.status_partial',
  FAILED:    'history.status_failed',
  RUNNING:   'history.status_running'
}

const getStatusLabel = (status = '') => {
  const key = STATUS_LABEL_KEYS[status.toUpperCase()]
  return key ? t(key) : status
}

const openCompareDialog = () => {
  if (reports.value.length >= 2 && (!compareReport1.value || !compareReport2.value)) {
    compareReport1.value = reports.value[1] || reports.value[0]
    compareReport2.value = reports.value[0]
  }
  showCompareDialog.value = true
}

const copyPublicLink = async (id: string) => {
  const publicUrl = `${window.location.origin}/public-report/${id}`
  try {
    await navigator.clipboard.writeText(publicUrl)
    showAlert(t('history.share_success'), 'success')
  } catch {
    showAlert(`${t('history.public_link_prefix')}: ${publicUrl}`, 'info')
  }
}

const toggleShare = async (report: ReportItem) => {
  try {
    const updated = await reportService.setShareStatus(report.id, !report.isPublic)
    report.isPublic = updated.isPublic
    if (updated.isPublic) {
      await copyPublicLink(report.id)
    } else {
      showAlert(t('history.make_private'), 'info')
    }
  } catch (error) {
    showAlert(t('history.share_error'), 'error')
  }
}

const openDeleteDialog = (id: string) => {
  reportToDeleteId.value = id
  showDeleteDialog.value = true
}

const confirmDelete = async () => {
  if (!reportToDeleteId.value) return
  const id = reportToDeleteId.value
  showDeleteDialog.value = false
  try {
    await reportService.deleteReport(id)
    reports.value = reports.value.filter(r => r.id !== id)
    showAlert(t('history.delete_success'), 'success')
  } catch (error) {
    showAlert(t('history.delete_error'), 'error')
  } finally {
    reportToDeleteId.value = null
  }
}
</script>

<style lang="scss" src="./HistoryView.scss" scoped />
