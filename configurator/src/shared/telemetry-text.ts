import type { TelemetryCatalogEntry } from './telemetry-catalog'
import { translationOf } from './ui-text'

const ACCENTS = /\p{M}/gu
const APOSTROPHES = /[’ʼ`]/g

export function telemetryTitle({ name, title }: TelemetryCatalogEntry): string {
  return translationOf(`telemetry_catalog.${name}.title`) ?? title
}

export function telemetryDescription({ name, description }: TelemetryCatalogEntry): string {
  return translationOf(`telemetry_catalog.${name}.description`) ?? description
}

export function telemetryCategory({ category, categoryLabel }: TelemetryCatalogEntry): string {
  return translationOf(`telemetry_catalog.category.${category}`) ?? categoryLabel
}

export function searchable(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(ACCENTS, '')
    .replace(APOSTROPHES, "'")
    .replace(/ł/g, 'l')
}
