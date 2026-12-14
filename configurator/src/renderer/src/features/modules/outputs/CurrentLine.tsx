import { Button } from '@/components/ui/button'
import { t, UI_LANGUAGE } from '@shared/ui-text'
import { mutateDevice } from '../modules-document'

export const MILLIAMPS_PER_LAMP = 60
const USB_LIMIT_MA = 500
const AMPS = new Intl.NumberFormat(UI_LANGUAGE, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function amps(milliamps: number): string {
  return AMPS.format(Math.ceil(milliamps / 100) / 10)
}

export function CurrentLine({
  index,
  lamps,
  brightness,
  limit
}: {
  index: number
  lamps: number
  brightness: number
  limit: number
}): React.JSX.Element {
  const peak = Math.round((lamps * MILLIAMPS_PER_LAMP * brightness) / 255)
  const warn = peak > USB_LIMIT_MA && (limit === 0 || limit > USB_LIMIT_MA)
  return (
    <div role="status" className="grid">
      <p className={`col-start-1 row-start-1 text-[10px] text-muted-foreground ${warn ? 'invisible' : ''}`}>
        {t('modules.outputEditor.currentEstimate', { lamps, peak })}
        {limit ? t('modules.outputEditor.theCapHoldsItTo', { current_limit_ma: limit }) : ''}
      </p>
      <div className={`col-start-1 row-start-1 space-y-1 text-xs text-amber-400 ${warn ? '' : 'invisible'}`}>
        <p>
          {t('modules.current.warning', { amps: amps(peak), usb: amps(USB_LIMIT_MA) })}{' '}
          {t('modules.current.ownSupply')}
        </p>
        <Button
          variant="outline"
          className="h-7"
          disabled={!warn}
          onClick={() =>
            mutateDevice(index, (next) => {
              next.current_limit_ma = USB_LIMIT_MA
            })
          }
        >
          {t('modules.current.limitTo', { current_limit_ma: USB_LIMIT_MA })}
        </Button>
      </div>
    </div>
  )
}
