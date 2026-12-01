import { ApiClient } from '@/apis/client'

export interface ReportData {
  nmap?: {
    isUp?: boolean;
    ports?: Array<{
      portId: number;
      protocol?: string;
      state?: string;
      service?: string;
      version?: string;
      cveCheckStatus?: 'VERIFIED' | 'UNVERIFIED';
      cves?: Array<{ id: string; cvss: number }>;
    }>;
  };
  headers?: {
    url?: string;
    isReachable?: boolean;
    serverBanner?: string;
    responseTimeMs?: number;
    headers?: {
      strictTransportSecurity?: boolean;
      xFrameOptions?: boolean;
      xContentTypeOptions?: boolean;
      contentSecurityPolicy?: boolean;
    };
    missingHeaders?: string[];
    ssl?: {
      hasSsl?: boolean;
      isValid?: boolean;
      issuer?: string;
      daysRemaining?: number;
      validFrom?: string;
      validTo?: string;
    };
  };
  analysis?: {
    score?: string;
    scoreValue?: number | null;
    evaluationComplete?: boolean;
    criticalIssues?: string[];
    warnings?: string[];
    mitigations?: Array<{
      type?: string;
      title: string;
      description: string;
    }>;
    deductions?: Array<{
      category: 'CVE' | 'PORT' | 'HEADER' | 'TLS' | 'SSL';
      description: string;
      points: number;
    }>;
  };
}

export interface ReportItem {
  id: string;
  target: string;
  status: string;
  score: string;
  isPublic?: boolean;
  createdAt: string;
  data?: ReportData;
}

class ReportService extends ApiClient {
  get baseUrl() {
    return '/reports'
  }

  async getUserReports(): Promise<ReportItem[]> {
    const response = await this.axiosInstance.get<ReportItem[]>(this.baseUrl)
    return response.data
  }

  async getReportDetails(id: string): Promise<ReportItem> {
    const response = await this.axiosInstance.get<ReportItem>(`${this.baseUrl}/${id}`)
    return response.data
  }

  async getPublicReport(id: string): Promise<ReportItem> {
    const response = await this.axiosInstance.get<ReportItem>(`${this.baseUrl}/public/${id}`)
    return response.data
  }

  async setShareStatus(id: string, isPublic: boolean): Promise<{ id: string; isPublic: boolean }> {
    const response = await this.axiosInstance.patch<{ id: string; isPublic: boolean }>(
      `${this.baseUrl}/${id}/share`,
      { isPublic }
    )
    return response.data
  }

  async deleteReport(id: string): Promise<void> {
    await this.axiosInstance.delete(`${this.baseUrl}/${id}`)
  }
}

export const reportService = new ReportService()
