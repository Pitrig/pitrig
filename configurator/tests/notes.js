import { appendFileSync } from 'node:fs'

const SHOWN = 3

export function summary(items) {
  const shown = items.slice(0, SHOWN).join('; ')
  return items.length > SHOWN ? `${shown} and ${items.length - SHOWN} more` : shown
}

export function record(text) {
  const line = text.replace(/\s*\n\s*/g, ' ')
  if (process.env.PITRIG_TEST_NOTES) appendFileSync(process.env.PITRIG_TEST_NOTES, `${line}\n`)
  return line
}

export function note(context, text) {
  context.diagnostic(record(text))
}
