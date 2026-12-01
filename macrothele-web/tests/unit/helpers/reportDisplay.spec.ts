import { describe, it, expect } from 'vitest'

import {
  getScoreColor,
  getDeductionCategoryColor,
  getMitigationCodeSnippet
} from '@/modules/report/helpers/reportDisplay'

describe('reportDisplay helpers', () => {
  it('maps score letters to expected Vuetify colors', () => {
    expect(getScoreColor('A')).toBe('success')
    expect(getScoreColor('B')).toBe('info')
    expect(getScoreColor('C')).toBe('warning')
    expect(getScoreColor('D')).toBe('orange')
    expect(getScoreColor('F')).toBe('error')
    expect(getScoreColor('UNKNOWN')).toBe('grey')
  })

  it('maps deduction categories to expected chip colors', () => {
    expect(getDeductionCategoryColor('CVE')).toBe('error')
    expect(getDeductionCategoryColor('PORT')).toBe('warning')
    expect(getDeductionCategoryColor('HEADER')).toBe('info')
    expect(getDeductionCategoryColor('TLS')).toBe('purple')
    expect(getDeductionCategoryColor('OTHER')).toBe('primary')
  })

  it('resolves table-driven hardening snippets cleanly', () => {
    expect(getMitigationCodeSnippet('Configure HSTS header')).toContain('Strict-Transport-Security')
    expect(getMitigationCodeSnippet('Missing x-frame-options')).toContain('add_header X-Frame-Options')
    expect(getMitigationCodeSnippet('Backdoor in vsftpd (CVE-2011-2523)')).toContain('vsftpd')
    expect(getMitigationCodeSnippet('Disable insecure FTP daemon')).toContain('ufw deny 21/tcp')
    expect(getMitigationCodeSnippet('Unrelated message')).toBe('')
  })
})
