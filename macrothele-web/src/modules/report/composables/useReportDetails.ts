import { ref, onMounted, onBeforeUnmount, computed } from 'vue'

import { useI18n } from 'vue-i18n'

import { useAlert } from '@/composables/useAlert'

import type { ReportItem } from '@/modules/report/services/reportService'

import { getScoreColor } from '@/modules/report/helpers/reportDisplay'

export interface DeductionItem {
  category: 'CVE' | 'PORT' | 'HEADER' | 'TLS' | 'SSL'
  description: string
  points: number
}

const CATEGORY_LABEL_KEYS: Record<string, string> = {
  CVE:    'report.category_cve',
  PORT:   'report.category_port',
  HEADER: 'report.category_header',
  TLS:    'report.category_tls',
  SSL:    'report.category_ssl'
}

export function useReportDetails(
  loadReport: ()=> Promise<ReportItem>,
  onLoadError?: (status: number | null)=> void
) {
  const { t, locale } = useI18n()
  const { showAlert } = useAlert()

  const report = ref<ReportItem | null>(null)
  const isLoading = ref(true)
  const errorStatus = ref<number | null>(null)
  const animatedScoreValue = ref(0)

  let scoreAnimationTimer: ReturnType<typeof setTimeout> | null = null

  const hasNumericScore = computed(() => {
    const value = report.value?.data?.analysis?.scoreValue
    return typeof value === 'number' && !Number.isNaN(value) && report.value?.score !== 'UNKNOWN'
  })

  const isPartialReport = computed(() => {
    if (!report.value) return false
    if (report.value.score === 'UNKNOWN' || report.value.status === 'FAILED') return false
    return (
      report.value.status === 'PARTIAL' ||
      report.value.data?.analysis?.evaluationComplete === false
    )
  })

  const isWebUnreachable = computed(() => report.value?.data?.headers?.isReachable === false)

  const hasUnverifiedCves = computed(() =>
    Boolean(report.value?.data?.nmap?.ports?.some(p => p.cveCheckStatus === 'UNVERIFIED'))
  )

  const scoreColor = computed(() => getScoreColor(report.value?.score))

  const scoreDeductions = computed<DeductionItem[]>(
    () => report.value?.data?.analysis?.deductions || []
  )

  const totalDeductions = computed(() =>
    scoreDeductions.value.reduce((acc, curr) => acc + curr.points, 0)
  )

  const getDeductionCategoryLabel = (category: string) => {
    const key = CATEGORY_LABEL_KEYS[category]
    return key ? t(key) : category
  }

  const fetchReport = async () => {
    try {
      report.value = await loadReport()
      scoreAnimationTimer = setTimeout(() => {
        animatedScoreValue.value = hasNumericScore.value
          ? (report.value?.data?.analysis?.scoreValue ?? 0)
          : 0
      }, 150)
    } catch (error: unknown) {
      const axiosErr = error as { response?: { status?: number } }
      errorStatus.value = axiosErr?.response?.status ?? null
      if (onLoadError) {
        onLoadError(errorStatus.value)
      } else {
        showAlert(t('report.not_available_title'), 'error')
      }
    } finally {
      isLoading.value = false
    }
  }

  onMounted(() => {
    fetchReport()
  })

  onBeforeUnmount(() => {
    if (scoreAnimationTimer) {
      clearTimeout(scoreAnimationTimer)
      scoreAnimationTimer = null
    }
  })

  const printReport = () => {
    window.print()
  }

  const copySnippet = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      showAlert(t('report.snippet_copied'), 'success')
    } catch {
      showAlert(`${t('report.snippet_prefix')}: ${code}`, 'info')
    }
  }

  return {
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
  }
}
