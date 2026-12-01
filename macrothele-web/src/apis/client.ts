import axios from 'axios'

import { getToken, clearAllTokenStorage } from '@/shared/helpers/tokenStorage'

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_APP_API_URL,
  timeout: 130000
})

axiosInstance.interceptors.request.use(request => {
  const token = getToken()
  if (token) {
    request.headers.Authorization = `Bearer ${token}`
  }
  return request
}, error => {
  return Promise.reject(error)
})

axiosInstance.interceptors.response.use(response => {
  return response
}, error => {
  const status = error?.response?.status
  if (status === 401) {
    clearAllTokenStorage()

    if (
      typeof window !== 'undefined' &&
      !window.location.pathname.includes('/login') &&
      !window.location.pathname.includes('/register') &&
      !window.location.pathname.includes('/public-report')
    ) {
      window.location.href = '/login?expired=1'
    }
  }
  return Promise.reject(error)
})

export class ApiClient {
  get axiosInstance() {
    return axiosInstance
  }
  get baseUrl() {
    return ''
  }
}
