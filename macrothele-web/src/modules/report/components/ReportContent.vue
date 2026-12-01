<template>
  <v-container class="report-view py-8">
    <div class="print-header">
      <div class="d-flex align-center justify-space-between mb-2">
        <div class="d-flex align-center">
          <v-icon
            icon="mdi-shield-lock"
            size="36"
            color="primary"
            class="mr-2"
          />
          <div>
            <h2 class="text-h5 font-weight-bold">
              MACROTHELE SECURITY REPORT
            </h2>
            <div class="text-caption text-grey">
              {{ t('report.print_subtitle') }}
            </div>
          </div>
        </div>
        <div class="text-caption text-grey text-right">
          <div>{{ new Date().toLocaleString(locale) }}</div>
        </div>
      </div>
    </div>

    <slot name="header" />

    <v-row
      v-if="report.status === 'FAILED' || isPartialReport"
      class="mb-2"
    >
      <v-col cols="12">
        <v-alert
          v-if="report.status === 'FAILED'"
          :data-testid="publicMode ? 'public-failed-alert' : 'failed-alert'"
          type="error"
          variant="tonal"
          class="mb-2 rounded-lg"
        >
          {{ t('report.failed_banner') }}
        </v-alert>
        <v-alert
          v-if="isPartialReport && isWebUnreachable"
          :data-testid="publicMode ? 'public-partial-web-alert' : 'partial-web-alert'"
          type="warning"
          variant="tonal"
          class="mb-2 rounded-lg"
        >
          {{ t('report.partial_banner_web_unreachable') }}
        </v-alert>
        <v-alert
          v-if="isPartialReport && hasUnverifiedCves"
          :data-testid="publicMode ? 'public-partial-cve-alert' : 'partial-cve-alert'"
          type="warning"
          variant="tonal"
          class="mb-2 rounded-lg"
        >
          {{ t('report.partial_banner_cve_unverified') }}
        </v-alert>
      </v-col>
    </v-row>

    <v-row class="mt-6">
      <v-col
        cols="12"
        md="4"
      >
        <v-card
          :color="scoreColor"
          class="fill-height d-flex flex-column align-center justify-center pa-6 text-center elevation-4 rounded-xl"
          theme="dark"
        >
          <div class="text-overline mb-2 opacity-80">
            {{ t('report.score_title') }}
          </div>

          <div class="position-relative d-inline-flex align-center justify-center my-3">
            <v-progress-circular
              :model-value="animatedScoreValue"
              :size="140"
              :width="12"
              color="white"
              class="elevation-2 rounded-circle pa-1"
            >
              <div class="d-flex flex-column align-center justify-center">
                <span class="text-h2 font-weight-black">{{ report.score }}</span>
                <span
                  class="text-caption font-weight-bold opacity-90 text-no-wrap"
                  style="white-space: nowrap;"
                >
                  {{ hasNumericScore ? `${report.data?.analysis?.scoreValue}/100 pts` : t('report.score_unavailable') }}
                </span>
              </div>
            </v-progress-circular>
          </div>

          <v-chip
            v-if="report.score === 'UNKNOWN'"
            :data-testid="publicMode ? undefined : 'unreachable-chip'"
            color="white"
            variant="outlined"
            class="mt-2 font-weight-bold"
          >
            {{ t('report.target_unreachable') }}
          </v-chip>
          <v-chip
            v-else-if="report.status === 'FAILED'"
            color="white"
            variant="outlined"
            class="mt-2 font-weight-bold"
          >
            {{ t('history.status_failed') }}
          </v-chip>
          <v-chip
            v-else
            color="white"
            variant="flat"
            class="mt-2 font-weight-bold text-caption text-uppercase text-primary"
          >
            {{ t(`report.grade_labels.${report.score}`) }}
          </v-chip>
          <v-chip
            v-if="isPartialReport"
            :data-testid="publicMode ? 'public-partial-badge' : 'partial-score-badge'"
            color="amber-darken-2"
            variant="flat"
            size="small"
            class="mt-2 font-weight-bold"
            prepend-icon="mdi-alert-outline"
          >
            {{ t('report.partial_badge') }}
          </v-chip>
        </v-card>
      </v-col>

      <v-col
        cols="12"
        md="8"
      >
        <v-row>
          <v-col
            cols="12"
            sm="6"
          >
            <v-card class="elevation-2 rounded-lg pa-4">
              <v-card-subtitle class="text-uppercase font-weight-bold text-error">
                {{ t('report.critical_vulnerabilities') }}
              </v-card-subtitle>
              <v-card-text class="text-h3 font-weight-black mt-2">
                {{ report.data?.analysis?.criticalIssues?.length || 0 }}
              </v-card-text>
            </v-card>
          </v-col>
          <v-col
            cols="12"
            sm="6"
          >
            <v-card class="elevation-2 rounded-lg pa-4">
              <v-card-subtitle class="text-uppercase font-weight-bold text-warning">
                {{ t('report.warnings') }}
              </v-card-subtitle>
              <v-card-text class="text-h3 font-weight-black mt-2">
                {{ report.data?.analysis?.warnings?.length || 0 }}
              </v-card-text>
            </v-card>
          </v-col>
        </v-row>

        <v-row
          v-if="report.data?.analysis?.mitigations?.length"
          class="mt-4"
        >
          <v-col cols="12">
            <v-card class="elevation-2 rounded-lg bg-surface">
              <v-card-title class="text-primary font-weight-bold">
                <v-icon
                  icon="mdi-shield-check-outline"
                  class="mr-2"
                />
                {{ t('report.mitigation_plan') }}
              </v-card-title>
              <v-list
                lines="two"
                bg-color="transparent"
              >
                <v-list-item
                  v-for="(mit, i) in report.data.analysis.mitigations"
                  :key="i"
                >
                  <template #prepend>
                    <v-icon
                      :color="mit.type === 'PORT' || mit.type === 'CVE' ? 'error' : mit.type === 'TLS' ? 'purple' : 'warning'"
                      :icon="mit.type === 'CVE' ? 'mdi-bug-outline' : mit.type === 'TLS' ? 'mdi-lock-alert' : mit.type === 'PORT' ? 'mdi-lan-disconnect' : 'mdi-web-cancel'"
                    />
                  </template>
                  <v-list-item-title class="font-weight-bold">
                    {{ mit.title }}
                  </v-list-item-title>
                  <v-list-item-subtitle class="mt-1">
                    {{ mit.description }}
                  </v-list-item-subtitle>
                  <div
                    v-if="getSnippetForMitigation(mit)"
                    class="mt-2"
                  >
                    <div class="pa-3 rounded-lg bg-grey-darken-4 text-mono text-caption d-flex align-center justify-space-between border">
                      <code class="text-success">{{ getSnippetForMitigation(mit) }}</code>
                      <v-btn
                        :title="t('report.copy_snippet_tooltip')"
                        icon="mdi-content-copy"
                        size="x-small"
                        variant="text"
                        color="primary"
                        @click="copySnippet(getSnippetForMitigation(mit))"
                      />
                    </div>
                  </div>
                </v-list-item>
              </v-list>
            </v-card>
          </v-col>
        </v-row>
      </v-col>
    </v-row>

    <v-row
      v-if="report.data?.analysis"
      class="mt-4"
    >
      <v-col cols="12">
        <v-expansion-panels variant="inset">
          <v-expansion-panel class="elevation-2 rounded-xl border">
            <v-expansion-panel-title class="pa-4">
              <div class="d-flex align-center gap-3">
                <v-icon
                  icon="mdi-calculator-variant-outline"
                  color="primary"
                  size="28"
                  class="mr-3"
                />
                <div>
                  <div class="text-subtitle-1 font-weight-bold">
                    {{ t('report.scoring_breakdown_title') }}
                  </div>
                  <div class="text-caption text-medium-emphasis">
                    {{ t('report.scoring_breakdown_subtitle') }}
                  </div>
                </div>
              </div>
              <v-spacer />
              <div class="d-flex align-center gap-2 mr-3">
                <v-chip
                  :color="scoreColor"
                  size="small"
                  variant="flat"
                  class="font-weight-bold"
                >
                  {{ hasNumericScore ? `${report.data?.analysis?.scoreValue} / 100 pts` : t('report.score_unavailable') }}
                </v-chip>
              </div>
            </v-expansion-panel-title>
            <v-expansion-panel-text class="pa-4">
              <v-timeline
                density="compact"
                side="end"
              >
                <v-timeline-item
                  dot-color="success"
                  size="small"
                >
                  <div class="d-flex justify-space-between align-center">
                    <div>
                      <strong class="text-body-2">{{ t('report.base_score') }}</strong>
                      <div class="text-caption text-medium-emphasis">
                        {{ t('report.base_score_description') }}
                      </div>
                    </div>
                    <v-chip
                      color="success"
                      size="small"
                      variant="flat"
                      class="font-weight-bold"
                    >
                      +100 pts
                    </v-chip>
                  </div>
                </v-timeline-item>

                <template v-if="scoreDeductions.length > 0">
                  <v-timeline-item
                    v-for="(deduction, index) in scoreDeductions"
                    :key="index"
                    dot-color="error"
                    size="small"
                  >
                    <div class="d-flex justify-space-between align-center flex-wrap gap-2">
                      <div>
                        <v-chip
                          :color="getDeductionCategoryColor(deduction.category)"
                          size="x-small"
                          variant="outlined"
                          class="mr-2 font-weight-bold"
                        >
                          {{ getDeductionCategoryLabel(deduction.category) }}
                        </v-chip>
                        <span class="text-body-2">{{ deduction.description }}</span>
                      </div>
                      <v-chip
                        color="error"
                        size="small"
                        variant="flat"
                        class="font-weight-bold"
                      >
                        {{ deduction.points }} pts
                      </v-chip>
                    </div>
                  </v-timeline-item>
                </template>
                <template v-else>
                  <v-timeline-item
                    dot-color="info"
                    size="small"
                  >
                    <span class="text-caption text-success font-weight-bold">
                      {{ t('report.no_penalties') }}
                    </span>
                  </v-timeline-item>
                </template>
              </v-timeline>

              <v-divider class="my-3" />
              <div class="d-flex justify-space-between align-center pt-1 flex-wrap gap-2">
                <span class="text-caption font-weight-bold text-uppercase">
                  {{ t('report.calculation_formula') }}:
                  <span class="text-mono text-primary ml-1">
                    {{ hasNumericScore ? `100 Base ${totalDeductions < 0 ? `${totalDeductions} ${t('report.formula_deductions')}` : ''} = ${report.data?.analysis?.scoreValue} pts (${t('report.formula_grade')} ${report.score})` : `${t('report.score_unavailable')} (${t('report.formula_grade')} ${report.score})` }}
                  </span>
                </span>
                <v-chip
                  :color="scoreColor"
                  variant="flat"
                  size="small"
                  class="font-weight-bold"
                >
                  {{ hasNumericScore ? `${report.score} (${report.data?.analysis?.scoreValue}/100)` : report.score }}
                </v-chip>
              </div>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </v-col>
    </v-row>

    <v-row
      v-if="report.data?.nmap?.ports?.length || report.data?.headers?.isReachable"
      class="mt-6"
    >
      <v-col cols="12">
        <h2 class="text-h5 font-weight-bold mb-4">
          {{ t('report.raw_data') }}
        </h2>
      </v-col>
      <v-col
        v-if="report.data?.nmap?.ports?.length"
        cols="12"
        md="6"
      >
        <v-card class="elevation-2 rounded-lg">
          <v-card-title class="bg-surface-variant text-uppercase text-caption font-weight-bold">
            {{ t('report.detected_ports') }}
          </v-card-title>
          <v-table>
            <thead>
              <tr>
                <th>{{ t('report.port') }}</th>
                <th>{{ t('report.protocol') }}</th>
                <th>{{ t('report.state') }}</th>
                <th>{{ t('report.service') }}</th>
                <th>{{ t('report.cves') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="port in report.data.nmap.ports"
                :key="port.portId"
              >
                <td class="font-weight-bold">
                  {{ port.portId }}
                </td>
                <td>{{ port.protocol }}</td>
                <td>
                  <v-chip
                    :color="port.state === 'open' ? 'error' : 'success'"
                    size="small"
                  >
                    {{ port.state }}
                  </v-chip>
                </td>
                <td>
                  <div class="font-weight-bold">
                    {{ port.service }}
                  </div>
                  <div class="text-caption text-medium-emphasis">
                    {{ port.version }}
                  </div>
                </td>
                <td>
                  <v-chip
                    v-if="port.cveCheckStatus === 'UNVERIFIED'"
                    :data-testid="publicMode ? 'public-cve-unverified-chip' : 'cve-unverified-chip'"
                    size="small"
                    color="warning"
                    variant="flat"
                    prepend-icon="mdi-help-circle-outline"
                  >
                    {{ t('report.cve_unverified') }}
                  </v-chip>
                  <v-chip
                    v-else-if="!port.cves || port.cves.length === 0"
                    size="small"
                    color="success"
                    variant="flat"
                  >
                    0 CVEs
                  </v-chip>
                  <div
                    v-else
                    class="d-flex flex-wrap gap-1"
                  >
                    <v-chip
                      v-for="cve in port.cves.slice(0, 3)"
                      :key="cve.id"
                      :color="cve.cvss >= 7 ? 'error' : 'warning'"
                      size="x-small"
                      variant="flat"
                    >
                      {{ cve.id }} ({{ cve.cvss }})
                    </v-chip>
                    <v-chip
                      v-if="port.cves.length > 3"
                      size="x-small"
                      color="grey"
                    >
                      +{{ port.cves.length - 3 }}
                    </v-chip>
                  </div>
                </td>
              </tr>
            </tbody>
          </v-table>
        </v-card>
      </v-col>

      <v-col
        v-if="report.data?.headers?.missingHeaders"
        cols="12"
        md="6"
      >
        <v-card class="elevation-2 rounded-lg fill-height">
          <v-card-title class="bg-surface-variant text-uppercase text-caption font-weight-bold">
            {{ t('report.http_headers') }}
          </v-card-title>
          <v-list
            v-if="!report.data?.headers?.isReachable"
            class="pa-4 text-center text-error"
          >
            <v-icon
              icon="mdi-alert-circle-outline"
              size="x-large"
              class="mb-2"
            />
            <p>{{ t('report.headers_unreachable') }}</p>
          </v-list>
          <v-list
            v-else
            lines="one"
          >
            <v-list-item
              v-for="header in SECURITY_HEADERS"
              :key="header"
            >
              <template #prepend>
                <v-icon
                  :color="report.data.headers.missingHeaders.includes(header) ? 'error' : 'success'"
                  :icon="report.data.headers.missingHeaders.includes(header) ? 'mdi-close-circle' : 'mdi-check-circle'"
                />
              </template>
              <v-list-item-title>{{ header }}</v-list-item-title>
              <template #append>
                <v-chip
                  :color="report.data.headers.missingHeaders.includes(header) ? 'error' : 'success'"
                  size="small"
                  variant="flat"
                >
                  {{ report.data.headers.missingHeaders.includes(header) ? t('report.header_missing') : t('report.header_present') }}
                </v-chip>
              </template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>

      <v-col
        v-if="report.data?.headers?.ssl"
        cols="12"
        md="6"
      >
        <v-card
          class="rounded-xl pa-5 fill-height border"
          elevation="2"
        >
          <div class="d-flex align-center mb-4">
            <v-icon
              icon="mdi-lock-check"
              color="primary"
              size="28"
              class="mr-3"
            />
            <h3 class="text-h6 font-weight-bold">
              {{ t('report.ssl_title') }}
            </h3>
            <v-spacer />
            <v-chip
              :color="!report.data.headers.ssl?.hasSsl ? 'grey' : (report.data.headers.ssl.isValid ? 'success' : 'error')"
              size="small"
              variant="flat"
              class="font-weight-bold"
            >
              {{ !report.data.headers.ssl?.hasSsl ? t('report.ssl_none') : (report.data.headers.ssl.isValid ? t('report.ssl_valid') : t('report.ssl_expired')) }}
            </v-chip>
          </div>

          <v-list
            v-if="report.data.headers.ssl.hasSsl"
            class="bg-transparent"
          >
            <v-list-item>
              <v-list-item-title class="text-caption text-grey">
                {{ t('report.ssl_issuer') }}
              </v-list-item-title>
              <v-list-item-subtitle class="font-weight-bold text-body-2">
                {{ report.data.headers.ssl.issuer || 'N/A' }}
              </v-list-item-subtitle>
            </v-list-item>
            <v-list-item>
              <v-list-item-title class="text-caption text-grey">
                {{ t('report.ssl_days_remaining') }}
              </v-list-item-title>
              <v-list-item-subtitle
                :class="(report.data.headers.ssl.daysRemaining ?? 0) > 30 ? 'text-success' : 'text-warning'"
                class="font-weight-bold text-body-2"
              >
                {{ report.data.headers.ssl.daysRemaining }} {{ t('report.days_unit') }}
              </v-list-item-subtitle>
            </v-list-item>
          </v-list>
          <p
            v-else
            class="text-caption text-medium-emphasis mt-2"
          >
            {{ t('report.ssl_unreachable') }}
          </p>
        </v-card>
      </v-col>
    </v-row>

    <slot name="dialogs" />
  </v-container>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import type { DeductionItem } from '@/modules/report/composables/useReportDetails'

import type { ReportItem } from '@/modules/report/services/reportService'

import { getDeductionCategoryColor, getMitigationCodeSnippet } from '@/modules/report/helpers/reportDisplay'

defineProps<{
  report:                    ReportItem
  scoreColor:                string
  animatedScoreValue:        number
  hasNumericScore:           boolean
  isPartialReport:           boolean
  isWebUnreachable:          boolean
  hasUnverifiedCves:         boolean
  scoreDeductions:           DeductionItem[]
  totalDeductions:           number
  publicMode?:               boolean
  getDeductionCategoryLabel: (category: string)=> string
  copySnippet:               (code: string)=> void | Promise<void>
}>()

const { t, locale } = useI18n()

const SECURITY_HEADERS = [
  'Strict-Transport-Security',
  'X-Frame-Options',
  'X-Content-Type-Options',
  'Content-Security-Policy'
]

const getSnippetForMitigation = (mit: { title: string; description: string }) =>
  getMitigationCodeSnippet(mit.description || mit.title)
</script>
