import { describe, it, expect, vi, beforeEach } from 'vitest'

import { reportService } from '@/modules/report/services/reportService'

describe('reportService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should fetch user reports list via GET /reports', async () => {
    const mockReports = [
      { id: '1', target: '192.168.1.50', status: 'COMPLETED', score: 'B', isPublic: false, createdAt: '2026-08-08' }
    ]

    const getSpy = vi.spyOn(reportService.axiosInstance, 'get').mockResolvedValue({ data: mockReports } as any)

    const reports = await reportService.getUserReports()

    expect(getSpy).toHaveBeenCalledWith('/reports')
    expect(reports.length).toBe(1)
    expect(reports[0].target).toBe('192.168.1.50')
  })

  it('should fetch detailed report via GET /reports/:id', async () => {
    const mockDetailedReport = {
      id:        'rep-123',
      target:    '192.168.1.50',
      status:    'COMPLETED',
      score:     'A',
      isPublic:  true,
      createdAt: '2026-08-08T19:00:00Z',
      data:      {
        headers: {
          serverBanner: 'Apache/2.4.41 (Ubuntu)',
          ssl:          {
            hasSsl:        true,
            isValid:       true,
            issuer:        "Let's Encrypt",
            daysRemaining: 85
          }
        }
      }
    }

    const getSpy = vi.spyOn(reportService.axiosInstance, 'get').mockResolvedValue({ data: mockDetailedReport } as any)

    const report = await reportService.getReportDetails('rep-123')

    expect(getSpy).toHaveBeenCalledWith('/reports/rep-123')
    expect(report.id).toBe('rep-123')
    expect(report.data?.headers?.serverBanner).toBe('Apache/2.4.41 (Ubuntu)')
    expect(report.data?.headers?.ssl?.daysRemaining).toBe(85)
  })

  it('should fetch public report via GET /reports/public/:id', async () => {
    const mockPublic = { id: 'pub-456', target: 'example.com', isPublic: true }
    const getSpy = vi.spyOn(reportService.axiosInstance, 'get').mockResolvedValue({ data: mockPublic } as any)

    const report = await reportService.getPublicReport('pub-456')

    expect(getSpy).toHaveBeenCalledWith('/reports/public/pub-456')
    expect(report.id).toBe('pub-456')
  })

  it('should set share status idempotently via PATCH /reports/:id/share with { isPublic }', async () => {
    const mockUpdated = { id: 'rep-123', isPublic: true }
    const patchSpy = vi.spyOn(reportService.axiosInstance, 'patch').mockResolvedValue({ data: mockUpdated } as any)

    const result = await reportService.setShareStatus('rep-123', true)

    expect(patchSpy).toHaveBeenCalledWith('/reports/rep-123/share', { isPublic: true })
    expect(result.isPublic).toBe(true)
  })

  it('should delete report via DELETE /reports/:id', async () => {
    const deleteSpy = vi.spyOn(reportService.axiosInstance, 'delete').mockResolvedValue({ data: undefined } as any)

    await reportService.deleteReport('rep-123')

    expect(deleteSpy).toHaveBeenCalledWith('/reports/rep-123')
  })
})
