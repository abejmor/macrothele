import { ApiClient } from '@/apis/client'

export interface ScanRequest {
  target: string;
  consent: boolean;
}

export interface ScanResponse {
  message: string;
  reportId: string;
  score: string;
  status: string;
}

class ScannerService extends ApiClient {
  get baseUrl() {
    return '/scanner'
  }

  async launchScan(payload: ScanRequest): Promise<ScanResponse> {
    const response = await this.axiosInstance.post<ScanResponse>(`${this.baseUrl}/scan`, payload, {
      timeout: 130000
    })
    return response.data
  }
}

export const scannerService = new ScannerService()
