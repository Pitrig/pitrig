import { boardName } from '../../shared/board-names'
import type { PitrigBoardId } from '../../shared/device'
import { t } from '@shared/ui-text'

const FACTORY_BOARD_LITERAL = /\{"board":"([a-z0-9_]+)"/g

export function imageBoards(image: Buffer): ReadonlySet<string> {
  const boards = new Set<string>()
  for (const [, board] of image.toString('latin1').matchAll(FACTORY_BOARD_LITERAL)) {
    if (board) boards.add(board)
  }
  return boards
}

export function imageBoardProblem(
  image: Buffer,
  name: string,
  connected: PitrigBoardId | undefined
): string | undefined {
  const [imageBoard, ...others] = imageBoards(image)
  if (imageBoard === undefined || others.length > 0) {
    return t('firmware.firmwareUpdateService.nameIsNotAPitrigFirmware', { name })
  }
  if (connected === undefined || imageBoard === connected) return undefined
  return t('firmware.firmwareUpdateService.nameIsTheFirmwareImageFor', {
    name,
    imageBoard: boardName(imageBoard),
    board: boardName(connected)
  })
}
