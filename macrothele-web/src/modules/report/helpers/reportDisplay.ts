export const SCORE_COLORS: Record<string, string> = {
  A: 'success',
  B: 'info',
  C: 'warning',
  D: 'orange',
  F: 'error'
}

export const getScoreColor = (score?: string): string => {
  return (score && SCORE_COLORS[score]) || 'grey'
}

const DEDUCTION_CATEGORY_COLORS: Record<string, string> = {
  CVE:    'error',
  PORT:   'warning',
  HEADER: 'info',
  TLS:    'purple',
  SSL:    'purple'
}

export const getDeductionCategoryColor = (category: string): string => {
  return DEDUCTION_CATEGORY_COLORS[category] || 'primary'
}

const MITIGATION_SNIPPETS: ReadonlyArray<{ keywords: readonly string[]; requireAll?: boolean; snippet: string }> = [
  { keywords: ['strict-transport-security', 'hsts'], snippet: 'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;' },
  { keywords: ['x-frame-options'], snippet: 'add_header X-Frame-Options "DENY" always;' },
  { keywords: ['x-content-type-options'], snippet: 'add_header X-Content-Type-Options "nosniff" always;' },
  { keywords: ['content-security-policy', 'csp'], snippet: "add_header Content-Security-Policy \"default-src 'self';\" always;" },
  { keywords: ['vsftpd', '2011-2523'], requireAll: true, snippet: 'sudo apt update && sudo apt install --only-upgrade vsftpd' },
  { keywords: ['proftpd'], snippet: 'sudo apt update && sudo apt install --only-upgrade proftpd-basic' },
  { keywords: ['ftp'], snippet: 'sudo systemctl disable --now vsftpd && sudo ufw deny 21/tcp' },
  { keywords: ['telnet'], snippet: 'sudo systemctl disable --now inetd && sudo ufw deny 23/tcp' },
  { keywords: ['mysql'], snippet: 'sudo ufw deny 3306/tcp' },
  { keywords: ['ssh'], snippet: 'sudo apt update && sudo apt install --only-upgrade openssh-server' },
  { keywords: ['certbot', 'certificado tls'], snippet: 'sudo certbot --nginx' }
]

export const getMitigationCodeSnippet = (mitText: string): string => {
  if (!mitText) return ''
  const text = mitText.toLowerCase()
  const matched = MITIGATION_SNIPPETS.find(({ keywords, requireAll }) =>
    requireAll ? keywords.every(k => text.includes(k)) : keywords.some(k => text.includes(k))
  )
  return matched ? matched.snippet : ''
}
