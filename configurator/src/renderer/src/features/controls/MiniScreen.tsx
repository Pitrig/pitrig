import { memo, useState } from 'react'

import { screensOf } from '@shared/configuration-access'
import { BOARD_PROFILES, type PitrigBoardId } from '@shared/device'
import { t } from '@shared/ui-text'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { controlsOf } from '@/features/configuration/dashboard-editor'
import { ScreenView } from '@/features/templates/ScreenGallery'
import type { ActionRow } from './action-rows'
import { buttonAt, chipsOf } from './assign-model'
import { buttonLit, useInputTester } from './input-tester'
import { useConnectionStore } from '@/features/device/connection-store'

const FRAME_COLOR = '#C27BFF'
const MemoScreen = memo(ScreenView)

function placeOf(row: ActionRow | undefined): { screen?: string; row?: ActionRow } {
  const screen = row?.block?.screen ?? row?.screen
  return screen !== undefined ? { screen, row } : {}
}

export function MiniScreen({
  rows,
  hovered
}: {
  rows: readonly ActionRow[]
  hovered: ActionRow | undefined
}): React.JSX.Element | null {
  const draft = useDraftStore((state) => state.draft)
  const boardDisplay = useConnectionStore((state) => state.session?.info.display)
  const display = boardDisplay ?? BOARD_PROFILES[draft?.board as PitrigBoardId]?.display
  const tester = useInputTester()
  const [lastLitKey, setLastLitKey] = useState<string | undefined>(undefined)
  const lit = rows.find(
    (row) =>
      (row.block !== undefined || row.screen !== undefined) &&
      chipsOf(draft, row.key).some((chip) => buttonLit(tester, chip.button - 1, buttonAt(draft, chip.button)))
  )
  const litKey = lit?.key
  if (litKey && litKey !== lastLitKey) setLastLitKey(litKey)

  if (!draft || !display) return null
  const armed = rows.find((row) => row.key === tester.capture?.key)
  const lastLit = rows.find((row) => row.key === lastLitKey)
  const focus = [armed, hovered, lastLit].map(placeOf).find((place) => place.screen !== undefined)
  const screens = screensOf(draft)
  const fallback = controlsOf(draft).home_screen ?? screens[0]?.id
  const shown = focus?.screen ?? fallback
  const screen = screens.find((candidate) => candidate.id === shown) ?? screens[0]
  const frame = focus?.row?.block?.screen === screen?.id ? focus?.row?.block?.frame : undefined
  return (
    <div className="space-y-1.5">
      <div
        className="relative w-full overflow-hidden rounded-md border"
        style={{ aspectRatio: `${display.width} / ${display.height}` }}
      >
        <MemoScreen screen={screen} display={display} configuration={draft} />
        {frame ? (
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full"
            viewBox={`0 0 ${display.width} ${display.height}`}
            preserveAspectRatio="xMidYMid meet"
          >
            <rect
              x={frame.x}
              y={frame.y}
              width={frame.width}
              height={frame.height}
              rx={6}
              fill="none"
              stroke={FRAME_COLOR}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : null}
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        {t('controls.miniScreen.screen', { screen: screen?.id ?? '' })}
      </p>
    </div>
  )
}
