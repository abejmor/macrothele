import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, it, expect, beforeEach, vi } from 'vitest'

import PublicReportView from '@/modules/report/pages/PublicReportView.vue'
import { reportService } from '@/modules/report/services/reportService'

vi.mock('vue-router', () => ({
  useRoute: () => ({
    params: { id: 'pub-report-123' }
  })
}))

const slotStub = { template: '<div><slot /></div>' }
const publicReportStubs = {
  'v-container':             slotStub,
  'v-card':                  slotStub,
  'v-card-title':            slotStub,
  'v-card-text':             slotStub,
  'v-card-subtitle':         slotStub,
  'v-btn':                   { template: '<button><slot /></button>' },
  'v-icon':                  true,
  'v-table':                 { template: '<table><slot /></table>' },
  'v-chip':                  { template: '<span><slot /></span>' },
  'v-menu':                  slotStub,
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

describe('PublicReportView Component', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('displays specific revoked access message on HTTP 403 Forbidden', async () => {
    vi.spyOn(reportService, 'getPublicReport').mockRejectedValueOnce({
      response: { status: 403 }
    })

    const wrapper = mount(PublicReportView, {
      global: { stubs: publicReportStubs }
    })

    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.errorStatus).toBe(403)
    expect(wrapper.find('[data-testid="public-error-title"]').text()).toContain('revocado')
    expect(wrapper.find('[data-testid="public-error-text"]').text()).toContain('revocado')
  })

  it('displays specific not found message on HTTP 404 Not Found', async () => {
    vi.spyOn(reportService, 'getPublicReport').mockRejectedValueOnce({
      response: { status: 404 }
    })

    const wrapper = mount(PublicReportView, {
      global: { stubs: publicReportStubs }
    })

    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.errorStatus).toBe(404)
    expect(wrapper.find('[data-testid="public-error-title"]').text()).toContain('no encontrado')
  })

  it('renders anonymized public PARTIAL report with partial badge and No verificado chip', async () => {
    vi.spyOn(reportService, 'getPublicReport').mockResolvedValueOnce({
      id:        'pub-report-123',
      target:    '172.20.0.20',
      status:    'PARTIAL',
      score:     'C',
      isPublic:  true,
      createdAt: '2026-12-01T10:00:00Z',
      data:      {
        nmap: {
          isUp:  true,
          ports: [
            { portId: 22, protocol: 'tcp', state: 'open', service: 'ssh', version: 'OpenSSH 8.2', cveCheckStatus: 'UNVERIFIED', cves: [] }
          ]
        },
        headers:  { isReachable: false, missingHeaders: [], ssl: { hasSsl: false } },
        analysis: { scoreValue: 75, evaluationComplete: false, deductions: [] }
      }
    } as any)

    const wrapper = mount(PublicReportView, {
      global: { stubs: publicReportStubs }
    })

    await flushPromises()

    expect(wrapper.find('[data-testid="public-partial-badge"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="public-partial-web-alert"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="public-partial-cve-alert"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="public-cve-unverified-chip"]').exists()).toBe(true)
  })
})
