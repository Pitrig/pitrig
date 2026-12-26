import { useEffect, useState } from 'react'

import {
  OWN_FIELD_EXPRESSION_CAPACITY,
  OWN_FIELD_NAME_CAPACITY,
  type OwnField,
  type OwnFieldRate,
  type OwnFieldSource
} from '@shared/configuration-schema'
import { textBytes, trimToBytes } from '@shared/value-format'
import { trialId } from './own-field-draft'
import { lastPartOf } from './own-field-text'
import { tryOwnField, useOwnFieldsWatched } from './own-watch'

export const EXPRESSION_BYTES = OWN_FIELD_EXPRESSION_CAPACITY - 1

const NAME_BYTES = OWN_FIELD_NAME_CAPACITY - 1
const TRIAL_DELAY_MS = 250

export interface OwnFieldForm {
  source: OwnFieldSource
  expression: string
  letter: string
  rate: OwnFieldRate
  name: string
}

export function formOf(field: OwnField | undefined): OwnFieldForm {
  return {
    source: field?.source ?? 'property',
    expression: field?.expression ?? '',
    letter: field?.id?.slice(0, 1) || 'n',
    rate: field?.rate ?? 'normal',
    name: field?.name ?? ''
  }
}

export function nameOf({ source, expression, name }: OwnFieldForm): string {
  return name.trim() || (source === 'property' ? lastPartOf(expression.trim()) : '')
}

export function fieldOf(form: OwnFieldForm, id = form.letter): OwnField {
  const { source, expression, rate } = form
  return {
    id,
    name: trimToBytes(nameOf(form), NAME_BYTES).trim(),
    ...(source === 'property' ? {} : { source }),
    expression: expression.trim(),
    ...(rate === 'normal' ? {} : { rate })
  }
}

export function isTooLong({ expression }: OwnFieldForm): boolean {
  return textBytes(expression.trim()) > EXPRESSION_BYTES
}

export function isComplete(form: OwnFieldForm): boolean {
  return nameOf(form) !== '' && form.expression.trim() !== '' && !isTooLong(form)
}

export function useTrial(form: OwnFieldForm): OwnField | undefined {
  const { source, expression, letter, rate } = form
  const [trial, setTrial] = useState<OwnField>()
  useOwnFieldsWatched()
  useEffect(() => {
    const timer = setTimeout(() => {
      const tried = { source, expression, letter, rate, name: '' }
      const usable = expression.trim() !== '' && !isTooLong(tried)
      setTrial(usable ? fieldOf(tried, trialId(letter)) : undefined)
    }, TRIAL_DELAY_MS)
    return () => clearTimeout(timer)
  }, [source, expression, letter, rate])
  useEffect(() => tryOwnField(trial), [trial])
  useEffect(() => () => tryOwnField(undefined), [])
  return trial
}
