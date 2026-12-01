import { ApiClient } from '@/apis/client'

export interface RegisterPayload {
  name?: string;
  email: string;
  password: string;
}

class AuthService extends ApiClient {
  get baseUrl() {
    return '/auth'
  }
  async login(email: string, password: string) {
    return this.axiosInstance.post(`${this.baseUrl}/login`, { email, password }).then(response => response.data)
  }
  async register(payload: RegisterPayload) {
    return this.axiosInstance.post(`${this.baseUrl}/register`, payload).then(response => response.data)
  }
  async getUserInfo() {
    return this.axiosInstance.get(`${this.baseUrl}/profile`).then(response => response.data)
  }
}

export const authService = new AuthService()
