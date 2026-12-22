const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit'
])

export function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && !NON_TEXT_INPUT_TYPES.has(target.type)
}

export function shortcutKey(event: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const key = event.key.toLowerCase()
  if (/^([ -~]|dead|\p{Script=Latin})$/u.test(key)) return key
  if (event.code === 'BracketLeft') return '['
  if (event.code === 'BracketRight') return ']'
  return /^Key[A-Z]$/.test(event.code) ? event.code.slice(3).toLowerCase() : key
}
