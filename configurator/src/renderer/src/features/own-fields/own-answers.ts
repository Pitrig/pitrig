import { create } from 'zustand'

import type { OwnField } from '@shared/configuration-schema'
import { bindingOf } from '@shared/own-fields'
import type { FoundProperties, FoundProperty, PluginOwnAnswer } from '@shared/telemetry-bridge'
import { fieldOfName } from '@shared/telemetry-fields'
import { telemetryBridge, useBridgeStore } from '@/features/telemetry/bridge-store'
import { MISSING_PROPERTY } from './own-field-text'
import { findProperties, queryOf, sentBinding, useOwnWatch } from './own-watch'

interface OwnAnswers {
  problems: Readonly<Record<string, string>>
  found: FoundProperties | undefined
}

export type PluginSide = 'offline' | 'older' | 'ready'

export const useOwnAnswers = create<OwnAnswers>(() => ({ problems: {}, found: undefined }))

export function usePluginSide(): PluginSide {
  return useBridgeStore(({ status }) => {
    if (!status.plugin) return 'offline'
    return status.plugin.ownFields ? 'ready' : 'older'
  })
}

export function useOwnProblem(field: OwnField | undefined): string | undefined {
  return useOwnAnswers(({ problems }) => {
    const sent = field && fieldOfName(sentBinding(bindingOf(field)))
    return sent && problems[sent.wireId]
  })
}

export function useIsChoosing(trial: OwnField | undefined): boolean {
  const isMissing = useOwnProblem(trial) === MISSING_PROPERTY
  const query = queryOf(trial?.expression ?? '')
  const isFound = useOwnAnswers(({ found }) => found?.query === query && found.total > 0)
  return isMissing && isFound
}

export function stopFinding(): void {
  findProperties('')
  useOwnAnswers.setState({ found: undefined })
}

export function subscribeToOwnAnswers(): () => void {
  return telemetryBridge().onOwnAnswer(receive)
}

function receive({ problems, found }: PluginOwnAnswer): void {
  const { find } = useOwnWatch.getState()
  useOwnAnswers.setState((state) => ({
    problems: problems ? merged(state.problems, problems) : state.problems,
    found: found && found.query === find ? joined(state.found, found) : state.found
  }))
}

function merged(
  known: OwnAnswers['problems'],
  heard: OwnAnswers['problems']
): OwnAnswers['problems'] {
  const changed = Object.entries(heard).some(([id, problem]) => known[id] !== problem)
  return changed ? { ...known, ...heard } : known
}

function joined(known: FoundProperties | undefined, page: FoundProperties): FoundProperties {
  const same = known?.query === page.query
  const rows = new Map<number, FoundProperty>()
  for (const row of [...(same ? known.rows : []), ...page.rows]) {
    if (row.place < page.total) rows.set(row.place, row)
  }
  return {
    query: page.query,
    total: page.total,
    rows: [...rows.values()].sort((left, right) => left.place - right.place)
  }
}
