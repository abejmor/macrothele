import { describe, it, expect } from 'vitest'

import { email, password, minLength, same, required, ipv4 } from '@/validators'

describe('validators', () => {
  it('validates email addresses', () => {
    expect(email('user@macrothele.local')).toBe(true)
    expect(typeof email('invalid-email')).toBe('string')
    expect(typeof email('')).toBe('string')
  })

  it('validates password complexity rules', () => {
    expect(password('Macrothele123')).toBe(true)
    expect(password('')).toBe(true)
    expect(typeof password('weakpass')).toBe('string')
  })

  it('validates minLength and matching fields', () => {
    const checkMin8 = minLength(8)
    expect(checkMin8('12345678')).toBe(true)
    expect(typeof checkMin8('123')).toBe('string')

    const checkSame = same('Secret123')
    expect(checkSame('Secret123')).toBe(true)
    expect(typeof checkSame('Other123')).toBe('string')
  })

  it('validates required fields and IPv4 targets', () => {
    expect(required('ok')).toBe(true)
    expect(required(true)).toBe(true)
    expect(typeof required('')).toBe('string')

    expect(ipv4('172.20.0.20')).toBe(true)
    expect(typeof ipv4('999.0.0.1')).toBe('string')
    expect(typeof ipv4('')).toBe('string')
  })
})
