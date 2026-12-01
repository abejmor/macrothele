<template>
  <v-dialog
    :model-value="modelValue"
    max-width="850"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="rounded-xl pa-6">
      <v-card-title class="text-h5 font-weight-bold d-flex align-center justify-space-between">
        <div class="d-flex align-center">
          <v-icon
            icon="mdi-compare-horizontal"
            color="primary"
            class="mr-3"
          />
          {{ t('report.compare_title') }}
        </div>
        <v-btn
          icon="mdi-close"
          variant="text"
          density="compact"
          @click="closeDialog"
        />
      </v-card-title>

      <v-card-text class="pt-4">
        <v-row class="align-center">
          <v-col
            cols="12"
            md="5"
          >
            <v-select
              :model-value="compareReport1"
              :items="availableReportsForFirst"
              :label="t('report.scan_old')"
              item-title="target"
              density="comfortable"
              variant="outlined"
              data-testid="compare-select-1"
              return-object
              @update:model-value="emit('update:compareReport1', $event)"
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item
                  v-bind="itemProps"
                  :subtitle="`${t('history.grade')} ${item.raw.score} • ${new Date(item.raw.createdAt).toLocaleString(locale)}`"
                />
              </template>
            </v-select>
          </v-col>

          <v-col
            cols="12"
            md="2"
            class="text-center py-0 mb-4 mb-md-0"
          >
            <v-btn
              :title="t('history.swap_selection')"
              icon="mdi-swap-horizontal"
              variant="tonal"
              color="primary"
              @click="emit('swapReports')"
            />
          </v-col>

          <v-col
            cols="12"
            md="5"
          >
            <v-select
              :model-value="compareReport2"
              :items="availableReportsForSecond"
              :label="t('report.scan_new')"
              item-title="target"
              density="comfortable"
              variant="outlined"
              data-testid="compare-select-2"
              return-object
              @update:model-value="emit('update:compareReport2', $event)"
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item
                  v-bind="itemProps"
                  :subtitle="`${t('history.grade')} ${item.raw.score} • ${new Date(item.raw.createdAt).toLocaleString(locale)}`"
                />
              </template>
            </v-select>
          </v-col>
        </v-row>

        <v-progress-linear
          v-if="isDiffLoading"
          color="primary"
          class="my-4"
          indeterminate
        />

        <template v-if="compareReport1 && compareReport2 && !isDiffLoading">
          <v-alert
            v-if="effectiveHasUnknownScore"
            type="warning"
            variant="tonal"
            class="mt-4 rounded-lg"
            data-testid="compare-unknown-warning"
          >
            {{ t('report.diff_unknown_warning') }}
          </v-alert>
          <v-alert
            v-if="effectiveHasPartialReport"
            type="warning"
            variant="tonal"
            class="mt-3 rounded-lg"
            data-testid="compare-partial-warning"
          >
            {{ t('report.diff_partial_warning') }}
          </v-alert>

          <v-card
            class="mt-4 border rounded-xl pa-4 bg-surface"
            elevation="0"
          >
            <div class="d-flex justify-center mb-3">
              <v-chip
                :color="isSameTarget ? 'info' : 'purple'"
                size="small"
                variant="tonal"
                class="font-weight-bold"
              >
                <v-icon
                  :icon="isSameTarget ? 'mdi-history' : 'mdi-scale-balance'"
                  class="mr-1"
                  size="x-small"
                />
                {{ isSameTarget ? t('report.diff_mode_history') : t('report.diff_mode_benchmark') }}
              </v-chip>
            </div>

            <div class="d-flex align-center justify-space-around flex-wrap gap-4">
              <div class="text-center pa-2">
                <div class="text-caption text-grey font-weight-bold">
                  {{ compareReport1.target }} ({{ t('report.diff_base_tag') }})
                </div>
                <v-chip
                  :color="getScoreColor(compareReport1.score)"
                  size="large"
                  variant="flat"
                  class="font-weight-bold mt-2"
                >
                  {{ t('history.grade') }} {{ compareReport1.score }}
                </v-chip>
                <div class="text-caption text-medium-emphasis mt-1">
                  {{ fullReport1?.data?.analysis?.scoreValue !== null && fullReport1?.data?.analysis?.scoreValue !== undefined ? `${fullReport1.data.analysis.scoreValue} / 100 pts` : t('report.score_unavailable') }}
                </div>
              </div>

              <div class="text-center">
                <v-chip
                  v-if="effectiveHasUnknownScore || scoreDelta === null"
                  color="warning"
                  size="large"
                  variant="tonal"
                  class="font-weight-bold pa-4"
                  data-testid="compare-delta-unavailable"
                >
                  <v-icon
                    icon="mdi-alert-outline"
                    class="mr-1"
                  />
                  {{ t('report.diff_delta_unavailable') }}
                </v-chip>
                <v-chip
                  v-else
                  :color="scoreDelta > 0 ? 'success' : scoreDelta < 0 ? 'error' : 'grey'"
                  size="large"
                  variant="tonal"
                  class="font-weight-bold pa-4"
                >
                  <v-icon
                    :icon="scoreDelta > 0 ? 'mdi-trending-up' : scoreDelta < 0 ? 'mdi-trending-down' : 'mdi-minus'"
                    class="mr-1"
                  />
                  {{ scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta }} Pts
                  ({{ isSameTarget ? (scoreDelta > 0 ? t('report.diff_improved') : scoreDelta < 0 ? t('report.diff_worsened') : t('report.diff_unchanged')) : (scoreDelta > 0 ? t('report.diff_superior') : scoreDelta < 0 ? t('report.diff_inferior') : t('report.diff_unchanged')) }})
                </v-chip>
              </div>

              <div class="text-center pa-2">
                <div class="text-caption text-grey font-weight-bold">
                  {{ compareReport2.target }} ({{ t('report.diff_compared_tag') }})
                </div>
                <v-chip
                  :color="getScoreColor(compareReport2.score)"
                  size="large"
                  variant="flat"
                  class="font-weight-bold mt-2"
                >
                  {{ t('history.grade') }} {{ compareReport2.score }}
                </v-chip>
                <div class="text-caption text-medium-emphasis mt-1">
                  {{ fullReport2?.data?.analysis?.scoreValue !== null && fullReport2?.data?.analysis?.scoreValue !== undefined ? `${fullReport2.data.analysis.scoreValue} / 100 pts` : t('report.score_unavailable') }}
                </div>
              </div>
            </div>
          </v-card>

          <v-row class="mt-4">
            <v-col
              cols="12"
              md="6"
            >
              <v-card
                class="border rounded-xl pa-4 fill-height"
                elevation="0"
              >
                <div class="text-subtitle-2 font-weight-bold mb-3 d-flex align-center">
                  <v-icon
                    icon="mdi-lan-connect"
                    color="primary"
                    class="mr-2"
                  />
                  {{ isSameTarget ? t('report.diff_ports_title') : t('report.diff_ports_title_bench') }}
                </div>

                <div
                  v-if="diffPorts.newPorts.length"
                  class="mb-3"
                >
                  <div
                    :class="isSameTarget ? 'text-error' : 'text-info'"
                    class="text-caption font-weight-bold mb-1"
                  >
                    {{ isSameTarget ? t('report.diff_ports_new') : t('report.diff_ports_only_b') }}:
                  </div>
                  <div class="d-flex flex-wrap gap-1">
                    <v-chip
                      v-for="p in diffPorts.newPorts"
                      :key="p.portId"
                      :color="isSameTarget ? 'error' : 'info'"
                      size="small"
                      variant="flat"
                    >
                      <v-icon
                        icon="mdi-alert-circle"
                        size="x-small"
                        class="mr-1"
                      />
                      {{ p.portId }}/{{ p.protocol }} - {{ p.service }}
                    </v-chip>
                  </div>
                </div>

                <div
                  v-if="diffPorts.closedPorts.length"
                  class="mb-3"
                >
                  <div
                    :class="isSameTarget ? 'text-success' : 'text-purple'"
                    class="text-caption font-weight-bold mb-1"
                  >
                    {{ isSameTarget ? t('report.diff_ports_closed') : t('report.diff_ports_only_a') }}:
                  </div>
                  <div class="d-flex flex-wrap gap-1">
                    <v-chip
                      v-for="p in diffPorts.closedPorts"
                      :key="p.portId"
                      :color="isSameTarget ? 'success' : 'purple'"
                      size="small"
                      variant="flat"
                    >
                      <v-icon
                        icon="mdi-check-circle"
                        size="x-small"
                        class="mr-1"
                      />
                      {{ p.portId }}/{{ p.protocol }} - {{ p.service }}
                    </v-chip>
                  </div>
                </div>

                <div v-if="diffPorts.samePorts.length">
                  <div class="text-caption text-medium-emphasis mb-1">
                    {{ t('report.diff_ports_persistent') }}:
                  </div>
                  <div class="d-flex flex-wrap gap-1">
                    <v-chip
                      v-for="p in diffPorts.samePorts"
                      :key="p.portId"
                      color="grey"
                      size="x-small"
                      variant="tonal"
                    >
                      {{ p.portId }}/{{ p.protocol }}
                    </v-chip>
                  </div>
                </div>
              </v-card>
            </v-col>

            <v-col
              cols="12"
              md="6"
            >
              <v-card
                class="border rounded-xl pa-4 fill-height"
                elevation="0"
              >
                <div class="text-subtitle-2 font-weight-bold mb-3 d-flex align-center">
                  <v-icon
                    icon="mdi-shield-lock"
                    color="primary"
                    class="mr-2"
                  />
                  {{ isSameTarget ? t('report.diff_headers_title') : t('report.diff_headers_title_bench') }}
                </div>

                <div
                  v-if="diffHeaders.addedHeaders.length"
                  class="mb-3"
                >
                  <div
                    :class="isSameTarget ? 'text-success' : 'text-info'"
                    class="text-caption font-weight-bold mb-1"
                  >
                    {{ isSameTarget ? t('report.diff_headers_fixed') : t('report.diff_headers_only_b') }}:
                  </div>
                  <div class="d-flex flex-wrap gap-1">
                    <v-chip
                      v-for="h in diffHeaders.addedHeaders"
                      :key="h"
                      :color="isSameTarget ? 'success' : 'info'"
                      size="small"
                      variant="flat"
                    >
                      <v-icon
                        icon="mdi-shield-check"
                        size="x-small"
                        class="mr-1"
                      />
                      {{ h }}
                    </v-chip>
                  </div>
                </div>

                <div
                  v-if="diffHeaders.lostHeaders.length"
                  class="mb-3"
                >
                  <div
                    :class="isSameTarget ? 'text-error' : 'text-purple'"
                    class="text-caption font-weight-bold mb-1"
                  >
                    {{ isSameTarget ? t('report.diff_headers_lost') : t('report.diff_headers_only_a') }}:
                  </div>
                  <div class="d-flex flex-wrap gap-1">
                    <v-chip
                      v-for="h in diffHeaders.lostHeaders"
                      :key="h"
                      :color="isSameTarget ? 'error' : 'purple'"
                      size="small"
                      variant="flat"
                    >
                      <v-icon
                        icon="mdi-shield-alert"
                        size="x-small"
                        class="mr-1"
                      />
                      {{ h }}
                    </v-chip>
                  </div>
                </div>

                <div
                  v-if="!diffHeaders.addedHeaders.length && !diffHeaders.lostHeaders.length"
                  class="text-caption text-medium-emphasis my-2"
                >
                  {{ t('report.diff_no_changes') }}
                </div>
              </v-card>
            </v-col>
          </v-row>
        </template>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn
          color="primary"
          variant="flat"
          class="font-weight-bold rounded-lg px-6"
          @click="closeDialog"
        >
          {{ t('common.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useI18n } from 'vue-i18n'

import type { DiffPort } from '@/modules/history/composables/useCompareScans'

import type { ReportItem } from '@/modules/report/services/reportService'

import { getScoreColor } from '@/modules/report/helpers/reportDisplay'

const props = defineProps<{
  modelValue: boolean
  reports: ReportItem[]
  compareReport1: ReportItem | null
  compareReport2: ReportItem | null
  fullReport1: ReportItem | null
  fullReport2: ReportItem | null
  isDiffLoading: boolean
  isSameTarget: boolean
  scoreDelta: number | null
  hasUnknownScore?: boolean
  hasPartialReport?: boolean
  diffPorts: { newPorts: DiffPort[]; closedPorts: DiffPort[]; samePorts: DiffPort[] }
  diffHeaders: { addedHeaders: string[]; lostHeaders: string[] }
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'update:compareReport1', value: ReportItem | null): void
  (e: 'update:compareReport2', value: ReportItem | null): void
  (e: 'swapReports'): void
}>()

const { t, locale } = useI18n()

const availableReportsForFirst = computed(() =>
  props.reports.filter(r => r.id !== props.compareReport2?.id)
)

const availableReportsForSecond = computed(() =>
  props.reports.filter(r => r.id !== props.compareReport1?.id)
)

const effectiveHasUnknownScore = computed(() => Boolean(props.hasUnknownScore))

const effectiveHasPartialReport = computed(() => Boolean(props.hasPartialReport))

const closeDialog = () => {
  emit('update:modelValue', false)
}
</script>
