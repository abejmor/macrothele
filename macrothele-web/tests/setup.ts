import { config, RouterLinkStub, enableAutoUnmount } from '@vue/test-utils'
import { afterEach, vi } from 'vitest'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'

import i18n from '@/plugins/i18n'

enableAutoUnmount(afterEach)

const vuetify = createVuetify({
  components,
  directives
})

config.global.plugins = [vuetify, i18n]
config.global.stubs = {
  'router-link': RouterLinkStub
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value:    vi.fn().mockImplementation(query => ({
    matches:             false,
    media:               query,
    onchange:            null,
    addListener:         vi.fn(),
    removeListener:      vi.fn(),
    addEventListener:    vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent:       vi.fn()
  }))
})

global.IntersectionObserver = vi.fn().mockImplementation(() => ({
  disconnect: vi.fn(),
  observe:    vi.fn(),
  unobserve:  vi.fn()
}))

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  disconnect: vi.fn(),
  observe:    vi.fn(),
  unobserve:  vi.fn()
}))

const createMemoryStorage = (): Storage => {
  let store: Record<string, string> = {}
  return {
    get length() {
      return Object.keys(store).length
    },
    clear() {
      store = {}
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null
    },
    removeItem(key: string) {
      delete store[key]
    },
    setItem(key: string, value: string) {
      store[key] = String(value)
    }
  }
}

if (typeof window !== 'undefined' && typeof window.localStorage?.getItem !== 'function') {
  Object.defineProperty(window, 'localStorage', {
    value:        createMemoryStorage(),
    configurable: true,
    writable:     true
  })
}

if (typeof window !== 'undefined' && typeof window.sessionStorage?.getItem !== 'function') {
  Object.defineProperty(window, 'sessionStorage', {
    value:        createMemoryStorage(),
    configurable: true,
    writable:     true
  })
}

if (typeof globalThis.localStorage?.getItem !== 'function' && typeof window !== 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value:        window.localStorage,
    configurable: true,
    writable:     true
  })
}

if (typeof globalThis.sessionStorage?.getItem !== 'function' && typeof window !== 'undefined') {
  Object.defineProperty(globalThis, 'sessionStorage', {
    value:        window.sessionStorage,
    configurable: true,
    writable:     true
  })
}
