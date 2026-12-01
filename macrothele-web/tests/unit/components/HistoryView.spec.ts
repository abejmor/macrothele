import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, it, expect, beforeEach, vi } from 'vitest'

import HistoryView from '@/modules/history/pages/HistoryView.vue'
import { reportService } from '@/modules/report/services/reportService'

const mockPush = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush
  })
}))

const slotStub = { template: '<div><slot /></div>' }
const historyStubs = {
  'v-container':         slotStub,
  'v-card':              slotStub,
  'v-card-title':        slotStub,
  'v-card-text':         slotStub,
  'v-card-actions':      slotStub,
  'v-btn':               { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' },
  'v-icon':              true,
  'v-table':             { template: '<table><slot /></table>' },
  'v-chip':              { template: '<span><slot /></span>' },
  'v-dialog':            slotStub,
  'v-select':            true,
  'v-row':               slotStub,
  'v-col':               slotStub,
  'v-list-item':         slotStub,
  'v-progress-linear':   true,
  'v-progress-circular': true,
  'v-text-field':        true,
  'v-spacer':            true,
  CompareScansDialog:    true
}

describe('HistoryView Component', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('renders history view component with empty state and disabled compare button', async () => {
    vi.spyOn(reportService, 'getUserReports').mockResolvedValue([])

    const wrapper = mount(HistoryView, {
      global: { stubs: historyStubs }
    })

    await flushPromises()
    expect(wrapper.exists()).toBe(true)
    const compareBtn = wrapper.find('[data-testid="compare-reports-btn"]')
    expect(compareBtn.exists()).toBe(true)
    expect(compareBtn.attributes('disabled')).toBeDefined()
  })

  it('renders history reports list, enables compare button (>= 2) and filters by target or grade', async () => {
    const mockReports = [
      { id: 'rep-1', target: '192.168.1.1', status: 'COMPLETED', score: 'A', scoreValue: 95, isPublic: false, createdAt: '2026-08-09T10:00:00Z', data: {} },
      { id: 'rep-2', target: '172.20.0.20', status: 'PARTIAL', score: 'F', scoreValue: 10, isPublic: true, createdAt: '2026-08-09T11:00:00Z', data: {} }
    ]
    vi.spyOn(reportService, 'getUserReports').mockResolvedValue(mockReports as any)

    const wrapper = mount(HistoryView, {
      global: { stubs: historyStubs }
    })

    await flushPromises()
    const vm = wrapper.vm as any
    expect(vm.filteredReports.length).toBe(2)
    expect(vm.getStatusColor('COMPLETED')).toBe('success')
    expect(vm.getStatusColor('PARTIAL')).toBe('warning')
    expect(vm.getStatusColor('FAILED')).toBe('error')
    expect(vm.getStatusColor('RUNNING')).toBe('grey')

    const compareBtn = wrapper.find('[data-testid="compare-reports-btn"]')
    expect(compareBtn.attributes('disabled')).toBeUndefined()

    vm.searchQuery = '172.20.0.20'
    expect(vm.filteredReports.length).toBe(1)
    expect(vm.filteredReports[0].id).toBe('rep-2')

    vm.searchQuery = ''
    vm.selectedScoreFilter = 'A'
    expect(vm.filteredReports.length).toBe(1)
    expect(vm.filteredReports[0].id).toBe('rep-1')
  })

  it('executes setShareStatus and deleteReport actions on user interaction', async () => {
    const mockReports = [
      { id: 'rep-1', target: '192.168.1.1', status: 'COMPLETED', score: 'A', scoreValue: 95, isPublic: false, createdAt: '2026-08-09T10:00:00Z', data: {} }
    ]
    vi.spyOn(reportService, 'getUserReports').mockResolvedValue(mockReports as any)
    const shareSpy = vi.spyOn(reportService, 'setShareStatus').mockResolvedValue({ id: 'rep-1', isPublic: true })
    const deleteSpy = vi.spyOn(reportService, 'deleteReport').mockResolvedValue(undefined as any)

    const wrapper = mount(HistoryView, {
      global: { stubs: historyStubs }
    })

    await flushPromises()

    const vm = wrapper.vm as any
    await vm.toggleShare(mockReports[0])
    expect(shareSpy).toHaveBeenCalledWith('rep-1', true)

    vm.reportToDeleteId = 'rep-1'
    await vm.confirmDelete()
    expect(deleteSpy).toHaveBeenCalledWith('rep-1')
  })

  it('calculates diff delta and port evolution correctly between two reports', async () => {
    const rep1 = {
      id:        'rep-1', target:    '192.168.1.1', score:     'C', createdAt: '2026-08-09T10:00:00Z',
      data:      { analysis: { scoreValue: 70 }, nmap: { ports: [{ portId: 80, protocol: 'tcp', service: 'http' }] }, headers: { missingHeaders: ['Strict-Transport-Security'] } }
    }
    const rep2 = {
      id:        'rep-2', target:    '192.168.1.1', score:     'A', createdAt: '2026-08-09T12:00:00Z',
      data:      { analysis: { scoreValue: 95 }, nmap: { ports: [] }, headers: { missingHeaders: [] } }
    }
    vi.spyOn(reportService, 'getUserReports').mockResolvedValue([rep1, rep2] as any)
    vi.spyOn(reportService, 'getReportDetails').mockImplementation(async (id) => id === 'rep-1' ? rep1 as any : rep2 as any)

    const wrapper = mount(HistoryView, {
      global: {
        stubs: [
          'v-container', 'v-card', 'v-card-title', 'v-card-text', 'v-card-actions',
          'v-btn', 'v-icon', 'v-table', 'v-chip', 'v-dialog', 'v-select', 'v-row', 'v-col', 'v-list-item', 'v-progress-linear', 'v-text-field', 'v-spacer'
        ]
      }
    })

    await wrapper.vm.$nextTick()
    const vm = wrapper.vm as any
    vm.compareReport1 = rep1
    vm.compareReport2 = rep2
    vm.fullReport1 = rep1
    vm.fullReport2 = rep2
    await wrapper.vm.$nextTick()

    expect(vm.scoreDelta).toBe(25)
    expect(vm.diffPorts.closedPorts.length).toBe(1)
    expect(vm.diffHeaders.addedHeaders.length).toBe(1)
  })
})
