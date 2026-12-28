import type { PitrigBoardId } from './device'

export const BOARD_NAMES: Record<PitrigBoardId, string> = {
  t_display_s3: 'T-Display S3',
  guition_esp32_4848s040: 'Guition 4848S040',
  guition_jc1060p470c: 'Guition JC1060P470C',
  esp32s3_devkit: 'ESP32-S3 DevKitC-1'
}

export function boardName(board: string): string {
  return BOARD_NAMES[board as PitrigBoardId] ?? board
}

export function shortBoardName(board: PitrigBoardId): string {
  return BOARD_NAMES[board].replace(/^Guition /, '')
}
