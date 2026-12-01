import i18n from '@/plugins/i18n'

const { t } = i18n.global

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/
const IPV4_RE = /^((25[0-5]|(2[0-4]|1\d|[1-9]|)\d)\.?\b){4}$/

const isEmpty = (v: unknown): boolean => v == null || v === ''

export const email = (v: string): true | string =>
  (!isEmpty(v) && EMAIL_RE.test(v)) || t('validations.email')

export const password = (v: string): true | string =>
  isEmpty(v) || PASSWORD_RE.test(v) || t('validations.password')

export const minLength = (length: number) => (v: string): true | string =>
  isEmpty(v) || v.length >= length || t('validations.minLength', { length })

export const same = (valToCompare: string) => (v: string): true | string =>
  v === valToCompare || t('validations.passwords_no_match')

export const required = (v: unknown): true | string =>
  (Array.isArray(v) || typeof v === 'boolean' || !isEmpty(v)) || t('validations.required')

export const ipv4 = (v: string): true | string =>
  (!isEmpty(v) && IPV4_RE.test(v.trim())) || t('validations.invalid_ip')
