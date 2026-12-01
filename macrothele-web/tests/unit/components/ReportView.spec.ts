import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, it, expect, beforeEach, vi } from 'vitest'

import ReportView from '@/modules/report/pages/ReportView.vue'
import { reportService } from '@/modules/report/services/reportService'

const mockPush = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush
  }),
  useRoute: () => ({
    params: { id: 'report-123' }
  })
}))

const slotStub = { template: '<div><slot /></div>' }
const reportStubs = {
  'v-container':             slotStub,
  'v-card':                  slotStub,
  'v-card-title':            slotStub,
  'v-card-text':             slotStub,
  'v-card-actions':          slotStub,
  'v-card-subtitle':         slotStub,
  'v-btn':                   { template: '<button><slot /></button>' },
  'v-icon':                  true,
  'v-table':                 { template: '<table><slot /></table>' },
  'v-chip':                  { template: '<span><slot /></span>' },
  'v-dialog':                slotStub,
  'v-select':                true,
  'v-row':                   slotStub,
  'v-col':                   slotStub,
  'v-list':                  slotStub,
  'v-list-item':             slotStub,
  'v-list-item-title':       slotStub,
  'v-list-item-subtitle':    slotStub,
  'v-alert':                 slotStub,
  'v-progress-circular':     slotStub,
  'v-expansion-panels':      slotStub,
  'v-expansion-panel':       slotStub,
  'v-expansion-panel-title': slotStub,
  'v-expansion-panel-text':  slotStub,
  'v-timeline':              slotStub,
  'v-timeline-item':         slotStub,
  'v-divider':               true,
  'v-spacer':                true
}

describe('ReportView Component', () => {
  const mockReport = {
    id:        'report-123',
    target:    '172.20.0.20',
    status:    'COMPLETED',
    score:     'A',
    isPublic:  false,
    createdAt: '2026-08-09T10:00:00Z',
    data:      {
      nmap:     { ports: [{ portId: 80, protocol: 'tcp', state: 'open', service: 'http', cveCheckStatus: 'VERIFIED', cves: [] }] },
      headers:  { isReachable: true, serverBanner: 'nginx/1.18.0', missingHeaders: [], ssl: { hasSsl: true, isValid: true, issuer: 'Let\'s Encrypt', daysRemaining: 85 } },
      analysis: { scoreValue: 100, evaluationComplete: true, mitigations: [{ title: 'Mitigación', description: 'Configure Strict-Transport-Security header' }] }
    }
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('renders report details correctly when report loads', async () => {
    vi.spyOn(reportService, 'getReportDetails').mockResolvedValue(mockReport as any)

    const wrapper = mount(ReportView, {
      global: { stubs: reportStubs }
    })

    await wrapper.vm.$nextTick()
    expect(wrapper.exists()).toBe(true)
    const vm = wrapper.vm as any
    expect(vm.report).toBeDefined()
    expect(vm.scoreColor).toBe('success')
    expect(vm.isPartialReport).toBe(false)
    expect(vm.hasNumericScore).toBe(true)
  })

  it('renders fallback error alert if report fails to load', async () => {
    vi.spyOn(reportService, 'getReportDetails').mockRejectedValue(new Error('Report not found'))

    const wrapper = mount(ReportView, {
      global: { stubs: reportStubs }
    })

    await wrapper.vm.$nextTick()
    expect(wrapper.exists()).toBe(true)
    const vm = wrapper.vm as any
    expect(vm.report).toBeNull()
  })

  it('updates share status idempotently and preserves visual state on PATCH failure', async () => {
    vi.spyOn(reportService, 'getReportDetails').mockResolvedValue({ ...mockReport } as any)
    const shareSpy = vi.spyOn(reportService, 'setShareStatus')
      .mockResolvedValueOnce({ id: 'report-123', isPublic: true })
      .mockRejectedValueOnce(new Error('HTTP 500 DB Error'))

    const wrapper = mount(ReportView, {
      global: { stubs: reportStubs }
    })

    await wrapper.vm.$nextTick()
    const vm = wrapper.vm as any

    await vm.confirmMakePublic()
    expect(shareSpy).toHaveBeenCalledWith('report-123', true)
    expect(vm.report.isPublic).toBe(true)

    await vm.setShareStatus(false)
    expect(shareSpy).toHaveBeenCalledWith('report-123', false)
    expect(vm.report.isPublic).toBe(true)
  })

  it('renders PARTIAL banners, partial badge and No verificado chip when Vulners/web is incomplete', async () => {
    const partialReport = {
      ...mockReport,
      status: 'PARTIAL',
      score:  'B',
      data:   {
        nmap: {
          ports: [
            { portId: 22, protocol: 'tcp', state: 'open', service: 'ssh', version: 'OpenSSH 8.2', cveCheckStatus: 'UNVERIFIED', cves: [] }
          ]
        },
        headers:  { isReachable: false, missingHeaders: [], ssl: { hasSsl: false } },
        analysis: { scoreValue: 85, evaluationComplete: false, deductions: [{ category: 'TLS', description: 'TLS', points: -10 }] }
      }
    }
    vi.spyOn(reportService, 'getReportDetails').mockResolvedValue(partialReport as any)

    const wrapper = mount(ReportView, {
      global: { stubs: reportStubs }
    })

    await flushPromises()
    const vm = wrapper.vm as any

    expect(vm.isPartialReport).toBe(true)
    expect(vm.isWebUnreachable).toBe(true)
    expect(vm.hasUnverifiedCves).toBe(true)
    expect(wrapper.find('[data-testid="partial-score-badge"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="partial-web-alert"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="partial-cve-alert"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="cve-unverified-chip"]').exists()).toBe(true)
  })

  it('handles UNKNOWN report with scoreValue null without displaying misleading 0/100', async () => {
    const unknownReport = {
      ...mockReport,
      status: 'COMPLETED',
      score:  'UNKNOWN',
      data:   {
        nmap:     { isUp: false, ports: [] },
        headers:  { isReachable: false, missingHeaders: [] },
        analysis: { scoreValue: null, evaluationComplete: false, criticalIssues: ['Host unreachable'] }
      }
    }
    vi.spyOn(reportService, 'getReportDetails').mockResolvedValue(unknownReport as any)

    const wrapper = mount(ReportView, {
      global: { stubs: reportStubs }
    })

    await flushPromises()
    const vm = wrapper.vm as any
    expect(vm.hasNumericScore).toBe(false)
    expect(wrapper.find('[data-testid="unreachable-chip"]').exists()).toBe(true)
  })

  it('triggers window.print on printReport', async () => {
    vi.spyOn(reportService, 'getReportDetails').mockResolvedValue(mockReport as any)
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})

    const wrapper = mount(ReportView, {
      global: { stubs: reportStubs }
    })

    await wrapper.vm.$nextTick()
    const vm = wrapper.vm as any
    vm.printReport()
    expect(printSpy).toHaveBeenCalled()
  })

  it('renders appropriate code snippet for security mitigations in DOM', async () => {
    vi.spyOn(reportService, 'getReportDetails').mockResolvedValue(mockReport as any)

    const wrapper = mount(ReportView, {
      global: { stubs: reportStubs }
    })

    await flushPromises()
    expect(wrapper.text()).toContain('add_header Strict-Transport-Security')
  })
})
