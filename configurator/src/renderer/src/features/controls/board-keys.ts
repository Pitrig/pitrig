import { boardKeyCount } from '@shared/board-keys'
import type { DeviceConfiguration } from '@shared/device'

const BOARD_GAMEPAD = /^[A-Za-z]+Plugin\.Pitrig(?:[_\s]|$)/i

export function boardKeysOf(draft: DeviceConfiguration | undefined): number[] {
  return Array.from({ length: boardKeyCount(draft?.board) }, (_, index) => index + 1)
}

export function isOwnKeyPress(draft: DeviceConfiguration | undefined, input: string): boolean {
  return boardKeyCount(draft?.board) > 0 && BOARD_GAMEPAD.test(input)
}
