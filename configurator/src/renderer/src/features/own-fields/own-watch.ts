import { useEffect } from 'react'
import { create } from 'zustand'

import { arrayOf } from '@shared/configuration-access'
import { OWN_FIELD_EXPRESSION_CAPACITY, type OwnField } from '@shared/configuration-schema'
import { PROPERTY_QUERY_LIMIT } from '@shared/telemetry-bridge'
import { bindingOf, freeOwnId, isSameField, ownIdsOf } from '@shared/own-fields'
import { ownBinding } from '@shared/telemetry-fields'

const NOWHERE = ''

interface OwnWatch {
  trial: OwnField | undefined
  find: string
  watchers: number
}

export interface OwnReads {
  fields: readonly OwnField[] | undefined
  reads: readonly string[]
}

export interface OwnInterest {
  own: OwnField[]
  bindings: string[]
  find: string
  sentAs: [string, string][]
}

const useSentAs = create<{ names: ReadonlyMap<string, string> }>(() => ({ names: new Map() }))

export const useOwnWatch = create<OwnWatch>(() => ({ trial: undefined, find: '', watchers: 0 }))

export function useOwnFieldsWatched(): void {
  useEffect(() => {
    useOwnWatch.setState((state) => ({ watchers: state.watchers + 1 }))
    return () => useOwnWatch.setState((state) => ({ watchers: state.watchers - 1 }))
  }, [])
}

export function tryOwnField(trial: OwnField | undefined): void {
  useOwnWatch.setState({ trial })
}

export function findProperties(find: string): void {
  useOwnWatch.setState({ find })
}

export function queryOf(text: string): string {
  return text.trim().slice(0, PROPERTY_QUERY_LIMIT).trim()
}

export function setSentAs(names: ReadonlyMap<string, string>): void {
  useSentAs.setState({ names })
}

export function sentBinding(binding: string): string {
  return useSentAs.getState().names.get(binding) ?? binding
}

function isAskable({ expression }: OwnField): boolean {
  return typeof expression === 'string' && expression.length < OWN_FIELD_EXPRESSION_CAPACITY
}

export function ownInterestOf(
  draft: OwnReads,
  running: OwnReads | undefined,
  { trial, find, watchers }: OwnWatch
): OwnInterest {
  const drafted = arrayOf(draft.fields).filter((field) => isAskable(field) && field.id !== trial?.id)
  const wanted = [...(trial ? [trial] : []), ...drafted]
  if (!running) {
    return { own: [], bindings: [], find, sentAs: wanted.map((field) => [bindingOf(field), NOWHERE]) }
  }
  const held = arrayOf(running.fields).filter(isAskable)
  const wantedIds = wanted.map(({ id = '' }) => id)
  const heldIds = ownIdsOf(running.fields, running.reads)
  const taken = new Set([...ownIdsOf(draft.fields, draft.reads), ...heldIds, ...wantedIds])
  const sentAs = new Map<string, string>()
  const own = [...held]
  for (const field of wanted) {
    const { id = '' } = field
    if (held.some((theirs) => theirs.id === id && isSameField(theirs, field))) continue
    const free = heldIds.has(id) ? freeOwnId(id.slice(0, 1), taken) : id
    if (free !== id) sentAs.set(ownBinding(id), free === undefined ? NOWHERE : ownBinding(free))
    if (free === undefined) continue
    taken.add(free)
    own.push({ ...field, id: free })
  }
  for (const { id = '' } of held) {
    if (!wantedIds.includes(id)) sentAs.set(ownBinding(id), NOWHERE)
  }
  const watched = watchers > 0 ? wanted : wanted.filter((field) => field === trial)
  const bindings = watched.map(bindingOf).map((name) => sentAs.get(name) ?? name)
  return { own, bindings, find, sentAs: [...sentAs] }
}
