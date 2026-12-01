import { ref, computed, watch } from 'vue'

import { reportService, type ReportItem } from '@/modules/report/services/reportService'

export interface DiffPort {
  portId: number
  protocol?: string
  service?: string
  version?: string
  state?: string
}

export function useCompareScans() {
  const compareReport1 = ref<ReportItem | null>(null)
  const compareReport2 = ref<ReportItem | null>(null)
  const fullReport1 = ref<ReportItem | null>(null)
  const fullReport2 = ref<ReportItem | null>(null)
  const isDiffLoading = ref(false)

  const swapReports = () => {
    const temp = compareReport1.value
    compareReport1.value = compareReport2.value
    compareReport2.value = temp
  }

  watch([compareReport1, compareReport2], async ([rep1, rep2]) => {
    if (!rep1 || !rep2) return
    isDiffLoading.value = true
    try {
      const [d1, d2] = await Promise.all([
        rep1.data ? rep1 : reportService.getReportDetails(rep1.id),
        rep2.data ? rep2 : reportService.getReportDetails(rep2.id)
      ])
      fullReport1.value = d1
      fullReport2.value = d2
    } catch {
      fullReport1.value = null
      fullReport2.value = null
    } finally {
      isDiffLoading.value = false
    }
  }, { immediate: true })

  const isSameTarget = computed(() => {
    if (!compareReport1.value || !compareReport2.value) return false
    return compareReport1.value.target === compareReport2.value.target
  })

  const hasUnknownScore = computed(() => {
    const reportsToCheck = [compareReport1.value, compareReport2.value, fullReport1.value, fullReport2.value]
    return reportsToCheck.some(
      r => r?.score === 'UNKNOWN' || r?.data?.analysis?.scoreValue === null
    )
  })

  const hasPartialReport = computed(() => {
    const reportsToCheck = [compareReport1.value, compareReport2.value, fullReport1.value, fullReport2.value]
    return reportsToCheck.some(
      r =>
        r?.score !== 'UNKNOWN' &&
        (r?.status === 'PARTIAL' || r?.data?.analysis?.evaluationComplete === false)
    )
  })

  const scoreDelta = computed<number | null>(() => {
    if (hasUnknownScore.value) return null
    if (!fullReport1.value || !fullReport2.value) return 0
    const s1 = fullReport1.value.data?.analysis?.scoreValue ?? 0
    const s2 = fullReport2.value.data?.analysis?.scoreValue ?? 0
    return s2 - s1
  })

  const diffPorts = computed(() => {
    if (!fullReport1.value || !fullReport2.value) {
      return { newPorts: [] as DiffPort[], closedPorts: [] as DiffPort[], samePorts: [] as DiffPort[] }
    }
    const openList1: DiffPort[] = (fullReport1.value.data?.nmap?.ports ?? [])
      .filter((p) => p.state === 'open' || !p.state)
    const openList2: DiffPort[] = (fullReport2.value.data?.nmap?.ports ?? [])
      .filter((p) => p.state === 'open' || !p.state)

    const ports1 = openList1.map((p) => p.portId)
    const ports2 = openList2.map((p) => p.portId)

    const newPorts = openList2.filter((p) => !ports1.includes(p.portId))
    const closedPorts = openList1.filter((p) => !ports2.includes(p.portId))
    const samePorts = openList2.filter((p) => ports1.includes(p.portId))

    return { newPorts, closedPorts, samePorts }
  })

  const diffHeaders = computed(() => {
    if (
      fullReport1.value?.data?.headers?.isReachable === false ||
      fullReport2.value?.data?.headers?.isReachable === false
    ) {
      return { addedHeaders: [] as string[], lostHeaders: [] as string[] }
    }
    const missing1 = fullReport1.value?.data?.headers?.missingHeaders || []
    const missing2 = fullReport2.value?.data?.headers?.missingHeaders || []

    const addedHeaders = missing1.filter((h: string) => !missing2.includes(h))
    const lostHeaders = missing2.filter((h: string) => !missing1.includes(h))

    return { addedHeaders, lostHeaders }
  })

  return {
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
  }
}
