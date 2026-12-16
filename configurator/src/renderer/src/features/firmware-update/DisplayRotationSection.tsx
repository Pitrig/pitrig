import { useConnectionStore } from '@/features/device/connection-store'
import { setDisplayRotation } from '@/features/configuration/configuration-actions'
import { DISPLAY_ROTATIONS, isDisplayRotation } from '@shared/display-rotation'
import { t } from '@shared/ui-text'
import { BoardChoiceSection } from './BoardChoiceSection'

export function DisplayRotationSection({ blocked }: { blocked: boolean }): React.JSX.Element | null {
  const current = useConnectionStore((state) => state.session?.displayRotation)
  if (current === undefined) return null
  const options = DISPLAY_ROTATIONS.map((rotation) => ({
    value: String(rotation),
    label: rotation === 0 ? t('firmware.displayRotation.upright') : t('firmware.displayRotation.turned')
  }))

  return (
    <BoardChoiceSection
      title={t('firmware.displayRotation.title')}
      description={
        current === 'unsupported' ? t('firmware.displayRotation.needsFirmware') : t('firmware.displayRotation.description')
      }
      value={current === 'unsupported' ? undefined : String(current)}
      options={options}
      blocked={blocked}
      onChoose={async (value) => {
        const rotation = Number(value)
        return isDisplayRotation(rotation) ? setDisplayRotation(rotation) : undefined
      }}
    />
  )
}
