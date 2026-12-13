import { useEffect, useRef } from 'react'

import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { isMatrix } from '@shared/led-render'
import { Button } from '@/components/ui/button'
import { t } from '@shared/ui-text'
import { useShownOnBoard } from './use-shown-on-board'
import { useModulesStore, type PreviewTarget, type WiringTarget } from '../modules-store'
import { ALL_LAMPS_COLORS, ALL_LAMPS_STEP_MS, type WiringTestKind } from './wiring-pattern'

function isWiring(entry: PreviewTarget, output: number): entry is WiringTarget {
  return entry.kind === 'wiring' && entry.output === output
}

function stopTest(output: number): void {
  useModulesStore.setState((state) => ({
    preview: state.preview.filter((entry) => !isWiring(entry, output))
  }))
}

function startTest(output: number, test: WiringTestKind): void {
  useModulesStore.setState({
    preview: [{ kind: 'wiring', output, test, step: 0 }],
    previewError: undefined
  })
}

function advanceTest(output: number): void {
  useModulesStore.setState((state) => ({
    preview: state.preview
      .map((entry) => (isWiring(entry, output) ? { ...entry, step: entry.step + 1 } : entry))
      .filter((entry) => !(isWiring(entry, output) && entry.step >= ALL_LAMPS_COLORS.length))
  }))
}

function ToggleButton({
  running,
  start,
  stop,
  onClick
}: {
  running: boolean
  start: string
  stop: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <Button variant="outline" aria-pressed={running} className="h-7 grid" onClick={onClick}>
      <span className={`col-start-1 row-start-1 ${running ? 'invisible' : ''}`}>{start}</span>
      <span className={`col-start-1 row-start-1 ${running ? '' : 'invisible'}`}>{stop}</span>
    </Button>
  )
}

export function WiringTest({
  index,
  device
}: {
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const preview = useModulesStore((state) => state.preview)
  const running = preview.find((entry): entry is WiringTarget => isWiring(entry, index))
  const { connected, onBoard } = useShownOnBoard()
  const wasConnected = useRef(connected)
  const test = running?.test

  useEffect(() => () => stopTest(index), [index])

  useEffect(() => {
    if (wasConnected.current && !connected) stopTest(index)
    wasConnected.current = connected
  }, [connected, index])

  useEffect(() => {
    if (test !== 'all') return undefined
    const timer = window.setInterval(() => advanceTest(index), ALL_LAMPS_STEP_MS)
    return () => window.clearInterval(timer)
  }, [test, index])

  const toggle = (kind: WiringTestKind): void => {
    if (test === kind) stopTest(index)
    else startTest(index, kind)
  }
  const status = !running
    ? isMatrix(device)
      ? t('modules.wiringTest.matrixPattern')
      : t('modules.wiringTest.stripPattern')
    : onBoard
      ? t('modules.wiringTest.onBoard')
      : t('modules.wiringTest.noBoard')

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1">
        <ToggleButton
          running={test === 'wiring'}
          start={t('modules.wiringTest.show')}
          stop={t('modules.wiringTest.stop')}
          onClick={() => toggle('wiring')}
        />
        <ToggleButton
          running={test === 'all'}
          start={t('modules.wiringTest.all')}
          stop={t('modules.wiringTest.stopAll')}
          onClick={() => toggle('all')}
        />
      </div>
      <p role="status" className="min-h-8 text-xs text-muted-foreground">
        {status}
      </p>
    </div>
  )
}
