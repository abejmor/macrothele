import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, it, expect, beforeEach, vi } from 'vitest'

import { useAlert } from '@/composables/useAlert'

import DashboardView from '@/modules/dashboard/pages/DashboardView.vue'
import { scannerService } from '@/modules/dashboard/services/scannerService'

const mockPush = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush
  }),
  useRoute: () => ({
    query: {}
  })
}))

const dashboardStubs = [
  'v-container', 'v-row', 'v-col', 'v-card', 'v-card-title', 'v-card-text',
  'v-icon', 'v-form', 'v-text-field', 'v-checkbox', 'v-btn'
]

describe('DashboardView Component', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('renders dashboard card and scan input form correctly', () => {
    const wrapper = mount(DashboardView, {
      global: { stubs: dashboardStubs }
    })

    expect(wrapper.exists()).toBe(true)
  })

  it('launches scan with consent: true on valid IPv4 and legal agreement accepted', async () => {
    const mockResponse = {
      message:  'Scan completed',
      reportId: 'rep-new-123',
      score:    'A',
      status:   'COMPLETED'
    }
    const scanSpy = vi.spyOn(scannerService, 'launchScan').mockResolvedValue(mockResponse)

    const wrapper = mount(DashboardView, {
      global: { stubs: dashboardStubs }
    })

    const vm = wrapper.vm as any
    vm.target = '172.20.0.20'
    vm.legalAccepted = true
    await wrapper.vm.$nextTick()

    expect(vm.isValidIp).toBe(true)

    await vm.startScan()

    expect(scanSpy).toHaveBeenCalledWith({ target: '172.20.0.20', consent: true })
    expect(mockPush).toHaveBeenCalledWith({ name: 'reportDetails', params: { id: 'rep-new-123' } })
  })

  it('does not launch scan if legal agreement is not accepted or IP is invalid', async () => {
    const scanSpy = vi.spyOn(scannerService, 'launchScan')

    const wrapper = mount(DashboardView, {
      global: { stubs: dashboardStubs }
    })

    const vm = wrapper.vm as any
    vm.target = 'invalid-ip'
    vm.legalAccepted = false
    await wrapper.vm.$nextTick()

    expect(vm.isValidIp).toBe(false)
    await vm.startScan()
    expect(scanSpy).not.toHaveBeenCalled()
  })

  it('displays specific alerts for HTTP 403 (SSRF), 503 (concurrency preserving form) and 504 (timeout)', async () => {
    const alert = useAlert()
    const wrapper = mount(DashboardView, {
      global: { stubs: dashboardStubs }
    })
    const vm = wrapper.vm as any
    vm.target = '127.0.0.1'
    vm.legalAccepted = true
    await wrapper.vm.$nextTick()

    vi.spyOn(scannerService, 'launchScan').mockRejectedValueOnce({
      response: { status: 403 }
    })
    await vm.startScan()
    expect(alert.color.value).toBe('error')
    expect(alert.message.value.toLowerCase()).toContain('restringido')

    vi.spyOn(scannerService, 'launchScan').mockRejectedValueOnce({
      response: { status: 503 }
    })
    await vm.startScan()
    expect(alert.color.value).toBe('warning')
    expect(vm.target).toBe('127.0.0.1')
    expect(vm.legalAccepted).toBe(true)

    vi.spyOn(scannerService, 'launchScan').mockRejectedValueOnce({
      response: { status: 504 }
    })
    await vm.startScan()
    expect(alert.color.value).toBe('error')
    expect(alert.message.value).toContain('120 s')

    expect(vm.isLoading).toBe(false)
    expect(mockPush).not.toHaveBeenCalled()
  })
})
