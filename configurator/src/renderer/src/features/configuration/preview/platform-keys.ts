export function isMacPlatform(): boolean {
  return typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)
}

export function accelerator(): string {
  return isMacPlatform() ? '⌘' : 'Ctrl'
}

export function isPrimaryPress(event: {
  button: number
  ctrlKey: boolean
}): boolean {
  return event.button === 0 && !(isMacPlatform() && event.ctrlKey)
}
